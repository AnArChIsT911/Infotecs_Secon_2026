#!/usr/bin/env node
/* ============================================================================
   ИнфоТеКС Академия — единый мастер-ключ серверного шифрования.

   Один 32-байтовый ключ на всё серверное хранилище; из него выводятся
   отдельные ключи для разных задач (HKDF-SHA256), поэтому утечка одного
   производного ключа не раскрывает остальные.

   Откуда берётся ключ:
     AUTH_MASTER_KEY   — hex:<64 hex>, base64:<...> или 32 сырых байта;
     AUTH_KEY_FILE     — файл с ключом (по умолчанию
                         ~/.infotecs-academy/auth-master.key, права 0600,
                         каталог 0700); создаётся при первом запуске.

   Совместимость: deriveKey("auth/enc") и deriveKey("auth/index") обязаны
   совпадать с ключами прежнего auth-vault.mjs (info
   "infotecs-academy/auth/enc/v1" и ".../index/v1"), иначе уже сохранённый
   storage/auth/users.enc перестанет читаться.

   Модуль только для сервера: в браузер он не попадает.
   ========================================================================== */

import crypto from "node:crypto";
import fsp from "node:fs/promises";
import os from "node:os";
import path from "node:path";

const KEY_BYTES = 32;
const INFO_PREFIX = "infotecs-academy";

export class MasterKeyError extends Error {
  constructor(message, code = "KEY_INVALID", status = 500) {
    super(message);
    this.name = "MasterKeyError";
    this.code = code;
    this.status = status;
  }
}

/* Путь к файлу ключа. Читается лениво: тесты меняют env между запусками. */
export function getMasterKeyFile() {
  const configured = String(process.env.AUTH_KEY_FILE || "").trim();
  const raw = configured || "~/.infotecs-academy/auth-master.key";
  /* На Windows "~" не раскрывается ни shell-ом, ни path.resolve. */
  const expanded = raw.startsWith("~/") || raw.startsWith("~\\")
    ? path.join(os.homedir(), raw.slice(2))
    : raw;
  return path.resolve(expanded);
}

export function hasMasterKeyInEnv() {
  return Boolean(String(process.env.AUTH_MASTER_KEY || "").trim());
}

/** Информация для логов/диагностики: где ключ, но не сам ключ. */
export function getKeyInfo() {
  return { keyFile: getMasterKeyFile(), keyFromEnv: hasMasterKeyInEnv() };
}

/** Разбирает ключ из env или файла. Возвращает Buffer(32) либо null. */
export function decodeMasterKey(raw) {
  const text = String(raw == null ? "" : raw).trim();
  if (!text) return null;

  if (/^hex:/i.test(text)) {
    const hex = text.slice(4).trim();
    return /^[0-9a-f]{64}$/i.test(hex) ? Buffer.from(hex, "hex") : null;
  }

  if (/^base64:/i.test(text)) {
    const base = text.slice(7).trim().replace(/-/g, "+").replace(/_/g, "/");
    const buf = Buffer.from(base, "base64");
    return buf.length === KEY_BYTES ? buf : null;
  }

  if (/^[0-9a-f]{64}$/i.test(text)) return Buffer.from(text, "hex");

  const b64 = Buffer.from(text.replace(/-/g, "+").replace(/_/g, "/"), "base64");
  if (b64.length === KEY_BYTES) return b64;

  /* «Сырой» ключ: ровно 32 байта без префикса. */
  const rawBytes = Buffer.from(text, "binary");
  if (rawBytes.length === KEY_BYTES) return rawBytes;

  return null;
}

async function loadMasterKey() {
  const fromEnv = String(process.env.AUTH_MASTER_KEY || "").trim();
  if (fromEnv) {
    const key = decodeMasterKey(fromEnv);
    if (!key) {
      throw new MasterKeyError(
        "AUTH_MASTER_KEY должен содержать 32 байта: hex (64 символа), base64 или 32 сырых байта.",
        "KEY_INVALID",
        500
      );
    }
    return key;
  }

  const file = getMasterKeyFile();
  let raw;
  try {
    raw = await fsp.readFile(file, "utf8");
  } catch (error) {
    if (error.code !== "ENOENT") throw error;

    /* Ключ создаётся один раз и хранится вне репозитория. */
    await fsp.mkdir(path.dirname(file), { recursive: true, mode: 0o700 });
    const created = crypto.randomBytes(KEY_BYTES).toString("base64") + "\n";
    try {
      await fsp.writeFile(file, created, { flag: "wx", mode: 0o600 });
      console.log(`  ✚ создан мастер-ключ шифрования: ${file}`);
    } catch (writeError) {
      if (writeError.code !== "EEXIST") throw writeError; /* параллельный запуск */
    }
    raw = await fsp.readFile(file, "utf8");
  }

  const key = decodeMasterKey(raw);
  if (!key) {
    throw new MasterKeyError(
      `Файл ключа ${file} повреждён: нужны 32 байта в base64, hex или сырые.`,
      "KEY_INVALID",
      500
    );
  }
  return key;
}

let cachedKeyPromise = null;

/**
 * Мастер-ключ (32 байта). Читается один раз за процесс.
 * @returns {Promise<Buffer>}
 */
export function getMasterKey() {
  if (!cachedKeyPromise) {
    cachedKeyPromise = loadMasterKey().catch((error) => {
      cachedKeyPromise = null;
      throw error;
    });
  }
  return cachedKeyPromise;
}

/**
 * Производный ключ для конкретной задачи.
 * HKDF-SHA256(key, salt = пусто, info = `infotecs-academy/<label>/v1`).
 * @param {string} label например "auth/enc", "admin/enc", "leads/enc"
 * @param {number} length длина в байтах
 * @returns {Promise<Buffer>}
 */
export async function deriveKey(label, length = KEY_BYTES) {
  const name = String(label || "").trim();
  if (!name) throw new MasterKeyError("Не указана метка производного ключа.", "KEY_LABEL_INVALID", 500);
  if (!Number.isInteger(length) || length < 16 || length > 64) {
    throw new MasterKeyError("Недопустимая длина производного ключа.", "KEY_LENGTH_INVALID", 500);
  }

  const master = await getMasterKey();
  const derived = crypto.hkdfSync(
    "sha256",
    master,
    Buffer.alloc(0),
    Buffer.from(`${INFO_PREFIX}/${name}/v1`, "utf8"),
    length
  );
  return Buffer.from(derived);
}

/** Только для тестов: сбрасывает закэшированный ключ. */
export function resetMasterKeyCacheForTests() {
  cachedKeyPromise = null;
}
