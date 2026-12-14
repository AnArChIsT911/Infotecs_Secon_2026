/* ============================================================================
   Второй фактор администратора: первичное подключение приложения при входе,
   вход по коду, резервные коды, перевыпуск кодов и отсутствие секрета на диске.
   ========================================================================== */

import test, { after } from "node:test";
import assert from "node:assert/strict";
import fsp from "node:fs/promises";
import path from "node:path";

import { ADMIN_EMAIL, ADMIN_PASSWORD, api, cookieFrom, startServer } from "./helpers.mjs";
import * as totp from "../../lib/totp.mjs";

const server = await startServer();

after(async () => {
  await server.stop();
});

const COOKIE = "academy_admin";

async function startLogin() {
  const start = await api(server.base, "/api/admin/login", {
    method: "POST",
    body: { email: ADMIN_EMAIL, password: ADMIN_PASSWORD },
  });
  assert.equal(start.status, 200, start.text);
  return start;
}

async function verifyLogin(start, code) {
  return api(server.base, "/api/admin/login/verify", {
    method: "POST",
    body: { challengeId: start.data.challengeId, code },
  });
}

test("админ: первый вход подключает приложение и выдаёт резервные коды", async () => {
  const start = await startLogin();
  assert.equal(start.data.mode, "enroll");
  assert.ok(start.data.totp && start.data.totp.secretRaw);
  const secret = start.data.totp.secretRaw;

  const bad = await verifyLogin(start, "000000");
  assert.equal(bad.status, 401);
  assert.equal(bad.data.code, "OTP_INVALID");

  const code = totp.totp(secret, { now: Date.now() });
  const verify = await verifyLogin(start, code);
  assert.equal(verify.status, 200, verify.text);
  assert.equal(verify.data.admin.totpEnabled, true);
  assert.equal(verify.data.recoveryCodes.length, totp.RECOVERY_CODE_COUNT);
  const cookie = cookieFrom(verify.setCookie, COOKIE);
  assert.ok(cookie);

  const me = await api(server.base, "/api/admin/me", { cookie });
  assert.equal(me.data.admin.totpEnabled, true);
  assert.equal(me.data.admin.recoveryCodesLeft, totp.RECOVERY_CODE_COUNT);
});

test("админ: повторный вход требует код приложения", async () => {
  const start = await startLogin();
  assert.equal(start.data.mode, "verify");
  assert.ok(!start.data.totp, "секрет повторно не выдаётся");

  /* Неверный код и остаток попыток. */
  const wrong = await verifyLogin(start, "000000");
  assert.equal(wrong.status, 401);
  assert.equal(wrong.data.code, "OTP_INVALID");
  assert.ok(Number(wrong.data.attemptsLeft) >= 0);
});

test("админ: резервный код входа одноразовый, перевыпуск отзывает старые", async () => {
  /* Повторный вход по резервному коду из первого теста недоступен без общего
     состояния, поэтому проверяем через отдельный сервер. */
  const local = await startServer();
  try {
    const first = await api(local.base, "/api/admin/login", {
      method: "POST",
      body: { email: ADMIN_EMAIL, password: ADMIN_PASSWORD },
    });
    const secret = first.data.totp.secretRaw;
    const enrollCode = totp.totp(secret, { now: Date.now() });
    const enrolled = await api(local.base, "/api/admin/login/verify", {
      method: "POST",
      body: { challengeId: first.data.challengeId, code: enrollCode },
    });
    const recoveryCodes = enrolled.data.recoveryCodes;
    const cookie = cookieFrom(enrolled.setCookie, COOKIE);

    /* Вход резервным кодом. */
    const login2 = await api(local.base, "/api/admin/login", {
      method: "POST",
      body: { email: ADMIN_EMAIL, password: ADMIN_PASSWORD },
    });
    const recoveryLogin = await api(local.base, "/api/admin/login/verify", {
      method: "POST",
      body: { challengeId: login2.data.challengeId, code: recoveryCodes[0] },
    });
    assert.equal(recoveryLogin.status, 200, recoveryLogin.text);
    assert.equal(recoveryLogin.data.method, "recovery");
    assert.equal(recoveryLogin.data.recoveryCodesLeft, totp.RECOVERY_CODE_COUNT - 1);

    /* Повторно тот же код не проходит. */
    const login3 = await api(local.base, "/api/admin/login", {
      method: "POST",
      body: { email: ADMIN_EMAIL, password: ADMIN_PASSWORD },
    });
    const reused = await api(local.base, "/api/admin/login/verify", {
      method: "POST",
      body: { challengeId: login3.data.challengeId, code: recoveryCodes[0] },
    });
    assert.equal(reused.status, 401);

    /* Перевыпуск кодов (пароль + резервный код). */
    const rotated = await api(local.base, "/api/admin/totp/recovery", {
      method: "POST",
      cookie,
      body: { current_password: ADMIN_PASSWORD, code: recoveryCodes[1] },
    });
    assert.equal(rotated.status, 200, rotated.text);
    assert.equal(rotated.data.recoveryCodes.length, totp.RECOVERY_CODE_COUNT);

    /* Старый резервный код отозван. */
    const login4 = await api(local.base, "/api/admin/login", {
      method: "POST",
      body: { email: ADMIN_EMAIL, password: ADMIN_PASSWORD },
    });
    const oldCode = await api(local.base, "/api/admin/login/verify", {
      method: "POST",
      body: { challengeId: login4.data.challengeId, code: recoveryCodes[2] },
    });
    assert.equal(oldCode.status, 401);

    /* Новый резервный код работает. */
    const login5 = await api(local.base, "/api/admin/login", {
      method: "POST",
      body: { email: ADMIN_EMAIL, password: ADMIN_PASSWORD },
    });
    const newCode = await api(local.base, "/api/admin/login/verify", {
      method: "POST",
      body: { challengeId: login5.data.challengeId, code: rotated.data.recoveryCodes[0] },
    });
    assert.equal(newCode.status, 200, newCode.text);

    /* Секрет TOTP и коды не хранятся на диске в открытом виде. */
    const adminFile = path.join(local.root, "storage", "admin", "admin.enc");
    const raw = await fsp.readFile(adminFile, "utf8");
    assert.ok(!raw.includes(secret), "секрет не должен лежать открытым текстом");
    assert.ok(!raw.includes(recoveryCodes[0].replace("-", "")), "коды не должны лежать открытым текстом");
  } finally {
    await local.stop();
  }
});
