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
   - Мастер-ключ в 32 байта задаётся переменной AUTH_MASTER_KEY либо
     создаётся автоматически в файле ВНЕ проекта (по умолчанию
     ~/.infotecs-academy/auth-master.key, права 0600). Файл данных и файл
     ключа лежат в разных каталогах: копия data-файла без ключа бесполезна.
   - Хранилище по умолчанию лежит в <repo>/storage/auth/ — вне публикуемой
     папки build/, поэтому статический сервер и GitHub Pages его не отдают.

   Файл подключается только из server.mjs. В браузер он не попадает:
   статический сервер запрещает отдачу /lib/ (см. DENY_SEGMENTS).
   ========================================================================== */

import crypto from "node:crypto";
import fsp from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";

const HERE = path.dirname(fileURLToPath(import.meta.url));
const REPO_ROOT = path.resolve(HERE, "..", "..");
const PUBLIC_DIR = path.resolve(REPO_ROOT, "build-react");

const DATA_DIR = path.resolve(
  process.env.AUTH_DATA_DIR || path.join(REPO_ROOT, "storage", "auth")
);
const DATA_FILE = path.join(DATA_DIR, "users.enc");
const KEY_FILE = path.resolve(
  process.env.AUTH_KEY_FILE ||
    path.join(os.homedir(), ".infotecs-academy", "auth-master.key")
);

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

/* --------------------------------------------------------------- мастер-ключ */

function isSameOrInside(child, parent) {
  const relative = path.relative(path.resolve(parent), path.resolve(child));
  return relative === "" || (!relative.startsWith("..") && !path.isAbsolute(relative));
}

/* Хранилище не должно попадать в публикуемую папку: её отдаёт статика. */
function assertDataLocation() {
  if (isSameOrInside(DATA_DIR, PUBLIC_DIR)) {
    throw new VaultError(
      "AUTH_DATA_DIR указывает внутрь build/: каталог публикуется статикой, так хранить нельзя.",
      "DATA_DIR_PUBLIC",
      500
    );
  }
}

function decodeKey(raw) {
  const text = String(raw || "").trim();
  if (!text) return null;

  if (/^hex:/i.test(text)) {
    const hex = text.slice(4).trim();
    if (!/^[0-9a-f]{64}$/i.test(hex)) return null;
    return Buffer.from(hex, "hex");
  }

  if (/^base64:/i.test(text)) {
    const buf = Buffer.from(text.slice(7).trim().replace(/-/g, "+").replace(/_/g, "/"), "base64");
    return buf.length === KEY_BYTES ? buf : null;
  }

  if (/^[0-9a-f]{64}$/i.test(text)) return Buffer.from(text, "hex");

  const buf = Buffer.from(text.replace(/-/g, "+").replace(/_/g, "/"), "base64");
  return buf.length === KEY_BYTES ? buf : null;
}

async function loadMasterKey() {
  const fromEnv = process.env.AUTH_MASTER_KEY;
  if (fromEnv && fromEnv.trim()) {
    const key = decodeKey(fromEnv);
    if (!key) {
      throw new VaultError(
        "AUTH_MASTER_KEY должен содержать 32 байта: hex (64 символа) или base64.",
        "KEY_INVALID",
        500
      );
    }
    return { key, fromEnv: true };
  }

  let raw;
  try {
    raw = await fsp.readFile(KEY_FILE, "utf8");
  } catch (error) {
    if (error.code !== "ENOENT") throw error;

    /* Ключ создаётся один раз и живёт отдельно от файла данных. */
    await fsp.mkdir(path.dirname(KEY_FILE), { recursive: true, mode: 0o700 });
    const created = crypto.randomBytes(KEY_BYTES).toString("base64") + "\n";
    try {
      await fsp.writeFile(KEY_FILE, created, { flag: "wx", mode: 0o600 });
      console.log(`  ✚ создан мастер-ключ шифрования: ${KEY_FILE}`);
    } catch (error) {
      if (error.code !== "EEXIST") throw error; /* параллельный запуск */
    }
    raw = await fsp.readFile(KEY_FILE, "utf8");
  }

  const key = decodeKey(raw);
  if (!key) {
    throw new VaultError(
      `Файл ключа ${KEY_FILE} повреждён: нужны 32 байта в base64 или hex.`,
      "KEY_INVALID",
      500
    );
  }
  return { key, fromEnv: false };
}

let cachedKeys = null;

async function getKeys() {
  if (cachedKeys) return cachedKeys;
  const { key } = await loadMasterKey();
  const derive = (label) =>
    Buffer.from(
      crypto.hkdfSync(
        "sha256",
        key,
        Buffer.alloc(0),
        Buffer.from(`infotecs-academy/auth/${label}/v1`, "utf8"),
        KEY_BYTES
      )
    );
  cachedKeys = { enc: derive("enc"), idx: derive("index") };
  return cachedKeys;
}

export function getVaultInfo() {
  return {
    dataFile: DATA_FILE,
    keyFile: KEY_FILE,
    keyFromEnv: Boolean(process.env.AUTH_MASTER_KEY && process.env.AUTH_MASTER_KEY.trim()),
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

function recordAad(id, version, index) {
  return Buffer.from(`ita.auth.user|${version}|${id}|${index}`, "utf8");
}

function sealRecord(profile, index, keys) {
  const id = "u_" + crypto.randomBytes(12).toString("hex");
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
 * Регистрирует аккаунт. Профиль шифруется целиком, возвращается только
 * случайный id — ни почта, ни имя наружу не отдаются.
 * @param {{email:string,firstName:string,lastName:string,phone?:string,
 *          organization:string,status:string,password:string,news?:boolean}} input
 */
export async function registerUser(input) {
  const keys = await getKeys();
  const index = emailIndex(input.email, keys.idx);

  return withLock(async () => {
    const store = await readStore();

    if (store.records.some((record) => record.emailIndex === index)) {
      throw new VaultError("Аккаунт с этим адресом уже существует.", "EMAIL_TAKEN", 409);
    }

    const createdAt = new Date().toISOString();
    const password = await hashPassword(input.password);

    const profile = {
      firstName: input.firstName,
      lastName: input.lastName,
      email: normalizeEmail(input.email),
      phone: input.phone || "",
      organization: input.organization,
      status: input.status,
      news: Boolean(input.news),
      consent: { personalData: true, news: Boolean(input.news), at: createdAt },
      password,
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
    const { password, ...profile } = openRecord(record, keys);
    return { id: record.id, ...profile };
  });
}

/**
 * Проверяет почту и пароль. Возвращает профиль без хеша пароля либо null.
 * Наружу через HTTP отдаётся только после проверки; ответ не различает
 * «нет такого адреса» и «неверный пароль».
 * @param {string} email
 * @param {string} password
 */
export async function authenticateUser(email, password) {
  const normalized = normalizeEmail(email);
  if (!normalized || typeof password !== "string" || !password) return null;

  const keys = await getKeys();
  const index = emailIndex(normalized, keys.idx);
  const store = await readStore();
  const record = store.records.find((item) => item.emailIndex === index);

  if (!record) return null;

  const profile = openRecord(record, keys);
  if (!(await verifyPassword(password, profile.password))) return null;

  const { password: _hash, ...safe } = profile;
  return { id: record.id, ...safe };
}

/** Профиль по id для восстановления серверной сессии. Без хеша пароля. */
export async function getUserById(id) {
  if (!id) return null;

  const keys = await getKeys();
  const store = await readStore();
  const record = store.records.find((item) => item.id === id);

  if (!record) return null;

  const { password: _hash, ...profile } = openRecord(record, keys);
  return { id: record.id, ...profile };
}
