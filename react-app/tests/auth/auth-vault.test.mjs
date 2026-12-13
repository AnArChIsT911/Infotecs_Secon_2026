/* ============================================================================
   Тесты зашифрованного хранилища аккаунтов (lib/auth-vault.mjs).

   Проверяем: регистрацию с открытым паролем (обратная совместимость — на ней
   держатся тесты портфолио) и с готовым хешем, поиск по почте, смену пароля
   с уничтожением сессий, подтверждение телефона, поля verified у старых
   записей и совместимость ключей/формата со прежней схемой (старый users.enc).
   ========================================================================== */

import test, { after } from "node:test";
import assert from "node:assert/strict";
import crypto from "node:crypto";
import fsp from "node:fs/promises";
import path from "node:path";

import { MASTER_KEY, TEST_ROOT, cleanup, loadSession, loadVault, validRegistration } from "./helpers.mjs";

const vault = await loadVault();
const session = await loadSession();

after(cleanup);

function uniqueEmail() {
  return `vault-${crypto.randomBytes(6).toString("hex")}@mail.ru`;
}

function userInput(overrides = {}) {
  const registration = validRegistration();
  return {
    firstName: registration.first_name,
    lastName: registration.last_name,
    email: overrides.email || uniqueEmail(),
    phone: "",
    organization: registration.organization,
    status: registration.status,
    password: registration.password,
    news: false,
    ...overrides
  };
}

test("registerUser с открытым паролем работает как раньше", async () => {
  const input = userInput();
  const { id } = await vault.registerUser(input);
  assert.match(id, /^u_[0-9a-f]{24}$/);

  const user = await vault.getUserById(id);
  assert.equal(user.email, input.email);
  /* Новые поля по умолчанию: почта считается подтверждённой. */
  assert.deepEqual(user.verified, { email: true, phone: false });
  assert.ok(user.passwordUpdatedAt);
  assert.equal(user.password, undefined);

  const authenticated = await vault.authenticateUser(input.email, input.password);
  assert.equal(authenticated.id, id);
  assert.equal(authenticated.verified.phone, false);

  assert.equal(await vault.authenticateUser(input.email, "Wrong-Password-9"), null);
  assert.equal(await vault.authenticateUser("nobody-" + uniqueEmail(), input.password), null);
});

test("registerUser принимает готовый passwordHash (пароль не сохраняется)", async () => {
  const input = userInput();
  const passwordHash = await vault.hashPassword("Ready-Hash-26");
  const { id } = await vault.registerUser({ ...input, password: undefined, passwordHash });

  const authenticated = await vault.authenticateUser(input.email, "Ready-Hash-26");
  assert.equal(authenticated.id, id);

  /* Открытого пароля нет ни в профиле, ни в файле: только scrypt-хеш. */
  const raw = await fsp.readFile(path.join(process.env.AUTH_DATA_DIR, "users.enc"), "utf8");
  assert.ok(!raw.includes("Ready-Hash-26"));
});

test("registerUser отклоняет дубль почты", async () => {
  const input = userInput();
  await vault.registerUser(input);
  await assert.rejects(
    vault.registerUser(input),
    (error) => error instanceof vault.VaultError && error.code === "EMAIL_TAKEN" && error.status === 409
  );
});

test("findUserByEmail: находит без учёта регистра и не отдаёт хеш пароля", async () => {
  const input = userInput();
  const { id } = await vault.registerUser(input);

  const found = await vault.findUserByEmail(input.email.toUpperCase());
  assert.equal(found.id, id);
  assert.equal(found.password, undefined);
  assert.deepEqual(found.verified, { email: true, phone: false });

  assert.equal(await vault.findUserByEmail(uniqueEmail()), null);
  assert.equal(await vault.findUserByEmail(""), null);
});

test("setUserPassword: старый пароль не работает, сессии уничтожены", async () => {
  const input = userInput();
  const { id } = await vault.registerUser(input);

  const first = await vault.getUserById(id);
  const liveSession = session.createSession(id, false);
  assert.equal(session.getSession(liveSession.token).userId, id);

  await vault.setUserPassword(id, "New-Passw0rd-26");

  assert.equal(await vault.authenticateUser(input.email, input.password), null);
  const authenticated = await vault.authenticateUser(input.email, "New-Passw0rd-26");
  assert.equal(authenticated.id, id);

  const updated = await vault.getUserById(id);
  assert.notEqual(updated.passwordUpdatedAt, first.passwordUpdatedAt);

  /* Смена пароля уничтожает все живые сессии аккаунта. */
  assert.equal(session.getSession(liveSession.token), null);

  await assert.rejects(
    vault.setUserPassword("u_missing", "New-Passw0rd-26"),
    (error) => error.status === 404
  );
});

test("setUserVerifiedPhone: сохраняет номер и ставит verified.phone", async () => {
  const input = userInput();
  const { id } = await vault.registerUser(input);

  const updated = await vault.setUserVerifiedPhone(id, "+7 (900) 123-45-67");
  assert.equal(updated.phone, "+7 (900) 123-45-67");
  assert.deepEqual(updated.verified, { email: true, phone: true });

  const reread = await vault.getUserById(id);
  assert.equal(reread.phone, "+7 (900) 123-45-67");
  assert.deepEqual(reread.verified, { email: true, phone: true });
});

test("verified: старые записи читаются как {email:true, phone:Boolean(phone)}", () => {
  assert.deepEqual(vault.normalizeVerified({ phone: "" }), { email: true, phone: false });
  assert.deepEqual(vault.normalizeVerified({ phone: "+7 900 123-45-67" }), { email: true, phone: true });
  assert.deepEqual(vault.normalizeVerified({}), { email: true, phone: false });
  assert.deepEqual(vault.normalizeVerified(null), { email: true, phone: false });
  /* Новый формат не перетирается. */
  assert.deepEqual(vault.normalizeVerified({ verified: { email: false, phone: true } }), {
    email: false,
    phone: true
  });
  /* Частично заполненный формат дополняется старым правилом. */
  assert.deepEqual(vault.normalizeVerified({ phone: "+7 900 111-22-33", verified: { email: false } }), {
    email: false,
    phone: true
  });
});

test("authenticateUser: время ответа не выдаёт наличие аккаунта (scrypt по фиктивному хешу)", async () => {
  const input = userInput();
  await vault.registerUser(input);

  /* Минимум из нескольких замеров устойчивее к нагрузке параллельных тестов. */
  const measure = async (email) => {
    let min = Number.POSITIVE_INFINITY;
    for (let attempt = 0; attempt < 3; attempt += 1) {
      const started = process.hrtime.bigint();
      assert.equal(await vault.authenticateUser(email, "Definitely-Wrong-1"), null);
      min = Math.min(min, Number(process.hrtime.bigint() - started) / 1e6);
    }
    return min;
  };

  const known = await measure(input.email);
  const unknown = await measure("missing-" + uniqueEmail());

  /* Оба варианта выполняют scrypt: при отсутствии записи — по фиктивному хешу.
     Если ранний выход вернут, неизвестная почта ответит за единицы миллисекунд. */
  assert.ok(known > 5, `известная почта слишком быстрая: ${known} мс`);
  assert.ok(unknown > 5, `неизвестная почта слишком быстрая (нет фиктивного scrypt): ${unknown} мс`);
});

test("совместимость: ключи и формат старых users.enc (HKDF-метки прежнего vault)", async () => {
  const input = userInput();
  await vault.registerUser(input);

  const store = JSON.parse(
    await fsp.readFile(path.join(process.env.AUTH_DATA_DIR, "users.enc"), "utf8")
  );
  assert.equal(store.format, "infotecs-academy/auth-store");
  assert.equal(store.version, 1);

  /* Только что созданная запись — последняя в хранилище. */
  const record = store.records[store.records.length - 1];
  assert.ok(record, "в хранилище нет записи");
  assert.equal(record.v, 1);

  /* Независимо повторяем прежнюю схему: HKDF-SHA256(info = .../auth/enc/v1). */
  const derive = (label) =>
    Buffer.from(
      crypto.hkdfSync(
        "sha256",
        MASTER_KEY,
        Buffer.alloc(0),
        Buffer.from(`infotecs-academy/${label}/v1`, "utf8"),
        32
      )
    );

  const encKey = derive("auth/enc");
  const decipher = crypto.createDecipheriv(
    "aes-256-gcm",
    encKey,
    Buffer.from(record.iv, "base64url"),
    { authTagLength: 16 }
  );
  decipher.setAAD(
    Buffer.from(`ita.auth.user|${record.v}|${record.id}|${record.emailIndex}`, "utf8")
  );
  decipher.setAuthTag(Buffer.from(record.tag, "base64url"));
  const plaintext = Buffer.concat([
    decipher.update(Buffer.from(record.data, "base64url")),
    decipher.final()
  ]).toString("utf8");
  const profile = JSON.parse(plaintext);
  assert.equal(profile.email, input.email);
  assert.equal(profile.password.alg, "scrypt");

  /* Blind index считается HMAC с ключом .../auth/index/v1. */
  const expectedIndex = crypto
    .createHmac("sha256", derive("auth/index"))
    .update("email:" + input.email, "utf8")
    .digest("base64url");
  assert.equal(record.emailIndex, expectedIndex);
});

test("listUsers отдаёт профили без хеша пароля", async () => {
  const input = userInput();
  await vault.registerUser(input);

  const users = await vault.listUsers();
  const found = users.find((user) => user.email === input.email);
  assert.ok(found);
  assert.equal(found.password, undefined);
  assert.ok(TEST_ROOT);
});
