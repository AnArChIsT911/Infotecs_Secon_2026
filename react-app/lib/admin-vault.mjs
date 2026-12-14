#!/usr/bin/env node
/* ============================================================================
   ИнфоТеКС Академия — зашифрованное хранилище аккаунта администратора.

   Что и почему:
   - Файл storage/admin/admin.enc лежит вне публикуемой папки build-react/.
   - Пароль админа не хранится и не шифруется: он хешируется scrypt (N=32768,
     r=8, p=1) со случайной солью, а хеш лежит ВНУТРИ шифротекста
     (AES-256-GCM, ключ deriveKey("admin/enc")). Украденный файл без
     мастер-ключа бесполезен и для офлайн-подбора пароля.
   - Сравнение хеша — timing-safe; при отсутствии админа выполняется
     фиктивная scrypt-проверка, чтобы время ответа не выдавало существование
     учётной записи.
   - После серии неверных паролей вход временно блокируется (защита от
     перебора, в дополнение к rate limit в HTTP-слое).
   - Bootstrap допускается ТОЛЬКО при отсутствии файла: ADMIN_EMAIL +
     ADMIN_PASSWORD (≥ 12 символов, буквы и цифры). Паролей по умолчанию нет.

   Переменные:
     ADMIN_DATA_DIR   каталог хранилища (по умолчанию storage/admin)
     ADMIN_EMAIL      bootstrap-почта админа
     ADMIN_PASSWORD   bootstrap-пароль (только первый запуск)
   ========================================================================== */

import crypto from "node:crypto";
import fsp from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { deriveKey } from "./master-key.mjs";
import { sealJson, openJson } from "./secure-store.mjs";
import {
  hashRecoveryCode,
  looksLikeRecoveryCode,
  verifyTotpCode,
} from "./totp.mjs";

const HERE = path.dirname(fileURLToPath(import.meta.url));
const REPO_ROOT = path.resolve(HERE, "..", "..");
const PUBLIC_DIR = path.resolve(REPO_ROOT, "build-react");

const STORE_FORMAT = "infotecs-academy/admin-store";
const STORE_VERSION = 1;
const STORE_LABEL = "admin/enc";
const CIPHER = "aes-256-gcm";
const SALT_BYTES = 16;
const HASH_BYTES = 32;
const SCRYPT = { N: 32768, r: 8, p: 1, keylen: HASH_BYTES, maxmem: 96 * 1024 * 1024 };

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

const LOCK_MAX_FAILURES = 5;
const LOCK_WINDOW_MS = 15 * 60 * 1000;

export class AdminVaultError extends Error {
  constructor(message, code = "ADMIN_VAULT_ERROR", status = 500, extra = {}) {
    super(message);
    this.name = "AdminVaultError";
    this.code = code;
    this.status = status;
    Object.assign(this, extra);
  }
}

/* -------------------------------------------------------------------- пути */

function isSameOrInside(child, parent) {
  const relative = path.relative(path.resolve(parent), path.resolve(child));
  return relative === "" || (!relative.startsWith("..") && !path.isAbsolute(relative));
}

export function adminPaths() {
  const dir = path.resolve(
    String(process.env.ADMIN_DATA_DIR || "").trim() || path.join(REPO_ROOT, "storage", "admin")
  );
  return { dir, file: path.join(dir, "admin.enc") };
}

function assertSafeLocation(dir) {
  if (isSameOrInside(dir, PUBLIC_DIR)) {
    throw new AdminVaultError(
      "ADMIN_DATA_DIR указывает внутрь build-react/: каталог публикуется статикой.",
      "DATA_DIR_PUBLIC",
      500
    );
  }
}

/** Информация для логов: путь и настройка, без почты и хеша. */
export function getAdminStoreInfo() {
  const { dir, file } = adminPaths();
  return { dataDir: dir, file };
}

/* --------------------------------------------------------------- примитивы */

export function normalizeAdminEmail(email) {
  return String(email == null ? "" : email).trim().toLowerCase();
}

export function isValidAdminEmail(email) {
  const value = normalizeAdminEmail(email);
  return value.length >= 5 && value.length <= 200 && EMAIL_RE.test(value) && !/[<>\u0000-\u001f]/.test(value);
}

/**
 * Проверяет требования к паролю админа.
 * @param {string} password
 * @returns {string | null} текст ошибки или null
 */
export function validateAdminPassword(password) {
  const value = String(password == null ? "" : password);
  if (value.length < 12) return "Пароль администратора: не короче 12 символов.";
  if (value.length > 200) return "Пароль администратора: не длиннее 200 символов.";
  if (!/[A-Za-zА-Яа-яЁё]/.test(value) || !/[0-9]/.test(value)) {
    return "Пароль администратора: нужны и буквы, и цифры.";
  }
  if (/[\u0000-\u001f<>]/.test(value)) return "Пароль администратора содержит недопустимые символы.";
  return null;
}

function scryptAsync(password, salt) {
  return new Promise((resolve, reject) => {
    crypto.scrypt(String(password), salt, SCRYPT.keylen, SCRYPT, (error, derived) =>
      error ? reject(error) : resolve(derived)
    );
  });
}

/* Детерминированная соль для фиктивной проверки: нужна только для времени. */
const FAKE_SALT = crypto.createHash("sha256").update("infotecs-academy/admin/fake-salt/v1").digest().subarray(0, SALT_BYTES);

/* Каждый раз выполняем настоящий scrypt: время ответа не должно зависеть от
   того, существует ли админ и совпал ли email. */
function fakeVerify(password) {
  return scryptAsync(String(password == null ? "" : password), FAKE_SALT).then(() => false);
}

function hashPassword(password) {
  const salt = crypto.randomBytes(SALT_BYTES);
  return scryptAsync(password, salt).then((hash) => ({
    alg: "scrypt",
    N: SCRYPT.N,
    r: SCRYPT.r,
    p: SCRYPT.p,
    keylen: SCRYPT.keylen,
    salt: salt.toString("base64url"),
    hash: hash.toString("base64url"),
  }));
}

function passwordMatches(password, stored) {
  if (!stored || stored.alg !== "scrypt") return Promise.resolve(false);
  const salt = Buffer.from(String(stored.salt || ""), "base64url");
  const expected = Buffer.from(String(stored.hash || ""), "base64url");
  if (salt.length !== SALT_BYTES || expected.length !== HASH_BYTES) return Promise.resolve(false);

  return scryptAsync(password, salt).then(
    (derived) => derived.length === expected.length && crypto.timingSafeEqual(derived, expected)
  );
}

function safeStringEqual(left, right) {
  const a = crypto.createHash("sha256").update(String(left || "")).digest();
  const b = crypto.createHash("sha256").update(String(right || "")).digest();
  return crypto.timingSafeEqual(a, b);
}

/* ------------------------------------------------------------------- блокировка */

let failures = 0;
let lockedUntil = 0;

function lockRemainingSeconds() {
  const remaining = lockedUntil - Date.now();
  return remaining > 0 ? Math.ceil(remaining / 1000) : 0;
}

function assertNotLocked() {
  const retryAfter = lockRemainingSeconds();
  if (retryAfter > 0) {
    throw new AdminVaultError(
      "Слишком много неверных попыток. Попробуйте позже.",
      "ADMIN_LOCKED",
      429,
      { retryAfter }
    );
  }
}

function registerFailure(emailMatches) {
  if (!emailMatches) return;
  failures += 1;
  if (failures >= LOCK_MAX_FAILURES) {
    lockedUntil = Date.now() + LOCK_WINDOW_MS;
    failures = 0;
  }
}

function resetFailures() {
  failures = 0;
  lockedUntil = 0;
}

/* ------------------------------------------------------------------- хранилище */

let cachedStore = { file: "", store: null };
let cachedKey = null;

function getStore() {
  const { dir, file } = adminPaths();
  assertSafeLocation(dir);
  if (!cachedStore.store || cachedStore.file !== file) {
    cachedStore = { file, store: createFileStore(file) };
    cachedKey = null;
  }
  return cachedStore.store;
}

function createFileStore(file) {
  return {
    file,
    read: () => readEnvelope(file),
    write: (value) => writeEnvelope(file, value),
  };
}

async function adminKey() {
  if (!cachedKey) {
    cachedKey = deriveKey(STORE_LABEL).catch((error) => {
      cachedKey = null;
      throw error;
    });
  }
  return cachedKey;
}

async function readEnvelope(file) {
  let raw;
  try {
    raw = await fsp.readFile(file, "utf8");
  } catch (error) {
    if (error.code === "ENOENT") return null;
    throw error;
  }

  let envelope;
  try {
    envelope = JSON.parse(raw);
  } catch {
    throw new AdminVaultError(
      "Хранилище администратора повреждено (не JSON).",
      "ADMIN_STORE_CORRUPT",
      500
    );
  }

  let record;
  try {
    record = openJson(envelope, { key: await adminKey(), label: STORE_LABEL });
  } catch {
    throw new AdminVaultError(
      "Хранилище администратора не расшифровывается: неверный ключ или файл повреждён.",
      "ADMIN_STORE_CORRUPT",
      500
    );
  }

  if (!record || record.format !== STORE_FORMAT || record.version !== STORE_VERSION) {
    throw new AdminVaultError(
      "Хранилище администратора другого формата.",
      "ADMIN_STORE_CORRUPT",
      500
    );
  }
  return record;
}

async function writeEnvelope(file, record) {
  const dir = path.dirname(file);
  await fsp.mkdir(dir, { recursive: true, mode: 0o700 });
  assertSafeLocation(dir);

  const envelope = sealJson(record, { key: await adminKey(), label: STORE_LABEL });
  if (envelope.cipher !== CIPHER) {
    throw new AdminVaultError("Неподдерживаемый шифр хранилища.", "ADMIN_STORE_CORRUPT", 500);
  }
  const payload = JSON.stringify(envelope) + "\n";
  const tmp = `${file}.${process.pid}.${crypto.randomBytes(4).toString("hex")}.tmp`;

  const handle = await fsp.open(tmp, "w", 0o600);
  try {
    await handle.writeFile(payload, "utf8");
    await handle.sync();
  } finally {
    await handle.close();
  }

  for (let attempt = 0; attempt < 5; attempt += 1) {
    try {
      await fsp.rename(tmp, file);
      return;
    } catch (error) {
      if (!["EPERM", "EBUSY", "EACCES"].includes(error.code)) {
        await fsp.unlink(tmp).catch(() => {});
        throw error;
      }
      await new Promise((resolve) => setTimeout(resolve, 60 * (attempt + 1)));
    }
  }

  await fsp.writeFile(file, payload, { mode: 0o600 });
  await fsp.unlink(tmp).catch(() => {});
}

/* ---------------------------------------------------------------------- API */

/** Настроен ли админ (файл существует и расшифровывается). */
export async function adminExists() {
  const record = await getStore().read();
  return Boolean(record && record.email);
}

/**
 * Bootstrap админа из env — только если хранилища ещё нет.
 * @param {{ logger?: { warn?: Function, info?: Function } }} [options]
 * @returns {Promise<{ configured: boolean, bootstrapped: boolean, reason?: string }>}
 */
export async function ensureAdminConfigured({ logger } = {}) {
  const log = logger || console;
  const existing = await getStore().read();
  if (existing) return { configured: true, bootstrapped: false };

  const email = normalizeAdminEmail(process.env.ADMIN_EMAIL);
  const password = String(process.env.ADMIN_PASSWORD || "");
  if (!email || !password) {
    return { configured: false, bootstrapped: false, reason: "NO_ENV" };
  }

  const passwordError = validateAdminPassword(password);
  if (!isValidAdminEmail(email) || passwordError) {
    log.warn?.(
      "  ! ADMIN_EMAIL/ADMIN_PASSWORD не подходят для создания админа: " +
        (passwordError || "некорректная почта") +
        " Аккаунт не создан."
    );
    return { configured: false, bootstrapped: false, reason: "ENV_INVALID" };
  }

  const now = new Date().toISOString();
  const record = {
    format: STORE_FORMAT,
    version: STORE_VERSION,
    email,
    password: await hashPassword(password),
    createdAt: now,
    passwordUpdatedAt: now,
  };
  await writeEnvelope(adminPaths().file, record);
  resetFailures();
  log.info?.("  ✚ создан зашифрованный аккаунт администратора (пароль задан через env).");
  return { configured: true, bootstrapped: true };
}

/** Публичная информация об админе (без хеша и соли). */
export async function getAdminInfo() {
  const record = await getStore().read();
  if (!record) return null;
  const totp = normalizeAdminTotp(record);
  return {
    email: record.email,
    createdAt: record.createdAt || null,
    passwordUpdatedAt: record.passwordUpdatedAt || null,
    totpEnabled: totp.enabled,
    recoveryCodesLeft: totp.recovery.filter((entry) => !entry.usedAt).length,
  };
}

/** Нормализует второй фактор админа (старые записи — без TOTP). */
export function normalizeAdminTotp(record) {
  const source =
    record && typeof record.totp === "object" && record.totp !== null ? record.totp : {};
  const secret = typeof source.secret === "string" ? source.secret.toUpperCase() : "";
  const enabled = source.enabled === true && Boolean(secret);
  const recovery = Array.isArray(source.recovery)
    ? source.recovery
        .filter((entry) => entry && typeof entry.hash === "string" && entry.hash)
        .map((entry) => ({
          hash: entry.hash,
          usedAt: typeof entry.usedAt === "string" ? entry.usedAt : null,
        }))
    : [];
  return {
    enabled,
    secret: enabled ? secret : "",
    enabledAt: enabled && typeof source.enabledAt === "string" ? source.enabledAt : null,
    lastStep: enabled && Number.isFinite(source.lastStep) ? Number(source.lastStep) : 0,
    recovery,
  };
}

/** Включает приложение-аутентификатор для админа. */
export async function enableAdminTotp(secret, recoveryHashes) {
  const normalizedSecret = String(secret || "").trim().toUpperCase();
  if (!normalizedSecret) {
    throw new AdminVaultError("Не передан секрет приложения-аутентификатора.", "TOTP_SECRET_REQUIRED", 422);
  }
  const record = await getStore().read();
  if (!record) {
    throw new AdminVaultError(
      "Учётная запись администратора не настроена на сервере.",
      "ADMIN_NOT_CONFIGURED",
      503
    );
  }

  const recovery = (Array.isArray(recoveryHashes) ? recoveryHashes : [])
    .filter((hash) => typeof hash === "string" && hash)
    .map((hash) => ({ hash, usedAt: null }));
  const updated = {
    ...record,
    totp: {
      enabled: true,
      secret: normalizedSecret,
      enabledAt: new Date().toISOString(),
      lastStep: 0,
      recovery,
    },
    updatedAt: new Date().toISOString(),
  };
  await writeEnvelope(adminPaths().file, updated);
  return { ok: true, recoveryCodesLeft: recovery.length };
}

/** Отключает приложение-аутентификатор у админа. */
export async function disableAdminTotp() {
  const record = await getStore().read();
  if (!record) {
    throw new AdminVaultError(
      "Учётная запись администратора не настроена на сервере.",
      "ADMIN_NOT_CONFIGURED",
      503
    );
  }
  const updated = {
    ...record,
    totp: { enabled: false, secret: "", enabledAt: null, lastStep: 0, recovery: [] },
    updatedAt: new Date().toISOString(),
  };
  await writeEnvelope(adminPaths().file, updated);
  return { ok: true };
}

/**
 * Проверяет код приложения-аутентификатора или резервный код администратора.
 * @param {string} token
 * @param {{now?:number, window?:number}} [options]
 * @returns {Promise<{ok:boolean, method?:string, recoveryLeft?:number}>}
 */
export async function verifyAdminTotp(token, { now = Date.now(), window = 1 } = {}) {
  const record = await getStore().read();
  if (!record) {
    throw new AdminVaultError(
      "Учётная запись администратора не настроена на сервере.",
      "ADMIN_NOT_CONFIGURED",
      503
    );
  }

  const totp = normalizeAdminTotp(record);
  if (!totp.enabled || !totp.secret) {
    throw new AdminVaultError("Приложение-аутентификатор не подключено.", "TOTP_NOT_ENABLED", 409);
  }

  const result = verifyTotpCode(totp.secret, token, {
    now,
    window,
    lastStep: totp.lastStep || 0,
  });
  if (result.ok) {
    const updated = {
      ...record,
      totp: { ...totp, lastStep: result.step },
      updatedAt: new Date(now).toISOString(),
    };
    await writeEnvelope(adminPaths().file, updated);
    return {
      ok: true,
      method: "totp",
      recoveryLeft: totp.recovery.filter((entry) => !entry.usedAt).length,
    };
  }

  if (looksLikeRecoveryCode(token)) {
    const hash = hashRecoveryCode(token);
    const entry = totp.recovery.find((item) => !item.usedAt && safeStringEqual(item.hash, hash));
    if (entry) {
      entry.usedAt = new Date(now).toISOString();
      const updated = {
        ...record,
        totp,
        updatedAt: new Date(now).toISOString(),
      };
      await writeEnvelope(adminPaths().file, updated);
      return {
        ok: true,
        method: "recovery",
        recoveryLeft: totp.recovery.filter((item) => !item.usedAt).length,
      };
    }
  }

  return { ok: false };
}

/** Заменяет резервные коды администратора (старые перестают работать). */
export async function setAdminRecoveryCodes(recoveryHashes) {
  const record = await getStore().read();
  if (!record) {
    throw new AdminVaultError(
      "Учётная запись администратора не настроена на сервере.",
      "ADMIN_NOT_CONFIGURED",
      503
    );
  }
  const totp = normalizeAdminTotp(record);
  if (!totp.enabled) {
    throw new AdminVaultError("Приложение-аутентификатор не подключено.", "TOTP_NOT_ENABLED", 409);
  }
  const recovery = (Array.isArray(recoveryHashes) ? recoveryHashes : [])
    .filter((hash) => typeof hash === "string" && hash)
    .map((hash) => ({ hash, usedAt: null }));
  const updated = {
    ...record,
    totp: { ...totp, recovery },
    updatedAt: new Date().toISOString(),
  };
  await writeEnvelope(adminPaths().file, updated);
  return { ok: true, recoveryCodesLeft: recovery.length };
}

/**
 * Проверяет пару email+password.
 * Время ответа выровнено: при отсутствии админа всё равно выполняется scrypt.
 * @returns {Promise<boolean>}
 */
export async function verifyAdminPassword(email, password) {
  assertNotLocked();

  const record = await getStore().read();
  if (!record) {
    await fakeVerify(password);
    return false;
  }

  const emailMatches = safeStringEqual(normalizeAdminEmail(email), record.email);
  const passwordOk = await passwordMatches(password, record.password);
  const ok = emailMatches && passwordOk;

  if (ok) resetFailures();
  else registerFailure(emailMatches);

  return ok;
}

/**
 * Меняет пароль админа, проверив текущий.
 * @param {string} currentPassword
 * @param {string} nextPassword
 * @returns {Promise<true>}
 */
export async function changeAdminPassword(currentPassword, nextPassword) {
  assertNotLocked();

  const record = await getStore().read();
  if (!record) {
    throw new AdminVaultError(
      "Учётная запись администратора не настроена на сервере.",
      "ADMIN_NOT_CONFIGURED",
      503
    );
  }

  const currentOk = await passwordMatches(currentPassword, record.password);
  if (!currentOk) {
    registerFailure(true);
    throw new AdminVaultError("Неверный текущий пароль.", "INVALID_CURRENT_PASSWORD", 401);
  }

  const passwordError = validateAdminPassword(nextPassword);
  if (passwordError) {
    throw new AdminVaultError(passwordError, "INVALID_NEW_PASSWORD", 422, {
      details: [{ field: "new_password", message: passwordError }],
    });
  }

  const now = new Date().toISOString();
  const updated = {
    ...record,
    password: await hashPassword(nextPassword),
    passwordUpdatedAt: now,
  };
  await writeEnvelope(adminPaths().file, updated);
  resetFailures();
  return true;
}

/**
 * Меняет почту администратора (одноразовые коды входа приходят именно на неё).
 * Требует текущий пароль: смена адреса не должна быть доступна по одной сессии.
 * @param {string} currentPassword
 * @param {string} nextEmail
 * @returns {Promise<string>} нормализованный адрес
 */
export async function changeAdminEmail(currentPassword, nextEmail) {
  assertNotLocked();

  const record = await getStore().read();
  if (!record) {
    throw new AdminVaultError(
      "Учётная запись администратора не настроена на сервере.",
      "ADMIN_NOT_CONFIGURED",
      503
    );
  }

  const currentOk = await passwordMatches(currentPassword, record.password);
  if (!currentOk) {
    registerFailure(true);
    throw new AdminVaultError("Неверный текущий пароль.", "INVALID_CURRENT_PASSWORD", 401);
  }

  const email = normalizeAdminEmail(nextEmail);
  if (!isValidAdminEmail(email)) {
    throw new AdminVaultError("Проверьте адрес почты.", "INVALID_NEW_EMAIL", 422, {
      details: [{ field: "new_email", message: "Проверьте адрес почты." }],
    });
  }

  const updated = { ...record, email, updatedAt: new Date().toISOString() };
  await writeEnvelope(adminPaths().file, updated);
  resetFailures();
  return email;
}

/** Только для тестов: сбрасывает кэш хранилища и блокировку. */
export function resetAdminVaultStateForTests() {
  cachedStore = { file: "", store: null };
  cachedKey = null;
  failureStateReset();
}

function failureStateReset() {
  failures = 0;
  lockedUntil = 0;
}
