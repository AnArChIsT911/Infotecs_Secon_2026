/* ============================================================================
   ИнфоТеКС Академия — модуль «Крипто-верифицируемое портфолио»
   Ключ подписи Академии (Ed25519). Только сервер.

   Правила, которые нельзя нарушать:
   - приватный ключ НИКОГДА не попадает в браузер, в API-ответы и в git;
   - ключ берётся из переменной окружения (продакшен) либо из файла ВНЕ
     проекта (локальная разработка), права 0600;
   - публичный ключ можно отдавать клиенту: по нему проверяется подпись;
   - подписывается SHA-256-дайджест канонического представления документа.

   Переменные окружения:
     PORTFOLIO_SIGNING_KEY        PEM (PKCS8) либо base64/hex 32-байтового seed
     PORTFOLIO_SIGNING_KEY_FILE   путь к файлу ключа (по умолчанию
                                  ~/.infotecs-academy/portfolio-signing-key.pem)
     PORTFOLIO_TRUSTED_PUBLIC_KEYS
                                  публичные ключи прошлых периодов (JSON-массив
                                  PEM). Нужны, чтобы давно выданные сертификаты
                                  продолжали проверяться после ротации ключа.
   ========================================================================== */

import crypto from "node:crypto";
import fsp from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { PortfolioError } from "./errors.mjs";
import { sha256Hex } from "./canonical.mjs";

const HERE = path.dirname(fileURLToPath(import.meta.url));
const REPO_ROOT = path.resolve(HERE, "..", "..");
const PUBLISH_DIR = path.resolve(REPO_ROOT, "build-react");

export const KEY_FILE = path.resolve(
  process.env.PORTFOLIO_SIGNING_KEY_FILE ||
    path.join(os.homedir(), ".infotecs-academy", "portfolio-signing-key.pem")
);

/* PKCS8-обёртка для «голого» 32-байтового seed Ed25519:
   SEQUENCE { INTEGER 0, SEQUENCE { OID 1.3.101.112 }, OCTET STRING { OCTET STRING(32) } } */
const PKCS8_ED25519_PREFIX = Buffer.from("302e020100300506032b657004220420", "hex");

let cached = null;
let cachedKeyring = null;

function keyMeta(publicKey) {
  const spkiDer = publicKey.export({ type: "spki", format: "der" });
  const rawPublic = spkiDer.subarray(spkiDer.length - 32);
  const fingerprint = sha256Hex(spkiDer);

  return {
    keyId: `ed25519-${fingerprint.slice(0, 16)}`,
    fingerprint,
    publicKeyPem: publicKey.export({ type: "spki", format: "pem" }).toString(),
    publicKeyHex: rawPublic.toString("hex")
  };
}

/**
 * Доверенные публичные ключи: текущий + прошлые из
 * PORTFOLIO_TRUSTED_PUBLIC_KEYS (JSON-массив PEM). Ротация ключа не должна
 * ломать уже выданные сертификаты, поэтому проверка идёт по keyId.
 * @returns {Promise<Map<string, {keyId: string, publicKey: crypto.KeyObject, source: string}>>}
 */
async function getKeyring() {
  if (cachedKeyring) return cachedKeyring;

  const current = await getSigningKey();
  const ring = new Map();
  ring.set(current.keyId, { keyId: current.keyId, publicKey: current.publicKey, source: "current" });

  const raw = String(process.env.PORTFOLIO_TRUSTED_PUBLIC_KEYS || "").trim();
  if (raw) {
    let list;
    try {
      list = raw.startsWith("[") ? JSON.parse(raw) : raw.split(/\n\s*\n/);
    } catch {
      throw new PortfolioError(
        "PORTFOLIO_TRUSTED_PUBLIC_KEYS должен быть JSON-массивом PEM-ключей.",
        "TRUSTED_KEYS_INVALID",
        500
      );
    }

    for (const item of Array.isArray(list) ? list : []) {
      let publicKey;
      try {
        publicKey = crypto.createPublicKey({ key: String(item).replace(/\\n/g, "\n"), format: "pem" });
      } catch {
        throw new PortfolioError(
          "PORTFOLIO_TRUSTED_PUBLIC_KEYS содержит неразбираемый публичный ключ.",
          "TRUSTED_KEYS_INVALID",
          500
        );
      }
      if (publicKey.asymmetricKeyType !== "ed25519") {
        throw new PortfolioError(
          "PORTFOLIO_TRUSTED_PUBLIC_KEYS допускает только Ed25519.",
          "TRUSTED_KEYS_INVALID",
          500
        );
      }
      const meta = keyMeta(publicKey);
      ring.set(meta.keyId, { keyId: meta.keyId, publicKey, source: "trusted" });
    }
  }

  cachedKeyring = ring;
  return ring;
}

function isSameOrInside(child, parent) {
  const relative = path.relative(path.resolve(parent), path.resolve(child));
  return relative === "" || (!relative.startsWith("..") && !path.isAbsolute(relative));
}

function assertKeyLocation(file) {
  if (isSameOrInside(file, PUBLISH_DIR)) {
    throw new PortfolioError(
      "Ключ подписи оказался внутри публикуемой папки build-react: статика отдаст его наружу.",
      "KEY_IN_PUBLIC_DIR",
      500
    );
  }
}

function decodeKeyMaterial(raw) {
  const text = String(raw || "").trim();
  if (!text) return null;

  /* В .env переводы строк часто экранированы — разворачиваем. */
  if (text.includes("-----BEGIN")) {
    const pem = text.replace(/\\n/g, "\n");
    try {
      return crypto.createPrivateKey({ key: pem, format: "pem" });
    } catch {
      return null;
    }
  }

  const stripped = text.replace(/^(hex|base64):/i, "");
  const hexMatch = /^[0-9a-fA-F]{64}$/.test(stripped);
  const buf = hexMatch
    ? Buffer.from(stripped, "hex")
    : Buffer.from(stripped.replace(/-/g, "+").replace(/_/g, "/"), "base64");

  if (buf.length === 32) {
    return crypto.createPrivateKey({
      key: Buffer.concat([PKCS8_ED25519_PREFIX, buf]),
      format: "der",
      type: "pkcs8"
    });
  }

  if (buf.length > 32 && buf[0] === 0x30) {
    try {
      return crypto.createPrivateKey({ key: buf, format: "der", type: "pkcs8" });
    } catch {
      return null;
    }
  }

  return null;
}

async function readKeyFile(file) {
  let raw;
  try {
    raw = await fsp.readFile(file, "utf8");
  } catch (error) {
    if (error.code !== "ENOENT") throw error;

    /* Ключ создаётся один раз и живёт вне проекта. */
    await fsp.mkdir(path.dirname(file), { recursive: true, mode: 0o700 });
    const { privateKey } = crypto.generateKeyPairSync("ed25519");
    const pem = privateKey.export({ type: "pkcs8", format: "pem" });
    try {
      await fsp.writeFile(file, pem, { flag: "wx", mode: 0o600 });
      console.log(`  ✚ создан ключ подписи портфолио: ${file}`);
      console.log("    для продакшена задайте PORTFOLIO_SIGNING_KEY из секрет-менеджера");
    } catch (error) {
      if (error.code !== "EEXIST") throw error; /* параллельный запуск */
    }
    raw = await fsp.readFile(file, "utf8");
  }
  return raw;
}

/**
 * Загружает (и кэширует) ключевую пару подписи.
 * @returns {Promise<{privateKey: crypto.KeyObject, publicKey: crypto.KeyObject,
 *                    keyId: string, fingerprint: string, publicKeyPem: string,
 *                    publicKeyHex: string, source: "env"|"file", keyFile: string}>}
 */
export async function getSigningKey() {
  if (cached) return cached;

  const fromEnv = String(process.env.PORTFOLIO_SIGNING_KEY || "").trim();
  let privateKey;
  let source;

  if (fromEnv) {
    privateKey = decodeKeyMaterial(fromEnv);
    if (!privateKey) {
      throw new PortfolioError(
        "PORTFOLIO_SIGNING_KEY не разобран: нужен PEM PKCS8 Ed25519 или 32 байта (base64/hex).",
        "SIGNING_KEY_INVALID",
        500
      );
    }
    source = "env";
  } else {
    assertKeyLocation(KEY_FILE);
    const raw = await readKeyFile(KEY_FILE);
    privateKey = decodeKeyMaterial(raw);
    if (!privateKey) {
      throw new PortfolioError(
        `Файл ключа подписи ${KEY_FILE} повреждён: нужен PEM PKCS8 Ed25519.`,
        "SIGNING_KEY_INVALID",
        500
      );
    }
    source = "file";
  }

  if (privateKey.asymmetricKeyType !== "ed25519") {
    throw new PortfolioError(
      "Ключ подписи должен быть Ed25519.",
      "SIGNING_KEY_INVALID",
      500
    );
  }

  const publicKey = crypto.createPublicKey(privateKey);
  const meta = keyMeta(publicKey);

  cached = {
    privateKey,
    publicKey,
    keyId: meta.keyId,
    fingerprint: meta.fingerprint,
    publicKeyPem: meta.publicKeyPem,
    publicKeyHex: meta.publicKeyHex,
    source,
    keyFile: source === "file" ? KEY_FILE : null
  };

  return cached;
}

/**
 * Публичная информация о ключе: её можно отдавать в браузер и публиковать.
 * Приватного ключа здесь нет по построению.
 */
export async function getPublicKeyInfo() {
  const key = await getSigningKey();
  const ring = await getKeyring();

  return {
    algorithm: "Ed25519",
    keyId: key.keyId,
    fingerprint: key.fingerprint,
    publicKeyPem: key.publicKeyPem,
    publicKeyHex: key.publicKeyHex,
    format: "spki/pem",
    source: key.source === "env" ? "secret-manager" : "local-key-file",
    trustedKeyIds: [...ring.keys()]
  };
}

/**
 * Подписывает дайджест (32 байта SHA-256) приватным ключом Академии.
 * @param {Buffer} digest
 * @returns {Promise<string>} подпись в base64url
 */
export async function signDigest(digest) {
  if (!Buffer.isBuffer(digest) || digest.length !== 32) {
    throw new PortfolioError("Подписывается ровно 32-байтовый SHA-256 дайджест.", "DIGEST_INVALID", 500);
  }
  const key = await getSigningKey();
  return crypto.sign(null, digest, key.privateKey).toString("base64url");
}

/**
 * Проверяет подпись по публичному ключу Академии (текущему).
 * @param {Buffer} digest
 * @param {string} signature base64url
 * @returns {Promise<boolean>}
 */
export async function verifyDigest(digest, signature) {
  const key = await getSigningKey();
  return verifyWithPublicKey(digest, signature, key.publicKey);
}

/**
 * Проверяет подпись по конкретному keyId из доверенного набора.
 * Именно так проверяются документы: подпись, выданная прошлым ключом,
 * остаётся действительной, если ключ внесён в PORTFOLIO_TRUSTED_PUBLIC_KEYS.
 * @param {Buffer} digest
 * @param {string} signature base64url
 * @param {string} keyId
 */
export async function verifyDigestWithKey(digest, signature, keyId) {
  if (!keyId) return false;
  const ring = await getKeyring();
  const entry = ring.get(String(keyId));
  if (!entry) return false;
  return verifyWithPublicKey(digest, signature, entry.publicKey);
}

function verifyWithPublicKey(digest, signature, publicKey) {
  if (!Buffer.isBuffer(digest) || digest.length !== 32) return false;
  if (typeof signature !== "string" || !/^[A-Za-z0-9_-]{80,96}$/.test(signature)) return false;

  try {
    return crypto.verify(null, digest, publicKey, Buffer.from(signature, "base64url"));
  } catch {
    return false;
  }
}

/** Есть ли keyId в доверенном наборе (текущий или прошлый ключ). */
export async function isTrustedKeyId(keyId) {
  if (!keyId) return false;
  return (await getKeyring()).has(String(keyId));
}

/** Список keyId, которыми Академия может проверять подписи. */
export async function getTrustedKeyIds() {
  return [...(await getKeyring()).keys()];
}

/** Только для тестов: сбрасывает кэш после смены переменных окружения. */
export function resetSigningKeyCache() {
  cached = null;
  cachedKeyring = null;
}
