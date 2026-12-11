#!/usr/bin/env node
/* ============================================================================
   ИнфоТеКС Академия — HTTP API авторизации и личного кабинета

   POST /api/auth/register   { first_name, last_name, email, phone,
                               organization, status, password, agree, news }
     201 { ok: true }                      аккаунт создан, данные зашифрованы,
                                           открыта сессия (HttpOnly-cookie)
     409 { ok: false, error }              адрес уже зарегистрирован
     422 { ok: false, error, details }     поля не прошли проверку
     429 { ok: false, error }              слишком много попыток

   POST /api/auth/login      { email, password, remember }
     200 { ok: true }                      пароль верный, сессия открыта
     401 { ok: false, error }              неверная почта или пароль
     429 { ok: false, error }              слишком много попыток

   GET  /api/auth/me
     200 { ok: true, user }                профиль без хеша пароля
     200 { ok: true, user: null }          сессии нет

   POST /api/auth/logout
     200 { ok: true }                      сессия удалена, cookie очищена

   Ответ никогда не содержит персональных данных, кроме профиля в /me по
   действующей сессии. Валидация повторяется на сервере — браузеру не доверяем.
   ========================================================================== */

import {
  registerUser,
  authenticateUser,
  getUserById,
  VaultError
} from "./auth-vault.mjs";
import {
  SESSION_COOKIE,
  createSession,
  getSession,
  destroySession
} from "./auth-session.mjs";

const MAX_BODY = 16 * 1024;
const WINDOW_MS = 15 * 60 * 1000;
const MAX_ATTEMPTS = 10;

const SECURITY_HEADERS = {
  "X-Content-Type-Options": "nosniff",
  "Referrer-Policy": "no-referrer",
  "X-Frame-Options": "DENY"
};

/* Cookie хранит только случайный токен сессии — без почты и имени. */
function readSessionToken(req) {
  const raw = req.headers.cookie;
  if (!raw) return "";

  for (const part of String(raw).split(";")) {
    const index = part.indexOf("=");
    if (index === -1) continue;
    if (part.slice(0, index).trim() === SESSION_COOKIE) {
      return decodeURIComponent(part.slice(index + 1).trim());
    }
  }
  return "";
}

function sessionCookie(token, maxAge) {
  const parts = [
    `${SESSION_COOKIE}=${encodeURIComponent(token)}`,
    "Path=/",
    "HttpOnly",
    "SameSite=Lax"
  ];
  if (maxAge) parts.push(`Max-Age=${maxAge}`);
  return parts.join("; ");
}

function clearSessionCookie() {
  return `${SESSION_COOKIE}=; Path=/; HttpOnly; SameSite=Lax; Max-Age=0`;
}

/* Наружу отдаём только поля профиля, без хеша пароля и consent-служебки. */
function publicUser(user) {
  return {
    id: user.id,
    firstName: user.firstName || "",
    lastName: user.lastName || "",
    email: user.email || "",
    phone: user.phone || "",
    organization: user.organization || "",
    status: user.status || "",
    createdAt: user.createdAt || ""
  };
}

const NAME_RE = /^[A-Za-zА-Яа-яЁё][A-Za-zА-Яа-яЁё\s-]{1,59}$/;
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[A-Za-zА-Яа-яЁё]{2,}$/;
const PHONE_RE = /^\+?[0-9\s()-]{10,24}$/;
const CONTROL_RE = /[\u0000-\u001f<>]/;
const STATUSES = new Set(["student", "postgraduate", "staff", "company", "other"]);

const FIELD_MESSAGES = {
  first_name: "Имя: только буквы, пробел или дефис, 2–60 символов.",
  last_name: "Фамилия: только буквы, пробел или дефис, 2–60 символов.",
  email: "Проверьте адрес почты.",
  phone: "Телефон в формате +7 (900) 000-00-00.",
  phone: "Телефон в формате +7 (900) 000-00-00.",
  organization: "Укажите вуз или организацию (2–160 символов).",
  status: "Выберите статус участника.",
  password: "Пароль: от 8 до 128 символов, хотя бы одна буква и одна цифра.",
  agree: "Нужно согласие на обработку персональных данных."
};

const buckets = new Map();

function takeAttempt(ip) {
  const now = Date.now();

  if (buckets.size > 10000) {
    for (const [key, bucket] of buckets) {
      if (bucket.resetAt <= now) buckets.delete(key);
    }
  }

  const bucket = buckets.get(ip);
  if (!bucket || bucket.resetAt <= now) {
    buckets.set(ip, { count: 1, resetAt: now + WINDOW_MS });
    return { allowed: true };
  }

  bucket.count += 1;
  if (bucket.count > MAX_ATTEMPTS) {
    return {
      allowed: false,
      retryAfter: Math.max(1, Math.ceil((bucket.resetAt - now) / 1000))
    };
  }
  return { allowed: true };
}

function readJson(req) {
  return new Promise((resolve, reject) => {
    let size = 0;
    let tooLarge = false;
    const chunks = [];

    req.on("data", (chunk) => {
      if (tooLarge) return; /* остаток запроса дочитываем и выбрасываем */
      size += chunk.length;
      if (size > MAX_BODY) {
        tooLarge = true;
        const error = new Error("Слишком большой запрос");
        error.status = 413;
        reject(error);
        return;
      }
      chunks.push(chunk);
    });

    req.on("end", () => {
      if (tooLarge) return;
      const raw = Buffer.concat(chunks).toString("utf8").trim();
      if (!raw) {
        const error = new Error("Пустое тело запроса");
        error.status = 400;
        reject(error);
        return;
      }
      try {
        resolve(JSON.parse(raw));
      } catch (error) {
        const parseError = new Error("Тело запроса — не JSON");
        parseError.status = 400;
        reject(parseError);
      }
    });

    req.on("error", reject);
  });
}

function sameOrigin(req) {
  const origin = req.headers.origin;
  if (!origin || origin === "null") return true; /* same-origin POST или file:// */

  try {
    return new URL(origin).host === req.headers.host;
  } catch (error) {
    return false;
  }
}

function isJson(req) {
  return /^application\/json\s*(;|$)/i.test(req.headers["content-type"] || "");
}

function text(value) {
  return typeof value === "string" ? value.trim().replace(/\s+/g, " ") : "";
}

function validate(payload) {
  const errors = [];
  const value = {};

  const fail = (field) => {
    errors.push({ field, message: FIELD_MESSAGES[field] });
  };

  /* Имя и фамилия: в браузере поля snake_case, в хранилище — camelCase. */
  for (const [field, key] of [
    ["first_name", "firstName"],
    ["last_name", "lastName"]
  ]) {
    const v = text(payload[field]);
    if (!NAME_RE.test(v)) {
      fail(field);
      continue;
    }
    value[key] = v;
  }

  /* Почта */
  const email = text(payload.email).toLowerCase();
  if (email.length > 254 || !EMAIL_RE.test(email)) {
    fail("email");
  } else {
    value.email = email;
  }

  /* Телефон — необязательный */
  const phone = text(payload.phone);
  if (phone) {
    if (!PHONE_RE.test(phone)) fail("phone");
    else value.phone = phone;
  } else {
    value.phone = "";
  }

  /* Вуз или организация */
  const organization = text(payload.organization);
  if (organization.length < 2 || organization.length > 160 || CONTROL_RE.test(organization)) {
    fail("organization");
  } else {
    value.organization = organization;
  }

  /* Статус */
  const status = text(payload.status);
  if (!STATUSES.has(status)) {
    fail("status");
  } else {
    value.status = status;
  }

  /* Пароль не нормализуем: пробелы в нём значимы. */
  const password = typeof payload.password === "string" ? payload.password : "";
  const strongEnough =
    password.length >= 8 &&
    password.length <= 128 &&
    /[A-Za-zА-Яа-яЁё]/.test(password) &&
    /\d/.test(password);
  if (!strongEnough) {
    fail("password");
  } else {
    value.password = password;
  }

  /* Согласие на обработку ПДн */
  if (payload.agree !== true) {
    fail("agree");
  } else {
    value.agree = true;
  }

  value.news = payload.news === true;

  return { ok: errors.length === 0, errors, value };
}

async function handleRegister(req, res, sendJson) {
  if (!sameOrigin(req)) {
    sendJson(res, 403, { ok: false, error: "Запрос с чужого источника отклонён" }, SECURITY_HEADERS);
    return;
  }

  if (!isJson(req)) {
    sendJson(res, 415, { ok: false, error: "Ожидается application/json" }, SECURITY_HEADERS);
    return;
  }

  const ip = req.socket.remoteAddress || "unknown";
  const attempt = takeAttempt(ip);
  if (!attempt.allowed) {
    sendJson(
      res,
      429,
      { ok: false, error: "Слишком много попыток регистрации. Попробуйте позже." },
      { ...SECURITY_HEADERS, "Retry-After": String(attempt.retryAfter) }
    );
    return;
  }

  const declared = Number(req.headers["content-length"] || 0);
  if (declared && declared > MAX_BODY) {
    sendJson(res, 413, { ok: false, error: "Слишком большой запрос" }, SECURITY_HEADERS);
    return;
  }

  let payload;
  try {
    payload = await readJson(req);
  } catch (error) {
    sendJson(
      res,
      error.status || 400,
      { ok: false, error: error.message || "Некорректный запрос" },
      SECURITY_HEADERS
    );
    return;
  }

  if (!payload || typeof payload !== "object" || Array.isArray(payload)) {
    sendJson(res, 400, { ok: false, error: "Некорректный запрос" }, SECURITY_HEADERS);
    return;
  }

  const checked = validate(payload);
  if (!checked.ok) {
    sendJson(
      res,
      422,
      {
        ok: false,
        error: "Проверьте поля формы: данные не прошли проверку.",
        details: checked.errors
      },
      SECURITY_HEADERS
    );
    return;
  }

  try {
    const { id } = await registerUser(checked.value);
    /* Регистрация сразу открывает сессию: пользователь попадает в кабинет. */
    const session = createSession(id, true);
    /* В лог попадает только случайный id: ни почты, ни имени. */
    console.log(`  ✚ регистрация: аккаунт ${id} сохранён в зашифрованном виде`);
    sendJson(
      res,
      201,
      { ok: true },
      { ...SECURITY_HEADERS, "Set-Cookie": sessionCookie(session.token, session.maxAge) }
    );
  } catch (error) {
    if (error instanceof VaultError && error.code === "EMAIL_TAKEN") {
      sendJson(res, 409, { ok: false, error: "Аккаунт с этим адресом уже существует." }, SECURITY_HEADERS);
      return;
    }

    /* Причина остаётся в серверном логе, наружу — только общая ошибка. */
    console.error("  ✗ регистрация не выполнена:", error.message);
    sendJson(
      res,
      503,
      { ok: false, error: "Сервис регистрации временно недоступен. Попробуйте позже." },
      SECURITY_HEADERS
    );
  }
}

async function handleLogin(req, res, sendJson) {
  if (!sameOrigin(req)) {
    sendJson(res, 403, { ok: false, error: "Запрос с чужого источника отклонён" }, SECURITY_HEADERS);
    return;
  }

  if (!isJson(req)) {
    sendJson(res, 415, { ok: false, error: "Ожидается application/json" }, SECURITY_HEADERS);
    return;
  }

  const ip = req.socket.remoteAddress || "unknown";
  const attempt = takeAttempt(ip);
  if (!attempt.allowed) {
    sendJson(
      res,
      429,
      { ok: false, error: "Слишком много попыток входа. Попробуйте позже." },
      { ...SECURITY_HEADERS, "Retry-After": String(attempt.retryAfter) }
    );
    return;
  }

  let payload;
  try {
    payload = await readJson(req);
  } catch (error) {
    sendJson(
      res,
      error.status || 400,
      { ok: false, error: error.message || "Некорректный запрос" },
      SECURITY_HEADERS
    );
    return;
  }

  if (!payload || typeof payload !== "object" || Array.isArray(payload)) {
    sendJson(res, 400, { ok: false, error: "Некорректный запрос" }, SECURITY_HEADERS);
    return;
  }

  const email = text(payload.email).toLowerCase();
  const password = typeof payload.password === "string" ? payload.password : "";

  if (!EMAIL_RE.test(email) || !password || password.length > 128) {
    sendJson(res, 401, { ok: false, error: "Неверная почта или пароль." }, SECURITY_HEADERS);
    return;
  }

  try {
    const user = await authenticateUser(email, password);
    if (!user) {
      sendJson(res, 401, { ok: false, error: "Неверная почта или пароль." }, SECURITY_HEADERS);
      return;
    }

    const session = createSession(user.id, payload.remember === true);
    sendJson(
      res,
      200,
      { ok: true },
      { ...SECURITY_HEADERS, "Set-Cookie": sessionCookie(session.token, session.maxAge) }
    );
  } catch (error) {
    console.error("  ✗ вход не выполнен:", error.message);
    sendJson(
      res,
      503,
      { ok: false, error: "Сервис входа временно недоступен. Попробуйте позже." },
      SECURITY_HEADERS
    );
  }
}

async function handleMe(req, res, sendJson) {
  const token = readSessionToken(req);
  const session = getSession(token);

  /* Нет сессии — это не ошибка: клиент просто покажет экран входа. */
  if (!session) {
    sendJson(res, 200, { ok: true, user: null }, SECURITY_HEADERS);
    return;
  }

  try {
    const user = await getUserById(session.userId);
    if (!user) {
      destroySession(token);
      sendJson(res, 200, { ok: true, user: null }, SECURITY_HEADERS);
      return;
    }

    sendJson(res, 200, { ok: true, user: publicUser(user) }, SECURITY_HEADERS);
  } catch (error) {
    console.error("  ✗ кабинет не загружен:", error.message);
    sendJson(
      res,
      503,
      { ok: false, error: "Кабинет временно недоступен. Попробуйте позже." },
      SECURITY_HEADERS
    );
  }
}

async function handleLogout(req, res, sendJson) {
  destroySession(readSessionToken(req));
  sendJson(
    res,
    200,
    { ok: true },
    { ...SECURITY_HEADERS, "Set-Cookie": clearSessionCookie() }
  );
}

/**
 * Обрабатывает /api/auth/*. Возвращает true, если маршрут обработан.
 * sendJson передаётся из server.mjs, чтобы не дублировать формат ответа.
 */
export async function handleAuthApi(req, res, url, sendJson) {
  if (url.pathname === "/api/auth/register") {
    if (req.method !== "POST") {
      sendJson(
        res,
        405,
        { ok: false, error: "Метод не поддерживается" },
        { ...SECURITY_HEADERS, Allow: "POST" }
      );
      return;
    }

    await handleRegister(req, res, sendJson);
    return;
  }

  if (url.pathname === "/api/auth/login") {
    if (req.method !== "POST") {
      sendJson(
        res,
        405,
        { ok: false, error: "Метод не поддерживается" },
        { ...SECURITY_HEADERS, Allow: "POST" }
      );
      return;
    }

    await handleLogin(req, res, sendJson);
    return;
  }

  if (url.pathname === "/api/auth/me") {
    if (req.method !== "GET") {
      sendJson(
        res,
        405,
        { ok: false, error: "Метод не поддерживается" },
        { ...SECURITY_HEADERS, Allow: "GET" }
      );
      return;
    }

    await handleMe(req, res, sendJson);
    return;
  }

  if (url.pathname === "/api/auth/logout") {
    if (req.method !== "POST") {
      sendJson(
        res,
        405,
        { ok: false, error: "Метод не поддерживается" },
        { ...SECURITY_HEADERS, Allow: "POST" }
      );
      return;
    }

    await handleLogout(req, res, sendJson);
    return;
  }

  sendJson(res, 404, { ok: false, error: "Неизвестный метод API" }, SECURITY_HEADERS);
}
