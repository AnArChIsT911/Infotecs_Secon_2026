import test, { after } from "node:test";
import assert from "node:assert/strict";

import {
  ADMIN_EMAIL,
  ADMIN_PASSWORD,
  api,
  cookieFrom,
  startServer,
} from "./helpers.mjs";
import * as totp from "../../lib/totp.mjs";

const server = await startServer();

/* Первый вход подключает приложение; дальнейшие входы — по резервным кодам. */
let adminSecret = "";
let recoveryCodes = [];
let recoveryIndex = 0;

async function loginAdmin() {
  if (!adminSecret) {
    const start = await api(server.base, "/api/admin/login", {
      method: "POST",
      body: { email: ADMIN_EMAIL, password: ADMIN_PASSWORD },
    });
    adminSecret = start.data.totp.secretRaw;
    const verify = await api(server.base, "/api/admin/login/verify", {
      method: "POST",
      body: { challengeId: start.data.challengeId, code: totp.totp(adminSecret, { now: Date.now() }) },
    });
    recoveryCodes = verify.data.recoveryCodes || [];
    return cookieFrom(verify.setCookie, "academy_admin");
  }
  const start = await api(server.base, "/api/admin/login", {
    method: "POST",
    body: { email: ADMIN_EMAIL, password: ADMIN_PASSWORD },
  });
  const verify = await api(server.base, "/api/admin/login/verify", {
    method: "POST",
    body: { challengeId: start.data.challengeId, code: recoveryCodes[recoveryIndex++] },
  });
  return cookieFrom(verify.setCookie, "academy_admin");
}

after(async () => {
  await server.stop();
});

const ADMIN_COOKIE = "academy_admin";

function assertAdminCookie(setCookie) {
  assert.ok(Array.isArray(setCookie) && setCookie.length > 0, "нет Set-Cookie");
  const line = setCookie.join("\n");
  assert.match(line, new RegExp(`${ADMIN_COOKIE}=`));
  assert.match(line, /HttpOnly/i);
  assert.match(line, /SameSite=Strict/i);
  assert.match(line, /Path=\//);
  assert.match(line, /Max-Age=\d+/);
  return cookieFrom(setCookie, ADMIN_COOKIE);
}

test("неверная пара email/пароль → 401 с общим текстом", async () => {
  const wrong = await api(server.base, "/api/admin/login", {
    method: "POST",
    body: { email: "wrong@example.org", password: "Whatever-12345" },
  });
  assert.equal(wrong.status, 401);
  assert.equal(wrong.data.ok, false);
  assert.equal(wrong.data.code, "INVALID_CREDENTIALS");
  assert.ok(!wrong.text.includes("wrong@example.org"), "ответ не должен повторять почту");
});

test("первый вход: подключение приложения и cookie с флагами", async () => {
  const login = await api(server.base, "/api/admin/login", {
    method: "POST",
    body: { email: ADMIN_EMAIL, password: ADMIN_PASSWORD },
  });
  assert.equal(login.status, 200, login.text);
  assert.equal(login.data.pending, true);
  assert.equal(login.data.mode, "enroll");
  assert.ok(login.data.challengeId && login.data.challengeId.length >= 16);
  assert.ok(login.data.totp && login.data.totp.secretRaw);
  assert.ok(login.data.expiresIn > 0);
  assert.equal(login.setCookie.length, 0, "сессия не выдаётся до кода");

  const me = await api(server.base, "/api/admin/me");
  assert.equal(me.status, 401);

  const invalid = await api(server.base, "/api/admin/login/verify", {
    method: "POST",
    body: { challengeId: login.data.challengeId, code: "000000" },
  });
  assert.equal([400, 401].includes(invalid.status), true, invalid.text);
  assert.equal(invalid.data.code, "OTP_INVALID");

  const code = totp.totp(login.data.totp.secretRaw, { now: Date.now() });
  const verify = await api(server.base, "/api/admin/login/verify", {
    method: "POST",
    body: { challengeId: login.data.challengeId, code },
  });
  assert.equal(verify.status, 200, verify.text);
  assert.equal(verify.data.admin.email, ADMIN_EMAIL);
  assert.equal(verify.data.admin.totpEnabled, true);
  assert.equal(verify.data.recoveryCodes.length, totp.RECOVERY_CODE_COUNT);
  assert.ok(!verify.text.includes("password"));

  const cookie = assertAdminCookie(verify.setCookie);
  adminSecret = login.data.totp.secretRaw;
  recoveryCodes = verify.data.recoveryCodes || [];
  const meWithSession = await api(server.base, "/api/admin/me", { cookie });
  assert.equal(meWithSession.status, 200);
  assert.equal(meWithSession.data.admin.email, ADMIN_EMAIL);
  assert.equal(meWithSession.data.admin.totpEnabled, true);
});

test("повторный вход: пароль + код приложения, защищённые ручки доступны", async () => {
  const cookie = await loginAdmin();
  assert.ok(cookie);

  const backups = await api(server.base, "/api/backups", { cookie });
  assert.equal(backups.status, 200);
  assert.equal(backups.data.ok, true);
  assert.deepEqual(backups.data.backups, []);

  const badName = await api(server.base, "/api/restore", {
    method: "POST",
    cookie,
    body: { name: "../../etc/passwd" },
  });
  assert.equal(badName.status, 400);
  assert.equal(badName.data.code, "RESTORE_NAME_INVALID");
  assert.ok(!badName.text.includes(server.root));

  const missing = await api(server.base, "/api/restore", {
    method: "POST",
    cookie,
    body: { name: "content-20200101-000000.json" },
  });
  assert.equal(missing.status, 404);
  assert.equal(missing.data.code, "BACKUP_NOT_FOUND");
});

test("logout очищает cookie, /me после этого → 401", async () => {
  const cookie = await loginAdmin();
  const logout = await api(server.base, "/api/admin/logout", { method: "POST", cookie });
  assert.equal(logout.status, 200);
  assert.equal(logout.data.ok, true);
  assert.match(logout.setCookie.join("\n"), /Max-Age=0/);

  const me = await api(server.base, "/api/admin/me", { cookie });
  assert.equal(me.status, 401);
  assert.equal(me.data.code, "UNAUTHORIZED");
});

test("мусорная cookie админа → 401 и очистка cookie", async () => {
  const me = await api(server.base, "/api/admin/me", { cookie: `${ADMIN_COOKIE}=garbage` });
  assert.equal(me.status, 401);
  assert.equal(me.data.code, "UNAUTHORIZED");
  assert.match(me.setCookie.join("\n"), /Max-Age=0/);
});

test("счётчик заявок конструктора доступен только с админ-сессией", async () => {
  const anonymous = await api(server.base, "/api/constructor/leads");
  assert.equal(anonymous.status, 401);
  assert.equal(anonymous.data.code, "UNAUTHORIZED");

  const cookie = await loginAdmin();
  const admin = await api(server.base, "/api/constructor/leads", { cookie });
  assert.equal(admin.status, 200, admin.text);
  assert.equal(admin.data.ok, true);
  assert.equal(typeof admin.data.count, "number");
});

test("смена пароля требует действующую сессию", async () => {
  const anonymous = await api(server.base, "/api/admin/password", {
    method: "POST",
    body: { current_password: ADMIN_PASSWORD, new_password: "Brand-New-Pass-9" },
  });
  assert.equal(anonymous.status, 401);
  assert.equal(anonymous.data.code, "UNAUTHORIZED");
});

test("без ADMIN_EMAIL/ADMIN_PASSWORD вход в админку → 503 ADMIN_NOT_CONFIGURED", async () => {
  const unconfigured = await startServer({ env: { ADMIN_EMAIL: "", ADMIN_PASSWORD: "" } });
  try {
    const login = await api(unconfigured.base, "/api/admin/login", {
      method: "POST",
      body: { email: "admin@example.org", password: "ChangeMe-12345" },
    });
    assert.equal(login.status, 503);
    assert.equal(login.data.code, "ADMIN_NOT_CONFIGURED");

    const me = await api(unconfigured.base, "/api/admin/me");
    assert.equal(me.status, 401);
  } finally {
    await unconfigured.stop();
  }
});
