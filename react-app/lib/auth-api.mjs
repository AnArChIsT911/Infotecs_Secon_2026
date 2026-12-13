#!/usr/bin/env node
/* ============================================================================
   ИнфоТеКС Академия — HTTP API авторизации и личного кабинета (2FA)

   Сценарии (контракт раздела 3.1–3.5):

   Регистрация с подтверждением:
     POST /api/auth/register/start   { first_name, last_name, email, phone,
                                       organization, status, password, agree,
                                       news, program, program_role, channel }
       201 { ok, pending:true, challengeId, method, maskedTarget,
             expiresIn, resendIn, devCode? }
       409 адрес уже занят, 422 проверка полей, 429 лимит, 503 канал не настроен
     POST /api/auth/register/verify  { challengeId, code }
       200 { ok, user } + Set-Cookie сессии; 401/409/410
     POST /api/auth/register/resend  { challengeId } → 200 { ok, expiresIn, resendIn }

   Вход с вторым фактором:
     POST /api/auth/login   { email, password, remember, channel }
       → 200 { ok, pending:true, challengeId, method, maskedTarget,
               availableMethods, expiresIn, resendIn, devCode? }
       401 общий текст при неверной паре (одинаковое время) — сессии ещё нет
     POST /api/auth/login/verify { challengeId, code, remember } → 200 { ok, user } + cookie
     POST /api/auth/login/resend { challengeId, channel } → 200 { ok, method, maskedTarget, ... }

   Восстановление пароля:
     POST /api/auth/recover/start  { email, channel } → всегда 200, анти-энумерация
     POST /api/auth/recover/verify { challengeId, code, password } → 200 { ok };
       пароль меняется, все сессии аккаунта уничтожаются

   Телефон как второй фактор (в кабинете):
     POST /api/auth/phone/start  { phone } → 200 { ok, pending:true, challengeId, ... }
     POST /api/auth/phone/verify { challengeId, code } → 200 { ok, user }

   Прочее:
     GET  /api/auth/me             → 200 { ok, user } (или user:null)
     POST /api/auth/logout         → 200 { ok } + очистка cookie
     PUT  /api/auth/career         → 200 { ok, career }
     DELETE /api/auth/career       → 200 { ok }

   Правила:
   - Открытый пароль не сохраняется нигде: на шаге start он сразу хешируется
     scrypt и в pending-заявке лежит только хеш.
   - Все mutating-запросы требуют same-origin (дополнительно к проверке
     в server.mjs), JSON-тело не больше 16 КБ, ответы — Cache-Control: no-store
     (заголовок ставит sendJson).
   - Cookie сессии: HttpOnly, SameSite=Lax, Path=/, Secure при https.
   - В логи уходят только случайные id аккаунта/челленджа; почта, телефон,
     имя и код не логируются никогда.
   ========================================================================== */

import {
  registerUser,
  authenticateUser,
  getUserById,
  findUserByEmail,
  hashPassword,
  setUserPassword,
  setUserVerifiedPhone,
  saveCareerForUser,
  deleteCareerForUser,
  VaultError
} from "./auth-vault.mjs";
import * as authSession from "./auth-session.mjs";
import { createOtpService, maskTarget, OtpError } from "./otp-service.mjs";
import { createDelivery } from "./otp-delivery.mjs";
import net from "node:net";
import crypto from "node:crypto";

const MAX_BODY = 16 * 1024;
const WINDOW_MS = 15 * 60 * 1000;

const LIMITS = {
  registerIp: 10,
  loginIp: 10,
  loginAccount: 10,
  recoverIp: 5,
  phoneUser: 5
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
const CHANNELS = new Set(["email", "phone"]);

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
  program_role: "Неизвестная роль навигатора.",
  channel: "Выберите способ подтверждения: почта или звонок."
};

/* Обезличенная маска телефона для сценария восстановления: не показывает
   последние цифры, чтобы по чужой почте нельзя было узнать часть номера. */
const GENERIC_PHONE_MASK = "+* *** ***-**-**";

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

function cookieSecure() {
  const explicit = String(process.env.COOKIE_SECURE || "").trim();
  if (explicit === "1") return true;
  if (explicit === "0") return String(process.env.NODE_ENV || "").trim() === "production";
  return (
    String(process.env.HTTPS || "").trim() === "1" ||
    String(process.env.NODE_ENV || "").trim() === "production"
  );
}

function sessionCookie(token, maxAge) {
  const parts = [
    `${SESSION_COOKIE}=${encodeURIComponent(token)}`,
    "Path=/",
    "HttpOnly",
    "SameSite=Lax"
  ];
  if (cookieSecure()) parts.push("Secure");
  if (maxAge) parts.push(`Max-Age=${maxAge}`);
  return parts.join("; ");
}

function clearSessionCookie() {
  const parts = [
    `${SESSION_COOKIE}=`,
    "Path=/",
    "HttpOnly",
    "SameSite=Lax",
    "Max-Age=0"
  ];
  if (cookieSecure()) parts.push("Secure");
  return parts.join("; ");
}

/* Наружу отдаём только поля профиля, без хеша пароля и consent-служебки. */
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
    verified: { email: verified.email === true, phone: verified.phone === true }
  };
}

function hashKey(value) {
  return crypto.createHash("sha256").update(String(value || ""), "utf8").digest("hex");
}

function isJson(req) {
  return /^application\/json\s*(;|$)/i.test(req.headers["content-type"] || "");
}

/**
 * Строгая same-origin проверка (раздел 3): Origin совпадает с хостом запроса
 * либо Sec-Fetch-Site: same-origin. Не-браузерные клиенты без этих заголовков
 * допускаются — их отсекает отдельная проверка в server.mjs.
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

/** IP клиента: за прокси — валидный X-Forwarded-For при TRUST_PROXY>=1. */
function clientIp(req) {
  const trustProxy = Number(process.env.TRUST_PROXY || 0) >= 1;
  if (trustProxy) {
    const forwarded = String(req.headers["x-forwarded-for"] || "").split(",")[0].trim();
    if (net.isIP(forwarded)) return forwarded;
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
    let tooLarge = false;
    const chunks = [];

    req.on("data", (chunk) => {
      if (tooLarge) return; /* остаток запроса дочитываем и выбрасываем */
      size += chunk.length;
      if (size > maxBytes) {
        tooLarge = true;
        reject(httpFail(413, "Слишком большой запрос", "PAYLOAD_TOO_LARGE"));
        return;
      }
      chunks.push(chunk);
    });

    req.on("end", () => {
      if (tooLarge) return;
      const raw = Buffer.concat(chunks).toString("utf8").trim();
      if (!raw) {
        reject(httpFail(400, "Пустое тело запроса", "EMPTY_BODY"));
        return;
      }
      let payload;
      try {
        payload = JSON.parse(raw);
      } catch {
        reject(httpFail(400, "Тело запроса — не JSON", "BAD_JSON"));
        return;
      }
      if (!payload || typeof payload !== "object" || Array.isArray(payload)) {
        reject(httpFail(400, "Некорректный запрос", "BAD_PAYLOAD"));
        return;
      }
      resolve(payload);
    });

    req.on("error", () => reject(httpFail(400, "Не удалось прочитать запрос", "STREAM_ERROR")));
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

/** Валидация анкеты регистрации (как раньше) + запрет <> и control-символов. */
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
  if (program) {
    if (program.length > 160 || CONTROL_RE.test(program)) fail("program");
    else value.program = program;
  }

  const programRole = text(payload.program_role);
  if (programRole) {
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

  /* Канал подтверждения: почта (по умолчанию) или звонок. */
  const channel = payload.channel === undefined || payload.channel === null || payload.channel === ""
    ? "email"
    : String(payload.channel);
  if (!CHANNELS.has(channel)) {
    fail("channel");
  } else if (channel === "phone" && !value.phone) {
    fail("phone", "Для подтверждения звонком укажите номер телефона.");
  } else {
    value.channel = channel;
  }

  return { ok: errors.length === 0, errors, value };
}

/* ------------------------------------------------------- ограничитель частоты */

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
 * Создаёт обработчик /api/auth/*. Всё состояние (pending-регистрации и лимиты)
 * изолировано, поэтому тесты поднимают свой экземпляр.
 *
 * @param {{otpService?: object, delivery?: object, logger?: object,
 *          now?: () => number}} options
 */
export function createAuthApi({ otpService = null, delivery = null, logger = DEFAULT_LOGGER, now } = {}) {
  const limiter = createRateLimiter(now);
  /* pending-регистрации: emailIndex → challengeId (замена старой заявки). */
  const pendingRegistrations = new Map();

  let otp = otpService;

  function getOtp() {
    if (!otp) {
      const sender = delivery || createDelivery({ logger });
      otp = createOtpService({ delivery: sender, logger });
    }
    return otp;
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

  /** Ошибка OTP → ответ по контракту: код, попытки, Retry-After. */
  function sendOtpFail(res, sendJson, error) {
    let code = error.code || "OTP_INVALID";
    let status = error.status || 400;

    /* Контракт 3.1: «истёк/нет» — 410 с кодом OTP_EXPIRED. */
    if (code === "OTP_NOT_FOUND") {
      code = "OTP_EXPIRED";
      status = 410;
    }

    const extra = {};
    if (error.attemptsLeft !== undefined) extra.attemptsLeft = error.attemptsLeft;

    const headers = { ...SECURITY_HEADERS };
    if (error.retryAfter) headers["Retry-After"] = String(error.retryAfter);

    sendFail(res, sendJson, status, error.message, code, extra, headers);
  }

  function rateLimited(res, sendJson, retryAfter) {
    sendFail(
      res,
      sendJson,
      429,
      "Слишком много попыток. Попробуйте позже.",
      "RATE_LIMITED",
      {},
      { ...SECURITY_HEADERS, "Retry-After": String(retryAfter || 60) }
    );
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
      sendFail(
        res,
        sendJson,
        401,
        message || "Войдите в аккаунт, чтобы продолжить.",
        "UNAUTHORIZED"
      );
      return null;
    }
    return { token, session };
  }

  function finishLogin(res, sendJson, user, remember) {
    const session = authSession.createSession(user.id, remember === true);
    sendOk(
      res,
      sendJson,
      200,
      { user: publicUser(user) },
      { "Set-Cookie": sessionCookie(session.token, session.maxAge) }
    );
  }

  /* ------------------------------------------------- регистрация 3.1 */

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

    const { channel, password } = checked.value;

    if (await findUserByEmail(checked.value.email)) {
      return sendFail(
        res,
        sendJson,
        409,
        "Аккаунт с этим адресом уже существует.",
        "EMAIL_TAKEN"
      );
    }

    /* Пароль хешируется сразу: в памяти и в челлендже только хеш. */
    const passwordHash = await hashPassword(password);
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
    const verified =
      channel === "email" ? { email: true, phone: false } : { email: false, phone: true };
    const target = channel === "email" ? registration.email : registration.phone;

    /* Повторный start с той же почтой заменяет прежнюю pending-заявку. */
    const pendingKey = hashKey(registration.email);
    const previous = pendingRegistrations.get(pendingKey);
    if (previous) getOtp().drop(previous);

    const descriptor = await getOtp().issue({
      purpose: "register",
      channel,
      target,
      payload: { registration, passwordHash, verified },
      ip
    });

    pendingRegistrations.set(pendingKey, descriptor.challengeId);
    /* Карта pending-заявок не должна расти бесконечно при переборе почт. */
    if (pendingRegistrations.size > 5000) {
      const oldest = pendingRegistrations.keys().next().value;
      if (oldest !== undefined) pendingRegistrations.delete(oldest);
    }
    logger.info(`регистрация: код отправлен, челлендж ${descriptor.challengeId}`);

    sendOk(res, sendJson, 201, {
      pending: true,
      challengeId: descriptor.challengeId,
      method: descriptor.channel,
      maskedTarget: descriptor.maskedTarget,
      expiresIn: descriptor.expiresIn,
      resendIn: descriptor.resendIn,
      ...(descriptor.devCode ? { devCode: descriptor.devCode } : {})
    });
  }

  async function registerVerify(req, res, sendJson) {
    if (!assertOrigin(req, res, sendJson) || !assertJson(req, res, sendJson)) return;

    const ip = clientIp(req);
    const payload = await readJsonBody(req);
    const challengeId = text(payload.challengeId);
    if (!challengeId) {
      return sendFail(res, sendJson, 422, "Не передан идентификатор подтверждения.", "CHALLENGE_REQUIRED");
    }

    const { challenge } = await getOtp().verify({
      challengeId,
      code: payload.code,
      purpose: "register",
      ip
    });

    const pending = challenge.payload;
    if (!pending || !pending.registration || !pending.passwordHash) {
      return sendFail(
        res,
        sendJson,
        410,
        "Код истёк. Запросите новый.",
        "OTP_EXPIRED"
      );
    }

    let user;
    try {
      const created = await registerUser({
        ...pending.registration,
        passwordHash: pending.passwordHash,
        verified: pending.verified
      });
      user = await getUserById(created.id);
    } catch (error) {
      if (error instanceof VaultError && error.code === "EMAIL_TAKEN") {
        return sendFail(res, sendJson, 409, "Аккаунт с этим адресом уже существует.", "EMAIL_TAKEN");
      }
      throw error;
    }

    if (!user) throw new Error("Аккаунт не найден после регистрации");

    pendingRegistrations.delete(hashKey(user.email));
    logger.info(`регистрация: аккаунт ${user.id} сохранён в зашифрованном виде`);
    /* Регистрация сразу открывает кабинет — как и раньше. */
    finishLogin(res, sendJson, user, true);
  }

  async function registerResend(req, res, sendJson) {
    if (!assertOrigin(req, res, sendJson) || !assertJson(req, res, sendJson)) return;

    const ip = clientIp(req);
    const payload = await readJsonBody(req);
    const challengeId = text(payload.challengeId);
    if (!challengeId) {
      return sendFail(res, sendJson, 422, "Не передан идентификатор подтверждения.", "CHALLENGE_REQUIRED");
    }

    const descriptor = await getOtp().resend({ challengeId, purpose: "register", ip });
    sendOk(res, sendJson, 200, {
      expiresIn: descriptor.expiresIn,
      resendIn: descriptor.resendIn,
      ...(descriptor.devCode ? { devCode: descriptor.devCode } : {})
    });
  }

  /* ------------------------------------------------------- вход 3.2 */

  async function login(req, res, sendJson) {
    if (!assertOrigin(req, res, sendJson) || !assertJson(req, res, sendJson)) return;

    const ip = clientIp(req);
    const ipLimit = limiter.take(`login-ip:${ip}`, LIMITS.loginIp);
    if (!ipLimit.allowed) return rateLimited(res, sendJson, ipLimit.retryAfter);

    const payload = await readJsonBody(req);
    const email = text(payload.email).toLowerCase();
    const password = typeof payload.password === "string" ? payload.password : "";
    const remember = payload.remember === true;
    const requestedChannel = payload.channel === "phone" ? "phone" : "email";

    /* Лимит и на аккаунт: перебор паролей по одной почте с разных IP. */
    const accountLimit = limiter.take(`login-account:${hashKey(email)}`, LIMITS.loginAccount);
    if (!accountLimit.allowed) return rateLimited(res, sendJson, accountLimit.retryAfter);

    /* Время ответа одинаково для «нет аккаунта» и «неверный пароль»: */
    /* vault при отсутствии записи делает scrypt по фиктивному хешу. */
    const user = await authenticateUser(email, password);
    if (!user) {
      return sendFail(res, sendJson, 401, "Неверная почта или пароль.", "INVALID_CREDENTIALS");
    }

    const availableMethods = ["email"];
    if (user.verified && user.verified.phone && user.phone) availableMethods.push("phone");

    const method =
      requestedChannel === "phone" && availableMethods.includes("phone") ? "phone" : "email";
    const targets = { email: user.email };
    if (user.phone) targets.phone = user.phone;

    const descriptor = await getOtp().issue({
      purpose: "login",
      channel: method,
      target: targets[method],
      targets,
      payload: { userId: user.id, remember },
      userId: user.id,
      ip
    });

    logger.info(`вход: пароль верный, челлендж ${descriptor.challengeId}`);

    sendOk(res, sendJson, 200, {
      pending: true,
      challengeId: descriptor.challengeId,
      method: descriptor.channel,
      maskedTarget: descriptor.maskedTarget,
      availableMethods,
      expiresIn: descriptor.expiresIn,
      resendIn: descriptor.resendIn,
      ...(descriptor.devCode ? { devCode: descriptor.devCode } : {})
    });
  }

  async function loginVerify(req, res, sendJson) {
    if (!assertOrigin(req, res, sendJson) || !assertJson(req, res, sendJson)) return;

    const ip = clientIp(req);
    const payload = await readJsonBody(req);
    const challengeId = text(payload.challengeId);
    if (!challengeId) {
      return sendFail(res, sendJson, 422, "Не передан идентификатор подтверждения.", "CHALLENGE_REQUIRED");
    }

    const { challenge } = await getOtp().verify({
      challengeId,
      code: payload.code,
      purpose: "login",
      ip
    });

    const userId = challenge.userId || (challenge.payload && challenge.payload.userId);
    const user = await getUserById(userId);
    if (!user) {
      return sendFail(
        res,
        sendJson,
        401,
        "Вход устарел. Начните заново.",
        "LOGIN_EXPIRED"
      );
    }

    const remember =
      payload.remember === true ||
      (challenge.payload && challenge.payload.remember === true);

    logger.info(`вход: аккаунт ${user.id} подтвердил код`);
    finishLogin(res, sendJson, user, remember);
  }

  async function loginResend(req, res, sendJson) {
    if (!assertOrigin(req, res, sendJson) || !assertJson(req, res, sendJson)) return;

    const ip = clientIp(req);
    const payload = await readJsonBody(req);
    const challengeId = text(payload.challengeId);
    if (!challengeId) {
      return sendFail(res, sendJson, 422, "Не передан идентификатор подтверждения.", "CHALLENGE_REQUIRED");
    }

    const channel = payload.channel === "phone" || payload.channel === "email" ? payload.channel : null;
    const descriptor = await getOtp().resend({ challengeId, channel, purpose: "login", ip });

    sendOk(res, sendJson, 200, {
      method: descriptor.channel,
      maskedTarget: descriptor.maskedTarget,
      expiresIn: descriptor.expiresIn,
      resendIn: descriptor.resendIn,
      ...(descriptor.devCode ? { devCode: descriptor.devCode } : {})
    });
  }

  /* ------------------------------------------ восстановление пароля 3.3 */

  async function recoverStart(req, res, sendJson) {
    if (!assertOrigin(req, res, sendJson) || !assertJson(req, res, sendJson)) return;

    const ip = clientIp(req);
    const limit = limiter.take(`recover-ip:${ip}`, LIMITS.recoverIp);
    if (!limit.allowed) return rateLimited(res, sendJson, limit.retryAfter);

    const payload = await readJsonBody(req);
    const email = text(payload.email).toLowerCase();
    const requestedChannel = payload.channel === "phone" ? "phone" : "email";

    /* Анти-энумерация: для неизвестной почты ответ тот же, но код никуда
       не уходит и verify всегда отвечает «неверный код». */
    const user = EMAIL_RE.test(email) ? await findUserByEmail(email) : null;

    let descriptor;
    /* Маска не должна выдавать существование аккаунта и лишние цифры телефона:
       для почты маскируем сам введённый адрес (он и так известен клиенту),
       для звонка — обезличенный шаблон без последних цифр. */
    const maskedTarget = requestedChannel === "phone" ? GENERIC_PHONE_MASK : maskTarget("email", email);

    if (user) {
      const phoneAvailable = Boolean(user.verified && user.verified.phone && user.phone);
      const method = requestedChannel === "phone" && phoneAvailable ? "phone" : "email";
      const target = method === "email" ? user.email : user.phone;
      const targets = { email: user.email };
      if (user.phone) targets.phone = user.phone;

      descriptor = await getOtp().issue({
        purpose: "recover",
        channel: method,
        target,
        targets,
        payload: { userId: user.id },
        userId: user.id,
        ip,
        waitForDelivery: false,
        allowUndelivered: true
      });
    } else {
      const placeholder =
        requestedChannel === "phone" ? "+70000000000" : "hidden@example.invalid";
      descriptor = await getOtp().issue({
        purpose: "recover",
        channel: requestedChannel,
        target: placeholder,
        payload: null,
        ip,
        deliver: false,
        dummy: true,
        allowUndelivered: true
      });
    }

    logger.info(`восстановление: челлендж ${descriptor.challengeId}`);

    sendOk(res, sendJson, 200, {
      pending: true,
      challengeId: descriptor.challengeId,
      method: descriptor.channel,
      maskedTarget,
      expiresIn: descriptor.expiresIn,
      resendIn: descriptor.resendIn,
      ...(descriptor.devCode ? { devCode: descriptor.devCode } : {})
    });
  }

  async function recoverVerify(req, res, sendJson) {
    if (!assertOrigin(req, res, sendJson) || !assertJson(req, res, sendJson)) return;

    const ip = clientIp(req);
    const payload = await readJsonBody(req);
    const challengeId = text(payload.challengeId);
    if (!challengeId) {
      return sendFail(res, sendJson, 422, "Не передан идентификатор подтверждения.", "CHALLENGE_REQUIRED");
    }
    if (!passwordStrongEnough(payload.password)) {
      return sendFail(
        res,
        sendJson,
        422,
        "Проверьте поля формы: данные не прошли проверку.",
        "VALIDATION_FAILED",
        { details: [{ field: "password", message: FIELD_MESSAGES.password }] }
      );
    }

    const { challenge } = await getOtp().verify({
      challengeId,
      code: payload.code,
      purpose: "recover",
      ip
    });

    const userId = challenge.userId || (challenge.payload && challenge.payload.userId);
    if (!userId) {
      return sendFail(res, sendJson, 401, "Неверный код подтверждения.", "OTP_INVALID", {
        attemptsLeft: 0
      });
    }

    /* Смена пароля + уничтожение всех живых сессий аккаунта (в auth-vault). */
    await setUserPassword(userId, payload.password);
    logger.info(`пароль изменён: аккаунт ${userId}`);

    sendOk(res, sendJson, 200, {});
  }

  /* -------------------------------------------- подтверждение телефона 3.4 */

  async function phoneStart(req, res, sendJson) {
    if (!assertOrigin(req, res, sendJson) || !assertJson(req, res, sendJson)) return;

    const auth = requireSession(req, res, sendJson, "Войдите в аккаунт, чтобы подтвердить телефон.");
    if (!auth) return;

    const ip = clientIp(req);
    const limit = limiter.take(`phone-user:${auth.session.userId}`, LIMITS.phoneUser);
    if (!limit.allowed) return rateLimited(res, sendJson, limit.retryAfter);

    const payload = await readJsonBody(req);
    const phone = text(payload.phone);
    if (!PHONE_RE.test(phone) || CONTROL_RE.test(phone)) {
      return sendFail(
        res,
        sendJson,
        422,
        "Проверьте поля формы: данные не прошли проверку.",
        "VALIDATION_FAILED",
        { details: [{ field: "phone", message: FIELD_MESSAGES.phone }] }
      );
    }

    const descriptor = await getOtp().issue({
      purpose: "phone-verify",
      channel: "phone",
      target: phone,
      targets: { phone },
      payload: { userId: auth.session.userId, phone },
      userId: auth.session.userId,
      ip
    });

    logger.info(`телефон: код вызова выдан, челлендж ${descriptor.challengeId}`);

    sendOk(res, sendJson, 200, {
      pending: true,
      challengeId: descriptor.challengeId,
      maskedTarget: descriptor.maskedTarget,
      expiresIn: descriptor.expiresIn,
      resendIn: descriptor.resendIn,
      ...(descriptor.devCode ? { devCode: descriptor.devCode } : {})
    });
  }

  async function phoneVerify(req, res, sendJson) {
    if (!assertOrigin(req, res, sendJson) || !assertJson(req, res, sendJson)) return;

    const auth = requireSession(req, res, sendJson, "Войдите в аккаунт, чтобы подтвердить телефон.");
    if (!auth) return;

    const ip = clientIp(req);
    const payload = await readJsonBody(req);
    const challengeId = text(payload.challengeId);
    if (!challengeId) {
      return sendFail(res, sendJson, 422, "Не передан идентификатор подтверждения.", "CHALLENGE_REQUIRED");
    }

    const { challenge } = await getOtp().verify({
      challengeId,
      code: payload.code,
      purpose: "phone-verify",
      userId: auth.session.userId,
      ip
    });

    const phone = challenge.payload && challenge.payload.phone;
    if (!phone) throw new Error("В челлендже нет телефона");

    const user = await setUserVerifiedPhone(auth.session.userId, phone);
    logger.info(`телефон подтверждён: аккаунт ${user.id}`);

    sendOk(res, sendJson, 200, { user: publicUser(user) });
  }

  /* --------------------------------------------- прочее авторизации 3.5 */

  async function me(req, res, sendJson) {
    const token = readSessionToken(req);
    const session = authSession.getSession(token);

    /* Нет сессии — это не ошибка: клиент просто покажет экран входа. */
    if (!session) {
      sendOk(res, sendJson, 200, { user: null });
      return;
    }

    const user = await getUserById(session.userId);
    if (!user) {
      authSession.destroySession(token);
      sendOk(res, sendJson, 200, { user: null });
      return;
    }

    sendOk(res, sendJson, 200, { user: publicUser(user) });
  }

  async function logout(req, res, sendJson) {
    authSession.destroySession(readSessionToken(req));
    sendOk(res, sendJson, 200, {}, { "Set-Cookie": clearSessionCookie() });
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
    ["/api/auth/register/resend", { POST: registerResend }],
    ["/api/auth/login", { POST: login }],
    ["/api/auth/login/verify", { POST: loginVerify }],
    ["/api/auth/login/resend", { POST: loginResend }],
    ["/api/auth/recover/start", { POST: recoverStart }],
    ["/api/auth/recover/verify", { POST: recoverVerify }],
    ["/api/auth/phone/start", { POST: phoneStart }],
    ["/api/auth/phone/verify", { POST: phoneVerify }],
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
      if (error instanceof OtpError) {
        sendOtpFail(res, sendJson, error);
        return;
      }
      if (error instanceof VaultError) {
        if (error.status === 404 || error.status === 409 || error.status === 422) {
          sendFail(res, sendJson, error.status, error.message, error.code);
          return;
        }
        logger.error("auth: ошибка хранилища", error.code || "VAULT_ERROR");
        sendFail(
          res,
          sendJson,
          503,
          "Сервис временно недоступен. Попробуйте позже.",
          "SERVICE_UNAVAILABLE"
        );
        return;
      }
      if (error && error.status && error.status < 500) {
        sendFail(res, sendJson, error.status, error.message || "Некорректный запрос", error.code);
        return;
      }
      /* Наружу — общая ошибка; в лог — только класс ошибки, без ПДн. */
      logger.error("auth: необработанная ошибка", (error && (error.code || error.name)) || "ERROR");
      sendFail(
        res,
        sendJson,
        503,
        "Сервис временно недоступен. Попробуйте позже.",
        "SERVICE_UNAVAILABLE"
      );
    }
  }

  return {
    handle,
    resetRateLimits: () => limiter.reset(),
    resetPendingRegistrations: () => pendingRegistrations.clear(),
    otpService: () => getOtp()
  };
}

/* ------------------------------------------------- одиночный экземпляр для server.mjs */

let defaultApi = null;

/**
 * Обрабатывает /api/auth/*. Возвращает true, если маршрут обработан.
 * sendJson передаётся из server.mjs, чтобы не дублировать формат ответа.
 */
export async function handleAuthApi(req, res, url, sendJson) {
  if (!defaultApi) defaultApi = createAuthApi();
  return defaultApi.handle(req, res, url, sendJson);
}

/** Только для тестов: сбрасывает созданный по умолчанию экземпляр. */
export function resetAuthApiForTests() {
  defaultApi = null;
}
