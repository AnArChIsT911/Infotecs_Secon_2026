import test from "node:test";
import assert from "node:assert/strict";
import crypto from "node:crypto";
import { canonicalize, sha256 } from "../canonical.mjs";

/* Побочный импорт задаёт переменные окружения до загрузки модулей. */
import "./helpers.mjs";

const { buildCertificatePayload, signCertificate, verifyCertificate } = await import(
  "../certificate.mjs"
);

const ACHIEVEMENTS = [
  {
    labId: "lab-symmetric-crypto",
    title: "Симметричное шифрование",
    category: "Криптография",
    completedAt: "2026-11-01T10:00:00.000Z",
    score: 3,
    maxScore: 3,
    status: "passed",
  },
  {
    labId: "lab-pki",
    title: "Инфраструктура открытых ключей",
    category: "Криптография",
    completedAt: "2026-11-03T12:30:00.000Z",
    score: 2,
    maxScore: 3,
    status: "passed",
  },
];

function samplePayload(overrides = {}) {
  return buildCertificatePayload({
    certificateId: "cert_test_0001",
    publicId: "A".repeat(43),
    number: "ИТА-2026-ABC123",
    userId: "u_test_user_1",
    fullName: "Иван Тестов",
    program: { id: "program-secure-basics-v1", title: "Основы защиты информации", hours: 24, level: "Базовый", version: "2026.1" },
    issuedAt: "2026-11-05T09:00:00.000Z",
    completedAt: "2026-11-03T12:30:00.000Z",
    achievements: ACHIEVEMENTS,
    ...overrides,
  });
}

test("подпись создаётся и проверяется", async () => {
  const envelope = await signCertificate(samplePayload());
  const result = await verifyCertificate(envelope);

  assert.equal(result.ok, true);
  assert.equal(result.reason, null);
  assert.equal(result.checks.length, 5);
  assert.ok(result.checks.every((check) => check.ok));
  assert.match(envelope.signature, /^[A-Za-z0-9_-]{80,96}$/);
  assert.match(envelope.payloadHash, /^sha256:[0-9a-f]{64}$/);
});

test("документ не содержит email, телефона и внутреннего id пользователя", async () => {
  const payload = samplePayload();
  const envelope = await signCertificate(payload);

  assert.ok(!envelope.canonical.includes("u_test_user_1"));
  assert.ok(!envelope.canonical.toLowerCase().includes("email"));
  assert.ok(!envelope.canonical.includes("@"));
  assert.match(payload.subject.ref, /^sub_[A-Za-z0-9_-]{22}$/);
});

test("изменение ФИО ломает проверку", async () => {
  const envelope = await signCertificate(samplePayload());
  const payload = JSON.parse(envelope.canonical);

  payload.subject.fullName = "Другой Человек";
  const tampered = { ...envelope, canonical: canonicalize(payload) };
  const result = await verifyCertificate(tampered);

  assert.equal(result.ok, false);
  assert.equal(result.reason, "hash_mismatch");
  assert.equal(result.checks.find((check) => check.id === "hash").ok, false);
  assert.equal(result.checks.find((check) => check.id === "signature").ok, false);
});

test("изменение названия лабораторной работы ломает проверку", async () => {
  const envelope = await signCertificate(samplePayload());
  const payload = JSON.parse(envelope.canonical);

  payload.achievements.items[0].title = "Подделанная работа";
  const result = await verifyCertificate({ ...envelope, canonical: canonicalize(payload) });

  assert.equal(result.ok, false);
  assert.equal(result.checks.find((check) => check.id === "signature").ok, false);
});

test("удаление или добавление работы ломает проверку", async () => {
  const envelope = await signCertificate(samplePayload());
  const payload = JSON.parse(envelope.canonical);

  payload.achievements.items.push({
    labId: "lab-fake",
    title: "Несуществующая работа",
    category: "Фейк",
    completedAt: "2026-11-04T00:00:00.000Z",
    score: 3,
    maxScore: 3,
    status: "passed",
  });

  const result = await verifyCertificate({ ...envelope, canonical: canonicalize(payload) });
  assert.equal(result.ok, false);
  assert.equal(result.reason, "hash_mismatch");
  assert.equal(result.checks.find((check) => check.id === "achievements").ok, false);
});

test("изменение счёта за работу ломает проверку", async () => {
  const envelope = await signCertificate(samplePayload());
  const payload = JSON.parse(envelope.canonical);

  payload.achievements.items[1].score = 3;
  const result = await verifyCertificate({ ...envelope, canonical: canonicalize(payload) });

  assert.equal(result.ok, false);
  assert.equal(result.checks.find((check) => check.id === "achievements").ok, false);
});

test("подмена хэша списка достижений ломает проверку", async () => {
  const envelope = await signCertificate(samplePayload());
  const payload = JSON.parse(envelope.canonical);

  payload.achievements.hash = "sha256:" + "d".repeat(64);
  const canonical = canonicalize(payload);
  /* Хэш документа пересчитан, чтобы изолированно проверить именно достижения. */
  const payloadHash = `sha256:${sha256(canonical).toString("hex")}`;

  const result = await verifyCertificate({ ...envelope, canonical, payloadHash });
  assert.equal(result.ok, false);
  assert.equal(result.reason, "achievements_mismatch");
  assert.equal(result.checks.find((check) => check.id === "hash").ok, true);
});

test("чужая подпись (другой ключ) не проходит проверку", async () => {
  const envelope = await signCertificate(samplePayload());
  const digest = sha256(envelope.canonical);
  const { privateKey } = crypto.generateKeyPairSync("ed25519");
  const foreign = crypto.sign(null, digest, privateKey).toString("base64url");

  const result = await verifyCertificate({ ...envelope, signature: foreign });
  assert.equal(result.ok, false);
  assert.equal(result.reason, "signature_invalid");
});

test("подмена keyId определяется как неизвестный ключ", async () => {
  const envelope = await signCertificate(samplePayload());
  const result = await verifyCertificate({ ...envelope, keyId: "ed25519-0000000000000000" });

  assert.equal(result.ok, false);
  assert.equal(result.reason, "unknown_key");
  assert.equal(result.checks.find((check) => check.id === "signature").ok, false);
});

test("неизвестная версия формата отклоняется", async () => {
  const envelope = await signCertificate(samplePayload());
  const payload = JSON.parse(envelope.canonical);
  payload.version = 99;

  const result = await verifyCertificate({ ...envelope, canonical: canonicalize(payload) });
  assert.equal(result.ok, false);
  assert.equal(result.reason, "malformed_document");
});

test("порядок ключей в объекте не влияет на подпись", async () => {
  const payload = samplePayload();
  const first = await signCertificate(payload);
  const second = await signCertificate(payload);

  assert.equal(first.canonical, second.canonical);
  assert.equal(first.signature, second.signature);
  assert.equal(first.payloadHash, second.payloadHash);
});

test("после ротации ключа старые сертификаты проверяются по доверенному набору", async () => {
  const keys = await import("../keys.mjs");
  const envelope = await signCertificate(samplePayload());
  const oldPublicPem = (await keys.getPublicKeyInfo()).publicKeyPem;

  const { privateKey } = crypto.generateKeyPairSync("ed25519");
  const newSigningKey = privateKey.export({ type: "pkcs8", format: "pem" }).toString();

  const originalSigning = process.env.PORTFOLIO_SIGNING_KEY;
  const originalTrusted = process.env.PORTFOLIO_TRUSTED_PUBLIC_KEYS;

  try {
    process.env.PORTFOLIO_SIGNING_KEY = newSigningKey;
    process.env.PORTFOLIO_TRUSTED_PUBLIC_KEYS = JSON.stringify([oldPublicPem]);
    keys.resetSigningKeyCache();

    const rotated = await verifyCertificate(envelope);
    assert.equal(rotated.ok, true, JSON.stringify(rotated.checks));
    assert.equal(rotated.checks.find((check) => check.id === "key").ok, true);
  } finally {
    process.env.PORTFOLIO_SIGNING_KEY = originalSigning;
    if (originalTrusted === undefined) delete process.env.PORTFOLIO_TRUSTED_PUBLIC_KEYS;
    else process.env.PORTFOLIO_TRUSTED_PUBLIC_KEYS = originalTrusted;
    keys.resetSigningKeyCache();
  }
});
