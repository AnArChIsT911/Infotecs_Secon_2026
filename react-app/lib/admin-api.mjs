#!/usr/bin/env node
/* ============================================================================
   ИнфоТеКС Академия — HTTP API админ-панели (только приложение-аутентификатор).

   Вход: e-mail + пароль → 6-значный код из приложения (TOTP) или резервный код.
   Письма и звонки не используются: если у администратора второго фактора ещё
   нет (старое хранилище), при первом входе сервер предложит подключить
   приложение и подтвердить код — после этого вход только по коду.

     POST /api/admin/login           { email, password } → челлендж
     POST /api/admin/login/verify    { challengeId, code } → cookie academy_admin
     GET  /api/admin/me              профиль админа и статус второго фактора
     POST /api/admin/logout          выход
     POST /api/admin/password        смена пароля (текущий пароль)
     POST /api/admin/email           смена почты для входа (текущий пароль)
     POST /api/admin/totp/recovery   перевыпуск резервных кодов (пароль + код)

   Сессия: HttpOnly-cookie, SameSite=Strict, Secure при HTTPS, TTL 8 ч.
   Секреты: пароль — scrypt, TOTP-секрет и хеши резервных кодов — в
   зашифрованном хранилище (AES-256-GCM), наружу не отдаются.
   ========================================================================== */

import crypto from "node:crypto";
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
  changeAdminEmail,
  changeAdminPassword,
  enableAdminTotp,
  getAdminInfo,
  isValidAdminEmail,
  normalizeAdminEmail,
  setAdminRecoveryCodes,
  verifyAdminPassword,
  verifyAdminTotp,
} from "./admin-vault.mjs";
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
  verifyTotpCode,
} from "./totp.mjs";

const MAX_BODY = 16 * 1024;

/* Челленджи входа: только в памяти процесса. */
const loginChallenges = new Map();
const LOGIN_TTL_MS = 5 * 60 * 1000;
const ENROLL_TTL_MS = 15 * 60 * 1000;
const MAX_ATTEMPTS = 5;

function purgeChallenges() {
  const now = Date.now();
  for (const [id, entry] of loginChallenges) {
    if (entry.expiresAt <= now) loginChallenges.delete(id);
  }
  while (loginChallenges.size > 1000) {
    const first = loginChallenges.keys().next().value;
    if (first === undefined) break;
    loginChallenges.delete(first);
  }
}

/* ---------------------------------------------------------------- утилиты */

function stringField(body, name, max = 300) {
  const value = body && typeof body[name] === "string" ? body[name] : "";
  return value.trim().slice(0, max);
}

function challengeIdFrom(body) {
  return stringField(body, "challengeId", 128);
}

function limitOrThrow(key, limit, retryAfter = 60) {
  const result = rateLimit({ key, limit, windowMs: 15 * 60 * 1000 });
  if (result.allowed) return;
  const error = new HttpError("Слишком много попыток. Попробуйте позже.", 429, "RATE_LIMITED");
  error.retryAfter = result.retryAfter || retryAfter;
  error.headers = { "Retry-After": String(result.retryAfter || retryAfter) };
  throw error;
}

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

/** Админ по cookie или null. */
export function getAdminFromRequest(req) {
  return getAdminSession(readCookie(req, ADMIN_SESSION_COOKIE));
}

function requireAdmin(req) {
  const admin = getAdminFromRequest(req);
  if (!admin) throw new HttpError("Требуется вход", 401, "UNAUTHORIZED");
  return admin;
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
      algorithm: TOTP_ALGORITHM,
    },
  };
}

/** Ошибка неверного кода с числом оставшихся попыток (для UI). */
function codeFailure(message, attemptsLeft) {
  const error = new HttpError(
    attemptsLeft > 0 ? message : "Слишком много попыток. Войдите заново.",
    401,
    attemptsLeft > 0 ? "OTP_INVALID" : "OTP_ATTEMPTS"
  );
  error.attemptsLeft = attemptsLeft;
  return error;
}

/* ------------------------------------------------------------ обработчики */

async function handleLogin(req, res, url, sendJson) {
  assertSameOrigin(req);
  requireJson(req);

  const ip = clientIp(req);
  limitOrThrow(`admin-login:ip:${ip}`, 10, 300);
  /* Общий предохранитель от распределённого перебора по многим IP. */
  limitOrThrow("admin-login:global", 100, 300);

  const body = await readJsonBody(req, MAX_BODY);
  const email = normalizeAdminEmail(stringField(body, "email", 254));
  const password = stringField(body, "password", 200);

  if (!isValidAdminEmail(email)) {
    throw new HttpError("Проверьте адрес почты.", 422, "VALIDATION_ERROR", [
      { field: "email", message: "Проверьте адрес почты." },
    ]);
  }
  if (!password) {
    throw new HttpError("Введите пароль.", 422, "VALIDATION_ERROR", [
      { field: "password", message: "Введите пароль." },
    ]);
  }

  /* Лимит на сам аккаунт без привязки к IP: смена IP не обнуляет счётчик. */
  limitOrThrow(`admin-login:account:${email}`, 5, 300);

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

  purgeChallenges();
  const mode = info.totpEnabled ? "verify" : "enroll";
  const secret = mode === "enroll" ? generateTotpSecret() : "";
  const challengeId = crypto.randomBytes(18).toString("base64url");
  loginChallenges.set(challengeId, {
    email: info.email,
    mode,
    secret,
    attempts: 0,
    createdAt: Date.now(),
    expiresAt: Date.now() + (mode === "enroll" ? ENROLL_TTL_MS : LOGIN_TTL_MS),
  });

  console.log(`  вход админа: пароль верный, режим ${mode}`);
  sendJson(res, 200, {
    ok: true,
    pending: true,
    challengeId,
    mode,
    recoveryAllowed: mode === "verify",
    expiresIn: Math.ceil((mode === "enroll" ? ENROLL_TTL_MS : LOGIN_TTL_MS) / 1000),
    ...(mode === "enroll" ? enrollment(secret, info.email) : {}),
  });
}

async function handleVerify(req, res, url, sendJson) {
  assertSameOrigin(req);
  requireJson(req);

  const ip = clientIp(req);
  limitOrThrow(`admin-verify:ip:${ip}`, 20, 300);

  const body = await readJsonBody(req, MAX_BODY);
  const challengeId = challengeIdFrom(body);
  const code = stringField(body, "code", 64);
  if (!challengeId || !code) {
    throw new HttpError("Введите код подтверждения.", 422, "CODE_REQUIRED");
  }

  purgeChallenges();
  const challenge = loginChallenges.get(challengeId);
  if (!challenge || challenge.expiresAt <= Date.now()) {
    loginChallenges.delete(challengeId);
    throw new HttpError("Вход устарел. Начните заново.", 410, "LOGIN_EXPIRED");
  }

  let verified;
  if (challenge.mode === "enroll") {
    verified = verifyTotpCode(challenge.secret, code, { now: Date.now() });
    if (!verified.ok) {
      challenge.attempts += 1;
      const attemptsLeft = Math.max(0, MAX_ATTEMPTS - challenge.attempts);
      if (attemptsLeft === 0) loginChallenges.delete(challengeId);
      throw codeFailure("Неверный код из приложения.", attemptsLeft);
    }

    const recoveryCodes = generateRecoveryCodes();
    await enableAdminTotp(challenge.secret, recoveryCodes.map((item) => hashRecoveryCode(item)));
    loginChallenges.delete(challengeId);
    const info = await getAdminInfo();
    return createSessionResponse(req, res, sendJson, challenge.email, {
      recoveryCodes,
      info,
    });
  }

  const result = await verifyAdminTotp(code, { now: Date.now() });
  if (!result.ok) {
    challenge.attempts += 1;
    const attemptsLeft = Math.max(0, MAX_ATTEMPTS - challenge.attempts);
    if (attemptsLeft === 0) loginChallenges.delete(challengeId);
    throw codeFailure("Неверный код. Проверьте приложение или резервный код.", attemptsLeft);
  }

  loginChallenges.delete(challengeId);
  const info = await getAdminInfo();
  console.log("  ✓ вход в админку подтверждён кодом приложения");
  createSessionResponse(req, res, sendJson, challenge.email, {
    method: result.method,
    recoveryCodesLeft: result.recoveryLeft,
    info,
  });
}

function createSessionResponse(req, res, sendJson, email, extra = {}) {
  const previousToken = readCookie(req, ADMIN_SESSION_COOKIE);
  if (previousToken) destroyAdminSession(previousToken);

  const session = createAdminSession(email);
  const info = extra.info || null;
  sendJson(
    res,
    200,
    {
      ok: true,
      admin: {
        email,
        totpEnabled: true,
        recoveryCodesLeft: Number(extra.recoveryCodesLeft ?? (info && info.recoveryCodesLeft)) || 0,
      },
      recoveryCodesLeft:
        Number(extra.recoveryCodesLeft ?? (info && info.recoveryCodesLeft)) || 0,
      ...(extra.method ? { method: extra.method } : {}),
      ...(extra.recoveryCodes ? { recoveryCodes: extra.recoveryCodes } : {}),
    },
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

  const info = await getAdminInfo();
  sendJson(res, 200, {
    ok: true,
    admin: {
      email: (info && info.email) || session.email,
      totpEnabled: Boolean(info && info.totpEnabled),
      recoveryCodesLeft: info && Number.isFinite(info.recoveryCodesLeft) ? info.recoveryCodesLeft : 0,
    },
  });
}

async function handleLogout(req, res, url, sendJson) {
  assertSameOrigin(req);
  destroyAdminSession(readCookie(req, ADMIN_SESSION_COOKIE));
  sendJson(res, 200, { ok: true }, { "Set-Cookie": clearedAdminCookie(req) });
}

async function handlePassword(req, res, url, sendJson) {
  assertSameOrigin(req);
  requireJson(req);

  const admin = requireAdmin(req);
  const ip = clientIp(req);
  limitOrThrow(`admin-password:${admin.email}:${ip}`, 10, 300);

  const body = await readJsonBody(req, MAX_BODY);
  const currentPassword = stringField(body, "current_password", 200);
  const newPassword = stringField(body, "new_password", 200);
  if (!currentPassword || !newPassword) {
    throw new HttpError("Нужны текущий и новый пароль.", 422, "VALIDATION_ERROR", [
      { field: "current_password", message: "Введите текущий пароль." },
      { field: "new_password", message: "Введите новый пароль." },
    ]);
  }

  await changeAdminPassword(currentPassword, newPassword);
  const removed = destroyAllAdminSessions(readCookie(req, ADMIN_SESSION_COOKIE));
  console.log(`  ✓ пароль администратора изменён; закрыто сессий: ${removed}`);
  sendJson(res, 200, { ok: true });
}

async function handleEmail(req, res, url, sendJson) {
  assertSameOrigin(req);
  requireJson(req);

  const admin = requireAdmin(req);
  const ip = clientIp(req);
  limitOrThrow(`admin-email:${admin.email}:${ip}`, 5, 300);

  const body = await readJsonBody(req, MAX_BODY);
  const currentPassword = stringField(body, "current_password", 200);
  const newEmail = stringField(body, "new_email", 254);
  if (!currentPassword) {
    throw new HttpError("Введите текущий пароль.", 401, "INVALID_CURRENT_PASSWORD");
  }
  if (!newEmail) {
    throw new HttpError("Укажите новую почту.", 422, "VALIDATION_ERROR", [
      { field: "new_email", message: "Укажите новую почту." },
    ]);
  }

  const savedEmail = await changeAdminEmail(currentPassword, newEmail);
  console.log("  ✓ почта администратора изменена");
  sendJson(res, 200, { ok: true, admin: { email: savedEmail } });
}

async function handleRecoveryCodes(req, res, url, sendJson) {
  assertSameOrigin(req);
  requireJson(req);

  const admin = requireAdmin(req);
  const ip = clientIp(req);
  limitOrThrow(`admin-recovery:${admin.email}:${ip}`, 5, 300);

  const body = await readJsonBody(req, MAX_BODY);
  const password = stringField(body, "current_password", 200);
  const code = stringField(body, "code", 64);
  if (!password || !code) {
    throw new HttpError("Нужны пароль и текущий код из приложения.", 422, "VALIDATION_ERROR", [
      { field: "code", message: "Введите пароль и код из приложения." },
    ]);
  }

  const info = await getAdminInfo();
  if (!info) {
    throw new HttpError("Вход в админ-панель не настроен на сервере.", 503, "ADMIN_NOT_CONFIGURED");
  }
  const passwordOk = await verifyAdminPassword(info.email, password);
  if (!passwordOk) throw new HttpError("Неверный пароль.", 401, "INVALID_PASSWORD");

  const verified = await verifyAdminTotp(code, { now: Date.now() });
  if (!verified.ok) {
    throw new HttpError("Неверный код. Введите код из приложения или резервный код.", 401, "OTP_INVALID");
  }

  const recoveryCodes = generateRecoveryCodes();
  await setAdminRecoveryCodes(recoveryCodes.map((item) => hashRecoveryCode(item)));
  console.log(`  ✓ резервные коды администратора перевыпущены (использован ${verified.method})`);
  sendJson(res, 200, { ok: true, recoveryCodes });
}

/* ------------------------------------------------------------------ router */

const ROUTES = new Map([
  ["/api/admin/login", handleLogin],
  ["/api/admin/login/verify", handleVerify],
  ["/api/admin/me", handleMe],
  ["/api/admin/logout", handleLogout],
  ["/api/admin/password", handlePassword],
  ["/api/admin/email", handleEmail],
  ["/api/admin/totp/recovery", handleRecoveryCodes],
]);

const METHODS = new Map([
  ["/api/admin/login", "POST"],
  ["/api/admin/login/verify", "POST"],
  ["/api/admin/me", "GET"],
  ["/api/admin/logout", "POST"],
  ["/api/admin/password", "POST"],
  ["/api/admin/email", "POST"],
  ["/api/admin/totp/recovery", "POST"],
]);

/** Обрабатывает /api/admin/*; отправляет ответ и возвращает true. */
export async function handleAdminApi(req, res, url, sendJson) {
  try {
    const route = url.pathname;
    if (!ROUTES.has(route)) {
      sendJson(res, 404, { ok: false, error: "Неизвестный метод API админ-панели.", code: "NOT_FOUND" });
      return true;
    }

    const allowed = METHODS.get(route);
    if (req.method !== allowed) {
      sendJson(
        res,
        405,
        { ok: false, error: "Метод не поддерживается", code: "METHOD_NOT_ALLOWED" },
        { Allow: allowed }
      );
      return true;
    }

    await ROUTES.get(route)(req, res, url, sendJson);
  } catch (error) {
    if (error instanceof AdminVaultError) {
      sendJson(res, error.status || 400, {
        ok: false,
        error: error.message,
        code: error.code || "ADMIN_ERROR",
        ...(error.details ? { details: error.details } : {}),
      });
      return true;
    }
    if (error instanceof HttpError) {
      sendJson(
        res,
        error.status || 400,
        {
          ok: false,
          error: error.message,
          code: error.code || "BAD_REQUEST",
          ...(error.details ? { details: error.details } : {}),
          ...(error.attemptsLeft !== undefined ? { attemptsLeft: error.attemptsLeft } : {}),
        },
        error.headers
      );
      return true;
    }
    console.error("  ✗ admin: необработанная ошибка", (error && (error.code || error.name)) || "ERROR");
    sendJson(res, 500, { ok: false, error: "Внутренняя ошибка сервера.", code: "INTERNAL_ERROR" });
  }
  return true;
}
