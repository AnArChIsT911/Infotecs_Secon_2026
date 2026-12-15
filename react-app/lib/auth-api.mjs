#!/usr/bin/env node
/* ============================================================================
   ИнфоТеКС Академия — HTTP API авторизации и личного кабинета.

   Второй фактор — ТОЛЬКО приложение-аутентификатор (TOTP, RFC 6238).
   Почта и звонок как каналы кодов не используются: код генерирует телефон,
   внешние сервисы и интернет для входа не нужны.

   POST /api/auth/register/start   анкета → секрет приложения (шаг 1)
   POST /api/auth/register/verify  код из приложения → аккаунт + резервные коды + сессия
   POST /api/auth/login            email + пароль → челлендж:
                                     mode "verify" — аккаунт с TOTP, нужен код;
                                     mode "enroll" — аккаунт без TOTP (старый),
                                     приложение подключается при этом входе
   POST /api/auth/login/verify     код → сессия (+ резервные коды при enroll)
   POST /api/auth/recover/verify   email + код приложения/резервный + новый пароль
   POST /api/auth/totp/recovery    перевыпуск резервных кодов (сессия + пароль + код)
   GET  /api/auth/me               профиль по сессии
   POST /api/auth/logout           выход
   PUT/DELETE /api/auth/career     радар навыков в аккаунте

   Правила безопасности:
   - открытый пароль нигде не сохраняется: на шаге старта он сразу хешируется;
   - секрет TOTP и хеши резервных кодов живут в зашифрованном профиле;
   - успешная проверка TOTP-шага записывается (lastStep) — повтор запрещён;
   - резервные коды одноразовые, хранятся только SHA-256-хешами;
   - все mutating-запросы требуют same-origin, JSON-тело ≤ 16 КБ;
   - в логи не попадают почта, телефон, имена, коды и секреты.
   ========================================================================== */

import {
  registerUser,
  authenticateUser,
  getUserById,
  findUserByEmail,
  hashPassword,
  setUserPassword,
  enableTotpForUser,
  verifyTotpForUser,
  setTotpRecoveryCodes,
  normalizeTotp,
  countRecoveryLeft,
  saveCareerForUser,
  deleteCareerForUser,
  VaultError
} from "./auth-vault.mjs";
import * as authSession from "./auth-session.mjs";
import { isSecureRequest } from "./http-security.mjs";
import {
  ALGORITHM as TOTP_ALGORITHM,
  DIGITS as TOTP_DIGITS,
  ISSUER as TOTP_ISSUER,
  PERIOD_SECONDS as TOTP_PERIOD,
  formatSecret as formatTotpSecret,
  generateRecoveryCodes,
  generateSecret as generateTotpSecret,
  hashRecoveryCode,
  otpauthUrl as otpauthUrlForTOTP,
  verifyTotpCode
} from "./totp.mjs";
import net from "node:net";
import crypto from "node:crypto";

const MAX_BODY = 16 * 1024;
const WINDOW_MS = 15 * 60 * 1000;

const LIMITS = {
  registerIp: 10,
  loginIp: 15,
  loginAccount: 10,
  recoverIp: 10,
  recoverAccount: 5,
  totpRecovery: 10
};

const SECURITY_HEADERS = {
  "X-Content-Type-Options": "nosniff",
  "Referrer-Policy": "no-referrer",
  "X-Frame-Options": "DENY"
};

const SESSION_COOKIE =
  (authSession && (authSession.SESSION_COOKIE_NAME || authSession.SESSION_COOKIE)) ||
  "academy_session";

const NAME_RE = /^[A-Za-zА-Яа-яЁё][A-Za-zА-Яа-яЁё\s-]{1,59}$/;
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[A-Za-zА-Яа-яЁё]{2,}$/;
const PHONE_RE = /^\+?[0-9\s()-]{10,24}$/;
const CONTROL_RE = /[\u0000-\u001f<>]/;
const STATUSES = new Set(["student", "postgraduate", "staff", "company", "other"]);
const PROGRAM_ROLES = new Set(["vipnet", "soc", "pentest", "kii", "crypto"]);

const FIELD_MESSAGES = {
  first_name: "Имя: только буквы, пробел или дефис, 2–60 символов.",
  last_name: "Фамилия: только буквы, пробел или дефис, 2–60 символов.",
  email: "Проверьте адрес почты.",
  phone: "Телефон в формате +7 (900) 000-00-00.",
  organization: "Укажите вуз или организацию (2–160 символов).",
  status: "Выберите статус участника.",
  password: "Пароль: от 8 до 128 символов, хотя бы одна буква и одна цифра.",
  agree: "Нужно согласие на обработку персональных данных.",
  program: "Название программы: до 160 символов.",
  program_role: "Неизвестная роль навигатора."
};

/* Сроки жизни челленджей: анкета/подключение — 15 минут, вход — 5 минут. */
const ENROLLMENT_TTL_MS = 15 * 60 * 1000;
const LOGIN_TTL_MS = 5 * 60 * 1000;
const MAX_ATTEMPTS = 5;

/* --------------------------------------------------------------- утилиты */

const DEFAULT_LOGGER = {
  info: (message) => console.log(`  ${message}`),
  warn: (message, ...rest) => console.warn(`  ! ${message}`, ...rest),
  error: (message, ...rest) => console.error(`  ✗ ${message}`, ...rest)
};

function text(value) {
  return typeof value === "string" ? value.trim().replace(/\s+/g, " ") : "";
}

function readSessionToken(req) {
  const raw = req.headers.cookie;
  if (!raw) return "";

  for (const part of String(raw).split(";")) {
    const index = part.indexOf("=");
    if (index === -1) continue;
    if (part.slice(0, index).trim() === SESSION_COOKIE) {
      try {
        return decodeURIComponent(part.slice(index + 1).trim());
      } catch {
        return part.slice(index + 1).trim();
      }
    }
  }
  return "";
}

function sessionCookie(req, token, maxAge) {
  const parts = [`${SESSION_COOKIE}=${encodeURIComponent(token)}`, "Path=/", "HttpOnly", "SameSite=Lax"];
  if (isSecureRequest(req)) parts.push("Secure");
  if (maxAge) parts.push(`Max-Age=${maxAge}`);
  return parts.join("; ");
}

function clearSessionCookie(req) {
  const parts = [
    `${SESSION_COOKIE}=`,
    "Path=/",
    "HttpOnly",
    "SameSite=Lax",
    "Max-Age=0"
  ];
  if (isSecureRequest(req)) parts.push("Secure");
  return parts.join("; ");
}

/* Наружу отдаём только поля профиля: без хеша пароля, секрета TOTP и хешей кодов. */
function publicUser(user) {
  const verified =
    user && typeof user.verified === "object" && user.verified !== null
      ? user.verified
      : { email: true, phone: Boolean(user && user.phone) };
  return {
    id: user.id,
    firstName: user.firstName || "",
    lastName: user.lastName || "",
    email: user.email || "",
    phone: user.phone || "",
    organization: user.organization || "",
    status: user.status || "",
    createdAt: user.createdAt || "",
    program: user.program || "",
    programRole: user.programRole || "",
    career: user.career || null,
    verified: { email: verified.email === true, phone: verified.phone === true },
    totpEnabled: normalizeTotp(user).enabled,
    recoveryCodesLeft: countRecoveryLeft(user)
  };
}

function hashKey(value) {
  return crypto.createHash("sha256").update(String(value || ""), "utf8").digest("hex");
}

function isJson(req) {
  return /^application\/json\s*(;|$)/i.test(req.headers["content-type"] || "");
}

/**
 * Строгая same-origin проверка: Origin совпадает с хостом либо
 * Sec-Fetch-Site: same-origin. Не-браузерные клиенты без этих заголовков
 * допускаются (общая проверка в server.mjs строже для mutating /api/*).
 */
function sameOrigin(req) {
  const origin = req.headers.origin;
  if (origin && origin !== "null") {
    try {
      return new URL(origin).host === req.headers.host;
    } catch {
      return false;
    }
  }
  const fetchSite = String(req.headers["sec-fetch-site"] || "").trim().toLowerCase();
  if (fetchSite) return fetchSite === "same-origin";
  return true;
}

/** IP клиента: за прокси — правый валидный X-Forwarded-For при TRUST_PROXY>=1. */
function clientIp(req) {
  const trustProxy = Number(process.env.TRUST_PROXY || 0) >= 1;
  if (trustProxy) {
    const forwarded = String(req.headers["x-forwarded-for"] || "");
    const parts = forwarded.split(",");
    for (let index = parts.length - 1; index >= 0; index -= 1) {
      const candidate = parts[index].trim().replace(/^::ffff:/, "");
      if (net.isIP(candidate)) return candidate;
    }
  }
  const remote = req.socket && req.socket.remoteAddress;
  return remote ? String(remote).replace(/^::ffff:/, "") : "";
}

function httpFail(status, message, code) {
  const error = new Error(message);
  error.status = status;
  error.code = code || "BAD_REQUEST";
  return error;
}

function readJsonBody(req, maxBytes = MAX_BODY) {
  return new Promise((resolve, reject) => {
    const declared = Number(req.headers["content-length"] || 0);
    if (declared && declared > maxBytes) {
      reject(httpFail(413, "Слишком большой запрос", "PAYLOAD_TOO_LARGE"));
      return;
    }

    let size = 0;
    let settled = false;
    const chunks = [];

    function fail(error) {
      if (settled) return;
      settled = true;
      reject(error);
    }

    req.on("data", (chunk) => {
      if (settled) return;
      size += chunk.length;
      if (size > maxBytes) {
        fail(httpFail(413, "Слишком большой запрос", "PAYLOAD_TOO_LARGE"));
        return;
      }
      chunks.push(chunk);
    });

    req.on("end", () => {
      if (settled) return;
      settled = true;
      const raw = Buffer.concat(chunks).toString("utf8").trim();
      if (!raw) {
        resolve({});
        return;
      }
      try {
        const parsed = JSON.parse(raw);
        if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) {
          reject(httpFail(400, "Тело запроса должно быть JSON-объектом", "BODY_NOT_OBJECT"));
          return;
        }
        resolve(parsed);
      } catch {
        reject(httpFail(400, "Тело запроса — не JSON", "BODY_NOT_JSON"));
      }
    });

    req.on("error", () => fail(httpFail(400, "Не удалось прочитать запрос", "STREAM_ERROR")));
  });
}

/** Проверка силы пароля: 8–128 символов, хотя бы одна буква и одна цифра. */
function passwordStrongEnough(password) {
  return (
    typeof password === "string" &&
    password.length >= 8 &&
    password.length <= 128 &&
    /[A-Za-zА-Яа-яЁё]/.test(password) &&
    /\d/.test(password)
  );
}

/** Валидация анкеты регистрации. */
function validateRegistration(payload) {
  const errors = [];
  const value = {};

  const fail = (field, message) => {
    errors.push({ field, message: message || FIELD_MESSAGES[field] });
  };

  for (const [field, key] of [
    ["first_name", "firstName"],
    ["last_name", "lastName"]
  ]) {
    const v = text(payload[field]);
    if (!NAME_RE.test(v) || CONTROL_RE.test(v)) {
      fail(field);
      continue;
    }
    value[key] = v;
  }

  const email = text(payload.email).toLowerCase();
  if (email.length > 254 || !EMAIL_RE.test(email) || CONTROL_RE.test(email)) {
    fail("email");
  } else {
    value.email = email;
  }

  const phone = text(payload.phone);
  if (phone) {
    if (!PHONE_RE.test(phone)) fail("phone");
    else value.phone = phone;
  } else {
    value.phone = "";
  }

  const organization = text(payload.organization);
  if (organization.length < 2 || organization.length > 160 || CONTROL_RE.test(organization)) {
    fail("organization");
  } else {
    value.organization = organization;
  }

  const status = text(payload.status);
  if (!STATUSES.has(status)) {
    fail("status");
  } else {
    value.status = status;
  }

  const program = text(payload.program);
  if (payload.program !== undefined && payload.program !== null && typeof payload.program !== "string") {
    fail("program");
  } else if (program) {
    if (program.length > 160 || CONTROL_RE.test(program)) fail("program");
    else value.program = program;
  }

  const programRole = text(payload.program_role);
  if (payload.program_role !== undefined && payload.program_role !== null && typeof payload.program_role !== "string") {
    fail("program_role");
  } else if (programRole) {
    if (!PROGRAM_ROLES.has(programRole)) fail("program_role");
    else value.programRole = programRole;
  }

  /* Пароль не нормализуем: пробелы в нём значимы. */
  const password = typeof payload.password === "string" ? payload.password : "";
  if (!passwordStrongEnough(password)) {
    fail("password");
  } else {
    value.password = password;
  }

  if (payload.agree !== true) {
    fail("agree");
  } else {
    value.agree = true;
  }

  value.news = payload.news === true;
  return { ok: errors.length === 0, errors, value };
}

function createRateLimiter(now = () => Date.now()) {
  const buckets = new Map();

  function take(bucketKey, limit, windowMs = WINDOW_MS) {
    if (!bucketKey) return { allowed: true };
    const moment = now();

    if (buckets.size > 20000) {
      for (const [key, bucket] of buckets) {
        if (bucket.resetAt <= moment) buckets.delete(key);
      }
    }

    const bucket = buckets.get(bucketKey);
    if (!bucket || bucket.resetAt <= moment) {
      buckets.set(bucketKey, { count: 1, resetAt: moment + windowMs });
      return { allowed: true };
    }

    bucket.count += 1;
    if (bucket.count > limit) {
      return {
        allowed: false,
        retryAfter: Math.max(1, Math.ceil((bucket.resetAt - moment) / 1000))
      };
    }
    return { allowed: true };
  }

  return { take, reset: () => buckets.clear() };
}

/* ---------------------------------------------------------------- фабрика API */

/**
 * Создаёт обработчик /api/auth/*. Состояние (челленджи и лимиты) изолировано,
 * поэтому тесты поднимают свой экземпляр.
 *
 * @param {{logger?: object, now?: () => number}} options
 */
export function createAuthApi({ logger = DEFAULT_LOGGER, now } = {}) {
  const clock = now || (() => Date.now());
  const limiter = createRateLimiter(now);

  /* Регистрация: challengeId → заявка + секрет TOTP до подтверждения кодом. */
  const pendingRegistrations = new Map();
  /* Вход: challengeId → пользователь, режим (verify/enroll), секрет для enroll. */
  const loginChallenges = new Map();

  function purge() {
    const moment = clock();
    for (const [id, entry] of pendingRegistrations) {
      if (entry.expiresAt <= moment) pendingRegistrations.delete(id);
    }
    for (const [id, entry] of loginChallenges) {
      if (entry.expiresAt <= moment) loginChallenges.delete(id);
    }
    for (const map of [pendingRegistrations, loginChallenges]) {
      while (map.size > 5000) {
        const first = map.keys().next().value;
        if (first === undefined) break;
        map.delete(first);
      }
    }
  }

  function enrollment(secret, account) {
    return {
      method: "authenticator",
      credential: "totp",
      totp: {
        secret: formatTotpSecret(secret),
        secretRaw: secret,
        otpauthUrl: otpauthUrlForTOTP({ secret, account, issuer: TOTP_ISSUER }),
        issuer: TOTP_ISSUER,
        account,
        digits: TOTP_DIGITS,
        period: TOTP_PERIOD,
        algorithm: TOTP_ALGORITHM
      }
    };
  }

  /* ------------------------------------------------------------ ответы */

  function sendOk(res, sendJson, status, data, headers) {
    sendJson(res, status, { ok: true, ...data }, { ...SECURITY_HEADERS, ...headers });
  }

  function sendFail(res, sendJson, status, error, code, extra = {}, headers) {
    const body = { ok: false, error };
    if (code) body.code = code;
    Object.assign(body, extra);
    sendJson(res, status, body, { ...SECURITY_HEADERS, ...headers });
  }

  function rateLimited(res, sendJson, retryAfter) {
    sendFail(res, sendJson, 429, "Слишком много попыток. Попробуйте позже.", "RATE_LIMITED", {
      retryAfter: Number(retryAfter) || 60
    }, { ...SECURITY_HEADERS, "Retry-After": String(retryAfter || 60) });
  }

  function assertOrigin(req, res, sendJson) {
    if (sameOrigin(req)) return true;
    sendFail(res, sendJson, 403, "Запрос с чужого источника отклонён", "BAD_ORIGIN");
    return false;
  }

  function assertJson(req, res, sendJson) {
    if (isJson(req)) return true;
    sendFail(res, sendJson, 415, "Ожидается application/json", "UNSUPPORTED_MEDIA_TYPE");
    return false;
  }

  function requireSession(req, res, sendJson, message) {
    const token = readSessionToken(req);
    const session = authSession.getSession(token);
    if (!session) {
      sendFail(res, sendJson, 401, message || "Войдите в аккаунт, чтобы продолжить.", "UNAUTHORIZED");
      return null;
    }
    return { token, session };
  }

  function codeError(res, sendJson, attemptsLeft, message) {
    const text =
      attemptsLeft > 0 ? message : "Слишком много неверных кодов. Начните заново.";
    return sendFail(
      res,
      sendJson,
      401,
      text,
      attemptsLeft > 0 ? "OTP_INVALID" : "OTP_ATTEMPTS",
      { attemptsLeft }
    );
  }

  function finishLogin(req, res, sendJson, user, remember, extra = {}) {
    const session = authSession.createSession(user.id, remember === true);
    sendOk(
      res,
      sendJson,
      200,
      { user: publicUser(user), ...extra },
      { "Set-Cookie": sessionCookie(req, session.token, session.maxAge) }
    );
  }

  /* ------------------------------------------------- регистрация */

  async function registerStart(req, res, sendJson) {
    if (!assertOrigin(req, res, sendJson) || !assertJson(req, res, sendJson)) return;

    const ip = clientIp(req);
    const limit = limiter.take(`register-ip:${ip}`, LIMITS.registerIp);
    if (!limit.allowed) return rateLimited(res, sendJson, limit.retryAfter);

    const payload = await readJsonBody(req);
    const checked = validateRegistration(payload);
    if (!checked.ok) {
      return sendFail(
        res,
        sendJson,
        422,
        "Проверьте поля формы: данные не прошли проверку.",
        "VALIDATION_FAILED",
        { details: checked.errors }
      );
    }

    if (await findUserByEmail(checked.value.email)) {
      return sendFail(res, sendJson, 409, "Аккаунт с этим адресом уже существует.", "EMAIL_TAKEN");
    }

    /* Пароль хешируется сразу: в памяти и в челлендже только хеш. */
    const passwordHash = await hashPassword(checked.value.password);
    const registration = {
      firstName: checked.value.firstName,
      lastName: checked.value.lastName,
      email: checked.value.email,
      phone: checked.value.phone,
      organization: checked.value.organization,
      status: checked.value.status,
      program: checked.value.program || "",
      programRole: checked.value.programRole || "",
      news: checked.value.news
    };

    purge();
    const secret = generateTotpSecret();
    const challengeId = crypto.randomBytes(18).toString("base64url");
    pendingRegistrations.set(challengeId, {
      registration,
      passwordHash,
      secret,
      attempts: 0,
      maxAttempts: MAX_ATTEMPTS,
      createdAt: clock(),
      expiresAt: clock() + ENROLLMENT_TTL_MS
    });

    logger.info(`регистрация: выдан секрет приложения, челлендж ${challengeId}`);
    sendOk(res, sendJson, 201, {
      pending: true,
      challengeId,
      mode: "enroll",
      ...enrollment(secret, registration.email),
      expiresIn: Math.ceil(ENROLLMENT_TTL_MS / 1000)
    });
  }

  async function registerVerify(req, res, sendJson) {
    if (!assertOrigin(req, res, sendJson) || !assertJson(req, res, sendJson)) return;

    const ip = clientIp(req);
    const limit = limiter.take(`register-verify:${ip}`, LIMITS.registerIp * 2);
    if (!limit.allowed) return rateLimited(res, sendJson, limit.retryAfter);

    const payload = await readJsonBody(req);
    const challengeId = text(payload.challengeId);
    const code = String(payload.code || "").trim();
    if (!challengeId || !code) {
      return sendFail(res, sendJson, 422, "Введите код подтверждения.", "CODE_REQUIRED");
    }

    purge();
    const pending = pendingRegistrations.get(challengeId);
    if (!pending || pending.expiresAt <= clock()) {
      pendingRegistrations.delete(challengeId);
      return sendFail(res, sendJson, 410, "Время подключения истекло. Начните заново.", "OTP_EXPIRED");
    }

    const check = verifyTotpCode(pending.secret, code, { now: clock() });
    if (!check.ok) {
      pending.attempts += 1;
      const attemptsLeft = Math.max(0, pending.maxAttempts - pending.attempts);
      if (attemptsLeft === 0) pendingRegistrations.delete(challengeId);
      return codeError(res, sendJson, attemptsLeft, "Неверный код из приложения.");
    }

    const recoveryCodes = generateRecoveryCodes();
    let user;
    try {
      const created = await registerUser({
        ...pending.registration,
        passwordHash: pending.passwordHash,
        verified: { email: false, phone: false },
        totp: {
          secret: pending.secret,
          recoveryHashes: recoveryCodes.map((item) => hashRecoveryCode(item))
        }
      });
      user = await getUserById(created.id);
    } catch (error) {
      if (error instanceof VaultError && error.code === "EMAIL_TAKEN") {
        return sendFail(res, sendJson, 409, "Аккаунт с этим адресом уже существует.", "EMAIL_TAKEN");
      }
      throw error;
    }

    pendingRegistrations.delete(challengeId);
    if (!user) throw new Error("Аккаунт не найден после регистрации");
    logger.info(`регистрация: аккаунт ${user.id} создан (приложение-аутентификатор)`);
    finishLogin(req, res, sendJson, user, true, { recoveryCodes, method: "authenticator" });
  }

  /* ------------------------------------------------------- вход */

  async function login(req, res, sendJson) {
    if (!assertOrigin(req, res, sendJson) || !assertJson(req, res, sendJson)) return;

    const ip = clientIp(req);
    const ipLimit = limiter.take(`login-ip:${ip}`, LIMITS.loginIp);
    if (!ipLimit.allowed) return rateLimited(res, sendJson, ipLimit.retryAfter);

    const payload = await readJsonBody(req);
    const email = text(payload.email).toLowerCase();
    const password = typeof payload.password === "string" ? payload.password : "";
    const remember = payload.remember === true;

    const accountLimit = limiter.take(`login-account:${hashKey(email)}`, LIMITS.loginAccount);
    if (!accountLimit.allowed) return rateLimited(res, sendJson, accountLimit.retryAfter);

    /* Время ответа одинаково для «нет аккаунта» и «неверный пароль». */
    const user = await authenticateUser(email, password);
    if (!user) {
      return sendFail(res, sendJson, 401, "Неверная почта или пароль.", "INVALID_CREDENTIALS");
    }

    purge();
    const challengeId = crypto.randomBytes(18).toString("base64url");
    const totp = normalizeTotp(user);
    const mode = totp.enabled ? "verify" : "enroll";
    const secret = mode === "enroll" ? generateTotpSecret() : "";

    loginChallenges.set(challengeId, {
      userId: user.id,
      email: user.email,
      remember,
      mode,
      secret,
      attempts: 0,
      maxAttempts: MAX_ATTEMPTS,
      createdAt: clock(),
      expiresAt: clock() + LOGIN_TTL_MS
    });

    logger.info(`вход: пароль верный, режим ${mode}, челлендж ${challengeId}`);
    sendOk(res, sendJson, 200, {
      pending: true,
      challengeId,
      mode,
      recoveryAllowed: mode === "verify",
      expiresIn: Math.ceil(LOGIN_TTL_MS / 1000),
      ...(mode === "enroll" ? enrollment(secret, user.email) : {})
    });
  }

  async function loginVerify(req, res, sendJson) {
    if (!assertOrigin(req, res, sendJson) || !assertJson(req, res, sendJson)) return;

    const ip = clientIp(req);
    const limit = limiter.take(`login-verify:${ip}`, LIMITS.loginIp * 2);
    if (!limit.allowed) return rateLimited(res, sendJson, limit.retryAfter);

    const payload = await readJsonBody(req);
    const challengeId = text(payload.challengeId);
    const code = String(payload.code || "").trim();
    if (!challengeId || !code) {
      return sendFail(res, sendJson, 422, "Введите код подтверждения.", "CODE_REQUIRED");
    }

    purge();
    const challenge = loginChallenges.get(challengeId);
    if (!challenge || challenge.expiresAt <= clock()) {
      loginChallenges.delete(challengeId);
      return sendFail(res, sendJson, 410, "Вход устарел. Начните заново.", "LOGIN_EXPIRED");
    }

    const user = await getUserById(challenge.userId);
    if (!user) {
      loginChallenges.delete(challengeId);
      return sendFail(res, sendJson, 401, "Вход устарел. Начните заново.", "LOGIN_EXPIRED");
    }

    /* Первичное подключение приложения у старого аккаунта. */
    if (challenge.mode === "enroll") {
      const check = verifyTotpCode(challenge.secret, code, { now: clock() });
      if (!check.ok) {
        challenge.attempts += 1;
        const attemptsLeft = Math.max(0, challenge.maxAttempts - challenge.attempts);
        if (attemptsLeft === 0) loginChallenges.delete(challengeId);
        return codeError(res, sendJson, attemptsLeft, "Неверный код из приложения.");
      }

      const recoveryCodes = generateRecoveryCodes();
      await enableTotpForUser(
        user.id,
        challenge.secret,
        recoveryCodes.map((item) => hashRecoveryCode(item))
      );
      loginChallenges.delete(challengeId);
      const updated = await getUserById(user.id);
      logger.info(`вход: аккаунт ${user.id} подключил приложение и вошёл`);
      return finishLogin(req, res, sendJson, updated, challenge.remember, {
        recoveryCodes,
        method: "authenticator",
        totpEnabled: true
      });
    }

    /* Обычная проверка кода (или резервного кода). */
    const result = await verifyTotpForUser(user.id, code, { now: clock() });
    if (!result.ok) {
      challenge.attempts += 1;
      const attemptsLeft = Math.max(0, challenge.maxAttempts - challenge.attempts);
      if (attemptsLeft === 0) loginChallenges.delete(challengeId);
      return codeError(
        res,
        sendJson,
        attemptsLeft,
        "Неверный код. Проверьте приложение или резервный код."
      );
    }

    loginChallenges.delete(challengeId);
    logger.info(`вход: аккаунт ${user.id} подтвердил код приложения`);
    finishLogin(req, res, sendJson, user, challenge.remember, {
      method: result.method,
      recoveryCodesLeft: result.recoveryLeft
    });
  }

  /* ------------------------------------------ восстановление пароля (TOTP) */

  async function recoverVerify(req, res, sendJson) {
    if (!assertOrigin(req, res, sendJson) || !assertJson(req, res, sendJson)) return;

    const ip = clientIp(req);
    const limit = limiter.take(`recover-ip:${ip}`, LIMITS.recoverIp);
    if (!limit.allowed) return rateLimited(res, sendJson, limit.retryAfter);

    const payload = await readJsonBody(req);
    const email = text(payload.email).toLowerCase();
    const code = String(payload.code || "").trim();
    const password = typeof payload.password === "string" ? payload.password : "";

    if (!EMAIL_RE.test(email) || !code) {
      return sendFail(res, sendJson, 422, "Укажите почту и код из приложения.", "VALIDATION_FAILED");
    }
    if (!passwordStrongEnough(password)) {
      return sendFail(res, sendJson, 422, "Пароль: от 8 до 128 символов, буква и цифра.", "VALIDATION_FAILED", {
        details: [{ field: "password", message: FIELD_MESSAGES.password }]
      });
    }

    /* Лимит на аккаунт, а не только на IP: при ротации IP перебор TOTP
       всё равно упирается в пять попыток на e-mail за окно. */
    const accountLimit = limiter.take(`recover-account:${hashKey(email)}`, LIMITS.recoverAccount);
    if (!accountLimit.allowed) return rateLimited(res, sendJson, accountLimit.retryAfter);

    const user = await findUserByEmail(email);
    if (!user || !normalizeTotp(user).enabled) {
      /* Единый ответ: не раскрываем, есть ли аккаунт и подключён ли TOTP. */
      return sendFail(res, sendJson, 401, "Неверный код подтверждения.", "OTP_INVALID");
    }

    const result = await verifyTotpForUser(user.id, code, { now: clock() });
    if (!result.ok) {
      return sendFail(res, sendJson, 401, "Неверный код подтверждения.", "OTP_INVALID");
    }

    await setUserPassword(user.id, password);
    authSession.destroySessionsForUser?.(user.id);
    logger.info(`восстановление: пароль аккаунта ${user.id} изменён`);
    sendOk(res, sendJson, 200, { email: user.email });
  }

  /* --------------------------------------- резервные коды (в кабинете) */

  async function rotateRecoveryCodes(req, res, sendJson) {
    if (!assertOrigin(req, res, sendJson) || !assertJson(req, res, sendJson)) return;

    const auth = requireSession(req, res, sendJson, "Войдите в аккаунт, чтобы обновить коды.");
    if (!auth) return;

    const ip = clientIp(req);
    const limit = limiter.take(`totp-recovery:${ip}`, LIMITS.totpRecovery);
    if (!limit.allowed) return rateLimited(res, sendJson, limit.retryAfter);

    const payload = await readJsonBody(req);
    const password = typeof payload.password === "string" ? payload.password : "";
    const code = String(payload.code || "").trim();
    if (!password || !code) {
      return sendFail(res, sendJson, 422, "Нужны пароль и код из приложения.", "VALIDATION_FAILED");
    }

    const user = await getUserById(auth.session.userId);
    if (!user) return sendFail(res, sendJson, 401, "Аккаунт не найден.", "UNAUTHORIZED");

    const verified = await authenticateUser(user.email, password);
    if (!verified) {
      return sendFail(res, sendJson, 401, "Неверный пароль.", "INVALID_PASSWORD");
    }

    const result = await verifyTotpForUser(user.id, code, { now: clock() });
    if (!result.ok) {
      return sendFail(res, sendJson, 401, "Неверный код. Введите код из приложения или резервный код.", "OTP_INVALID");
    }

    const recoveryCodes = generateRecoveryCodes();
    await setTotpRecoveryCodes(
      user.id,
      recoveryCodes.map((item) => hashRecoveryCode(item))
    );
    logger.info(`второй фактор: резервные коды перевыпущены, аккаунт ${user.id}`);
    sendOk(res, sendJson, 200, { recoveryCodes });
  }

  /* ------------------------------------------------ прочие методы */

  async function me(req, res, sendJson) {
    const token = readSessionToken(req);
    const session = authSession.getSession(token);
    if (!session) {
      return sendOk(res, sendJson, 200, { user: null });
    }
    const user = await getUserById(session.userId);
    if (!user) {
      authSession.destroySession(token);
      return sendOk(res, sendJson, 200, { user: null }, { "Set-Cookie": clearSessionCookie(req) });
    }
    sendOk(res, sendJson, 200, { user: publicUser(user) });
  }

  async function logout(req, res, sendJson) {
    if (!assertOrigin(req, res, sendJson)) return;
    authSession.destroySession(readSessionToken(req));
    sendOk(res, sendJson, 200, {}, { "Set-Cookie": clearSessionCookie(req) });
  }

  async function saveCareer(req, res, sendJson) {
    if (!assertOrigin(req, res, sendJson) || !assertJson(req, res, sendJson)) return;
    const auth = requireSession(req, res, sendJson, "Войдите в аккаунт, чтобы сохранить радар.");
    if (!auth) return;
    const payload = await readJsonBody(req);
    const career = await saveCareerForUser(auth.session.userId, payload);
    sendOk(res, sendJson, 200, { career });
  }

  async function deleteCareer(req, res, sendJson) {
    if (!assertOrigin(req, res, sendJson)) return;
    const auth = requireSession(req, res, sendJson, "Войдите в аккаунт, чтобы удалить радар.");
    if (!auth) return;
    try {
      await deleteCareerForUser(auth.session.userId);
    } catch (error) {
      if (error instanceof VaultError && error.status === 404) {
        return sendFail(res, sendJson, 404, error.message, error.code);
      }
      throw error;
    }
    sendOk(res, sendJson, 200, {});
  }

  /* ---------------------------------------------------------- маршруты */

  const ROUTES = new Map([
    ["/api/auth/register/start", { POST: registerStart }],
    ["/api/auth/register/verify", { POST: registerVerify }],
    ["/api/auth/login", { POST: login }],
    ["/api/auth/login/verify", { POST: loginVerify }],
    ["/api/auth/recover/verify", { POST: recoverVerify }],
    ["/api/auth/totp/recovery", { POST: rotateRecoveryCodes }],
    ["/api/auth/me", { GET: me }],
    ["/api/auth/logout", { POST: logout }],
    ["/api/auth/career", { PUT: saveCareer, DELETE: deleteCareer }]
  ]);

  async function handle(req, res, url, sendJson) {
    const route = ROUTES.get(url.pathname);

    if (!route) {
      sendFail(res, sendJson, 404, "Неизвестный метод API", "NOT_FOUND");
      return;
    }

    const handler = route[req.method];
    if (!handler) {
      sendJson(
        res,
        405,
        { ok: false, error: "Метод не поддерживается", code: "METHOD_NOT_ALLOWED" },
        { ...SECURITY_HEADERS, Allow: Object.keys(route).join(", ") }
      );
      return;
    }

    try {
      await handler(req, res, sendJson);
    } catch (error) {
      if (error instanceof VaultError) {
        if (error.status === 404 || error.status === 409 || error.status === 422) {
          sendFail(res, sendJson, error.status, error.message, error.code);
          return;
        }
        logger.error("auth: ошибка хранилища", error.code || "VAULT_ERROR");
        sendFail(res, sendJson, 503, "Сервис временно недоступен. Попробуйте позже.", "SERVICE_UNAVAILABLE");
        return;
      }
      if (error && error.status && error.status < 500) {
        sendFail(res, sendJson, error.status, error.message || "Некорректный запрос", error.code);
        return;
      }
      /* Наружу — общая ошибка; в лог — только класс ошибки, без ПДн. */
      logger.error("auth: необработанная ошибка", (error && (error.code || error.name)) || "ERROR");
      sendFail(res, sendJson, 503, "Сервис временно недоступен. Попробуйте позже.", "SERVICE_UNAVAILABLE");
    }
  }

  return {
    handle,
    resetRateLimits: () => limiter.reset(),
    resetPendingRegistrations: () => {
      pendingRegistrations.clear();
      loginChallenges.clear();
    }
  };
}

/* ------------------------------------------------- одиночный экземпляр для server.mjs */

let defaultApi = null;

export async function handleAuthApi(req, res, url, sendJson) {
  if (!defaultApi) defaultApi = createAuthApi();
  return defaultApi.handle(req, res, url, sendJson);
}

/** Только для тестов: сбрасывает созданный по умолчанию экземпляр. */
export function resetAuthApiForTests() {
  defaultApi = null;
}
