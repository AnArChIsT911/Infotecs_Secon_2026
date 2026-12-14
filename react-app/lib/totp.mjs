#!/usr/bin/env node
/* ============================================================================
   ИнфоТеКС Академия — TOTP (одноразовые коды из приложения-аутентификатора).

   Реализация RFC 6238 (TOTP) поверх RFC 4226 (HOTP), без зависимостей:
   - секрет 160 бит в base32 (совместимо с Google Authenticator, Яндекс Ключ,
     Aegis, Microsoft Authenticator и т.п.);
   - SHA-1, 6 цифр, период 30 секунд (стандартные параметры otpauth://);
   - проверка принимает соседние шаги (±1) на случай расхождения часов и
     запрещает повторное использование уже принятого шага (lastStep);
   - резервные коды: 8 одноразовых кодов, в хранилище только SHA-256-хеши.

   Секрет и резервные коды — секреты пользователя/администратора: модуль
   серверный, наружу отдаются только в момент подключения и только владельцу.
   ========================================================================== */

import crypto from "node:crypto";

export const DIGITS = 6;
export const PERIOD_SECONDS = 30;
export const ALGORITHM = "SHA1";
export const ISSUER = "ИнфоТеКС Академия";
export const RECOVERY_CODE_COUNT = 8;

const BASE32_ALPHABET = "ABCDEFGHIJKLMNOPQRSTUVWXYZ234567";
/* Только однозначные символы: без 0/O, 1/I/L, чтобы коды не путать при вводе. */
const RECOVERY_ALPHABET = "ABCDEFGHJKMNPQRSTUVWXYZ23456789";

/** Кодирует буфер в base32 без «=» (RFC 4648, алфавит IMAP). */
export function base32Encode(buffer) {
  const bytes = Buffer.isBuffer(buffer) ? buffer : Buffer.from(buffer);
  let bits = 0;
  let value = 0;
  let output = "";

  for (const byte of bytes) {
    value = (value << 8) | byte;
    bits += 8;
    while (bits >= 5) {
      output += BASE32_ALPHABET[(value >>> (bits - 5)) & 31];
      bits -= 5;
    }
  }
  if (bits > 0) {
    output += BASE32_ALPHABET[(value << (5 - bits)) & 31];
  }
  return output;
}

/** Декодирует base32 (пробелы, дефисы, регистр и «=» игнорируются). */
export function base32Decode(input) {
  const text = String(input || "")
    .toUpperCase()
    .replace(/[\s-]/g, "")
    .replace(/=+$/g, "");
  if (!text || /[^A-Z2-7]/.test(text)) {
    throw new Error("Некорректный base32-секрет");
  }

  let bits = 0;
  let value = 0;
  const bytes = [];

  for (const character of text) {
    const index = BASE32_ALPHABET.indexOf(character);
    value = (value << 5) | index;
    bits += 5;
    if (bits >= 8) {
      bytes.push((value >>> (bits - 8)) & 0xff);
      bits -= 8;
    }
  }
  return Buffer.from(bytes);
}

/** Случайный секрет для приложения-аутентификатора (160 бит). */
export function generateSecret(bytes = 20) {
  return base32Encode(crypto.randomBytes(bytes));
}

/** Шаг времени TOTP (номер 30-секундного окна). */
export function stepAt(now = Date.now()) {
  return Math.floor(now / 1000 / PERIOD_SECONDS);
}

/** HOTP-код для конкретного счётчика (RFC 4226). */
export function hotp(secret, counter, digits = DIGITS) {
  const key = typeof secret === "string" ? base32Decode(secret) : secret;
  const buffer = Buffer.alloc(8);
  let value = BigInt(counter);
  for (let index = 7; index >= 0; index -= 1) {
    buffer[index] = Number(value & 0xffn);
    value >>= 8n;
  }

  const digest = crypto.createHmac("sha1", key).update(buffer).digest();
  const offset = digest[digest.length - 1] & 0x0f;
  const binary =
    ((digest[offset] & 0x7f) << 24) |
    ((digest[offset + 1] & 0xff) << 16) |
    ((digest[offset + 2] & 0xff) << 8) |
    (digest[offset + 3] & 0xff);

  return String(binary % 10 ** digits).padStart(digits, "0");
}

/** TOTP-код на момент now (или на конкретный шаг). */
export function totp(secret, { now = Date.now(), step = null } = {}) {
  return hotp(secret, step === null ? stepAt(now) : step);
}

function safeEqual(left, right) {
  const a = Buffer.from(String(left), "utf8");
  const b = Buffer.from(String(right), "utf8");
  return a.length === b.length && crypto.timingSafeEqual(a, b);
}

/**
 * Проверяет код из приложения.
 * @param {string} secret base32-секрет
 * @param {string} code введённый код (6 цифр)
 * @param {{now?:number, window?:number, lastStep?:number}} [options]
 * @returns {{ok:boolean, step:number|null, reason?:string}}
 */
export function verifyTotpCode(secret, code, { now = Date.now(), window = 1, lastStep = 0 } = {}) {
  const candidate = String(code || "").replace(/\s+/g, "");
  if (!new RegExp(`^\\d{${DIGITS}}$`).test(candidate)) {
    return { ok: false, step: null, reason: "FORMAT" };
  }

  const current = stepAt(now);
  for (let offset = -window; offset <= window; offset += 1) {
    const step = current + offset;
    if (step < 0) continue;
    if (lastStep && step <= lastStep) continue; /* повтор шага запрещён */
    if (safeEqual(hotp(secret, step), candidate)) {
      return { ok: true, step };
    }
  }
  return { ok: false, step: null, reason: "MISMATCH" };
}

/**
 * Ссылка otpauth:// для QR-кода или ручного ввода.
 *
 * Кодируем issuer и account по отдельности, чтобы разделитель «:» в метке
 * остался буквальным (так его разбирают все популярные аутентификаторы), а
 * пробелы в параметрах — как %20, а не «+». Необязательные algorithm/digits/
 * period опускаем: это стандартные значения по умолчанию (SHA-1, 6 цифр,
 * 30 секунд), зато ссылка короче и QR-код меньше и надёжнее сканируется.
 */
export function otpauthUrl({ secret, account, issuer = ISSUER } = {}) {
  const normalizedSecret = String(secret || "").replace(/\s+/g, "").toUpperCase();
  if (!normalizedSecret) {
    throw new Error("otpauthUrl: пустой TOTP-секрет");
  }
  const label = `${encodeURIComponent(issuer)}:${encodeURIComponent(account || "account")}`;
  const params = [
    ["secret", normalizedSecret],
    ["issuer", issuer],
  ]
    .map(([key, value]) => `${key}=${encodeURIComponent(value)}`)
    .join("&");
  return `otpauth://totp/${label}?${params}`;
}

/** Секрет для показа человеку: группы по 4 символа. */
export function formatSecret(secret) {
  const text = String(secret || "").toUpperCase().replace(/[\s-]/g, "");
  const groups = text.match(/.{1,4}/g) || [];
  return groups.join(" ");
}

/** Нормализует введённый резервный код (регистр, дефисы, пробелы). */
export function normalizeRecoveryCode(code) {
  return String(code || "")
    .toUpperCase()
    .replace(/[^A-Z0-9]/g, "");
}

/** Генерирует набор резервных кодов (в открытом виде — только один раз). */
export function generateRecoveryCodes(count = RECOVERY_CODE_COUNT) {
  const codes = [];
  const used = new Set();
  while (codes.length < count) {
    let raw = "";
    for (let index = 0; index < 8; index += 1) {
      raw += RECOVERY_ALPHABET[crypto.randomInt(0, RECOVERY_ALPHABET.length)];
    }
    if (used.has(raw)) continue;
    used.add(raw);
    codes.push(`${raw.slice(0, 4)}-${raw.slice(4)}`);
  }
  return codes;
}

/** SHA-256-хеш резервного кода — только он попадает в хранилище. */
export function hashRecoveryCode(code) {
  return crypto.createHash("sha256").update(normalizeRecoveryCode(code), "utf8").digest("hex");
}

/** Похоже ли это на резервный код (а не на 6-значный TOTP-код). */
export function looksLikeRecoveryCode(code) {
  return /^[A-Z0-9]{8}$/.test(normalizeRecoveryCode(code));
}
