/* ============================================================================
   ИнфоТеКС Академия — модуль «Крипто-верифицируемое портфолио»
   Подпись и проверка сертификата (Ed25519 + SHA-256).

   Схема:
     1. Документ собирается как объект фиксированной структуры (ниже).
     2. Объект приводится к каноническому JSON (portfolio/canonical.mjs).
     3. Считается SHA-256 от канонических байтов.
     4. 32-байтовый дайджест подписывается приватным ключом Академии (Ed25519).
     5. В хранилище лежат канонический JSON, хэш, подпись и keyId.

   Проверка повторяет шаги 2–4 по публичному ключу и дополнительно сверяет:
     - хэш списка достижений с самим списком;
     - что keyId соответствует действующему ключу Академии;
     - что список достижений не разошёлся с серверным журналом прогресса
       (это делает service.mjs — подпись сама по себе этого не ловит).

   Всё, что попадает в подпись, затем показывается на публичной странице,
   поэтому в payload нет ни email, ни телефона, ни внутреннего id авторизации:
   только необратимый `subject.ref`.
   ========================================================================== */

import crypto from "node:crypto";
import {
  canonicalDigest,
  canonicalize,
  sha256,
  subjectReference
} from "./canonical.mjs";
import {
  getPublicKeyInfo,
  getSigningKey,
  isTrustedKeyId,
  signDigest,
  verifyDigestWithKey
} from "./keys.mjs";
import { PortfolioError } from "./errors.mjs";

export const CERT_FORMAT = "infotecs-academy/certificate/v1";
export const CERT_VERSION = 1;

/**
 * Собирает подписываемый документ.
 * @param {{
 *   certificateId: string, publicId: string, number: string,
 *   userId: string, fullName: string,
 *   program: {id: string, title: string, hours?: number, level?: string, version?: string},
 *   issuedAt: string, completedAt: string,
 *   achievements: Array<{labId: string, title: string, category: string,
 *                        completedAt: string, score: number, maxScore: number,
 *                        status: string}>
 * }} input
 */
export function buildCertificatePayload(input) {
  const items = input.achievements.map((item) => ({
    labId: item.labId,
    title: item.title,
    summary: item.summary || "",
    category: item.category,
    completedAt: item.completedAt,
    score: item.score,
    maxScore: item.maxScore,
    status: item.status
  }));

  return {
    format: CERT_FORMAT,
    version: CERT_VERSION,
    certificateId: input.certificateId,
    publicId: input.publicId,
    number: input.number,
    subject: {
      ref: subjectReference(input.userId),
      fullName: input.fullName
    },
    program: {
      id: input.program.id,
      title: input.program.title,
      hours: input.program.hours ?? null,
      level: input.program.level ?? null,
      version: input.program.version ?? null
    },
    issuedAt: input.issuedAt,
    completedAt: input.completedAt,
    achievements: {
      count: items.length,
      hash: canonicalDigest(items),
      items
    },
    issuer: {
      name: "ИнфоТеКС Академия",
      algorithm: "Ed25519"
    }
  };
}

/**
 * Подписывает документ. Возвращает всё, что нужно для хранения и проверки.
 * @param {Record<string, unknown>} payload
 */
export async function signCertificate(payload) {
  const canonical = canonicalize(payload);
  const digest = sha256(canonical);
  const [signature, key] = await Promise.all([signDigest(digest), getSigningKey()]);

  return {
    payload,
    canonical,
    digestHex: digest.toString("hex"),
    payloadHash: `sha256:${digest.toString("hex")}`,
    signature,
    algorithm: "Ed25519",
    keyId: key.keyId,
    publicKeyFingerprint: key.fingerprint,
    signedAt: new Date().toISOString()
  };
}

/**
 * Проверяет подпись и внутреннюю целостность документа.
 * Ничего не доверяет вызывающему коду: все хэши пересчитываются заново.
 * @param {{canonical: string, payloadHash: string, signature: string, keyId: string}} envelope
 */
export async function verifyCertificate(envelope) {
  const checks = [];
  const add = (id, label, ok, detail) => checks.push({ id, label, ok, detail: detail || null });

  let payload = null;
  try {
    payload = JSON.parse(envelope.canonical);
  } catch {
    payload = null;
  }

  const formatOk =
    Boolean(payload) &&
    payload.format === CERT_FORMAT &&
    payload.version === CERT_VERSION &&
    typeof payload.publicId === "string" &&
    typeof payload.certificateId === "string";
  add(
    "format",
    "Формат и версия документа",
    formatOk,
    formatOk ? `${CERT_FORMAT} · v${CERT_VERSION}` : "структура документа не распознана"
  );

  const recomputedCanonical = payload ? canonicalize(payload) : "";
  const recomputedDigest = payload ? sha256(recomputedCanonical) : null;
  const recomputedHash = payload ? `sha256:${recomputedDigest.toString("hex")}` : "";

  const hashOk =
    Boolean(payload) &&
    recomputedCanonical === envelope.canonical &&
    recomputedHash === envelope.payloadHash;
  add(
    "hash",
    "Хэш содержимого (SHA-256)",
    hashOk,
    hashOk ? recomputedHash : "хэш не совпадает с содержимым — данные изменены"
  );

  const items = payload && payload.achievements ? payload.achievements.items : null;
  const achievementsHash = Array.isArray(items) ? canonicalDigest(items) : "";
  const achievementsOk =
    Array.isArray(items) &&
    payload.achievements.count === items.length &&
    payload.achievements.hash === achievementsHash;
  add(
    "achievements",
    "Целостность списка достижений",
    achievementsOk,
    achievementsOk
      ? `${items.length} работ · ${achievementsHash}`
      : "хэш списка достижений не совпадает"
  );

  const keyOk = await isTrustedKeyId(envelope.keyId);
  add(
    "key",
    "Ключ подписи",
    keyOk,
    keyOk ? `${envelope.keyId}` : "keyId вне доверенного набора ключей Академии"
  );

  let signatureOk = false;
  if (hashOk && keyOk) {
    signatureOk = await verifyDigestWithKey(recomputedDigest, envelope.signature, envelope.keyId);
  }
  add(
    "signature",
    "Подпись Ed25519",
    signatureOk,
    signatureOk ? "подпись верна" : "подпись недействительна или данные изменены"
  );

  const failed = checks.find((check) => !check.ok);
  let reason = null;
  if (failed) {
    reason =
      failed.id === "signature"
        ? "signature_invalid"
        : failed.id === "hash"
          ? "hash_mismatch"
          : failed.id === "achievements"
            ? "achievements_mismatch"
            : failed.id === "key"
              ? "unknown_key"
              : "malformed_document";
  }

  return {
    ok: checks.every((check) => check.ok),
    checks,
    reason,
    payload,
    digestHex: recomputedDigest ? recomputedDigest.toString("hex") : null,
    payloadHash: recomputedHash || null,
    verifiedAt: new Date().toISOString()
  };
}

/**
 * Публичное представление документа: только то, что разрешено показывать.
 * Ни userId, ни email, ни телефона здесь нет.
 */
export function publicCertificate(payload, signing) {
  const achievements = payload.achievements.items.map((item) => ({
    labId: item.labId,
    title: item.title,
    summary: item.summary || "",
    category: item.category,
    completedAt: item.completedAt,
    score: item.score,
    maxScore: item.maxScore,
    status: item.status
  }));

  return {
    publicId: payload.publicId,
    certificateId: payload.certificateId,
    number: payload.number,
    graduate: {
      fullName: payload.subject.fullName,
      ref: payload.subject.ref
    },
    program: {
      id: payload.program.id,
      title: payload.program.title,
      hours: payload.program.hours,
      level: payload.program.level,
      version: payload.program.version,
      completedAt: payload.completedAt
    },
    issuedAt: payload.issuedAt,
    completedAt: payload.completedAt,
    achievements,
    crypto: {
      format: payload.format,
      version: payload.version,
      algorithm: signing.algorithm,
      payloadHash: signing.payloadHash,
      signature: signing.signature,
      keyId: signing.keyId,
      publicKeyFingerprint: signing.publicKeyFingerprint,
      signedAt: signing.signedAt
    }
  };
}

/** Человекочитаемый номер сертификата: ИТА-2026-XXXXXX (без последовательных id). */
export function certificateNumber(issuedAt) {
  const year = new Date(issuedAt).getUTCFullYear();
  /* Криптостойкий случайный суффикс: номер не должен угадываться по времени. */
  const token = crypto.randomBytes(3).toString("hex").toUpperCase();
  return `ИТА-${year}-${token}`;
}

/** Проверка формы публичного идентификатора: 43 символа base64url (256 бит). */
export const PUBLIC_ID_RE = /^[A-Za-z0-9_-]{43}$/;

export function assertPublicIdFormat(publicId) {
  if (typeof publicId !== "string" || !PUBLIC_ID_RE.test(publicId)) {
    throw new PortfolioError(
      "Некорректный идентификатор документа.",
      "PUBLIC_ID_INVALID",
      400
    );
  }
  return publicId;
}

/** Для диагностики: сведения о публичном ключе без приватной части. */
export async function academyKeyInfo() {
  return getPublicKeyInfo();
}
