import test, { after } from "node:test";
import assert from "node:assert/strict";

import { api, cookieFrom, startServer } from "./helpers.mjs";

/* Отдельный сервер: тест меняет пароль админа, изолируем от других файлов. */
const server = await startServer();

after(async () => {
  await server.stop();
});

const ADMIN_COOKIE = "academy_admin";
const OLD_PASSWORD = "ChangeMe-12345";
const NEW_PASSWORD = "Brand-New-Pass-9";

async function loginWith(password) {
  return api(server.base, "/api/admin/login", {
    method: "POST",
    body: { email: "admin@example.org", password },
  });
}

test("смена пароля: неверный текущий → 401, слабый новый → 422, успешная смена", async () => {
  const login = await loginWith(OLD_PASSWORD);
  assert.equal(login.status, 200, login.text);

  const verify = await api(server.base, "/api/admin/login/verify", {
    method: "POST",
    body: { challengeId: login.data.challengeId, code: login.data.devCode },
  });
  assert.equal(verify.status, 200, verify.text);
  const cookie = cookieFrom(verify.setCookie, ADMIN_COOKIE);

  const wrongCurrent = await api(server.base, "/api/admin/password", {
    method: "POST",
    cookie,
    body: { current_password: "Wrong-Current-1", new_password: NEW_PASSWORD },
  });
  assert.equal(wrongCurrent.status, 401);
  assert.equal(wrongCurrent.data.code, "INVALID_CURRENT_PASSWORD");

  const weak = await api(server.base, "/api/admin/password", {
    method: "POST",
    cookie,
    body: { current_password: OLD_PASSWORD, new_password: "short" },
  });
  assert.equal(weak.status, 422);
  assert.equal(weak.data.code, "INVALID_NEW_PASSWORD");

  const changed = await api(server.base, "/api/admin/password", {
    method: "POST",
    cookie,
    body: { current_password: OLD_PASSWORD, new_password: NEW_PASSWORD },
  });
  assert.equal(changed.status, 200, changed.text);
  assert.equal(changed.data.ok, true);

  /* Текущая сессия осталась живой, пароль изменён. */
  const me = await api(server.base, "/api/admin/me", { cookie });
  assert.equal(me.status, 200);

  const oldPassword = await loginWith(OLD_PASSWORD);
  assert.equal(oldPassword.status, 401);

  const newLogin = await loginWith(NEW_PASSWORD);
  assert.equal(newLogin.status, 200, newLogin.text);
  assert.equal(newLogin.data.pending, true);
});
