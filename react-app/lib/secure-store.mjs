#!/usr/bin/env node
/* ============================================================================
   ИнфоТеКС Академия — шифрованные файлы и append-only строки (только сервер).

   Примитивы поверх мастер-ключа из master-key.mjs:

     sealJson(value, { key, aad })   → конверт { v, cipher, iv, tag, data }
     openJson(envelope, { key, aad })→ исходное значение
     createSecureFile({ file, label, aad }) → { readJson, writeJson,
                                               appendLine, readLines }

   Формат конверта: AES-256-GCM, случайный IV на каждую запись, тег
   аутентификации проверяется при чтении. Каталог создаётся с правами 0700,
   файлы пишутся атомарно (tmp + rename) с правами 0600.

   Заявки конструктора (персональные данные) хранятся append-only: каждая
   строка файла — отдельный конверт, поэтому дописывание не перечитывает всё.

   Ключи выводятся через deriveKey(label) — отдельный ключ на каждый файл.
   ========================================================================== */

import crypto from "node:crypto";
import fsp from "node:fs/promises";
import path from "node:path";
import { deriveKey } from "./master-key.mjs";

const CIPHER = "aes-256-gcm";
const IV_BYTES = 12;
const TAG_BYTES = 16;
const FORMAT = "infotecs-academy/secure-store";
const VERSION = 1;

export class SecureStoreError extends Error {
  constructor(message, code = "SECURE_STORE_ERROR", status = 500) {
    super(message);
    this.name = "SecureStoreError";
    this.code = code;
    this.status = status;
  }
}

function aadFor(label, aad) {
  if (aad && Buffer.isBuffer(aad)) return aad;
  return Buffer.from(`${FORMAT}|${label}`, "utf8");
}

/**
 * Шифрует произвольное JSON-значение.
 * @param {unknown} value
 * @param {{ key: Buffer, label?: string, aad?: Buffer }} options
 * @returns {{ v: number, cipher: string, iv: string, tag: string, data: string }}
 */
export function sealJson(value, { key, label = "default", aad } = {}) {
  if (!Buffer.isBuffer(key) || key.length !== 32) {
    throw new SecureStoreError("Нужен ключ шифрования 32 байта.", "KEY_INVALID", 500);
  }

  const iv = crypto.randomBytes(IV_BYTES);
  const cipher = crypto.createCipheriv(CIPHER, key, iv, { authTagLength: TAG_BYTES });
  cipher.setAAD(aadFor(label, aad));

  const plaintext = Buffer.from(JSON.stringify(value), "utf8");
  const data = Buffer.concat([cipher.update(plaintext), cipher.final()]);

  return {
    v: VERSION,
    cipher: CIPHER,
    iv: iv.toString("base64url"),
    tag: cipher.getAuthTag().toString("base64url"),
    data: data.toString("base64url"),
  };
}

/**
 * Расшифровывает конверт sealJson. Бросает SecureStoreError при подмене.
 * @param {any} envelope
 * @param {{ key: Buffer, label?: string, aad?: Buffer }} options
 */
export function openJson(envelope, { key, label = "default", aad } = {}) {
  if (!Buffer.isBuffer(key) || key.length !== 32) {
    throw new SecureStoreError("Нужен ключ шифрования 32 байта.", "KEY_INVALID", 500);
  }
  if (!envelope || envelope.cipher !== CIPHER || !envelope.iv || !envelope.tag || !envelope.data) {
    throw new SecureStoreError("Шифрованный конверт другого формата.", "ENVELOPE_INVALID", 500);
  }

  try {
    const decipher = crypto.createDecipheriv(CIPHER, key, Buffer.from(envelope.iv, "base64url"), {
      authTagLength: TAG_BYTES,
    });
    decipher.setAAD(aadFor(label, aad));
    decipher.setAuthTag(Buffer.from(envelope.tag, "base64url"));
    const plaintext = Buffer.concat([
      decipher.update(Buffer.from(envelope.data, "base64url")),
      decipher.final(),
    ]).toString("utf8");
    return JSON.parse(plaintext);
  } catch {
    throw new SecureStoreError(
      "Файл не расшифровывается: неверный ключ или данные повреждены.",
      "DECRYPT_FAILED",
      500
    );
  }
}

async function ensureDir(dir) {
  await fsp.mkdir(dir, { recursive: true, mode: 0o700 });
}

/* Атомарная запись. На Windows/OneDrive rename иногда блокируется. */
async function writeFileAtomic(file, payload, mode = 0o600) {
  const tmp = `${file}.${process.pid}.${crypto.randomBytes(4).toString("hex")}.tmp`;
  const handle = await fsp.open(tmp, "w", mode);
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

  await fsp.writeFile(file, payload, { mode });
  await fsp.unlink(tmp).catch(() => {});
}

/**
 * Шифрованный файл: JSON целиком либо append-only строки.
 * @param {{ file: string, label: string }} options
 */
export function createSecureFile({ file, label }) {
  const target = path.resolve(file);
  const dir = path.dirname(target);
  let keyPromise = null;

  function key() {
    if (!keyPromise) {
      keyPromise = deriveKey(label).catch((error) => {
        keyPromise = null;
        throw error;
      });
    }
    return keyPromise;
  }

  async function readJson(fallback = null) {
    let raw;
    try {
      raw = await fsp.readFile(target, "utf8");
    } catch (error) {
      if (error.code === "ENOENT") return fallback;
      throw error;
    }
    const envelope = JSON.parse(raw);
    return openJson(envelope, { key: await key(), label });
  }

  async function writeJson(value) {
    await ensureDir(dir);
    const envelope = sealJson(value, { key: await key(), label });
    await writeFileAtomic(target, JSON.stringify(envelope) + "\n", 0o600);
  }

  async function appendLine(value) {
    await ensureDir(dir);
    const envelope = sealJson(value, { key: await key(), label });
    await fsp.appendFile(target, JSON.stringify(envelope) + "\n", { encoding: "utf8", mode: 0o600 });
  }

  async function readLines() {
    let raw;
    try {
      raw = await fsp.readFile(target, "utf8");
    } catch (error) {
      if (error.code === "ENOENT") return [];
      throw error;
    }

    const fileKey = await key();
    const values = [];
    for (const line of raw.split("\n")) {
      if (!line.trim()) continue;
      let envelope;
      try {
        envelope = JSON.parse(line);
      } catch {
        /* Не даём битой строке сломать весь список. */
        continue;
      }
      try {
        values.push(openJson(envelope, { key: fileKey, label }));
      } catch {
        continue;
      }
    }
    return values;
  }

  return { file: target, dir, readJson, writeJson, appendLine, readLines };
}
