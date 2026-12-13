/* ============================================================================
   Тесты HTTP-логики авторизации (lib/auth-api.mjs) по разделу 3.1–3.5.

   Модуль вызывается напрямую с фейковыми req/res (без живого сервера):
   проверяем полный цикл регистрации, вход с 2FA, неверный/просроченный код,
   лимит попыток, resend с cooldown, смену канала, восстановление пароля,
   подтверждение телефона, анти-энумерацию, rate limit, same-origin,
   отсутствие devCode в production и отсутствие ПДн в логах.
   ========================================================================== */

import test, { after } from "node:test";
import assert from "node:assert/strict";
import crypto from "node:crypto";

import {
  cleanup,
  cookieFrom,
  createFakeDelivery,
  createFakeLogger,
  createHarness,
  loadApi,
  loadOtp,
  loadVault,
  validRegistration,
  withEnv
} from "./helpers.mjs";

const apiModule = await loadApi();
const otpModule = await loadOtp();
const vault = await loadVault();

const BASE_TIME = Date.UTC(2026, 0, 1, 12, 0, 0);

after(cleanup);

/** Новый изолированный экземпляр API с управляемыми часами и фейковой доставкой. */
function setup({ ttlSeconds = 300, maxAttempts = 3, resendSeconds = 60, deliveryOptions = {} } = {}) {
  let clock = BASE_TIME;
  const now = () => clock;
  const delivery = createFakeDelivery(deliveryOptions);
  const logger = createFakeLogger();
  const otpService = otpModule.createOtpService({
    delivery,
    logger,
    ttlSeconds,
    maxAttempts,
    resendSeconds,
    now
  });
  const api = apiModule.createAuthApi({ otpService, delivery, logger, now });
  return {
    api,
    otpService,
    delivery,
    logger,
    client: createHarness(api),
    advance: (ms) => {
      clock += ms;
    }
  };
}

async function registerViaApi(ctx, overrides = {}) {
  const data = validRegistration(overrides);
  const start = await ctx.client.request({ path: "/api/auth/register/start", body: data });
  assert.equal(start.status, 201, JSON.stringify(start.body));
  const verify = await ctx.client.request({
    path: "/api/auth/register/verify",
    body: { challengeId: start.body.challengeId, code: start.body.devCode }
  });
  assert.equal(verify.status, 200, JSON.stringify(verify.body));
  return {
    data,
    start,
    verify,
    cookie: cookieFrom(verify.headers),
    user: verify.body.user
  };
}

/* ------------------------------------------------------------ регистрация */

test("полный цикл регистрации: start → verify → /me → logout", async () => {
  const ctx = setup();
  const data = validRegistration();

  const start = await ctx.client.request({ path: "/api/auth/register/start", body: data });
  assert.equal(start.status, 201);
  assert.equal(start.body.ok, true);
  assert.equal(start.body.pending, true);
  assert.match(start.body.challengeId, /^[A-Za-z0-9_-]{22,}$/);
  assert.equal(start.body.method, "email");
  assert.match(start.body.maskedTarget, /^s\*\*\*@mail\.ru$/);
  assert.equal(start.body.expiresIn, 300);
  assert.equal(start.body.resendIn, 60);
  assert.match(start.body.devCode, /^\d{6}$/);
  assert.ok(!start.headers["Set-Cookie"], "до подтверждения кода сессия не выдаётся");

  const wrong = await ctx.client.request({
    path: "/api/auth/register/verify",
    body: { challengeId: start.body.challengeId, code: "000000" }
  });
  assert.equal(wrong.status, 401);
  assert.equal(wrong.body.code, "OTP_INVALID");
  assert.equal(wrong.body.attemptsLeft, 2);

  const verify = await ctx.client.request({
    path: "/api/auth/register/verify",
    body: { challengeId: start.body.challengeId, code: start.body.devCode }
  });
  assert.equal(verify.status, 200);
  const user = verify.body.user;
  assert.equal(user.email, data.email);
  assert.equal(user.firstName, data.first_name);
  assert.equal(user.phone, "");
  assert.deepEqual(user.verified, { email: true, phone: false });

  const cookie = cookieFrom(verify.headers);
  assert.match(cookie, /^academy_session=/);
  assert.match(verify.headers["Set-Cookie"], /HttpOnly/);
  assert.match(verify.headers["Set-Cookie"], /SameSite=Lax/);
  assert.match(verify.headers["Set-Cookie"], /Path=\//);
  assert.doesNotMatch(verify.headers["Set-Cookie"], /Secure/);

  const me = await ctx.client.request({ method: "GET", path: "/api/auth/me", headers: { cookie } });
  assert.equal(me.status, 200);
  assert.equal(me.body.user.id, user.id);

  const anon = await ctx.client.request({ method: "GET", path: "/api/auth/me" });
  assert.equal(anon.body.user, null);

  const logout = await ctx.client.request({
    path: "/api/auth/logout",
    body: {},
    headers: { cookie }
  });
  assert.equal(logout.status, 200);
  const afterLogout = await ctx.client.request({
    method: "GET",
    path: "/api/auth/me",
    headers: { cookie }
  });
  assert.equal(afterLogout.body.user, null);
});

test("регистрация: дубль почты → 409 EMAIL_TAKEN", async () => {
  const ctx = setup();
  const { data } = await registerViaApi(ctx);

  const start = await ctx.client.request({
    path: "/api/auth/register/start",
    body: validRegistration({ email: data.email })
  });
  assert.equal(start.status, 409);
  assert.equal(start.body.code, "EMAIL_TAKEN");
});

test("регистрация: повторный start по той же почте заменяет pending-заявку", async () => {
  const ctx = setup();
  const data = validRegistration();

  const first = await ctx.client.request({ path: "/api/auth/register/start", body: data });
  const second = await ctx.client.request({ path: "/api/auth/register/start", body: data });
  assert.equal(second.status, 201);
  assert.notEqual(second.body.challengeId, first.body.challengeId);

  await assert.doesNotReject(async () => {
    const stale = await ctx.client.request({
      path: "/api/auth/register/verify",
      body: { challengeId: first.body.challengeId, code: first.body.devCode }
    });
    assert.equal(stale.status, 410);
    assert.equal(stale.body.code, "OTP_EXPIRED");
  });

  const verify = await ctx.client.request({
    path: "/api/auth/register/verify",
    body: { challengeId: second.body.challengeId, code: second.body.devCode }
  });
  assert.equal(verify.status, 200);
  assert.equal(verify.body.user.email, data.email);
});

test("регистрация: просроченный код → 410 OTP_EXPIRED", async () => {
  const ctx = setup({ ttlSeconds: 60 });
  const data = validRegistration();
  const start = await ctx.client.request({ path: "/api/auth/register/start", body: data });
  ctx.advance(61_000);

  const verify = await ctx.client.request({
    path: "/api/auth/register/verify",
    body: { challengeId: start.body.challengeId, code: start.body.devCode }
  });
  assert.equal(verify.status, 410);
  assert.equal(verify.body.code, "OTP_EXPIRED");
});

test("регистрация: лимит попыток → OTP_ATTEMPTS, код больше не работает", async () => {
  const ctx = setup({ maxAttempts: 3 });
  const data = validRegistration();
  const start = await ctx.client.request({ path: "/api/auth/register/start", body: data });
  const challengeId = start.body.challengeId;

  for (const left of [2, 1]) {
    const wrong = await ctx.client.request({
      path: "/api/auth/register/verify",
      body: { challengeId, code: "000000" }
    });
    assert.equal(wrong.status, 401);
    assert.equal(wrong.body.code, "OTP_INVALID");
    assert.equal(wrong.body.attemptsLeft, left);
  }

  const blocked = await ctx.client.request({
    path: "/api/auth/register/verify",
    body: { challengeId, code: "000000" }
  });
  assert.equal(blocked.status, 401);
  assert.equal(blocked.body.code, "OTP_ATTEMPTS");
  assert.equal(blocked.body.attemptsLeft, 0);

  const correctButDead = await ctx.client.request({
    path: "/api/auth/register/verify",
    body: { challengeId, code: start.body.devCode }
  });
  assert.equal(correctButDead.status, 410);
  assert.equal(correctButDead.body.code, "OTP_EXPIRED");
});

test("регистрация: resend с cooldown и инвалидацией прежнего кода", async () => {
  const ctx = setup();
  const data = validRegistration();
  const start = await ctx.client.request({ path: "/api/auth/register/start", body: data });

  const early = await ctx.client.request({
    path: "/api/auth/register/resend",
    body: { challengeId: start.body.challengeId }
  });
  assert.equal(early.status, 429);
  assert.equal(early.body.code, "RESEND_COOLDOWN");
  assert.ok(Number(early.headers["Retry-After"]) >= 1);

  ctx.advance(61_000);
  const resend = await ctx.client.request({
    path: "/api/auth/register/resend",
    body: { challengeId: start.body.challengeId }
  });
  assert.equal(resend.status, 200);
  assert.equal(resend.body.ok, true);
  assert.match(resend.body.devCode, /^\d{6}$/);
  assert.equal(resend.body.expiresIn, 300);

  const oldCode = await ctx.client.request({
    path: "/api/auth/register/verify",
    body: { challengeId: start.body.challengeId, code: start.body.devCode }
  });
  assert.equal(oldCode.status, 401);
  assert.equal(oldCode.body.code, "OTP_INVALID");

  const verify = await ctx.client.request({
    path: "/api/auth/register/verify",
    body: { challengeId: start.body.challengeId, code: resend.body.devCode }
  });
  assert.equal(verify.status, 200);
  assert.equal(verify.body.user.email, data.email);
});

/* ---------------------------------------------------------------- вход */

test("вход с 2FA: пароль → челлендж без сессии → verify → сессия", async () => {
  const ctx = setup();
  const { data, user } = await registerViaApi(ctx);

  const login = await ctx.client.request({
    path: "/api/auth/login",
    body: { email: data.email, password: data.password, remember: true }
  });
  assert.equal(login.status, 200);
  assert.equal(login.body.pending, true);
  assert.equal(login.body.method, "email");
  assert.deepEqual(login.body.availableMethods, ["email"]);
  assert.match(login.body.maskedTarget, /^s\*\*\*@mail\.ru$/);
  assert.ok(!login.headers["Set-Cookie"], "сессия не выдаётся до проверки кода");

  const verify = await ctx.client.request({
    path: "/api/auth/login/verify",
    body: { challengeId: login.body.challengeId, code: login.body.devCode }
  });
  assert.equal(verify.status, 200);
  assert.equal(verify.body.user.id, user.id);
  assert.match(verify.headers["Set-Cookie"], /Max-Age=/);

  const cookie = cookieFrom(verify.headers);
  const me = await ctx.client.request({ method: "GET", path: "/api/auth/me", headers: { cookie } });
  assert.equal(me.body.user.id, user.id);
});

test("вход: неверный пароль и несуществующая почта — одинаковый ответ", async () => {
  const ctx = setup();
  const { data } = await registerViaApi(ctx);

  const wrongPassword = await ctx.client.request({
    path: "/api/auth/login",
    body: { email: data.email, password: "Wrong-Passw0rd-1" }
  });
  const unknownEmail = await ctx.client.request({
    path: "/api/auth/login",
    body: { email: `unknown-${crypto.randomBytes(4).toString("hex")}@mail.ru`, password: "Wrong-Passw0rd-1" }
  });

  assert.equal(wrongPassword.status, 401);
  assert.equal(unknownEmail.status, 401);
  assert.deepEqual(wrongPassword.body, unknownEmail.body);
  assert.equal(wrongPassword.body.code, "INVALID_CREDENTIALS");
});

test("вход: смена канала только на подтверждённый", async () => {
  const ctx = setup();
  const password = "Passw0rd-26";
  const email = `phone-${crypto.randomBytes(4).toString("hex")}@mail.ru`;
  const phone = "+7 (900) 123-45-67";
  await vault.registerUser({
    firstName: "Иван",
    lastName: "Петров",
    email,
    phone,
    organization: "МГТУ",
    status: "student",
    password,
    verified: { email: true, phone: true }
  });

  const login = await ctx.client.request({
    path: "/api/auth/login",
    body: { email, password, channel: "phone" }
  });
  assert.equal(login.status, 200);
  assert.equal(login.body.method, "phone");
  assert.deepEqual(login.body.availableMethods, ["email", "phone"]);
  assert.equal(login.body.maskedTarget, "+7 *** ***-45-67");

  ctx.advance(61_000);
  const resend = await ctx.client.request({
    path: "/api/auth/login/resend",
    body: { challengeId: login.body.challengeId, channel: "email" }
  });
  assert.equal(resend.status, 200);
  assert.equal(resend.body.method, "email");
  assert.match(resend.body.maskedTarget, /^p\*\*\*@mail\.ru$/);

  const verify = await ctx.client.request({
    path: "/api/auth/login/verify",
    body: { challengeId: login.body.challengeId, code: resend.body.devCode }
  });
  assert.equal(verify.status, 200);
  assert.equal(verify.body.user.email, email);
  assert.deepEqual(verify.body.user.verified, { email: true, phone: true });
});

test("вход: канал phone для аккаунта без подтверждённого телефона откатывается на почту", async () => {
  const ctx = setup();
  const { data } = await registerViaApi(ctx);

  const login = await ctx.client.request({
    path: "/api/auth/login",
    body: { email: data.email, password: data.password, channel: "phone" }
  });
  assert.equal(login.status, 200);
  assert.equal(login.body.method, "email");
  assert.deepEqual(login.body.availableMethods, ["email"]);
});

/* ------------------------------------------------ восстановление пароля */

test("recover: код → новый пароль, старые сессии уничтожены, старый пароль не работает", async () => {
  const ctx = setup();
  const { data, cookie } = await registerViaApi(ctx);

  const meBefore = await ctx.client.request({
    method: "GET",
    path: "/api/auth/me",
    headers: { cookie }
  });
  assert.ok(meBefore.body.user);

  const start = await ctx.client.request({
    path: "/api/auth/recover/start",
    body: { email: data.email, channel: "email" }
  });
  assert.equal(start.status, 200);
  assert.equal(start.body.pending, true);
  assert.equal(start.body.method, "email");
  assert.match(start.body.maskedTarget, /^s\*\*\*@mail\.ru$/);

  const weak = await ctx.client.request({
    path: "/api/auth/recover/verify",
    body: { challengeId: start.body.challengeId, code: start.body.devCode, password: "short" }
  });
  assert.equal(weak.status, 422);
  assert.equal(weak.body.details[0].field, "password");

  const verify = await ctx.client.request({
    path: "/api/auth/recover/verify",
    body: { challengeId: start.body.challengeId, code: start.body.devCode, password: "New-Passw0rd-26" }
  });
  assert.equal(verify.status, 200);
  assert.deepEqual(verify.body, { ok: true });

  /* Старая cookie больше не действует: сессии аккаунта уничтожены. */
  const meAfter = await ctx.client.request({
    method: "GET",
    path: "/api/auth/me",
    headers: { cookie }
  });
  assert.equal(meAfter.body.user, null);

  const oldPassword = await ctx.client.request({
    path: "/api/auth/login",
    body: { email: data.email, password: data.password }
  });
  assert.equal(oldPassword.status, 401);

  const newPassword = await ctx.client.request({
    path: "/api/auth/login",
    body: { email: data.email, password: "New-Passw0rd-26" }
  });
  assert.equal(newPassword.status, 200);
});

test("recover: неизвестная почта → тот же ответ, код не отправляется, verify всегда неверный", async () => {
  const ctx = setup();
  const unknownEmail = `ghost-${crypto.randomBytes(4).toString("hex")}@mail.ru`;

  const start = await ctx.client.request({
    path: "/api/auth/recover/start",
    body: { email: unknownEmail, channel: "email" }
  });
  assert.equal(start.status, 200);
  assert.equal(start.body.pending, true);
  /* Маска строится из введённого адреса и не выдаёт существование аккаунта. */
  const [unknownLocal, unknownDomain] = unknownEmail.split("@");
  assert.equal(start.body.maskedTarget, `${unknownLocal.slice(0, 1)}***@${unknownDomain}`);
  assert.equal(start.body.method, "email");
  assert.match(start.body.challengeId, /^[A-Za-z0-9_-]{22,}$/);

  /* Никакой доставки: код никуда не уходит. */
  await new Promise((resolve) => setTimeout(resolve, 20));
  assert.equal(ctx.delivery.sent.length, 0);

  const verify = await ctx.client.request({
    path: "/api/auth/recover/verify",
    body: { challengeId: start.body.challengeId, code: start.body.devCode, password: "New-Passw0rd-26" }
  });
  assert.equal(verify.status, 401);
  assert.equal(verify.body.code, "OTP_INVALID");

  const random = await ctx.client.request({
    path: "/api/auth/recover/verify",
    body: { challengeId: start.body.challengeId, code: "123456", password: "New-Passw0rd-26" }
  });
  assert.equal(random.status, 401);
});

test("recover/start: одинаковый набор полей для существующей и несуществующей почты", async () => {
  const ctx = setup();
  const { data } = await registerViaApi(ctx);

  const known = await ctx.client.request({
    path: "/api/auth/recover/start",
    body: { email: data.email, channel: "email" }
  });
  const unknown = await ctx.client.request({
    path: "/api/auth/recover/start",
    body: { email: `ghost-${crypto.randomBytes(4).toString("hex")}@mail.ru`, channel: "email" }
  });

  assert.equal(known.status, 200);
  assert.equal(unknown.status, 200);
  assert.deepEqual(Object.keys(known.body).sort(), Object.keys(unknown.body).sort());
  assert.equal(known.body.method, unknown.body.method);
  assert.equal(known.body.expiresIn, unknown.body.expiresIn);
  assert.equal(known.body.resendIn, unknown.body.resendIn);
  /* Маска у обоих ответов строится из введённого адреса: узнать о существовании
     аккаунта по ответу нельзя, а лишних данных (например, телефона) в ней нет. */
  const knownDomain = data.email.split("@")[1];
  assert.equal(known.body.maskedTarget, `${data.email.slice(0, 1)}***@${knownDomain}`);
  assert.match(unknown.body.maskedTarget, /^.\*\*\*@mail\.ru$/);
  assert.notEqual(known.body.maskedTarget, "***");
  assert.notEqual(unknown.body.maskedTarget, "***");
});

test("челленджи разных сценариев не взаимозаменяемы", async () => {
  const ctx = setup();
  const data = validRegistration();

  /* Регистрационный челлендж нельзя обменять на вход или сброс пароля. */
  const registerStart = await ctx.client.request({
    path: "/api/auth/register/start",
    body: data
  });
  const asLogin = await ctx.client.request({
    path: "/api/auth/login/verify",
    body: { challengeId: registerStart.body.challengeId, code: registerStart.body.devCode }
  });
  assert.equal(asLogin.status, 410);
  assert.equal(asLogin.body.code, "OTP_EXPIRED");

  const asRecover = await ctx.client.request({
    path: "/api/auth/recover/verify",
    body: {
      challengeId: registerStart.body.challengeId,
      code: registerStart.body.devCode,
      password: "New-Passw0rd-26"
    }
  });
  assert.equal(asRecover.status, 410);

  /* Чужой сценарий не сжёг регистрационный челлендж. */
  const registerVerify = await ctx.client.request({
    path: "/api/auth/register/verify",
    body: { challengeId: registerStart.body.challengeId, code: registerStart.body.devCode }
  });
  assert.equal(registerVerify.status, 200);

  /* Вход-челлендж нельзя обменять на регистрацию. */
  const login = await ctx.client.request({
    path: "/api/auth/login",
    body: { email: data.email, password: data.password }
  });
  const asRegister = await ctx.client.request({
    path: "/api/auth/register/verify",
    body: { challengeId: login.body.challengeId, code: login.body.devCode }
  });
  assert.equal(asRegister.status, 410);
});

/* --------------------------------------------------- подтверждение телефона */

test("телефон: pending-номер не попадает в профиль до verify, после verify ставится verified.phone", async () => {
  const ctx = setup();
  const { cookie, data } = await registerViaApi(ctx);
  const phone = "+7 (900) 111-22-33";

  const before = await ctx.client.request({
    method: "GET",
    path: "/api/auth/me",
    headers: { cookie }
  });
  assert.deepEqual(before.body.user.verified, { email: true, phone: false });
  assert.equal(before.body.user.phone, "");

  const start = await ctx.client.request({
    path: "/api/auth/phone/start",
    body: { phone },
    headers: { cookie }
  });
  assert.equal(start.status, 200);
  assert.equal(start.body.pending, true);
  assert.equal(start.body.maskedTarget, "+7 *** ***-22-33");

  const pending = await ctx.client.request({
    method: "GET",
    path: "/api/auth/me",
    headers: { cookie }
  });
  assert.equal(pending.body.user.phone, "");
  assert.deepEqual(pending.body.user.verified, { email: true, phone: false });

  const verify = await ctx.client.request({
    path: "/api/auth/phone/verify",
    body: { challengeId: start.body.challengeId, code: start.body.devCode },
    headers: { cookie }
  });
  assert.equal(verify.status, 200);
  assert.equal(verify.body.user.phone, phone);
  assert.deepEqual(verify.body.user.verified, { email: true, phone: true });

  const after = await ctx.client.request({
    method: "GET",
    path: "/api/auth/me",
    headers: { cookie }
  });
  assert.equal(after.body.user.phone, phone);
  assert.equal(after.body.user.verified.phone, true);
  assert.ok(data);
});

test("телефон: ручки требуют сессию", async () => {
  const ctx = setup();

  const start = await ctx.client.request({
    path: "/api/auth/phone/start",
    body: { phone: "+7 (900) 111-22-33" }
  });
  assert.equal(start.status, 401);
  assert.equal(start.body.code, "UNAUTHORIZED");

  const verify = await ctx.client.request({
    path: "/api/auth/phone/verify",
    body: { challengeId: "x", code: "000000" }
  });
  assert.equal(verify.status, 401);
  assert.equal(verify.body.code, "UNAUTHORIZED");
});

test("телефон: чужой челлендж подтвердить нельзя (привязка к userId)", async () => {
  const ctx = setup();
  const first = await registerViaApi(ctx, { email: `owner-${crypto.randomBytes(4).toString("hex")}@mail.ru` });
  const second = await registerViaApi(ctx, { email: `intruder-${crypto.randomBytes(4).toString("hex")}@mail.ru` });

  const start = await ctx.client.request({
    path: "/api/auth/phone/start",
    body: { phone: "+7 (900) 555-66-77" },
    headers: { cookie: first.cookie }
  });
  assert.equal(start.status, 200);

  const stolen = await ctx.client.request({
    path: "/api/auth/phone/verify",
    body: { challengeId: start.body.challengeId, code: start.body.devCode },
    headers: { cookie: second.cookie }
  });
  assert.equal(stolen.status, 401);
  assert.equal(stolen.body.code, "OTP_INVALID");

  const own = await ctx.client.request({
    path: "/api/auth/phone/verify",
    body: { challengeId: start.body.challengeId, code: start.body.devCode },
    headers: { cookie: first.cookie }
  });
  assert.equal(own.status, 200);
  assert.equal(own.body.user.phone, "+7 (900) 555-66-77");
});

test("телефон: неверный номер → 422", async () => {
  const ctx = setup();
  const { cookie } = await registerViaApi(ctx);
  const start = await ctx.client.request({
    path: "/api/auth/phone/start",
    body: { phone: "123" },
    headers: { cookie }
  });
  assert.equal(start.status, 422);
  assert.equal(start.body.details[0].field, "phone");
});

/* ---------------------------------------------------- каналы регистрации */

test("регистрация: канал phone без телефона → 422", async () => {
  const ctx = setup();
  const start = await ctx.client.request({
    path: "/api/auth/register/start",
    body: validRegistration({ channel: "phone", phone: "" })
  });
  assert.equal(start.status, 422);
  const fields = start.body.details.map((item) => item.field);
  assert.ok(fields.includes("phone"));
});

test("регистрация: канал phone при ненастроенном голосе → 503 CHANNEL_UNAVAILABLE", async () => {
  const ctx = setup({ deliveryOptions: { voiceConfigured: false } });
  const start = await ctx.client.request({
    path: "/api/auth/register/start",
    body: validRegistration({ channel: "phone", phone: "+7 (900) 123-45-67" })
  });
  assert.equal(start.status, 503);
  assert.equal(start.body.code, "CHANNEL_UNAVAILABLE");
});

test("регистрация по звонку: start и verify с каналом phone", async () => {
  const ctx = setup();
  const data = validRegistration({ channel: "phone", phone: "+7 (900) 123-45-67" });

  const start = await ctx.client.request({ path: "/api/auth/register/start", body: data });
  assert.equal(start.status, 201);
  assert.equal(start.body.method, "phone");
  assert.equal(start.body.maskedTarget, "+7 *** ***-45-67");

  const verify = await ctx.client.request({
    path: "/api/auth/register/verify",
    body: { challengeId: start.body.challengeId, code: start.body.devCode }
  });
  assert.equal(verify.status, 200);
  assert.deepEqual(verify.body.user.verified, { email: false, phone: true });
  assert.equal(verify.body.user.phone, "+7 (900) 123-45-67");
});

/* --------------------------------------------------------------- лимиты */

test("rate limit: регистрация — 11-я попытка с одного IP → 429 с Retry-After", async () => {
  const ctx = setup();
  let last;
  for (let index = 0; index < 11; index += 1) {
    last = await ctx.client.request({
      path: "/api/auth/register/start",
      body: validRegistration()
    });
  }
  assert.equal(last.status, 429);
  assert.equal(last.body.code, "RATE_LIMITED");
  assert.ok(Number(last.headers["Retry-After"]) >= 1);
});

test("rate limit: вход — 11-я попытка с одного IP → 429", async () => {
  const ctx = setup();
  let last;
  for (let index = 0; index < 11; index += 1) {
    last = await ctx.client.request({
      path: "/api/auth/login",
      body: { email: `rate-${index}-${crypto.randomBytes(3).toString("hex")}@mail.ru`, password: "Wrong-Passw0rd-1" }
    });
  }
  assert.equal(last.status, 429);
  assert.equal(last.body.code, "RATE_LIMITED");
});

/* ------------------------------------------------------------- безопасность */

test("same-origin, Content-Type, размер тела, 404 и 405", async () => {
  const ctx = setup();

  const foreignOrigin = await ctx.client.request({
    path: "/api/auth/register/start",
    body: validRegistration(),
    headers: { origin: "https://evil.example" }
  });
  assert.equal(foreignOrigin.status, 403);
  assert.equal(foreignOrigin.body.code, "BAD_ORIGIN");

  const notJson = await ctx.client.request({
    path: "/api/auth/register/start",
    body: validRegistration(),
    headers: { "content-type": "text/plain" }
  });
  assert.equal(notJson.status, 415);

  const tooLarge = await ctx.client.request({
    path: "/api/auth/register/start",
    body: JSON.stringify({ pad: "x".repeat(20_000) })
  });
  assert.equal(tooLarge.status, 413);

  const unknown = await ctx.client.request({ path: "/api/auth/unknown", body: {} });
  assert.equal(unknown.status, 404);
  assert.equal(unknown.body.code, "NOT_FOUND");

  const wrongMethod = await ctx.client.request({
    method: "GET",
    path: "/api/auth/login"
  });
  assert.equal(wrongMethod.status, 405);
  assert.match(wrongMethod.headers.Allow, /POST/);
});

test("карьерный радар: PUT/DELETE по сессии, без сессии — 401", async () => {
  const ctx = setup();
  const { cookie } = await registerViaApi(ctx);

  const answers = Object.fromEntries(
    Array.from({ length: 12 }, (_, index) => [`q${index + 1}`, index % 4])
  );
  const payload = { roleId: "soc", answers };

  const anonymous = await ctx.client.request({
    method: "PUT",
    path: "/api/auth/career",
    body: payload
  });
  assert.equal(anonymous.status, 401);

  const saved = await ctx.client.request({
    method: "PUT",
    path: "/api/auth/career",
    body: payload,
    headers: { cookie }
  });
  assert.equal(saved.status, 200);
  assert.equal(saved.body.career.roleId, "soc");

  const me = await ctx.client.request({
    method: "GET",
    path: "/api/auth/me",
    headers: { cookie }
  });
  assert.equal(me.body.user.career.roleId, "soc");

  const removed = await ctx.client.request({
    method: "DELETE",
    path: "/api/auth/career",
    headers: { cookie }
  });
  assert.equal(removed.status, 200);
});

/* ------------------------------------------------ production и логи/ПДн */

test("production: devCode не отдаётся, cookie Secure, вход работает по коду из письма", async () => {
  await withEnv({ NODE_ENV: "production", OTP_DEV_ECHO: "1" }, async () => {
    const ctx = setup();
    const data = validRegistration();

    const start = await ctx.client.request({ path: "/api/auth/register/start", body: data });
    assert.equal(start.status, 201);
    assert.equal(start.body.devCode, undefined, "в production devCode запрещён");
    /* Код существует внутри — его прислали на почту. */
    assert.match(ctx.delivery.sent[0].code, /^\d{6}$/);

    const verify = await ctx.client.request({
      path: "/api/auth/register/verify",
      body: { challengeId: start.body.challengeId, code: ctx.delivery.sent[0].code }
    });
    assert.equal(verify.status, 200);
    assert.match(verify.headers["Set-Cookie"], /Secure/);
    assert.match(verify.headers["Set-Cookie"], /HttpOnly/);
  });
});

test("логи не содержат почту, телефон, пароль и код", async () => {
  const ctx = setup();
  const phone = "+7 (900) 321-45-67";
  const { data, cookie } = await registerViaApi(ctx);
  const start = await ctx.client.request({
    path: "/api/auth/phone/start",
    body: { phone },
    headers: { cookie }
  });
  assert.equal(start.status, 200);

  const login = await ctx.client.request({
    path: "/api/auth/login",
    body: { email: data.email, password: data.password }
  });
  assert.equal(login.status, 200);

  const logs = ctx.logger.lines.join("\n");
  assert.ok(logs.length > 0, "сервис должен что-то логировать");
  for (const secret of [
    data.email,
    data.password,
    phone,
    start.body.devCode,
    login.body.devCode,
    ctx.delivery.sent[0].code
  ]) {
    assert.ok(!logs.includes(secret), `в логах найден секрет: ${secret}`);
  }
});
