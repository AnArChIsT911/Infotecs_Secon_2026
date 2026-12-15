/* ============================================================================
   Тесты авторизации с единственным вторым фактором — приложением-аутентификатором
   (TOTP): регистрация, вход, первичное подключение у старых аккаунтов,
   резервные коды, восстановление пароля, перевыпуск кодов.
   ========================================================================== */

import test, { after } from "node:test";
import assert from "node:assert/strict";
import crypto from "node:crypto";

import {
  cleanup,
  cookieFrom,
  createFakeLogger,
  createHarness,
  loadApi,
  loadVault,
  validRegistration,
  withEnv,
} from "./helpers.mjs";
import * as totp from "../../lib/totp.mjs";

const apiModule = await loadApi();
const vault = await loadVault();

const BASE_TIME = Date.UTC(2026, 0, 1, 12, 0, 0);

after(cleanup);

function setup() {
  let clock = BASE_TIME;
  const now = () => clock;
  const logger = createFakeLogger();
  const api = apiModule.createAuthApi({ logger, now });
  return {
    client: createHarness(api),
    logger,
    now: () => clock,
    advance: (ms) => {
      clock += ms;
    },
  };
}

async function registerTotp(ctx, overrides = {}) {
  const data = validRegistration(overrides);
  const start = await ctx.client.request({ path: "/api/auth/register/start", body: data });
  assert.equal(start.status, 201, JSON.stringify(start.body));
  assert.equal(start.body.pending, true);
  assert.equal(start.body.mode, "enroll");
  const secret = start.body.totp.secretRaw;
  assert.match(secret, /^[A-Z2-7]{20,}$/);
  const otpauth = new URL(start.body.totp.otpauthUrl);
  assert.equal(otpauth.protocol, "otpauth:");
  assert.equal(otpauth.host, "totp");
  assert.equal(otpauth.searchParams.get("secret"), secret, "QR должен содержать секрет");
  assert.equal(otpauth.searchParams.get("issuer"), totp.ISSUER);
  assert.ok(
    decodeURIComponent(otpauth.pathname).includes(start.body.totp.account),
    "метка должна содержать аккаунт"
  );

  const code = totp.totp(secret, { now: ctx.now() });
  const verify = await ctx.client.request({
    path: "/api/auth/register/verify",
    body: { challengeId: start.body.challengeId, code },
  });
  assert.equal(verify.status, 200, JSON.stringify(verify.body));
  return { data, secret, start, verify, cookie: cookieFrom(verify.headers) };
}

async function startLogin(ctx, account) {
  const login = await ctx.client.request({
    path: "/api/auth/login",
    body: { email: account.data.email, password: account.data.password },
  });
  assert.equal(login.status, 200, JSON.stringify(login.body));
  assert.equal(login.body.pending, true);
  return login;
}

test("TOTP: стандартные тест-векторы RFC 6238 (SHA-1)", () => {
  const secret = "GEZDGNBVGY3TQOJQGEZDGNBVGY3TQOJQ";
  const vectors = [
    [59, "287082"],
    [1111111109, "081804"],
    [1111111111, "050471"],
    [1234567890, "005924"],
  ];
  for (const [seconds, expected] of vectors) {
    assert.equal(totp.totp(secret, { now: seconds * 1000 }), expected, `код на ${seconds}`);
  }
});

test("регистрация: секрет приложения, первый код и резервные коды", async () => {
  const ctx = setup();
  const data = validRegistration();
  const start = await ctx.client.request({ path: "/api/auth/register/start", body: data });
  assert.equal(start.status, 201, JSON.stringify(start.body));
  assert.equal(start.body.mode, "enroll");
  const secret = start.body.totp.secretRaw;

  const wrong = await ctx.client.request({
    path: "/api/auth/register/verify",
    body: { challengeId: start.body.challengeId, code: "000000" },
  });
  assert.equal(wrong.status, 401);
  assert.equal(wrong.body.code, "OTP_INVALID");
  assert.equal(wrong.body.attemptsLeft, 4);

  const code = totp.totp(secret, { now: ctx.now() });
  const verify = await ctx.client.request({
    path: "/api/auth/register/verify",
    body: { challengeId: start.body.challengeId, code },
  });
  assert.equal(verify.status, 200, JSON.stringify(verify.body));
  assert.equal(verify.body.user.email, data.email);
  assert.equal(verify.body.user.totpEnabled, true);
  assert.equal(verify.body.recoveryCodes.length, totp.RECOVERY_CODE_COUNT);

  const cookie = cookieFrom(verify.headers);
  const me = await ctx.client.request({ method: "GET", path: "/api/auth/me", headers: { cookie } });
  assert.equal(me.status, 200);
  assert.equal(me.body.user.totpEnabled, true);
  assert.equal(me.body.user.recoveryCodesLeft, totp.RECOVERY_CODE_COUNT);
  assert.ok(!JSON.stringify(me.body).includes(secret), "секрет не должен утекать в профиль");
});

test("вход: пароль → код приложения; резервный код одноразовый", async () => {
  const ctx = setup();
  const account = await registerTotp(ctx);

  const login = await startLogin(ctx, account);
  assert.equal(login.body.mode, "verify");
  assert.equal(login.body.recoveryAllowed, true);

  const code = totp.totp(account.secret, { now: ctx.now() });
  const verified = await ctx.client.request({
    path: "/api/auth/login/verify",
    body: { challengeId: login.body.challengeId, code },
  });
  assert.equal(verified.status, 200, JSON.stringify(verified.body));
  assert.equal(verified.body.user.email, account.data.email);
  assert.equal(verified.body.method, "totp");

  /* Повторное использование того же шага при новом входе запрещено. */
  const login2 = await startLogin(ctx, account);
  const reused = await ctx.client.request({
    path: "/api/auth/login/verify",
    body: { challengeId: login2.body.challengeId, code },
  });
  assert.equal(reused.status, 401);

  /* Резервный код работает один раз. */
  const recoveryCode = account.verify.body.recoveryCodes[0];
  const login3 = await startLogin(ctx, account);
  const recoveryLogin = await ctx.client.request({
    path: "/api/auth/login/verify",
    body: { challengeId: login3.body.challengeId, code: recoveryCode },
  });
  assert.equal(recoveryLogin.status, 200, JSON.stringify(recoveryLogin.body));
  assert.equal(recoveryLogin.body.method, "recovery");
  assert.equal(recoveryLogin.body.recoveryCodesLeft, totp.RECOVERY_CODE_COUNT - 1);

  const login4 = await startLogin(ctx, account);
  const reusedRecovery = await ctx.client.request({
    path: "/api/auth/login/verify",
    body: { challengeId: login4.body.challengeId, code: recoveryCode },
  });
  assert.equal(reusedRecovery.status, 401);
});

test("старый аккаунт без TOTP: при входе подключает приложение и входит", async () => {
  const ctx = setup();
  const email = `legacy-${crypto.randomBytes(5).toString("hex")}@mail.ru`;
  await vault.registerUser({
    firstName: "Старый",
    lastName: "Аккаунт",
    email,
    phone: "",
    organization: "Старый вуз",
    status: "student",
    password: "Legacy-Pass-26",
    news: false,
  });

  const login = await ctx.client.request({
    path: "/api/auth/login",
    body: { email, password: "Legacy-Pass-26" },
  });
  assert.equal(login.status, 200, JSON.stringify(login.body));
  assert.equal(login.body.mode, "enroll");
  const secret = login.body.totp.secretRaw;

  const code = totp.totp(secret, { now: ctx.now() });
  const verify = await ctx.client.request({
    path: "/api/auth/login/verify",
    body: { challengeId: login.body.challengeId, code },
  });
  assert.equal(verify.status, 200, JSON.stringify(verify.body));
  assert.equal(verify.body.user.email, email);
  assert.equal(verify.body.user.totpEnabled, true);
  assert.equal(verify.body.recoveryCodes.length, totp.RECOVERY_CODE_COUNT);

  /* Следующий вход уже требует код, секрет повторно не выдаётся. */
  const login2 = await ctx.client.request({
    path: "/api/auth/login",
    body: { email, password: "Legacy-Pass-26" },
  });
  assert.equal(login2.body.mode, "verify");
  assert.ok(!login2.body.totp);
});

test("истечение времени подключения при регистрации", async () => {
  const ctx = setup();
  const data = validRegistration();
  const start = await ctx.client.request({ path: "/api/auth/register/start", body: data });
  const secret = start.body.totp.secretRaw;
  ctx.advance(16 * 60 * 1000);
  const verify = await ctx.client.request({
    path: "/api/auth/register/verify",
    body: { challengeId: start.body.challengeId, code: totp.totp(secret, { now: ctx.now() }) },
  });
  assert.equal(verify.status, 410);
  assert.equal(verify.body.code, "OTP_EXPIRED");
});

test("восстановление пароля: код приложения + новый пароль", async () => {
  const ctx = setup();
  const account = await registerTotp(ctx);

  const wrong = await ctx.client.request({
    path: "/api/auth/recover/verify",
    body: { email: account.data.email, code: "000000", password: "New-Passw0rd-26" },
  });
  assert.equal(wrong.status, 401);

  const code = totp.totp(account.secret, { now: ctx.now() });
  const changed = await ctx.client.request({
    path: "/api/auth/recover/verify",
    body: { email: account.data.email, code, password: "New-Passw0rd-26" },
  });
  assert.equal(changed.status, 200, JSON.stringify(changed.body));

  /* Старый пароль больше не подходит, новый — подходит. */
  const oldLogin = await ctx.client.request({
    path: "/api/auth/login",
    body: { email: account.data.email, password: account.data.password },
  });
  assert.equal(oldLogin.status, 401);

  const newLogin = await ctx.client.request({
    path: "/api/auth/login",
    body: { email: account.data.email, password: "New-Passw0rd-26" },
  });
  assert.equal(newLogin.status, 200);
  assert.equal(newLogin.body.mode, "verify");

  /* Неизвестная почта: тот же ответ, без раскрытия аккаунта. */
  const unknown = await ctx.client.request({
    path: "/api/auth/recover/verify",
    body: { email: `ghost-${crypto.randomBytes(4).toString("hex")}@mail.ru`, code: "123456", password: "New-Passw0rd-26" },
  });
  assert.equal(unknown.status, 401);
  assert.equal(unknown.body.code, "OTP_INVALID");
});

test("перевыпуск резервных кодов: старые перестают работать", async () => {
  const ctx = setup();
  const account = await registerTotp(ctx);
  const oldCodes = account.verify.body.recoveryCodes;

  ctx.advance(30_000);
  const code = totp.totp(account.secret, { now: ctx.now() });
  const rotated = await ctx.client.request({
    path: "/api/auth/totp/recovery",
    headers: { cookie: account.cookie },
    body: { password: account.data.password, code },
  });
  assert.equal(rotated.status, 200, JSON.stringify(rotated.body));
  assert.equal(rotated.body.recoveryCodes.length, totp.RECOVERY_CODE_COUNT);
  assert.notDeepEqual(rotated.body.recoveryCodes, oldCodes);

  /* Старый резервный код больше не принимается. */
  const login = await startLogin(ctx, account);
  const oldRecovery = await ctx.client.request({
    path: "/api/auth/login/verify",
    body: { challengeId: login.body.challengeId, code: oldCodes[0] },
  });
  assert.equal(oldRecovery.status, 401);

  /* Новый резервный код работает. */
  const login2 = await startLogin(ctx, account);
  const newRecovery = await ctx.client.request({
    path: "/api/auth/login/verify",
    body: { challengeId: login2.body.challengeId, code: rotated.body.recoveryCodes[0] },
  });
  assert.equal(newRecovery.status, 200, JSON.stringify(newRecovery.body));
  assert.equal(newRecovery.body.method, "recovery");
});

test("без сессии кабинетные ручки недоступны", async () => {
  const ctx = setup();
  const response = await ctx.client.request({
    path: "/api/auth/totp/recovery",
    body: { password: "x", code: "123456" },
  });
  assert.equal(response.status, 401);
});

test("регистрация: нестроковые program и program_role отклоняются", async () => {
  const ctx = setup();
  const response = await ctx.client.request({
    path: "/api/auth/register/start",
    body: validRegistration({ program: { title: "x" }, program_role: ["vipnet"] }),
  });
  assert.equal(response.status, 422, JSON.stringify(response.body));
  assert.equal(response.body.code, "VALIDATION_FAILED");
});

test("восстановление пароля: лимит на аккаунт не обходится сменой IP", async () => {
  const ctx = setup();
  const account = await registerTotp(ctx);

  for (let index = 0; index < 5; index += 1) {
    const response = await ctx.client.request({
      path: "/api/auth/recover/verify",
      ip: `10.10.0.${index + 1}`,
      body: {
        email: account.data.email,
        code: "000000",
        password: "New-Passw0rd-26",
      },
    });
    assert.equal(response.status, 401, JSON.stringify(response.body));
  }

  const blocked = await ctx.client.request({
    path: "/api/auth/recover/verify",
    ip: "10.10.0.99",
    body: {
      email: account.data.email,
      code: totp.totp(account.secret, { now: ctx.now() }),
      password: "New-Passw0rd-26",
    },
  });
  assert.equal(blocked.status, 429, JSON.stringify(blocked.body));
  assert.equal(blocked.body.code, "RATE_LIMITED");
});

test("cookie сессии: Secure за доверенным HTTPS-прокси", async () => {
  const ctx = setup();
  const data = validRegistration();

  await withEnv({ TRUST_PROXY: "1" }, async () => {
    const headers = { "x-forwarded-proto": "https" };
    const start = await ctx.client.request({
      path: "/api/auth/register/start",
      body: data,
      headers,
    });
    assert.equal(start.status, 201, JSON.stringify(start.body));

    const code = totp.totp(start.body.totp.secretRaw, { now: ctx.now() });
    const verify = await ctx.client.request({
      path: "/api/auth/register/verify",
      body: { challengeId: start.body.challengeId, code },
      headers,
    });
    assert.equal(verify.status, 200, JSON.stringify(verify.body));
    assert.match(String(verify.headers["Set-Cookie"] || ""), /;\s*Secure/i);
  });
});
