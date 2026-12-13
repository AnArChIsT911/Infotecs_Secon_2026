/* ============================================================================
   ИнфоТеКС Академия — модуль «Крипто-верифицируемое портфолио»
   Зашифрованное хранилище портфолио (только сервер).

   В хранилище лежат:
     - выданные сертификаты: канонический подписанный payload, подпись,
       публичный идентификатор, статус отзыва;
     - прогресс практикума: какие лабораторные работы и с каким результатом
       реально пройдены.

   Почему шифрование: в сертификате есть ФИО выпускника, то есть
   персональные данные. Хранить их открытым текстом на диске нельзя —
   используем AES-256-GCM, как в существующем auth-vault проекта.

   Ключ хранилища (32 байта):
     PORTFOLIO_STORE_KEY        hex/base64 (продакшен, из секрет-менеджера)
     PORTFOLIO_STORE_KEY_FILE   файл вне проекта (по умолчанию
                                ~/.infotecs-academy/portfolio-store.key)
   Каталог данных:
     PORTFOLIO_DATA_DIR         по умолчанию <repo>/storage/portfolio
                                (в git не попадает, статикой не отдаётся)

   Целостность файла проверяет GCM-тег: подмена байтов даёт ошибку
   расшифровки, а не «тихо другие данные».
   ========================================================================== */

import crypto from "node:crypto";
import fsp from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { PortfolioError } from "./errors.mjs";
import { randomToken } from "./canonical.mjs";

const HERE = path.dirname(fileURLToPath(import.meta.url));
const REPO_ROOT = path.resolve(HERE, "..", "..");
const PUBLISH_DIR = path.resolve(REPO_ROOT, "build-react");

const STORE_FORMAT = "infotecs-academy/portfolio-store";
const STORE_VERSION = 1;
const CIPHER = "aes-256-gcm";
const IV_BYTES = 12;
const TAG_BYTES = 16;
const KEY_BYTES = 32;
const AAD = Buffer.from(`${STORE_FORMAT}|${STORE_VERSION}`, "utf8");

export const DEFAULT_KEY_FILE = path.resolve(
  process.env.PORTFOLIO_STORE_KEY_FILE ||
    path.join(os.homedir(), ".infotecs-academy", "portfolio-store.key")
);

/** Ленивое чтение путей: тесты меняют переменные окружения между запусками. */
export function storePaths() {
  const dir = path.resolve(
    process.env.PORTFOLIO_DATA_DIR || path.join(REPO_ROOT, "storage", "portfolio")
  );
  return {
    dir,
    file: path.join(dir, "portfolio.enc"),
    keyFile: path.resolve(process.env.PORTFOLIO_STORE_KEY_FILE || DEFAULT_KEY_FILE)
  };
}

function isSameOrInside(child, parent) {
  const relative = path.relative(path.resolve(parent), path.resolve(child));
  return relative === "" || (!relative.startsWith("..") && !path.isAbsolute(relative));
}

function assertSafeLocation(dir, keyFile) {
  if (isSameOrInside(dir, PUBLISH_DIR)) {
    throw new PortfolioError(
      "PORTFOLIO_DATA_DIR указывает внутрь build-react: каталог публикуется статикой.",
      "DATA_DIR_PUBLIC",
      500
    );
  }
  if (isSameOrInside(keyFile, PUBLISH_DIR)) {
    throw new PortfolioError(
      "Ключ хранилища оказался внутри публикуемой папки build-react.",
      "KEY_IN_PUBLIC_DIR",
      500
    );
  }
}

function decodeStoreKey(raw) {
  const text = String(raw || "").trim();
  if (!text) return null;

  const stripped = text.replace(/^(hex|base64):/i, "");
  if (/^[0-9a-fA-F]{64}$/.test(stripped)) return Buffer.from(stripped, "hex");

  const buf = Buffer.from(stripped.replace(/-/g, "+").replace(/_/g, "/"), "base64");
  return buf.length === KEY_BYTES ? buf : null;
}

let cachedKey = null;

async function loadStoreKey() {
  if (cachedKey) return cachedKey;

  const fromEnv = String(process.env.PORTFOLIO_STORE_KEY || "").trim();
  if (fromEnv) {
    const key = decodeStoreKey(fromEnv);
    if (!key) {
      throw new PortfolioError(
        "PORTFOLIO_STORE_KEY должен содержать 32 байта в hex или base64.",
        "STORE_KEY_INVALID",
        500
      );
    }
    cachedKey = key;
    return cachedKey;
  }

  const { keyFile } = storePaths();
  let raw;
  try {
    raw = await fsp.readFile(keyFile, "utf8");
  } catch (error) {
    if (error.code !== "ENOENT") throw error;

    await fsp.mkdir(path.dirname(keyFile), { recursive: true, mode: 0o700 });
    const created = crypto.randomBytes(KEY_BYTES).toString("base64") + "\n";
    try {
      await fsp.writeFile(keyFile, created, { flag: "wx", mode: 0o600 });
      console.log(`  ✚ создан ключ хранилища портфолио: ${keyFile}`);
    } catch (error) {
      if (error.code !== "EEXIST") throw error;
    }
    raw = await fsp.readFile(keyFile, "utf8");
  }

  const key = decodeStoreKey(raw);
  if (!key) {
    throw new PortfolioError(
      `Файл ключа хранилища ${keyFile} повреждён: нужны 32 байта в base64 или hex.`,
      "STORE_KEY_INVALID",
      500
    );
  }
  cachedKey = key;
  return cachedKey;
}

/* ------------------------------------------------------------------ модель */

export function emptyStore() {
  const now = new Date().toISOString();
  return {
    format: STORE_FORMAT,
    version: STORE_VERSION,
    createdAt: now,
    updatedAt: now,
    certificates: [],
    progress: []
  };
}

function validateStoreShape(store) {
  if (!store || typeof store !== "object") return false;
  if (store.format !== STORE_FORMAT || store.version !== STORE_VERSION) return false;
  if (!Array.isArray(store.certificates) || !Array.isArray(store.progress)) return false;
  return true;
}

/* --------------------------------------------------------------- файл/крипта */

function encryptStore(store, key) {
  const iv = crypto.randomBytes(IV_BYTES);
  const cipher = crypto.createCipheriv(CIPHER, key, iv, { authTagLength: TAG_BYTES });
  cipher.setAAD(AAD);

  const plaintext = JSON.stringify(store);
  const data = Buffer.concat([cipher.update(plaintext, "utf8"), cipher.final()]);

  return {
    format: STORE_FORMAT,
    version: STORE_VERSION,
    cipher: CIPHER,
    iv: iv.toString("base64url"),
    tag: cipher.getAuthTag().toString("base64url"),
    data: data.toString("base64url"),
    updatedAt: store.updatedAt
  };
}

function decryptStore(envelope, key) {
  try {
    const decipher = crypto.createDecipheriv(
      CIPHER,
      key,
      Buffer.from(envelope.iv, "base64url"),
      { authTagLength: TAG_BYTES }
    );
    decipher.setAAD(AAD);
    decipher.setAuthTag(Buffer.from(envelope.tag, "base64url"));

    const plaintext = Buffer.concat([
      decipher.update(Buffer.from(envelope.data, "base64url")),
      decipher.final()
    ]).toString("utf8");

    const store = JSON.parse(plaintext);
    if (!validateStoreShape(store)) throw new Error("bad shape");
    return store;
  } catch {
    throw new PortfolioError(
      "Хранилище портфолио не расшифровывается: неверный ключ или файл повреждён.",
      "STORE_CORRUPT",
      500
    );
  }
}

export async function readStore() {
  const key = await loadStoreKey();
  const { dir, file, keyFile } = storePaths();
  assertSafeLocation(dir, keyFile);

  let raw;
  try {
    raw = await fsp.readFile(file, "utf8");
  } catch (error) {
    if (error.code === "ENOENT") return emptyStore();
    throw error;
  }

  let envelope;
  try {
    envelope = JSON.parse(raw);
  } catch {
    throw new PortfolioError(
      "Файл хранилища портфолио повреждён (не JSON).",
      "STORE_CORRUPT",
      500
    );
  }

  if (
    !envelope ||
    envelope.format !== STORE_FORMAT ||
    envelope.version !== STORE_VERSION ||
    envelope.cipher !== CIPHER
  ) {
    throw new PortfolioError(
      "Файл хранилища портфолио другого формата.",
      "STORE_CORRUPT",
      500
    );
  }

  return decryptStore(envelope, key);
}

async function writeStore(store, key) {
  const { dir, file, keyFile } = storePaths();
  assertSafeLocation(dir, keyFile);
  await fsp.mkdir(dir, { recursive: true, mode: 0o700 });

  const envelope = encryptStore(store, key);
  const payload = JSON.stringify(envelope, null, 2) + "\n";
  const tmp = `${file}.${process.pid}.${randomToken(4)}.tmp`;

  const handle = await fsp.open(tmp, "w", 0o600);
  try {
    await handle.writeFile(payload, "utf8");
    await handle.sync();
  } finally {
    await handle.close();
  }

  /* Windows/OneDrive/антивирус иногда держат файл при синхронизации. */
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

/* Один писатель за раз: чтение-изменение-запись не должно разъезжаться. */
let writeChain = Promise.resolve();

function withLock(task) {
  const result = writeChain.then(task, task);
  writeChain = result.then(
    () => undefined,
    () => undefined
  );
  return result;
}

/**
 * Атомарно меняет хранилище.
 * @template T
 * @param {(store: ReturnType<typeof emptyStore>) => T | Promise<T>} mutator
 * @returns {Promise<T>}
 */
export async function updateStore(mutator) {
  return withLock(async () => {
    const key = await loadStoreKey();
    const store = await readStore();
    const draft = structuredClone(store);
    const result = await mutator(draft);
    draft.format = STORE_FORMAT;
    draft.version = STORE_VERSION;
    draft.updatedAt = new Date().toISOString();
    await writeStore(draft, key);
    return result;
  });
}

/** Только для тестов: сбрасывает кэш ключа хранилища. */
export function resetStoreKeyCache() {
  cachedKey = null;
}

/** Диагностика для стартового баннера сервера (без секретов). */
export function getStoreInfo() {
  const { dir, file, keyFile } = storePaths();
  return {
    dir,
    file,
    keyFile,
    keyFromEnv: Boolean(String(process.env.PORTFOLIO_STORE_KEY || "").trim()),
    insidePublicDir: isSameOrInside(dir, PUBLISH_DIR)
  };
}
