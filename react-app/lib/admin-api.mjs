#!/usr/bin/env node
/* ============================================================================
   ИнфоТеКС Академия — HTTP API админ-панели (серверная аутентификация).

   Вход двухшаговый, пароль проверяется ТОЛЬКО на сервере:
     POST /api/admin/login         { email, password } → OTP на e-mail админа
     POST /api/admin/login/resend  { challengeId }
     POST /api/admin/login/verify  { challengeId, code } → cookie academy_admin
     GET  /api/admin/me            → { admin: { email } } по сессии
     POST /api/admin/logout        → очистка cookie
     POST /api/admin/password      { current_password, new_password }

   Сессия не выдаётся до подтверждения кода. После verify создаётся новая
   сессия (ротация), прежняя cookie уничтожается. Код уходит всегда на e-mail
   из хранилища админа, а не из тела запроса.

   OTP-логика не дублируется: используется lib/otp-service.mjs (backend-otp)
   через интерфейс контракта 4.2/4.3. Пока модулей нет, ручки отвечают
   503 ADMIN_NOT_CONFIGURED, но сервер стартует.
   ========================================================================== */

import {
  ADMIN_SESSION_COOKIE,
  createAdminSession,
  getAdminSession,
  destroyAdminSession,
  destroyAllAdminSessions,
} from "./admin-session.mjs";
import {
  HttpError,
  assertSameOrigin,
  readJsonBody,
  requireJson,
  clientIp,
  rateLimit,
  readCookie,
  serializeCookie,
  clearCookie,
  isSecureRequest,
} from "./http-security.mjs";
import {
  AdminVaultError,
  adminExists,
  changeAdminPassword,
  getAdminInfo,
  isValidAdminEmail,
  normalizeAdminEmail,
  verifyAdminPassword,
} from "./admin-vault.mjs";

const MAX_BODY = 16 * 1024;
const WINDOW_MS = 15 * 60 * 1000;

/* -------------------------------------------------------------- OTP-сервис */

function numEnv(name, fallback) {
  const value = Number(process.env[name]);
  return Number.isFinite(value) && value > 0 ? value : fallback;
}

let otpServicePromise = null;

async function loadOtpService() {
  if (!otpServicePromise) {
    otpServicePromise = (async () => {
      const [serviceModule, deliveryModule] = await Promise.all([
        import("./otp-service.mjs"),
        import("./otp-delivery.mjs"),
      ]);
      if (typeof serviceModule.createOtpService !== "function") {
        throw new Error("OTP_SERVICE_INVALID");
      }
      if (typeof deliveryModule.createDelivery !== "function") {
        throw new Error("OTP_DELIVERY_INVALID");
      }

      const delivery = deliveryModule.createDelivery({ logger: console });
      return serviceModule.createOtpService({
        delivery,
        logger: console,
        ttlSeconds: numEnv("OTP_TTL_SECONDS", 300),
        maxAttempts: numEnv("OTP_MAX_ATTEMPTS", 5),
        resendSeconds: numEnv("OTP_RESEND_SECONDS", 60),
      });
    })().catch((error) => {
      otpServicePromise = null;
      throw error;
    });
  }
  return otpServicePromise;
}

async function otpServiceOrUnavailable() {
  try {
    return await loadOtpService();
  } catch (error) {
    /* В лог — только класс ошибки: без целей, кодов и путей. */
    console.warn("  ! админ-вход недоступен: OTP-сервис не загружен (" + (error && error.name ? error.name : "Error") + ")");
    throw new HttpError("Вход в админ-панель не настроен на сервере.", 503, "ADMIN_NOT_CONFIGURED");
  }
}

/* ---------------------------------------------------------------- ответы */

function adminCookie(req, session) {
  return serializeCookie(ADMIN_SESSION_COOKIE, session.token, {
    maxAge: session.maxAge,
    secure: isSecureRequest(req),
    sameSite: "Strict",
    path: "/",
  });
}

function clearedAdminCookie(req) {
  return clearCookie(ADMIN_SESSION_COOKIE, {
    secure: isSecureRequest(req),
    sameSite: "Strict",
    path: "/",
  });
}

function otpErrorMessage(error) {
  switch (error.code) {
    case "OTP_INVALID":
      return "Неверный код подтверждения.";
    case "OTP_EXPIRED":
    case "OTP_NOT_FOUND":
      return "Код истёк. Запросите новый.";
    case "RATE_LIMITED":
      return "Слишком много попыток. Попробуйте позже.";
    default:
      return Number(error.status) >= 500
        ? "Не удалось отправить код. Попробуйте позже."
        : "Не удалось подтвердить код.";
  }
}

function sendOtpError(error, res, sendJson) {
  const status = Number(error.status) || 400;
  if (status === 503) {
    sendJson(res, 503, {
      ok: false,
      error: "Вход в админ-панель не настроен на сервере.",
      code: "ADMIN_NOT_CONFIGURED",
    });
    return;
  }

  const retryAfter = Number(error.retryAfter) || 0;
  const headers = retryAfter > 0 ? { "Retry-After": String(Math.ceil(retryAfter)) } : undefined;
  const body = {
    ok: false,
    error: otpErrorMessage(error),
    code: error.code || "OTP_ERROR",
  };
  if (Number.isFinite(error.attemptsLeft)) body.attemptsLeft = error.attemptsLeft;

  const safeStatus = [400, 401, 404, 409, 410, 422, 429].includes(status) ? status : 400;
  sendJson(res, safeStatus, body, headers);
}

function sendVaultError(error, res, sendJson) {
  const status = Number(error.status) || 500;
  if (status >= 500) {
    console.error("  ✗ админ-хранилище:", error.code || "INTERNAL_ERROR");
    sendJson(res, status === 503 ? 503 : 500, {
      ok: false,
      error:
        status === 503
          ? "Учётная запись администратора не настроена на сервере."
          : "Внутренняя ошибка сервера.",
      code: error.code || "INTERNAL_ERROR",
    });
    return;
  }

  const retryAfter = Number(error.retryAfter) || 0;
  const headers = retryAfter > 0 ? { "Retry-After": String(Math.ceil(retryAfter)) } : undefined;
  const body = { ok: false, error: error.message, code: error.code || "ADMIN_ERROR" };
  if (Array.isArray(error.details)) body.details = error.details;
  sendJson(res, status, body, headers);
}

function limitOrThrow(key, limit, message) {
  const { allowed, retryAfter } = rateLimit({ key, limit, windowMs: WINDOW_MS });
  if (!allowed) {
    throw new HttpError(
      message || "Слишком много попыток. Попробуйте позже.",
      429,
      "RATE_LIMITED",
      undefined,
      { "Retry-After": String(retryAfter) }
    );
  }
}

function stringField(body, name) {
  const value = body && typeof body === "object" ? body[name] : "";
  return typeof value === "string" ? value : "";
}

function challengeIdFrom(body) {
  const value = stringField(body, "challengeId").trim();
  return value.length >= 8 && value.length <= 200 ? value : "";
}

function challengeResponse(challenge) {
  return {
    ok: true,
    pending: true,
    challengeId: challenge.challengeId,
    method: challenge.channel || "email",
    maskedTarget: challenge.maskedTarget || "***",
    expiresIn: Number(challenge.expiresIn) || numEnv("OTP_TTL_SECONDS", 300),
    resendIn: Number(challenge.resendIn) || numEnv("OTP_RESEND_SECONDS", 60),
    ...(challenge.devCode ? { devCode: challenge.devCode } : {}),
  };
}

/* ------------------------------------------------------------------ сессия */

function requireAdmin(req) {
  const token = readCookie(req, ADMIN_SESSION_COOKIE);
  const session = getAdminSession(token);
  if (!session) throw new HttpError("Требуется вход", 401, "UNAUTHORIZED");
  return { ...session, token };
}

/** Админ-сессия из запроса (для защиты ручек контента/бэкапов). */
export function getAdminFromRequest(req) {
  const token = readCookie(req, ADMIN_SESSION_COOKIE);
  const session = getAdminSession(token);
  return session ? { email: session.email, token } : null;
}

/* ------------------------------------------------------------------ ручки */

async function handleLogin(req, res, url, sendJson) {
  assertSameOrigin(req);
  requireJson(req);

  const ip = clientIp(req);
  limitOrThrow(`admin-login:ip:${ip}`, 10, "Слишком много попыток входа. Попробуйте позже.");

  const body = await readJsonBody(req, MAX_BODY);
  const email = normalizeAdminEmail(stringField(body, "email"));
  const password = stringField(body, "password");

  if (!isValidAdminEmail(email)) {
    throw new HttpError("Проверьте адрес почты.", 422, "VALIDATION_ERROR", [
      { field: "email", message: "Проверьте адрес почты." },
    ]);
  }
  if (!password || password.length > 200) {
    throw new HttpError("Введите пароль.", 422, "VALIDATION_ERROR", [
      { field: "password", message: "Введите пароль." },
    ]);
  }

  limitOrThrow(`admin-login:account:${email}:${ip}`, 5, "Слишком много попыток входа. Попробуйте позже.");

  if (!(await adminExists())) {
    throw new HttpError("Вход в админ-панель не настроен на сервере.", 503, "ADMIN_NOT_CONFIGURED");
  }

  const ok = await verifyAdminPassword(email, password);
  if (!ok) {
    /* Единый текст: не отличаем несуществующую почту от неверного пароля. */
    throw new HttpError("Неверная почта или пароль.", 401, "INVALID_CREDENTIALS");
  }

  const info = await getAdminInfo();
  if (!info || !info.email) {
    throw new HttpError("Вход в админ-панель не настроен на сервере.", 503, "ADMIN_NOT_CONFIGURED");
  }

  const service = await otpServiceOrUnavailable();
  const challenge = await service.issue({
    purpose: "admin-login",
    channel: "email",
    target: info.email,
    payload: { email: info.email },
    ip,
  });

  sendJson(res, 200, challengeResponse(challenge));
}

async function handleResend(req, res, url, sendJson) {
  assertSameOrigin(req);
  requireJson(req);

  const ip = clientIp(req);
  limitOrThrow(`admin-resend:ip:${ip}`, 10, "Слишком много запросов. Попробуйте позже.");

  const body = await readJsonBody(req, MAX_BODY);
  const challengeId = challengeIdFrom(body);
  if (!challengeId) {
    throw new HttpError("Код истёк. Запросите новый.", 410, "OTP_EXPIRED");
  }

  const service = await otpServiceOrUnavailable();
  const challenge = typeof service.get === "function" ? service.get(challengeId) : null;
  if (!challenge || (challenge.purpose && challenge.purpose !== "admin-login")) {
    throw new HttpError("Код истёк. Запросите новый.", 410, "OTP_EXPIRED");
  }

  const result = await service.resend({ challengeId });
  sendJson(res, 200, {
    ok: true,
    expiresIn: Number(result.expiresIn) || numEnv("OTP_TTL_SECONDS", 300),
    resendIn: Number(result.resendIn) || numEnv("OTP_RESEND_SECONDS", 60),
    ...(result.devCode ? { devCode: result.devCode } : {}),
  });
}

async function handleVerify(req, res, url, sendJson) {
  assertSameOrigin(req);
  requireJson(req);

  const ip = clientIp(req);
  limitOrThrow(`admin-verify:ip:${ip}`, 20, "Слишком много попыток. Попробуйте позже.");

  const body = await readJsonBody(req, MAX_BODY);
  const challengeId = challengeIdFrom(body);
  const code = stringField(body, "code").trim();
  if (!challengeId || !/^\d{6}$/.test(code)) {
    throw new HttpError("Неверный код подтверждения.", 401, "OTP_INVALID");
  }

  const service = await otpServiceOrUnavailable();
  let verified;
  try {
    verified = await service.verify({ challengeId, code, purpose: "admin-login" });
  } catch (error) {
    if (error && error.name === "OtpError") {
      sendOtpError(error, res, sendJson);
      return;
    }
    throw error;
  }

  const challenge = verified && verified.challenge;
  const adminEmail =
    (challenge && challenge.payload && typeof challenge.payload.email === "string" && challenge.payload.email) ||
    ((await getAdminInfo()) || {}).email;

  if (!adminEmail) {
    throw new HttpError("Вход в админ-панель не настроен на сервере.", 503, "ADMIN_NOT_CONFIGURED");
  }

  /* Ротация: старую cookie-сессию (если была) обязательно уничтожаем. */
  const previousToken = readCookie(req, ADMIN_SESSION_COOKIE);
  if (previousToken) destroyAdminSession(previousToken);

  const session = createAdminSession(adminEmail);
  sendJson(
    res,
    200,
    { ok: true, admin: { email: adminEmail } },
    { "Set-Cookie": adminCookie(req, session) }
  );
}

async function handleMe(req, res, url, sendJson) {
  const session = getAdminFromRequest(req);
  if (!session) {
    sendJson(
      res,
      401,
      { ok: false, error: "Требуется вход", code: "UNAUTHORIZED" },
      { "Set-Cookie": clearedAdminCookie(req) }
    );
    return;
  }
  sendJson(res, 200, { ok: true, admin: { email: session.email } });
}

async function handleLogout(req, res, url, sendJson) {
  assertSameOrigin(req);
  const token = readCookie(req, ADMIN_SESSION_COOKIE);
  destroyAdminSession(token);
  sendJson(res, 200, { ok: true }, { "Set-Cookie": clearedAdminCookie(req) });
}

async function handlePassword(req, res, url, sendJson) {
  assertSameOrigin(req);
  requireJson(req);

  const admin = requireAdmin(req);
  const ip = clientIp(req);
  limitOrThrow(`admin-password:${ip}`, 5, "Слишком много попыток. Попробуйте позже.");

  const body = await readJsonBody(req, MAX_BODY);
  const currentPassword = stringField(body, "current_password");
  const newPassword = stringField(body, "new_password");
  if (!currentPassword) {
    throw new HttpError("Неверный текущий пароль.", 401, "INVALID_CURRENT_PASSWORD");
  }

  await changeAdminPassword(currentPassword, newPassword);
  /* Остальные сессии админа (другие устройства) уничтожаем; текущая остаётся. */
  const removed = destroyAllAdminSessions(admin.token);
  console.log(`  ✓ пароль администратора изменён; закрыто сессий: ${removed}`);

  sendJson(res, 200, { ok: true });
}

/* ------------------------------------------------------------------ router */

const ROUTES = new Map([
  ["/api/admin/login", handleLogin],
  ["/api/admin/login/resend", handleResend],
  ["/api/admin/login/verify", handleVerify],
  ["/api/admin/me", handleMe],
  ["/api/admin/logout", handleLogout],
  ["/api/admin/password", handlePassword],
]);

const METHODS = new Map([
  ["/api/admin/login", "POST"],
  ["/api/admin/login/resend", "POST"],
  ["/api/admin/login/verify", "POST"],
  ["/api/admin/me", "GET"],
  ["/api/admin/logout", "POST"],
  ["/api/admin/password", "POST"],
]);

/**
 * Обрабатывает /api/admin/*. Возвращает true.
 * @param {import("node:http").IncomingMessage} req
 * @param {import("node:http").ServerResponse} res
 * @param {URL} url
 * @param {(res: any, status: number, data: unknown, headers?: Record<string,string>) => void} sendJson
 */
export async function handleAdminApi(req, res, url, sendJson) {
  try {
    const route = url.pathname;
    if (!ROUTES.has(route)) {
      sendJson(res, 404, { ok: false, error: "Неизвестный метод API админ-панели.", code: "NOT_FOUND" });
      return true;
    }

    const allowed = METHODS.get(route);
    if (req.method !== allowed) {
      sendJson(res, 405, { ok: false, error: "Метод не поддерживается", code: "METHOD_NOT_ALLOWED" }, {
        Allow: allowed,
      });
      return true;
    }

    await ROUTES.get(route)(req, res, url, sendJson);
  } catch (error) {
    if (error && error.name === "OtpError") {
      sendOtpError(error, res, sendJson);
      return true;
    }
    if (error instanceof AdminVaultError) {
      sendVaultError(error, res, sendJson);
      return true;
    }
    throw error;
  }
  return true;
}
