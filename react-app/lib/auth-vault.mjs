#!/usr/bin/env node
/* ============================================================================
   ИнфоТеКС Академия — зашифрованное хранилище аккаунтов (только сервер)

   Что и почему:
   - Персональные данные (имя, фамилия, почта, телефон, вуз, статус) пишутся
     на диск только в зашифрованном виде: AES-256-GCM, отдельный случайный IV
     и отдельный тег аутентификации для каждой записи. В открытом виде PII
     не появляется ни в файле, ни во временных файлах, ни в логах.
   - Пароль не хранится и не шифруется — он хешируется scrypt (N=32768,
     r=8, p=1) со случайной солью. Хеш тоже лежит ВНУТРИ шифротекста, поэтому
     украденный файл бесполезен и для офлайн-подбора пароля.
   - Чтобы находить повторную регистрацию, хранится blind index:
     HMAC-SHA256(нормализованная почта) на отдельном производном ключе.
     По нему нельзя восстановить адрес, только сравнить два адреса.
   - Мастер-ключ и производные ключи приходят из lib/master-key.mjs
     (deriveKey("auth/enc") / deriveKey("auth/index") — те же HKDF-метки,
     что и в прежней версии хранилища, поэтому старые users.enc читаются).
   - Хранилище по умолчанию лежит в <repo>/storage/auth/ — вне публикуемой
     папки build-react/, поэтому статический сервер его не отдаёт.

   Профиль аккаунта (внутри шифротекста):
     firstName, lastName, email, phone, organization, status, program,
     programRole, news, consent, password (scrypt-хеш), verified{email,phone},
     passwordUpdatedAt, createdAt, career?

   Обратная совместимость: старые записи без verified читаются как
   {email: true, phone: Boolean(phone)} и не перезаписываются только ради
   этого поля.

   Файл подключается только из server.mjs. В браузер он не попадает:
   статический сервер запрещает отдачу /lib/ (см. DENY_SEGMENTS).
   ========================================================================== */

import crypto from "node:crypto";
import fsp from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { deriveKey, getKeyInfo } from "./master-key.mjs";
import * as authSession from "./auth-session.mjs";
import {
  hashRecoveryCode,
  looksLikeRecoveryCode,
  normalizeRecoveryCode,
  verifyTotpCode,
} from "./totp.mjs";

const HERE = path.dirname(fileURLToPath(import.meta.url));
const REPO_ROOT = path.resolve(HERE, "..", "..");
const PUBLIC_DIR = path.resolve(REPO_ROOT, "build-react");

const DATA_DIR = path.resolve(
  process.env.AUTH_DATA_DIR || path.join(REPO_ROOT, "storage", "auth")
);
const DATA_FILE = path.join(DATA_DIR, "users.enc");

const STORE_FORMAT = "infotecs-academy/auth-store";
const STORE_VERSION = 1;
const CIPHER = "aes-256-gcm";
const IV_BYTES = 12;
const KEY_BYTES = 32;
const TAG_BYTES = 16;
const SALT_BYTES = 16;
const SCRYPT = {
  alg: "scrypt",
  N: 32768,
  r: 8,
  p: 1,
  keylen: 32,
  maxmem: 96 * 1024 * 1024
};

export class VaultError extends Error {
  constructor(message, code, status) {
    super(message);
    this.name = "VaultError";
    this.code = code || "VAULT_ERROR";
    this.status = status || 500;
  }
}

/* ------------------------------------------------------------- производные ключи */

function isSameOrInside(child, parent) {
  const relative = path.relative(path.resolve(parent), path.resolve(child));
  return relative === "" || (!relative.startsWith("..") && !path.isAbsolute(relative));
}

/* Хранилище не должно попадать в публикуемую папку: её отдаёт статика. */
function assertDataLocation() {
  if (isSameOrInside(DATA_DIR, PUBLIC_DIR)) {
    throw new VaultError(
      "AUTH_DATA_DIR указывает внутрь build-react/: каталог публикуется статикой, так хранить нельзя.",
      "DATA_DIR_PUBLIC",
      500
    );
  }
}

let cachedKeysPromise = null;

async function getKeys() {
  if (!cachedKeysPromise) {
    cachedKeysPromise = (async () => {
      const [enc, idx] = await Promise.all([
        /* Метки совпадают с прежним auth-vault: иначе старый users.enc не прочитать. */
        deriveKey("auth/enc"),
        deriveKey("auth/index")
      ]);
      return { enc, idx };
    })().catch((error) => {
      cachedKeysPromise = null;
      throw error;
    });
  }
  return cachedKeysPromise;
}

export function getVaultInfo() {
  const info = getKeyInfo();
  return {
    dataFile: DATA_FILE,
    keyFile: info.keyFile,
    keyFromEnv: info.keyFromEnv,
    insidePublicDir: isSameOrInside(DATA_DIR, PUBLIC_DIR)
  };
}

/* -------------------------------------------------------------- примитивы */

export function normalizeEmail(email) {
  return String(email || "").trim().toLowerCase();
}

function emailIndex(email, idxKey) {
  return crypto
    .createHmac("sha256", idxKey)
    .update("email:" + normalizeEmail(email), "utf8")
    .digest("base64url");
}

function scryptAsync(password, salt) {
  return new Promise((resolve, reject) => {
    crypto.scrypt(password, salt, SCRYPT.keylen, SCRYPT, (error, derived) =>
      error ? reject(error) : resolve(derived)
    );
  });
}

/* Проверка пароля по сохранённому scrypt-хешу. Соль и параметры лежат рядом. */
function verifyPassword(password, stored) {
  return new Promise((resolve, reject) => {
    if (!stored || stored.alg !== SCRYPT.alg) {
      resolve(false);
      return;
    }

    const salt = Buffer.from(String(stored.salt || ""), "base64url");
    const expected = Buffer.from(String(stored.hash || ""), "base64url");
    const params = {
      N: Number(stored.N) || SCRYPT.N,
      r: Number(stored.r) || SCRYPT.r,
      p: Number(stored.p) || SCRYPT.p,
      maxmem: SCRYPT.maxmem
    };
    const keylen = Number(stored.keylen) || SCRYPT.keylen;

    if (!salt.length || !expected.length) {
      resolve(false);
      return;
    }

    crypto.scrypt(
      String(password).normalize("NFKC"),
      salt,
      keylen,
      params,
      (error, derived) => {
        if (error) {
          reject(error);
          return;
        }
        resolve(
          derived.length === expected.length &&
            crypto.timingSafeEqual(derived, expected)
        );
      }
    );
  });
}

export async function hashPassword(password) {
  const salt = crypto.randomBytes(SALT_BYTES);
  const hash = await scryptAsync(String(password).normalize("NFKC"), salt);
  return {
    alg: SCRYPT.alg,
    N: SCRYPT.N,
    r: SCRYPT.r,
    p: SCRYPT.p,
    keylen: SCRYPT.keylen,
    salt: salt.toString("base64url"),
    hash: hash.toString("base64url")
  };
}

/**
 * Фиктивный хеш: при несуществующей почте authenticateUser всё равно
 * прогоняет scrypt, чтобы время ответа не выдавало наличие аккаунта.
 */
let dummyHashPromise = null;

function getDummyHash() {
  if (!dummyHashPromise) {
    dummyHashPromise = hashPassword("dummy-" + crypto.randomBytes(16).toString("hex")).catch((error) => {
      dummyHashPromise = null;
      throw error;
    });
  }
  return dummyHashPromise;
}

/**
 * Приводит verified к полному виду. Старые записи (до 2FA) читаются как
 * {email: true, phone: Boolean(phone)} — почта тогда была единственным
 * идентификатором, а телефон никто не подтверждал.
 */
export function normalizeVerified(profile) {
  const source =
    profile && typeof profile.verified === "object" && profile.verified !== null
      ? profile.verified
      : {};
  const email =
    typeof source.email === "boolean" ? source.email : true;
  const phone =
    typeof source.phone === "boolean" ? source.phone : Boolean(profile && profile.phone);
  return { email, phone };
}

/**
 * Приводит второй фактор к полному виду. Старые записи без TOTP читаются как
 * «отключён». Секрет и хеши резервных кодов лежат в зашифрованном профиле.
 */
export function normalizeTotp(profile) {
  const source =
    profile && typeof profile.totp === "object" && profile.totp !== null ? profile.totp : {};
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

/** Сколько резервных кодов ещё не использовано. */
export function countRecoveryLeft(profile) {
  return normalizeTotp(profile).recovery.filter((entry) => !entry.usedAt).length;
}

/** Профиль с добавленными полями по умолчанию (на диске не меняется). */
function withDefaults(profile) {
  return { ...profile, verified: normalizeVerified(profile), totp: normalizeTotp(profile) };
}

function stripPassword(profile) {
  const { password: _hash, ...safe } = profile;
  return safe;
}

function recordAad(id, version, index) {
  return Buffer.from(`ita.auth.user|${version}|${id}|${index}`, "utf8");
}

function sealRecord(profile, index, keys, existingId) {
  /* id сохраняем при обновлении профиля: иначе сессия пользователя «потеряет» аккаунт. */
  const id = existingId || "u_" + crypto.randomBytes(12).toString("hex");
  const iv = crypto.randomBytes(IV_BYTES);
  const cipher = crypto.createCipheriv(CIPHER, keys.enc, iv, {
    authTagLength: TAG_BYTES
  });
  cipher.setAAD(recordAad(id, STORE_VERSION, index));

  const plaintext = JSON.stringify({ v: STORE_VERSION, ...profile });
  const data = Buffer.concat([cipher.update(plaintext, "utf8"), cipher.final()]);

  return {
    id,
    v: STORE_VERSION,
    emailIndex: index,
    iv: iv.toString("base64url"),
    tag: cipher.getAuthTag().toString("base64url"),
    data: data.toString("base64url")
  };
}

function openRecord(record, keys) {
  try {
    const decipher = crypto.createDecipheriv(
      CIPHER,
      keys.enc,
      Buffer.from(record.iv, "base64url"),
      { authTagLength: TAG_BYTES }
    );
    decipher.setAAD(recordAad(record.id, record.v, record.emailIndex));
    decipher.setAuthTag(Buffer.from(record.tag, "base64url"));

    const plaintext = Buffer.concat([
      decipher.update(Buffer.from(record.data, "base64url")),
      decipher.final()
    ]).toString("utf8");

    return JSON.parse(plaintext);
  } catch (error) {
    throw new VaultError(
      "Запись не расшифровывается: ключ не тот или файл хранилища повреждён.",
      "DECRYPT_FAILED",
      500
    );
  }
}

/* ------------------------------------------------------------------ хранилище */

function emptyStore() {
  return {
    format: STORE_FORMAT,
    version: STORE_VERSION,
    cipher: CIPHER,
    records: []
  };
}

async function readStore() {
  assertDataLocation();

  let raw;
  try {
    raw = await fsp.readFile(DATA_FILE, "utf8");
  } catch (error) {
    if (error.code === "ENOENT") return emptyStore();
    throw error;
  }

  let store;
  try {
    store = JSON.parse(raw);
  } catch (error) {
    throw new VaultError("Файл хранилища аккаунтов повреждён (не JSON).", "STORE_CORRUPT", 500);
  }

  if (
    !store ||
    store.format !== STORE_FORMAT ||
    store.version !== STORE_VERSION ||
    !Array.isArray(store.records)
  ) {
    throw new VaultError("Файл хранилища аккаунтов другого формата.", "STORE_CORRUPT", 500);
  }

  return store;
}

async function writeStore(store) {
  assertDataLocation();

  await fsp.mkdir(DATA_DIR, { recursive: true, mode: 0o700 });

  const payload = JSON.stringify(store, null, 2) + "\n";
  const tmp = `${DATA_FILE}.${process.pid}.${crypto.randomBytes(4).toString("hex")}.tmp`;

  const handle = await fsp.open(tmp, "w", 0o600);
  try {
    await handle.writeFile(payload, "utf8");
    await handle.sync();
  } finally {
    await handle.close();
  }

  /* Windows/OneDrive иногда держат файл при синхронизации или антивирусе. */
  for (let attempt = 0; attempt < 5; attempt += 1) {
    try {
      await fsp.rename(tmp, DATA_FILE);
      return;
    } catch (error) {
      if (!["EPERM", "EBUSY", "EACCES"].includes(error.code)) {
        await fsp.unlink(tmp).catch(() => {});
        throw error;
      }
      await new Promise((resolve) => setTimeout(resolve, 60 * (attempt + 1)));
    }
  }

  await fsp.writeFile(DATA_FILE, payload, { mode: 0o600 });
  await fsp.unlink(tmp).catch(() => {});
}

/* Один писатель за раз: проверка дубля и запись не должны разъезжаться. */
let writeChain = Promise.resolve();

function withLock(task) {
  const result = writeChain.then(task, task);
  writeChain = result.then(
    () => undefined,
    () => undefined
  );
  return result;
}

/* --------------------------------------------------------------------- API */

/**
 * Регистрирует аккаунт. Пароль принимается либо открытым (`password`) —
 * так делают тесты портфолио, либо уже готовым scrypt-хешем (`passwordHash`):
 * регистрация с подтверждением хеширует пароль на шаге start и не хранит
 * открытый пароль нигде, включая pending-заявку.
 *
 * @param {{email:string, firstName:string, lastName:string, phone?:string,
 *          organization:string, status:string, password?:string,
 *          passwordHash?:object, verified?:{email:boolean,phone:boolean},
 *          totp?:{secret:string, recoveryHashes:string[]},
 *          program?:string, programRole?:string, news?:boolean}} input
 */
export async function registerUser(input) {
  const keys = await getKeys();
  const index = emailIndex(input.email, keys.idx);

  let password;
  if (input.passwordHash && typeof input.passwordHash === "object") {
    password = input.passwordHash;
  } else if (typeof input.password === "string" && input.password) {
    password = await hashPassword(input.password);
  } else {
    throw new VaultError("Не передан пароль для нового аккаунта.", "PASSWORD_REQUIRED", 422);
  }

  let totp;
  if (input.totp) {
    const secret = String(input.totp.secret || "").trim().toUpperCase();
    if (!secret) {
      throw new VaultError("Не передан секрет приложения-аутентификатора.", "TOTP_SECRET_REQUIRED", 422);
    }
    totp = {
      enabled: true,
      secret,
      enabledAt: new Date().toISOString(),
      lastStep: 0,
      recovery: (Array.isArray(input.totp.recoveryHashes) ? input.totp.recoveryHashes : [])
        .filter((hash) => typeof hash === "string" && hash)
        .map((hash) => ({ hash, usedAt: null })),
    };
  } else {
    totp = { enabled: false, secret: "", enabledAt: null, lastStep: 0, recovery: [] };
  }

  return withLock(async () => {
    const store = await readStore();

    if (store.records.some((record) => record.emailIndex === index)) {
      throw new VaultError("Аккаунт с этим адресом уже существует.", "EMAIL_TAKEN", 409);
    }

    const createdAt = new Date().toISOString();
    const verified = input.verified
      ? {
          email: input.verified.email === true,
          phone: input.verified.phone === true
        }
      : { email: true, phone: Boolean(input.phone) };

    const profile = {
      firstName: input.firstName,
      lastName: input.lastName,
      email: normalizeEmail(input.email),
      phone: input.phone || "",
      organization: input.organization,
      status: input.status,
      program: input.program || "",
      programRole: input.programRole || "",
      news: Boolean(input.news),
      consent: { personalData: true, news: Boolean(input.news), at: createdAt },
      verified,
      totp,
      password,
      passwordUpdatedAt: createdAt,
      createdAt
    };

    const record = sealRecord(profile, index, keys);
    store.records.push(record);
    store.updatedAt = createdAt;
    await writeStore(store);

    return { id: record.id };
  });
}

/**
 * Расшифровывает профили для серверных задач (поддержка, выгрузка по запросу
 * субъекта данных). Хеш пароля наружу не отдаётся. В HTTP API не подключено.
 */
export async function listUsers() {
  const keys = await getKeys();
  const store = await readStore();

  return store.records.map((record) => {
    const profile = withDefaults(openRecord(record, keys));
    return { id: record.id, ...stripPassword(profile) };
  });
}

/**
 * Профиль по почте — только для восстановления пароля и проверки дублей.
 * Наружу в HTTP не отдаётся; хеш пароля из результата вырезан.
 * @param {string} email
 */
export async function findUserByEmail(email) {
  const normalized = normalizeEmail(email);
  if (!normalized) return null;

  const keys = await getKeys();
  const index = emailIndex(normalized, keys.idx);
  const store = await readStore();
  const record = store.records.find((item) => item.emailIndex === index);
  if (!record) return null;

  return { id: record.id, ...stripPassword(withDefaults(openRecord(record, keys))) };
}

/**
 * Проверяет почту и пароль. Возвращает профиль без хеша пароля либо null.
 * Для несуществующей почты выполняется scrypt по фиктивному хешу — время
 * ответа такое же, как при неверном пароле (анти-энумерация).
 * @param {string} email
 * @param {string} password
 */
export async function authenticateUser(email, password) {
  const typedPassword = typeof password === "string" ? password : "";
  if (!typedPassword) return null;

  const normalized = normalizeEmail(email);
  const keys = await getKeys();
  const store = await readStore();
  const index = emailIndex(normalized, keys.idx);
  const record = normalized ? store.records.find((item) => item.emailIndex === index) : null;

  if (!record) {
    /* Фиктивная проверка: тот же scrypt, что и для реальной записи. */
    await verifyPassword(typedPassword.slice(0, 256), await getDummyHash());
    return null;
  }

  const profile = withDefaults(openRecord(record, keys));
  if (!(await verifyPassword(typedPassword, profile.password))) return null;

  return { id: record.id, ...stripPassword(profile) };
}

/** Профиль по id для восстановления серверной сессии. Без хеша пароля. */
export async function getUserById(id) {
  if (!id) return null;

  const keys = await getKeys();
  const store = await readStore();
  const record = store.records.find((item) => item.id === id);

  if (!record) return null;

  return { id: record.id, ...stripPassword(withDefaults(openRecord(record, keys))) };
}

/**
 * Меняет пароль и обновляет passwordUpdatedAt. Все живые сессии аккаунта
 * уничтожаются (после сброса пароля старая cookie больше не действует).
 * @param {string} id
 * @param {string} newPassword
 */
export async function setUserPassword(id, newPassword) {
  if (!id) throw new VaultError("Аккаунт не найден.", "USER_NOT_FOUND", 404);
  if (typeof newPassword !== "string" || !newPassword) {
    throw new VaultError("Пароль не передан.", "PASSWORD_REQUIRED", 422);
  }

  const keys = await getKeys();
  const password = await hashPassword(newPassword);

  await withLock(async () => {
    const store = await readStore();
    const index = store.records.findIndex((record) => record.id === id);
    if (index === -1) throw new VaultError("Аккаунт не найден.", "USER_NOT_FOUND", 404);

    const record = store.records[index];
    const profile = openRecord(record, keys);
    profile.password = password;
    profile.passwordUpdatedAt = new Date().toISOString();
    profile.verified = normalizeVerified(profile);

    store.records[index] = sealRecord(profile, record.emailIndex, keys, record.id);
    store.updatedAt = profile.passwordUpdatedAt;
    await writeStore(store);
  });

  /* Сессии живут в памяти процесса: после смены пароля их нужно сжечь. */
  try {
    authSession.destroySessionsForUser?.(id);
  } catch {
    /* Сбой в памяти не должен отменять уже сохранённый пароль. */
  }

  return true;
}

/**
 * Сохраняет подтверждённый телефон и ставит verified.phone = true.
 * Неподтверждённый номер в профиль не попадает: до verify он живёт только
 * в payload челленджа.
 * @param {string} id
 * @param {string} phone
 */
export async function setUserVerifiedPhone(id, phone) {
  if (!id) throw new VaultError("Аккаунт не найден.", "USER_NOT_FOUND", 404);
  const normalizedPhone = String(phone || "").trim().replace(/\s+/g, " ");
  if (!normalizedPhone) throw new VaultError("Телефон не передан.", "PHONE_REQUIRED", 422);

  const keys = await getKeys();

  return withLock(async () => {
    const store = await readStore();
    const index = store.records.findIndex((record) => record.id === id);
    if (index === -1) throw new VaultError("Аккаунт не найден.", "USER_NOT_FOUND", 404);

    const record = store.records[index];
    const profile = openRecord(record, keys);
    const verified = normalizeVerified(profile);

    profile.phone = normalizedPhone;
    profile.verified = { email: verified.email, phone: true };

    const saved = sealRecord(profile, record.emailIndex, keys, record.id);
    store.records[index] = saved;
    store.updatedAt = new Date().toISOString();
    await writeStore(store);

    return { id: record.id, ...stripPassword(withDefaults(profile)) };
  });
}

/* ------------------------------------------- второй фактор: приложение (TOTP) */

function safeHashEqual(left, right) {
  const a = Buffer.from(String(left || ""), "utf8");
  const b = Buffer.from(String(right || ""), "utf8");
  return a.length === b.length && crypto.timingSafeEqual(a, b);
}

/**
 * Включает приложение-аутентификатор: сохраняет секрет и хеши резервных кодов.
 * Открытые резервные коды наружу отдаёт вызывающий код ровно один раз.
 * @param {string} id
 * @param {string} secret base32
 * @param {string[]} recoveryHashes SHA-256-хеши резервных кодов
 */
export async function enableTotpForUser(id, secret, recoveryHashes) {
  if (!id) throw new VaultError("Аккаунт не найден.", "USER_NOT_FOUND", 404);
  const normalizedSecret = String(secret || "").trim().toUpperCase();
  if (!normalizedSecret) {
    throw new VaultError("Не передан секрет приложения-аутентификатора.", "TOTP_SECRET_REQUIRED", 422);
  }
  const hashes = (Array.isArray(recoveryHashes) ? recoveryHashes : [])
    .filter((hash) => typeof hash === "string" && hash)
    .map((hash) => ({ hash, usedAt: null }));
  const keys = await getKeys();

  return withLock(async () => {
    const store = await readStore();
    const index = store.records.findIndex((record) => record.id === id);
    if (index === -1) throw new VaultError("Аккаунт не найден.", "USER_NOT_FOUND", 404);

    const record = store.records[index];
    const profile = openRecord(record, keys);
    const enabledAt = new Date().toISOString();
    profile.totp = {
      enabled: true,
      secret: normalizedSecret,
      enabledAt,
      lastStep: 0,
      recovery: hashes,
    };
    profile.totpUpdatedAt = enabledAt;

    store.records[index] = sealRecord(profile, record.emailIndex, keys, record.id);
    store.updatedAt = enabledAt;
    await writeStore(store);
    return { ok: true, recoveryCodesLeft: hashes.length };
  });
}

/** Отключает приложение-аутентификатор (секрет и коды удаляются). */
export async function disableTotpForUser(id) {
  if (!id) throw new VaultError("Аккаунт не найден.", "USER_NOT_FOUND", 404);
  const keys = await getKeys();

  return withLock(async () => {
    const store = await readStore();
    const index = store.records.findIndex((record) => record.id === id);
    if (index === -1) throw new VaultError("Аккаунт не найден.", "USER_NOT_FOUND", 404);

    const record = store.records[index];
    const profile = openRecord(record, keys);
    profile.totp = { enabled: false, secret: "", enabledAt: null, lastStep: 0, recovery: [] };
    profile.totpUpdatedAt = new Date().toISOString();

    store.records[index] = sealRecord(profile, record.emailIndex, keys, record.id);
    store.updatedAt = profile.totpUpdatedAt;
    await writeStore(store);
    return { ok: true };
  });
}

/**
 * Проверяет второй фактор: 6-значный код из приложения или резервный код.
 * Повторное использование одного и того же шага TOTP запрещено.
 * @param {string} id
 * @param {string} token
 * @param {{now?:number, window?:number}} [options]
 * @returns {Promise<{ok:boolean, method?:string, recoveryLeft?:number}>}
 */
export async function verifyTotpForUser(id, token, { now = Date.now(), window = 1 } = {}) {
  if (!id) throw new VaultError("Аккаунт не найден.", "USER_NOT_FOUND", 404);
  const keys = await getKeys();

  return withLock(async () => {
    const store = await readStore();
    const index = store.records.findIndex((record) => record.id === id);
    if (index === -1) throw new VaultError("Аккаунт не найден.", "USER_NOT_FOUND", 404);

    const record = store.records[index];
    const profile = openRecord(record, keys);
    const totp = normalizeTotp(profile);
    if (!totp.enabled || !totp.secret) {
      throw new VaultError("Приложение-аутентификатор не подключено.", "TOTP_NOT_ENABLED", 409);
    }

    /* 1. Обычный 6-значный код из приложения. */
    const result = verifyTotpCode(totp.secret, token, {
      now,
      window,
      lastStep: totp.lastStep || 0,
    });
    if (result.ok) {
      profile.totp = { ...totp, lastStep: result.step };
      profile.totpUpdatedAt = new Date(now).toISOString();
      store.records[index] = sealRecord(profile, record.emailIndex, keys, record.id);
      store.updatedAt = profile.totpUpdatedAt;
      await writeStore(store);
      return {
        ok: true,
        method: "totp",
        recoveryLeft: totp.recovery.filter((entry) => !entry.usedAt).length,
      };
    }

    /* 2. Одноразовый резервный код (использованные помечаем). */
    if (looksLikeRecoveryCode(token)) {
      const hash = hashRecoveryCode(token);
      const entry = totp.recovery.find((item) => !item.usedAt && safeHashEqual(item.hash, hash));
      if (entry) {
        entry.usedAt = new Date(now).toISOString();
        profile.totp = totp;
        profile.totpUpdatedAt = new Date(now).toISOString();
        store.records[index] = sealRecord(profile, record.emailIndex, keys, record.id);
        store.updatedAt = profile.totpUpdatedAt;
        await writeStore(store);
        return {
          ok: true,
          method: "recovery",
          recoveryLeft: totp.recovery.filter((item) => !item.usedAt).length,
        };
      }
    }

    return { ok: false };
  });
}

/**
 * Заменяет набор резервных кодов (старые перестают работать).
 * @param {string} id
 * @param {string[]} recoveryHashes SHA-256-хеши новых кодов
 */
export async function setTotpRecoveryCodes(id, recoveryHashes) {
  if (!id) throw new VaultError("Аккаунт не найден.", "USER_NOT_FOUND", 404);
  const hashes = (Array.isArray(recoveryHashes) ? recoveryHashes : [])
    .filter((hash) => typeof hash === "string" && hash)
    .map((hash) => ({ hash, usedAt: null }));
  const keys = await getKeys();

  return withLock(async () => {
    const store = await readStore();
    const index = store.records.findIndex((record) => record.id === id);
    if (index === -1) throw new VaultError("Аккаунт не найден.", "USER_NOT_FOUND", 404);

    const record = store.records[index];
    const profile = openRecord(record, keys);
    const totp = normalizeTotp(profile);
    if (!totp.enabled) {
      throw new VaultError("Приложение-аутентификатор не подключено.", "TOTP_NOT_ENABLED", 409);
    }

    profile.totp = { ...totp, recovery: hashes };
    profile.totpUpdatedAt = new Date().toISOString();
    store.records[index] = sealRecord(profile, record.emailIndex, keys, record.id);
    store.updatedAt = profile.totpUpdatedAt;
    await writeStore(store);
    return { ok: true, recoveryCodesLeft: hashes.length };
  });
}

/* ------------------------------------------------------------- радар навыков */

const CAREER_ROLES = new Set(["vipnet", "soc", "pentest", "kii", "crypto"]);
const CAREER_QUESTION_IDS = Array.from({ length: 12 }, (_, index) => `q${index + 1}`);

/**
 * Радар — не персональные данные, но принимаем только строго ожидаемую форму:
 * 12 ответов по 0–3 и одна из пяти ролей. Так в зашифрованный профиль нельзя
 * записать произвольный JSON.
 */
function sanitizeCareer(input) {
  if (!input || typeof input !== "object" || Array.isArray(input)) {
    throw new VaultError("Некорректный результат радара.", "CAREER_INVALID", 422);
  }

  const roleId = String(input.roleId || "");
  if (!CAREER_ROLES.has(roleId)) {
    throw new VaultError("Неизвестная роль радара.", "CAREER_ROLE_INVALID", 422);
  }

  if (!input.answers || typeof input.answers !== "object" || Array.isArray(input.answers)) {
    throw new VaultError("Не найдены ответы радара.", "CAREER_ANSWERS_INVALID", 422);
  }

  const answers = {};
  for (const questionId of CAREER_QUESTION_IDS) {
    const value = input.answers[questionId];
    if (!Number.isInteger(value) || value < 0 || value > 3) {
      throw new VaultError("Ответы радара должны быть числами 0–3.", "CAREER_ANSWERS_INVALID", 422);
    }
    answers[questionId] = value;
  }

  const savedAt = new Date().toISOString();
  return {
    version: 1,
    roleId,
    answers,
    savedAt,
    updatedAt: savedAt
  };
}

/** Удаляет сохранённый радар из зашифрованного профиля. */
export async function deleteCareerForUser(id) {
  if (!id) throw new VaultError("Аккаунт не найден.", "USER_NOT_FOUND", 404);
  const keys = await getKeys();

  return withLock(async () => {
    const store = await readStore();
    const index = store.records.findIndex((record) => record.id === id);
    if (index === -1) throw new VaultError("Аккаунт не найден.", "USER_NOT_FOUND", 404);

    const record = store.records[index];
    const profile = openRecord(record, keys);
    delete profile.career;
    delete profile.careerUpdatedAt;
    profile.verified = normalizeVerified(profile);

    store.records[index] = sealRecord(profile, record.emailIndex, keys, record.id);
    store.updatedAt = new Date().toISOString();
    await writeStore(store);
    return true;
  });
}

/** Сохраняет результат радара в зашифрованный профиль пользователя. */
export async function saveCareerForUser(id, input) {
  if (!id) throw new VaultError("Аккаунт не найден.", "USER_NOT_FOUND", 404);
  const career = sanitizeCareer(input);
  const keys = await getKeys();

  return withLock(async () => {
    const store = await readStore();
    const index = store.records.findIndex((record) => record.id === id);
    if (index === -1) throw new VaultError("Аккаунт не найден.", "USER_NOT_FOUND", 404);

    const record = store.records[index];
    const profile = openRecord(record, keys);
    profile.career = career;
    profile.careerUpdatedAt = career.updatedAt;
    profile.verified = normalizeVerified(profile);

    /* id и blind index сохраняем: сессия пользователя должна остаться живой. */
    store.records[index] = sealRecord(profile, record.emailIndex, keys, record.id);
    store.updatedAt = career.updatedAt;
    await writeStore(store);
    return career;
  });
}
