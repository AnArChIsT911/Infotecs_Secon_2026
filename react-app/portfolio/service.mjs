/* ============================================================================
   ИнфоТеКС Академия — модуль «Крипто-верифицируемое портфолио»
   Бизнес-логика: прогресс практикума, выдача, проверка и отзыв сертификата.

   Разделение ответственности:
     - подпись/хэш/канонизация — certificate.mjs и canonical.mjs;
     - хранение — store.mjs (AES-256-GCM);
     - ключи — keys.mjs;
     - HTTP — api.mjs; CLI — cli.mjs.
   Здесь только правила: какие работы считаются пройденными, когда можно
   выдать сертификат, что показывать публично и как оценивать его статус.
   ========================================================================== */

import { getUserById, listUsers } from "../lib/auth-vault.mjs";
import { PortfolioError, notFoundError, revokedError } from "./errors.mjs";
import { canonicalDigest, randomToken } from "./canonical.mjs";
import { readStore, updateStore } from "./store.mjs";
import {
  LABS,
  PROGRAM,
  REQUIRED_LABS,
  findLab,
  gradeAnswers,
  maxScoreFor,
  passScoreFor,
  publicCatalog
} from "./catalog.mjs";
import {
  assertPublicIdFormat,
  buildCertificatePayload,
  certificateNumber,
  publicCertificate,
  signCertificate,
  verifyCertificate
} from "./certificate.mjs";
import { getPublicKeyInfo } from "./keys.mjs";

const LAB_BY_ID = new Map(LABS.map((lab) => [lab.id, lab]));
const LAB_ORDER = new Map(LABS.map((lab, index) => [lab.id, index]));

/* ------------------------------------------------------------------ утилиты */

function safeText(value, limit) {
  return String(value == null ? "" : value)
    .replace(/[\u0000-\u001f\u007f]/g, " ")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, limit);
}

function fullNameOf(user) {
  return safeText([user.firstName, user.lastName].filter(Boolean).join(" "), 120);
}

/** Записи прогресса конкретного пользователя (только его собственные). */
function progressOf(store, userId) {
  return store.progress.filter((record) => record.userId === userId);
}

function passedLabIds(records) {
  return new Set(records.filter((record) => record.status === "passed").map((record) => record.labId));
}

/**
 * Подтверждённые достижения в стабильном порядке каталога.
 * Именно этот массив попадает в подпись; публичная страница показывает его же.
 */
function achievementsFrom(records) {
  const passed = new Map(
    records.filter((record) => record.status === "passed").map((record) => [record.labId, record])
  );

  return LABS
    .filter((lab) => passed.has(lab.id))
    .map((lab) => {
      const record = passed.get(lab.id);
      return {
        labId: lab.id,
        title: lab.title,
        summary: safeText(lab.summary, 240),
        category: lab.category,
        completedAt: record.completedAt,
        score: Number(record.score) || 0,
        maxScore: Number(record.maxScore) || maxScoreFor(lab),
        status: "passed"
      };
    });
}

/** Прогресс по программе: сколько обязательных работ закрыто. */
function programProgress(records) {
  const passed = passedLabIds(records);
  const missing = REQUIRED_LABS.filter((lab) => !passed.has(lab.id)).map((lab) => lab.id);
  const required = REQUIRED_LABS.length;
  const done = required - missing.length;

  return {
    required,
    passed: done,
    percent: required ? Math.round((done / required) * 100) : 0,
    complete: missing.length === 0,
    missingLabIds: missing
  };
}

/** Слияние каталога и прогресса для личного кабинета (владелец видит свои данные). */
function labCards(records) {
  const byLab = new Map(records.map((record) => [record.labId, record]));

  return LABS.map((lab) => {
    const record = byLab.get(lab.id);
    return {
      id: lab.id,
      title: lab.title,
      summary: lab.summary,
      category: lab.category,
      level: lab.level,
      minutes: lab.minutes,
      required: lab.required,
      maxScore: maxScoreFor(lab),
      passScore: passScoreFor(lab),
      questions: lab.questions.map((question) => ({
        id: question.id,
        text: question.text,
        options: [...question.options]
      })),
      status: record ? record.status : "not_started",
      score: record ? Number(record.score) || 0 : 0,
      attempts: record ? Number(record.attempts) || 0 : 0,
      completedAt: record && record.status === "passed" ? record.completedAt : null
    };
  });
}

function certificateRecordOf(store, userId) {
  return store.certificates.find((record) => record.userId === userId) || null;
}

function certificateRecordByPublicId(store, publicId) {
  return store.certificates.find((record) => record.publicId === publicId) || null;
}

/* ------------------------------------------------------- оценка сертификата */

/**
 * Полная проверка сертификата: криптография + сверка с журналом прогресса +
 * отдельная проверка отзыва. Отзыв намеренно НЕ входит в подпись: подпись
 * подтверждает, что документ выдала Академия, а актуальность подтверждает
 * отдельный серверный статус.
 * @param {Record<string, any>} record запись сертификата из хранилища
 * @param {Array<Record<string, any>>} userProgress записи прогресса владельца
 */
async function evaluateCertificate(record, userProgress) {
  const crypto = await verifyCertificate({
    canonical: record.payloadCanonical,
    payloadHash: record.payloadHash,
    signature: record.signature,
    keyId: record.keyId
  });

  const checks = [...crypto.checks];

  /* Сверка подписанного списка достижений с текущим журналом прогресса:
     если работы «исчезли» или изменились после выдачи, документ перестаёт
     считаться действительным, хотя подпись математически верна. */
  const expected = achievementsFrom(userProgress);
  const expectedHash = canonicalDigest(expected);
  const progressOk = crypto.payload
    ? crypto.payload.achievements.hash === expectedHash &&
      crypto.payload.achievements.count === expected.length
    : false;

  checks.push({
    id: "progress",
    label: "Сверка с журналом прогресса",
    ok: progressOk,
    detail: progressOk
      ? `${expected.length} подтверждённых работ совпадают с подписью`
      : "подписанный список достижений расходится с серверным журналом"
  });

  const revoked = record.status === "revoked";
  checks.push({
    id: "revocation",
    label: "Статус отзыва",
    ok: !revoked,
    detail: revoked
      ? `отозван ${record.revokedAt || ""}${record.revocationReason ? `: ${record.revocationReason}` : ""}`
      : "сертификат не отозван"
  });

  const allOk = checks.every((check) => check.ok);
  const status = revoked ? "revoked" : allOk ? "valid" : "invalid";

  let reason = null;
  if (revoked) reason = "revoked";
  else if (crypto.reason) reason = crypto.reason;
  else if (!progressOk) reason = "achievements_changed";

  return {
    valid: allOk,
    status,
    reason,
    checks,
    authority: "server",
    keyId: record.keyId,
    verifiedAt: new Date().toISOString()
  };
}

/** Собирает публичный ответ по записи сертификата. */
async function buildPublicResult(record, userProgress) {
  const payload = JSON.parse(record.payloadCanonical);
  const verification = await evaluateCertificate(record, userProgress);

  return {
    certificate: publicCertificate(payload, record),
    verification,
    academy: {
      name: "ИнфоТеКС Академия",
      key: await getPublicKeyInfo()
    }
  };
}

/* ------------------------------------------------------------ публичный API */

/**
 * Публичная страница проверки. Принимает только непредсказуемый publicId,
 * ничего не знает о сессии и не отдаёт приватных полей.
 * @param {string} publicId
 */
export async function getPublicPortfolio(publicId) {
  const id = assertPublicIdFormat(publicId);
  const store = await readStore();
  const record = certificateRecordByPublicId(store, id);
  if (!record) throw notFoundError();

  const userProgress = progressOf(store, record.userId);
  return buildPublicResult(record, userProgress);
}

/* ------------------------------------------------------------- личный кабинет */

/**
 * Сводка для владельца: прогресс, сертификат (если выдан) и результат
 * серверной проверки. Пользователь определяется ТОЛЬКО по сессии — параметра
 * с чужим id здесь нет, поэтому IDOR невозможен по конструкции.
 * @param {string} userId
 */
export async function getOwnerPortfolio(userId) {
  if (!userId) throw new PortfolioError("Нет пользователя сессии.", "UNAUTHENTICATED", 401);

  const user = await getUserById(userId);
  if (!user) throw new PortfolioError("Аккаунт не найден.", "USER_NOT_FOUND", 401);

  const store = await readStore();
  const records = progressOf(store, userId);
  const progress = programProgress(records);
  const record = certificateRecordOf(store, userId);

  const result = {
    graduate: {
      fullName: fullNameOf(user),
      status: user.status || "",
      createdAt: user.createdAt || ""
    },
    program: {
      id: PROGRAM.id,
      title: PROGRAM.title,
      summary: PROGRAM.summary,
      hours: PROGRAM.hours,
      level: PROGRAM.level,
      catalogVersion: PROGRAM.version,
      requiredLabs: REQUIRED_LABS.length
    },
    progress,
    labs: labCards(records),
    certificate: null,
    canIssue: !record && progress.complete
  };

  if (record) {
    const publicResult = await buildPublicResult(record, records);
    result.certificate = {
      ...publicResult.certificate,
      status: publicResult.verification.status,
      verification: publicResult.verification,
      publicPath: `/verify/${record.publicId}`
    };
    result.canIssue = false;
  }

  return result;
}

/* --------------------------------------------------------------- практикум */

/* Ограничение частоты попыток: защищает от перебора вариантов ответа. */
const submitBuckets = new Map();
const SUBMIT_WINDOW_MS = 10 * 60 * 1000;
const SUBMIT_MAX = 8;

function takeSubmitAttempt(key) {
  const now = Date.now();

  /* Периодически вычищаем старые окна, чтобы карта не росла бесконечно. */
  if (submitBuckets.size > 5000) {
    for (const [bucketKey, bucket] of submitBuckets) {
      if (bucket.resetAt <= now) submitBuckets.delete(bucketKey);
    }
  }

  const bucket = submitBuckets.get(key);

  if (!bucket || bucket.resetAt <= now) {
    submitBuckets.set(key, { count: 1, resetAt: now + SUBMIT_WINDOW_MS });
    return { allowed: true };
  }

  bucket.count += 1;
  if (bucket.count > SUBMIT_MAX) {
    return {
      allowed: false,
      retryAfter: Math.max(1, Math.ceil((bucket.resetAt - now) / 1000))
    };
  }
  return { allowed: true };
}

/**
 * Проверяет ответы и записывает реальный результат.
 * Сервер не хранит «выполненные» работы заранее: запись появляется только
 * после проверки ответов по ключу, который есть только здесь.
 * @param {{userId: string, labId: string, answers: unknown}} input
 */
export async function submitLab({ userId, labId, answers }) {
  const lab = findLab(labId);
  if (!lab) {
    throw new PortfolioError("Лабораторная работа не найдена.", "LAB_NOT_FOUND", 404);
  }
  if (!Array.isArray(answers) || answers.length !== lab.questions.length) {
    throw new PortfolioError(
      `Нужно ответить на все вопросы (${lab.questions.length}).`,
      "ANSWERS_INVALID",
      422
    );
  }
  for (const [index, answer] of answers.entries()) {
    const optionCount = lab.questions[index].options.length;
    if (!Number.isInteger(answer) || answer < 0 || answer >= optionCount) {
      throw new PortfolioError("Некорректный формат ответа.", "ANSWERS_INVALID", 422);
    }
  }

  const throttle = takeSubmitAttempt(`${userId}:${labId}`);
  if (!throttle.allowed) {
    throw new PortfolioError(
      "Слишком много попыток по этой работе. Попробуйте позже.",
      "TOO_MANY_ATTEMPTS",
      429,
      { retryAfter: throttle.retryAfter }
    );
  }

  const graded = gradeAnswers(lab, answers);
  const now = new Date().toISOString();

  const state = await updateStore((store) => {
    let record = store.progress.find((item) => item.userId === userId && item.labId === labId);

    if (!record) {
      record = {
        id: `pv_${randomToken(10)}`,
        userId,
        programId: PROGRAM.id,
        labId,
        status: "attempted",
        score: 0,
        maxScore: graded.maxScore,
        attempts: 0,
        firstAttemptAt: now,
        lastAttemptAt: now,
        completedAt: null
      };
      store.progress.push(record);
    }

    record.attempts = (Number(record.attempts) || 0) + 1;
    record.lastAttemptAt = now;
    record.maxScore = graded.maxScore;

    const alreadyPassed = record.status === "passed";

    if (!alreadyPassed) {
      record.score = Math.max(Number(record.score) || 0, graded.score);
      if (graded.passed) {
        record.status = "passed";
        record.score = graded.score;
        record.completedAt = now;
      }
    }

    return {
      alreadyPassed,
      record: structuredClone(record),
      progress: programProgress(progressOf(store, userId))
    };
  });

  return {
    labId,
    title: lab.title,
    passed: graded.passed || state.alreadyPassed,
    alreadyPassed: state.alreadyPassed,
    score: state.record.score,
    maxScore: state.record.maxScore,
    passScore: graded.passScore,
    attempts: state.record.attempts,
    completedAt: state.record.completedAt,
    details: graded.details,
    progress: state.progress
  };
}

/* --------------------------------------------------------------- выдача */

async function uniqueIdentifier(store, kind) {
  for (let attempt = 0; attempt < 8; attempt += 1) {
    const value = kind === "publicId" ? randomToken(32) : certificateNumber(new Date().toISOString());
    const taken =
      kind === "publicId"
        ? store.certificates.some((record) => record.publicId === value)
        : store.certificates.some((record) => record.number === value);
    if (!taken) return value;
  }
  throw new PortfolioError("Не удалось создать уникальный идентификатор.", "ID_COLLISION", 500);
}

/**
 * Выдаёт сертификат, если все обязательные работы реально пройдены.
 * Повторный вызов идемпотентен: возвращает уже выданный документ.
 * @param {string} userId
 */
export async function issueCertificate(userId) {
  const user = await getUserById(userId);
  if (!user) throw new PortfolioError("Аккаунт не найден.", "USER_NOT_FOUND", 401);

  const existing = await readStore();
  const current = certificateRecordOf(existing, userId);
  if (current) {
    if (current.status === "revoked") throw revokedError();
    const result = await buildPublicResult(current, progressOf(existing, userId));
    return { ...result, created: false };
  }

  const records = progressOf(existing, userId);
  const progress = programProgress(records);
  if (!progress.complete) {
    throw new PortfolioError(
      "Сертификат не выдан: не все обязательные работы подтверждены.",
      "NOT_ELIGIBLE",
      409,
      { progress }
    );
  }

  const fullName = fullNameOf(user);
  if (!fullName) {
    throw new PortfolioError(
      "В профиле не хватает имени и фамилии для документа.",
      "PROFILE_INCOMPLETE",
      409
    );
  }

  const achievements = achievementsFrom(records);
  if (!achievements.length) {
    throw new PortfolioError("Нет подтверждённых работ.", "NOT_ELIGIBLE", 409, { progress });
  }

  const issuedAt = new Date().toISOString();
  const completedAt = achievements
    .map((item) => item.completedAt)
    .filter(Boolean)
    .sort()
    .at(-1) || issuedAt;

  const result = await updateStore(async (store) => {
    /* Повторная проверка внутри блокировки: параллельный запрос мог уже выдать. */
    const again = certificateRecordOf(store, userId);
    if (again) return { record: again, created: false };

    const publicId = await uniqueIdentifier(store, "publicId");
    const certificateId = `cert_${randomToken(12)}`;
    const number = await uniqueIdentifier(store, "number");

    const payload = buildCertificatePayload({
      certificateId,
      publicId,
      number,
      userId,
      fullName,
      program: PROGRAM,
      issuedAt,
      completedAt,
      achievements
    });

    const signed = await signCertificate(payload);

    const record = {
      id: certificateId,
      publicId,
      number,
      userId,
      status: "active",
      issuedAt,
      completedAt,
      catalogVersion: PROGRAM.version,
      payloadCanonical: signed.canonical,
      payloadHash: signed.payloadHash,
      signature: signed.signature,
      algorithm: signed.algorithm,
      keyId: signed.keyId,
      publicKeyFingerprint: signed.publicKeyFingerprint,
      signedAt: signed.signedAt,
      revokedAt: null,
      revocationReason: null
    };

    store.certificates.push(record);
    return { record, created: true };
  });

  const signedResult = await buildPublicResult(result.record, records);
  return { ...signedResult, created: result.created };
}

/* ----------------------------------------------------------------- отзыв */

/**
 * Отзыв сертификата: статус хранится отдельно от подписи.
 * @param {{publicId: string, reason?: string}} input
 */
export async function revokeCertificate({ publicId, reason }) {
  const id = assertPublicIdFormat(publicId);
  const note = safeText(reason, 200);

  const outcome = await updateStore((store) => {
    const record = certificateRecordByPublicId(store, id);
    if (!record) return { found: false };

    if (record.status !== "revoked") {
      record.status = "revoked";
      record.revokedAt = new Date().toISOString();
      record.revocationReason = note || "без указания причины";
    }
    return { found: true, record: structuredClone(record) };
  });

  if (!outcome.found) throw notFoundError();

  const store = await readStore();
  const userProgress = progressOf(store, outcome.record.userId);
  return buildPublicResult(outcome.record, userProgress);
}

/* ------------------------------------------------------------ для CLI/тестов */

/** Поиск пользователя по email: только серверный сценарий (CLI). */
export async function findUserByEmail(email) {
  const target = String(email || "").trim().toLowerCase();
  if (!target) return null;
  const users = await listUsers();
  return users.find((user) => String(user.email || "").toLowerCase() === target) || null;
}

/** Диагностика: счётчики без персональных данных. */
export async function getPortfolioStats() {
  const store = await readStore();
  return {
    certificates: store.certificates.length,
    active: store.certificates.filter((record) => record.status === "active").length,
    revoked: store.certificates.filter((record) => record.status === "revoked").length,
    progressRecords: store.progress.length,
    program: PROGRAM.id,
    catalogVersion: PROGRAM.version,
    labs: LABS.length
  };
}

export { publicCatalog, PROGRAM, LABS };
