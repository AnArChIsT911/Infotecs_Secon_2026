import test, { after } from "node:test";
import assert from "node:assert/strict";
import crypto from "node:crypto";
import fsp from "node:fs/promises";
import os from "node:os";
import path from "node:path";

/* Окружение задаём ДО динамических импортов модулей. */
const root = await fsp.mkdtemp(path.join(os.tmpdir(), "ita-unit-security-"));
process.env.NODE_ENV = "development";
process.env.AUTH_MASTER_KEY = "hex:" + "ab".repeat(32);
delete process.env.AUTH_KEY_FILE;
process.env.ADMIN_DATA_DIR = path.join(root, "admin");
process.env.ADMIN_EMAIL = "admin@example.org";
process.env.ADMIN_PASSWORD = "ChangeMe-12345";

const masterKey = await import("../../lib/master-key.mjs");
const secureStore = await import("../../lib/secure-store.mjs");
const httpSecurity = await import("../../lib/http-security.mjs");
const adminVault = await import("../../lib/admin-vault.mjs");

after(async () => {
  await fsp.rm(root, { recursive: true, force: true });
});

const RAW_KEY = Buffer.from("ab".repeat(32), "hex");

test("master-key: ключ из env, HKDF-инфо совместимо с auth-vault", async () => {
  const key = await masterKey.getMasterKey();
  assert.equal(Buffer.isBuffer(key), true);
  assert.equal(key.length, 32);
  assert.deepEqual(key, RAW_KEY);

  const info = masterKey.getKeyInfo();
  assert.equal(info.keyFromEnv, true);

  /* Совместимость: auth/enc и auth/index — прежние info-строки auth-vault. */
  for (const [label, infoString] of [
    ["auth/enc", "infotecs-academy/auth/enc/v1"],
    ["auth/index", "infotecs-academy/auth/index/v1"],
    ["admin/enc", "infotecs-academy/admin/enc/v1"],
  ]) {
    const expected = Buffer.from(crypto.hkdfSync("sha256", RAW_KEY, Buffer.alloc(0), Buffer.from(infoString), 32));
    assert.deepEqual(await masterKey.deriveKey(label), expected, label);
  }

  assert.notDeepEqual(await masterKey.deriveKey("auth/enc"), await masterKey.deriveKey("admin/enc"));
});

test("master-key: форматы ключа и файл ключа", async () => {
  const hex = "cd".repeat(32);
  assert.deepEqual(masterKey.decodeMasterKey(`hex:${hex}`), Buffer.from(hex, "hex"));
  assert.deepEqual(masterKey.decodeMasterKey(`base64:${Buffer.from(hex, "hex").toString("base64")}`), Buffer.from(hex, "hex"));
  assert.deepEqual(masterKey.decodeMasterKey(hex), Buffer.from(hex, "hex"));
  assert.equal(masterKey.decodeMasterKey("too-short"), null);
  assert.equal(masterKey.decodeMasterKey(`hex:${"zz".repeat(32)}`), null);

  /* Файл ключа: создаётся 32-байтовым и переиспользуется. */
  const keyFile = path.join(root, "keys", "auth-master.key");
  const saved = process.env.AUTH_MASTER_KEY;
  process.env.AUTH_MASTER_KEY = "";
  process.env.AUTH_KEY_FILE = keyFile;
  masterKey.resetMasterKeyCacheForTests();

  const fromFile = await masterKey.getMasterKey();
  assert.equal(fromFile.length, 32);
  const written = (await fsp.readFile(keyFile, "utf8")).trim();
  assert.deepEqual(masterKey.decodeMasterKey(written), fromFile);
  assert.equal(masterKey.getKeyInfo().keyFromEnv, false);

  process.env.AUTH_MASTER_KEY = saved;
  delete process.env.AUTH_KEY_FILE;
  masterKey.resetMasterKeyCacheForTests();
});

test("secure-store: AES-256-GCM roundtrip и защита от подмены", async () => {
  const key = await masterKey.deriveKey("unit/test/enc");

  const sealed = secureStore.sealJson({ secret: "значение", n: 7 }, { key, label: "unit/test/enc" });
  assert.equal(sealed.cipher, "aes-256-gcm");
  assert.ok(sealed.iv && sealed.tag && sealed.data);
  assert.deepEqual(secureStore.openJson(sealed, { key, label: "unit/test/enc" }), { secret: "значение", n: 7 });

  /* Подмена шифротекста обнаруживается тегом. */
  const tampered = { ...sealed, data: Buffer.from("подмена").toString("base64url") };
  assert.throws(
    () => secureStore.openJson(tampered, { key, label: "unit/test/enc" }),
    (error) => error instanceof secureStore.SecureStoreError && error.code === "DECRYPT_FAILED"
  );

  /* Чужой ключ тоже не расшифровывает. */
  const otherKey = await masterKey.deriveKey("unit/other/enc");
  assert.throws(() => secureStore.openJson(sealed, { key: otherKey, label: "unit/test/enc" }));
});

test("secure-store: append-only строки и отсутствие plaintext на диске", async () => {
  const dir = path.join(root, "leads");
  const store = secureStore.createSecureFile({ file: path.join(dir, "leads.enc"), label: "unit/leads/enc" });

  await store.appendLine({ email: "user@example.ru", name: "Иван" });
  await store.appendLine({ email: "second@example.ru", name: "Пётр" });

  const raw = await fsp.readFile(path.join(dir, "leads.enc"), "utf8");
  assert.ok(!raw.includes("user@example.ru"));
  assert.ok(!raw.includes("Иван"));
  assert.equal(raw.split("\n").filter(Boolean).length, 2);

  const values = await store.readLines();
  assert.deepEqual(values.map((item) => item.name), ["Иван", "Пётр"]);

  /* Битая строка не ломает чтение остальных. */
  await fsp.appendFile(path.join(dir, "leads.enc"), "{broken}\n", "utf8");
  const afterBroken = await store.readLines();
  assert.equal(afterBroken.length, 2);
});

test("admin-vault: пароль и почта не попадают на диск открытым текстом", async () => {
  const state = await adminVault.ensureAdminConfigured();
  assert.equal(state.configured, true);
  assert.equal(state.bootstrapped, true);
  assert.equal(await adminVault.adminExists(), true);

  const file = adminVault.adminPaths().file;
  const raw = await fsp.readFile(file, "utf8");
  assert.ok(!raw.includes("admin@example.org"));
  assert.ok(!raw.includes("ChangeMe-12345"));
  assert.ok(!raw.includes("scrypt")); /* внутри шифротекста, не в конверте */

  const info = await adminVault.getAdminInfo();
  assert.equal(info.email, "admin@example.org");
  assert.equal(info.password, undefined);

  assert.equal(await adminVault.verifyAdminPassword("admin@example.org", "ChangeMe-12345"), true);
  assert.equal(await adminVault.verifyAdminPassword("admin@example.org", "Wrong-Password-1"), false);
  assert.equal(await adminVault.verifyAdminPassword("other@example.org", "ChangeMe-12345"), false);
});

test("admin-vault: смена пароля и строгая политика", async () => {
  assert.equal(
    adminVault.validateAdminPassword("Short1"),
    "Пароль администратора: не короче 12 символов."
  );
  assert.equal(
    adminVault.validateAdminPassword("alllettersonly"),
    "Пароль администратора: нужны и буквы, и цифры."
  );
  assert.equal(adminVault.validateAdminPassword("Good-Password-12"), null);

  await assert.rejects(
    adminVault.changeAdminPassword("Wrong-Current-1", "Good-Password-12"),
    (error) => error.code === "INVALID_CURRENT_PASSWORD" && error.status === 401
  );
  await assert.rejects(
    adminVault.changeAdminPassword("ChangeMe-12345", "short"),
    (error) => error.code === "INVALID_NEW_PASSWORD" && error.status === 422
  );

  await adminVault.changeAdminPassword("ChangeMe-12345", "Good-Password-12");
  assert.equal(await adminVault.verifyAdminPassword("admin@example.org", "Good-Password-12"), true);
  assert.equal(await adminVault.verifyAdminPassword("admin@example.org", "ChangeMe-12345"), false);

  const raw = await fsp.readFile(adminVault.adminPaths().file, "utf8");
  assert.ok(!raw.includes("Good-Password-12"));
});

test("clientIp: TRUST_PROXY учитывается и IP валидируется", () => {
  const request = {
    headers: { "x-forwarded-for": "8.8.8.8, 10.0.0.1" },
    socket: { remoteAddress: "::ffff:127.0.0.1" },
  };

  delete process.env.TRUST_PROXY;
  assert.equal(httpSecurity.clientIp(request), "127.0.0.1");

  process.env.TRUST_PROXY = "1";
  /* Берём ПРАВЫЙ адрес: его дописал ближайший доверенный прокси. Всё, что
     клиент прислал сам, остаётся левее и подделать rate limit не даёт. */
  assert.equal(httpSecurity.clientIp(request), "10.0.0.1");
  assert.equal(
    httpSecurity.clientIp({ headers: { "x-forwarded-for": "1.2.3.4, 8.8.8.8" }, socket: {} }),
    "8.8.8.8"
  );

  assert.equal(
    httpSecurity.clientIp({ headers: { "x-forwarded-for": "not-an-ip" }, socket: { remoteAddress: "10.2.3.4" } }),
    "10.2.3.4"
  );
  assert.equal(httpSecurity.clientIp({ headers: {}, socket: {} }), "unknown");
  delete process.env.TRUST_PROXY;
});

test("sameOrigin: строгие правила и PUBLIC_HOSTS", () => {
  assert.equal(httpSecurity.sameOrigin({ headers: {} }), false);
  assert.equal(httpSecurity.sameOrigin({ headers: { origin: "null" } }), false);
  assert.equal(httpSecurity.sameOrigin({ headers: { origin: "http://evil.example", host: "academy.example" } }), false);
  assert.equal(httpSecurity.sameOrigin({ headers: { origin: "http://academy.example", host: "academy.example" } }), true);
  assert.equal(httpSecurity.sameOrigin({ headers: { "sec-fetch-site": "same-origin" } }), true);
  assert.equal(httpSecurity.sameOrigin({ headers: { "sec-fetch-site": "cross-site" } }), false);

  process.env.PUBLIC_HOSTS = "academy.example, www.academy.example";
  try {
    assert.equal(
      httpSecurity.sameOrigin({ headers: { origin: "https://academy.example", host: "10.0.0.5:8080" } }),
      true,
      "PUBLIC_HOSTS разрешает доверенный хост"
    );
    assert.equal(
      httpSecurity.sameOrigin({ headers: { origin: "https://other.example", host: "academy.example" } }),
      false,
      "при PUBLIC_HOSTS хост запроса не считается доверенным"
    );
  } finally {
    delete process.env.PUBLIC_HOSTS;
  }

  process.env.ALLOWED_ORIGINS = "https://admin.academy.example/";
  try {
    assert.equal(
      httpSecurity.sameOrigin({ headers: { origin: "https://admin.academy.example", host: "10.0.0.5:8080" } }),
      true,
      "ALLOWED_ORIGINS разрешает дополнительный origin"
    );
    assert.equal(
      httpSecurity.sameOrigin({ headers: { origin: "https://evil.example", host: "academy.example" } }),
      false
    );
  } finally {
    delete process.env.ALLOWED_ORIGINS;
  }
});

test("rateLimit: окно, блокировка и Retry-After", () => {
  httpSecurity.resetRateLimitsForTests();
  const options = { limit: 2, windowMs: 60_000 };

  assert.equal(httpSecurity.rateLimit({ ...options, key: "a" }).allowed, true);
  assert.equal(httpSecurity.rateLimit({ ...options, key: "a" }).allowed, true);
  const blocked = httpSecurity.rateLimit({ ...options, key: "a" });
  assert.equal(blocked.allowed, false);
  assert.ok(blocked.retryAfter > 0 && blocked.retryAfter <= 60);

  assert.equal(httpSecurity.rateLimit({ ...options, key: "b" }).allowed, true);
  httpSecurity.resetRateLimitsForTests();
});

test("loadCspHashes читает csp.json из каталога сборки", async () => {
  const dist = path.join(root, "dist");
  await fsp.mkdir(dist, { recursive: true });
  const hash = "sha256-" + "B".repeat(43);
  await fsp.writeFile(path.join(dist, "csp.json"), JSON.stringify({ scriptHashes: [hash, "bad-value"] }), "utf8");

  const hashes = await httpSecurity.loadCspHashes(dist);
  assert.deepEqual(hashes, [`'${hash}'`]);

  /* Нет файла — пустой список, CSP не ломается. */
  assert.deepEqual(await httpSecurity.loadCspHashes(path.join(root, "missing")), []);
});
