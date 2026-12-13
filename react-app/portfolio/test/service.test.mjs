import test from "node:test";
import assert from "node:assert/strict";

import "./helpers.mjs";
import { createUser, completeLabs } from "./helpers.mjs";

const service = await import("../service.mjs");
const { updateStore } = await import("../store.mjs");
const { LABS } = await import("../catalog.mjs");

function rejectsWithCode(promise, code) {
  return assert.rejects(promise, (error) => {
    assert.equal(error.code, code, `ожидали ${code}, получили ${error.code || error.name}`);
    return true;
  });
}

test("до прохождения работ сертификат не выдаётся", async () => {
  const user = await createUser();

  const summary = await service.getOwnerPortfolio(user.id);
  assert.equal(summary.progress.passed, 0);
  assert.equal(summary.progress.required, LABS.length);
  assert.equal(summary.progress.complete, false);
  assert.equal(summary.certificate, null);
  assert.equal(summary.canIssue, false);
  assert.equal(summary.labs.length, LABS.length);

  await rejectsWithCode(service.issueCertificate(user.id), "NOT_ELIGIBLE");
});

test("неверные ответы не засчитываются, верные — засчитываются", async () => {
  const user = await createUser();
  const lab = LABS[0];
  const wrong = lab.questions.map(
    (question) => (question.answer + 1) % question.options.length
  );

  const failed = await service.submitLab({ userId: user.id, labId: lab.id, answers: wrong });
  assert.equal(failed.passed, false);
  assert.equal(failed.score, 0);
  assert.equal(failed.progress.passed, 0);

  const summary = await service.getOwnerPortfolio(user.id);
  assert.equal(summary.labs.find((item) => item.id === lab.id).status, "attempted");
  assert.equal(summary.labs.find((item) => item.id === lab.id).attempts, 1);

  const passed = await service.submitLab({
    userId: user.id,
    labId: lab.id,
    answers: lab.questions.map((question) => question.answer),
  });
  assert.equal(passed.passed, true);
  assert.equal(passed.score, lab.questions.length);
  assert.ok(passed.completedAt);
  assert.equal(passed.progress.passed, 1);
});

test("некорректные данные практикума отклоняются", async () => {
  const user = await createUser();
  const lab = LABS[0];

  await rejectsWithCode(
    service.submitLab({ userId: user.id, labId: "lab-does-not-exist", answers: [] }),
    "LAB_NOT_FOUND"
  );
  await rejectsWithCode(
    service.submitLab({ userId: user.id, labId: lab.id, answers: [0] }),
    "ANSWERS_INVALID"
  );
  await rejectsWithCode(
    service.submitLab({ userId: user.id, labId: lab.id, answers: [99, 99, 99] }),
    "ANSWERS_INVALID"
  );
});

test("после всех работ сертификат подписывается и публично проверяется", async () => {
  const user = await createUser({ firstName: "Мария", lastName: "Курсова" });
  await completeLabs(user.id);

  const summary = await service.getOwnerPortfolio(user.id);
  assert.equal(summary.progress.complete, true);
  assert.equal(summary.progress.percent, 100);
  assert.equal(summary.canIssue, true);

  const issued = await service.issueCertificate(user.id);
  assert.equal(issued.verification.valid, true);
  assert.equal(issued.verification.status, "valid");
  assert.equal(issued.created, true);

  const certificate = issued.certificate;
  assert.equal(certificate.graduate.fullName, "Мария Курсова");
  assert.equal(certificate.achievements.length, LABS.length);
  assert.match(certificate.publicId, /^[A-Za-z0-9_-]{43}$/);
  assert.match(certificate.number, /^ИТА-\d{4}-[0-9A-F]{6}$/);
  assert.equal(certificate.crypto.algorithm, "Ed25519");
  assert.match(certificate.crypto.payloadHash, /^sha256:[0-9a-f]{64}$/);

  const published = await service.getPublicPortfolio(certificate.publicId);
  assert.equal(published.verification.valid, true);
  assert.equal(published.verification.checks.length, 7);
  assert.ok(published.verification.checks.every((check) => check.ok));
  assert.ok(published.academy.key.publicKeyPem.includes("BEGIN PUBLIC KEY"));

  /* Публичный ответ не должен содержать приватных данных выпускника. */
  const serialized = JSON.stringify(published);
  assert.ok(!serialized.includes(user.email), "email не должен попадать на публичную страницу");
  assert.ok(!serialized.includes(user.id), "внутренний id не должен попадать на публичную страницу");
  assert.ok(!/\"password\"/.test(serialized));
  assert.ok(!/\"phone\"/.test(serialized));
  assert.ok(!/\"organization\"/.test(serialized));
});

test("повторная выдача возвращает тот же документ", async () => {
  const user = await createUser();
  await completeLabs(user.id);

  const first = await service.issueCertificate(user.id);
  const second = await service.issueCertificate(user.id);

  assert.equal(second.created, false);
  assert.equal(second.certificate.publicId, first.certificate.publicId);
  assert.equal(second.certificate.number, first.certificate.number);
});

test("несуществующий и некорректный идентификатор обрабатываются по-разному", async () => {
  await rejectsWithCode(service.getPublicPortfolio("z".repeat(43)), "CERTIFICATE_NOT_FOUND");
  await rejectsWithCode(service.getPublicPortfolio("short"), "PUBLIC_ID_INVALID");
  await rejectsWithCode(service.getPublicPortfolio(""), "PUBLIC_ID_INVALID");
});

test("публичные ссылки уникальны для каждого выпускника", async () => {
  const ids = [];
  const numbers = [];

  for (let index = 0; index < 8; index += 1) {
    const user = await createUser();
    await completeLabs(user.id);
    const issued = await service.issueCertificate(user.id);
    ids.push(issued.certificate.publicId);
    numbers.push(issued.certificate.number);
  }

  assert.equal(new Set(ids).size, ids.length);
  assert.equal(new Set(numbers).size, numbers.length);
  for (const id of ids) {
    assert.equal(id.length, 43);
    assert.match(id, /^[A-Za-z0-9_-]+$/);
    assert.ok(!/^\d+$/.test(id), "идентификатор не должен быть последовательным числом");
  }
});

test("личный кабинет показывает только данные своего выпускника", async () => {
  const first = await createUser();
  const second = await createUser();
  await completeLabs(first.id);
  await service.issueCertificate(first.id);

  const secondSummary = await service.getOwnerPortfolio(second.id);
  assert.equal(secondSummary.progress.passed, 0);
  assert.equal(secondSummary.certificate, null);

  const firstSummary = await service.getOwnerPortfolio(first.id);
  assert.ok(firstSummary.certificate);
  assert.ok(!JSON.stringify(secondSummary).includes(first.email));
  assert.ok(!JSON.stringify(secondSummary).includes(first.id));
});

test("изменение сохранённого документа ломает проверку", async () => {
  const user = await createUser({ firstName: "Пётр", lastName: "Оригиналов" });
  await completeLabs(user.id);
  const issued = await service.issueCertificate(user.id);
  const publicId = issued.certificate.publicId;

  await updateStore((store) => {
    const record = store.certificates.find((item) => item.publicId === publicId);
    const payload = JSON.parse(record.payloadCanonical);
    payload.subject.fullName = "Подменённый Выпускник";
    record.payloadCanonical = JSON.stringify(payload);
  });

  const published = await service.getPublicPortfolio(publicId);
  assert.equal(published.verification.valid, false);
  assert.equal(published.verification.status, "invalid");
  assert.equal(published.verification.reason, "hash_mismatch");
  assert.equal(
    published.verification.checks.find((check) => check.id === "signature").ok,
    false
  );
});

test("расхождение подписанных достижений с журналом делает документ недействительным", async () => {
  const user = await createUser();
  await completeLabs(user.id);
  const issued = await service.issueCertificate(user.id);
  const publicId = issued.certificate.publicId;

  await updateStore((store) => {
    const index = store.progress.findIndex(
      (item) => item.userId === user.id && item.labId === LABS[0].id
    );
    assert.notEqual(index, -1);
    store.progress.splice(index, 1);
  });

  const published = await service.getPublicPortfolio(publicId);
  assert.equal(published.verification.valid, false);
  assert.equal(published.verification.reason, "achievements_changed");
  assert.equal(
    published.verification.checks.find((check) => check.id === "progress").ok,
    false
  );
});

test("отозванный сертификат не считается действительным, но подпись остаётся верной", async () => {
  const user = await createUser();
  await completeLabs(user.id);
  const issued = await service.issueCertificate(user.id);
  const publicId = issued.certificate.publicId;

  const revoked = await service.revokeCertificate({ publicId, reason: "ошибка в данных" });
  assert.equal(revoked.verification.valid, false);
  assert.equal(revoked.verification.status, "revoked");
  assert.equal(revoked.verification.reason, "revoked");
  assert.equal(
    revoked.verification.checks.find((check) => check.id === "signature").ok,
    true
  );
  assert.equal(
    revoked.verification.checks.find((check) => check.id === "revocation").ok,
    false
  );

  const published = await service.getPublicPortfolio(publicId);
  assert.equal(published.verification.status, "revoked");
  assert.equal(published.verification.valid, false);

  await rejectsWithCode(service.issueCertificate(user.id), "CERTIFICATE_REVOKED");
  await rejectsWithCode(
    service.revokeCertificate({ publicId: "y".repeat(43), reason: "нет такого" }),
    "CERTIFICATE_NOT_FOUND"
  );
});

test("ключ подписи не попадает в публичные ответы", async () => {
  const key = await service.publicCatalog().program;
  assert.ok(key);

  const issued = await service
    .issueCertificate((await createUser()).id)
    .catch((error) => error);
  assert.equal(issued.code, "NOT_ELIGIBLE");

  const parsed = JSON.parse(JSON.stringify(await import("../keys.mjs").then((m) => m.getPublicKeyInfo())));
  assert.equal(parsed.algorithm, "Ed25519");
  assert.ok(!JSON.stringify(parsed).includes("PRIVATE"));
  assert.ok(!JSON.stringify(parsed).includes("private"));
});
