import test, { after } from "node:test";
import assert from "node:assert/strict";

import { api, cookieFrom, startServer } from "./helpers.mjs";

const server = await startServer();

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

/** Полный вход: пароль → OTP (devCode при OTP_DEV_ECHO=1) → cookie. */
async function adminLogin(password = "ChangeMe-12345") {
  const login = await api(server.base, "/api/admin/login", {
    method: "POST",
    body: { email: "admin@example.org", password },
  });
  return login;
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

test("вход требует OTP: пароль верный, но сессии ещё нет", async () => {
  const login = await adminLogin();
  assert.equal(login.status, 200, login.text);
  assert.equal(login.data.ok, true);
  assert.equal(login.data.pending, true);
  assert.ok(login.data.challengeId && login.data.challengeId.length >= 16);
  assert.match(login.data.devCode, /^\d{6}$/);
  assert.ok(login.data.expiresIn > 0);
  assert.ok(login.data.resendIn > 0);

  /* До подтверждения кода админ-сессия не выдаётся. */
  assert.equal(login.setCookie.length, 0);
  const me = await api(server.base, "/api/admin/me");
  assert.equal(me.status, 401);

  /* Неверный код → 401 OTP_INVALID с attemptsLeft. */
  const invalid = await api(server.base, "/api/admin/login/verify", {
    method: "POST",
    body: { challengeId: login.data.challengeId, code: "000000" },
  });
  assert.equal([400, 401].includes(invalid.status), true, invalid.text);
  assert.equal(invalid.data.code, "OTP_INVALID");
  assert.equal(typeof invalid.data.attemptsLeft, "number");

  /* Верный код → сессия и cookie с флагами. */
  const verify = await api(server.base, "/api/admin/login/verify", {
    method: "POST",
    body: { challengeId: login.data.challengeId, code: login.data.devCode },
  });
  assert.equal(verify.status, 200, verify.text);
  assert.equal(verify.data.ok, true);
  assert.equal(verify.data.admin.email, "admin@example.org");
  assert.ok(!verify.text.includes("password"));

  const cookie = assertAdminCookie(verify.setCookie);

  const meWithSession = await api(server.base, "/api/admin/me", { cookie });
  assert.equal(meWithSession.status, 200);
  assert.equal(meWithSession.data.admin.email, "admin@example.org");
});

test("защищённые ручки с админ-сессией доступны", async () => {
  const login = await adminLogin();
  const verify = await api(server.base, "/api/admin/login/verify", {
    method: "POST",
    body: { challengeId: login.data.challengeId, code: login.data.devCode },
  });
  assert.equal(verify.status, 200, verify.text);
  const cookie = cookieFrom(verify.setCookie, ADMIN_COOKIE);

  const backups = await api(server.base, "/api/backups", { cookie });
  assert.equal(backups.status, 200);
  assert.equal(backups.data.ok, true);
  assert.deepEqual(backups.data.backups, []);

  /* Restore: имя копии валидируется, ошибки без абсолютных путей. */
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
  const login = await adminLogin();
  const verify = await api(server.base, "/api/admin/login/verify", {
    method: "POST",
    body: { challengeId: login.data.challengeId, code: login.data.devCode },
  });
  const cookie = cookieFrom(verify.setCookie, ADMIN_COOKIE);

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

test("смена пароля требует действующую сессию", async () => {
  const anonymous = await api(server.base, "/api/admin/password", {
    method: "POST",
    body: { current_password: "ChangeMe-12345", new_password: "Brand-New-Pass-9" },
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
