/* ============================================================================
   ИнфоТеКС Академия — модуль «Крипто-верифицируемое портфолио»
   HTTP API модуля.

   Публичные (без авторизации):
     GET  /api/portfolio/program                  каталог практикума (без ответов)
     GET  /api/portfolio/public-key               публичный ключ Академии
     GET  /api/portfolio/certificates/:publicId   документ + результат проверки

   Только по сессии (HttpOnly-cookie):
     GET  /api/portfolio/me                       сводка владельца
     POST /api/portfolio/labs/:labId/submit       проверка ответов практикума
     POST /api/portfolio/certificate              выдача сертификата

   Только с серверным токеном (PORTFOLIO_ADMIN_TOKEN):
     POST /api/portfolio/certificates/:publicId/revoke

   Принципы:
   - владелец всегда определяется сессией, id из запроса не принимается;
   - публичный ответ собирается из белого списка полей;
   - ошибки не содержат PII и внутренних путей;
   - ответы не кэшируются (no-store).
   ========================================================================== */

import crypto from "node:crypto";
import { SESSION_COOKIE, getSession } from "../lib/auth-session.mjs";
import { clientIp, sameOrigin } from "../lib/http-security.mjs";
import { getPublicKeyInfo } from "./keys.mjs";
import { publicCatalog } from "./catalog.mjs";
import {
  getOwnerPortfolio,
  getPublicPortfolio,
  issueCertificate,
  revokeCertificate,
  submitLab
} from "./service.mjs";
import { PortfolioError, unauthorizedError } from "./errors.mjs";

const MAX_BODY = 16 * 1024;
const WINDOW_MS = 15 * 60 * 1000;
const MAX_PUBLIC_LOOKUPS = 300;

const SECURITY_HEADERS = {
  "X-Content-Type-Options": "nosniff",
  "Referrer-Policy": "no-referrer",
  "X-Frame-Options": "DENY",
  "Cache-Control": "no-store"
};

const PUBLIC_ID_PATH = "/api/portfolio/certificates/";
const LAB_PATH = "/api/portfolio/labs/";

/* ------------------------------------------------------------------ helpers */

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

async function requireSession(req) {
  const session = getSession(readSessionToken(req));
  if (!session || !session.userId) throw unauthorizedError();
  return session;
}

function isJson(req) {
  return /^application\/json\s*(;|$)/i.test(req.headers["content-type"] || "");
}

function readJson(req) {
  return new Promise((resolve, reject) => {
    let size = 0;
    let tooLarge = false;
    const chunks = [];

    req.on("data", (chunk) => {
      if (tooLarge) return;
      size += chunk.length;
      if (size > MAX_BODY) {
        tooLarge = true;
        reject(new PortfolioError("Слишком большой запрос.", "BODY_TOO_LARGE", 413));
        return;
      }
      chunks.push(chunk);
    });

    req.on("end", () => {
      if (tooLarge) return;
      const raw = Buffer.concat(chunks).toString("utf8").trim();
      if (!raw) {
        resolve({});
        return;
      }
      try {
        resolve(JSON.parse(raw));
      } catch {
        reject(new PortfolioError("Тело запроса — не JSON.", "BODY_NOT_JSON", 400));
      }
    });

    req.on("error", reject);
  });
}

/* Ограничение перебора публичных страниц: publicId и так 256-битный,
   но лишний слой защиты от автоматического сканирования не мешает. */
const lookupBuckets = new Map();

function allowLookup(ip) {
  const now = Date.now();
  const bucket = lookupBuckets.get(ip);

  if (!bucket || bucket.resetAt <= now) {
    lookupBuckets.set(ip, { count: 1, resetAt: now + WINDOW_MS });
    return true;
  }
  bucket.count += 1;
  return bucket.count <= MAX_PUBLIC_LOOKUPS;
}

function safeEqual(left, right) {
  const a = Buffer.from(String(left || ""));
  const b = Buffer.from(String(right || ""));
  return a.length === b.length && crypto.timingSafeEqual(a, b);
}

function requireAdminToken(req) {
  const expected = String(process.env.PORTFOLIO_ADMIN_TOKEN || "").trim();
  if (!expected) {
    throw new PortfolioError(
      "Управление сертификатами не настроено: задайте PORTFOLIO_ADMIN_TOKEN.",
      "ADMIN_DISABLED",
      503
    );
  }

  const header = String(req.headers.authorization || "");
  const provided = header.startsWith("Bearer ") ? header.slice(7).trim() : "";
  if (!provided || !safeEqual(provided, expected)) {
    throw new PortfolioError("Недостаточно прав для этой операции.", "ADMIN_FORBIDDEN", 403);
  }
}

function methodNotAllowed(sendJson, res, allow) {
  sendJson(
    res,
    405,
    { ok: false, error: "Метод не поддерживается", code: "METHOD_NOT_ALLOWED" },
    { ...SECURITY_HEADERS, Allow: allow }
  );
}

/* -------------------------------------------------------------------- routes */

async function handlePublicCertificate(req, res, sendJson, publicId) {
  if (req.method !== "GET") return methodNotAllowed(sendJson, res, "GET");

  const ip = clientIp(req);
  if (!allowLookup(ip)) {
    sendJson(
      res,
      429,
      { ok: false, error: "Слишком много запросов. Попробуйте позже.", code: "RATE_LIMITED" },
      { ...SECURITY_HEADERS, "Retry-After": "60" }
    );
    return;
  }

  const result = await getPublicPortfolio(publicId);
  sendJson(res, 200, { ok: true, ...result }, SECURITY_HEADERS);
}

async function handleSubmit(req, res, sendJson, labId) {
  if (req.method !== "POST") return methodNotAllowed(sendJson, res, "POST");
  if (!sameOrigin(req)) {
    throw new PortfolioError("Запрос с чужого источника отклонён.", "BAD_ORIGIN", 403);
  }
  if (!isJson(req)) {
    throw new PortfolioError("Ожидается application/json.", "UNSUPPORTED_MEDIA_TYPE", 415);
  }

  const session = await requireSession(req);
  const payload = await readJson(req);
  const result = await submitLab({ userId: session.userId, labId, answers: payload.answers });
  sendJson(res, 200, { ok: true, ...result }, SECURITY_HEADERS);
}

async function handleIssue(req, res, sendJson) {
  if (req.method !== "POST") return methodNotAllowed(sendJson, res, "POST");
  if (!sameOrigin(req)) {
    throw new PortfolioError("Запрос с чужого источника отклонён.", "BAD_ORIGIN", 403);
  }

  const session = await requireSession(req);
  const result = await issueCertificate(session.userId);
  sendJson(res, result.created ? 201 : 200, { ok: true, ...result }, SECURITY_HEADERS);
}

async function handleRevoke(req, res, sendJson, publicId) {
  if (req.method !== "POST") return methodNotAllowed(sendJson, res, "POST");
  if (!sameOrigin(req)) {
    throw new PortfolioError("Запрос с чужого источника отклонён.", "BAD_ORIGIN", 403);
  }

  requireAdminToken(req);
  const payload = await readJson(req);
  const result = await revokeCertificate({ publicId, reason: payload.reason });
  sendJson(res, 200, { ok: true, ...result }, SECURITY_HEADERS);
}

async function routeRequest(req, res, sendJson, url) {
  const route = url.pathname;

  if (route === "/api/portfolio/program") {
    if (req.method !== "GET") return methodNotAllowed(sendJson, res, "GET");
    sendJson(
      res,
      200,
      { ok: true, ...publicCatalog(), academy: { name: "ИнфоТеКС Академия" } },
      SECURITY_HEADERS
    );
    return;
  }

  if (route === "/api/portfolio/public-key") {
    if (req.method !== "GET") return methodNotAllowed(sendJson, res, "GET");
    sendJson(
      res,
      200,
      { ok: true, key: await getPublicKeyInfo(), academy: { name: "ИнфоТеКС Академия" } },
      SECURITY_HEADERS
    );
    return;
  }

  if (route === "/api/portfolio/me") {
    if (req.method !== "GET") return methodNotAllowed(sendJson, res, "GET");
    const session = await requireSession(req);
    sendJson(res, 200, { ok: true, ...(await getOwnerPortfolio(session.userId)) }, SECURITY_HEADERS);
    return;
  }

  if (route === "/api/portfolio/certificate") {
    await handleIssue(req, res, sendJson);
    return;
  }

  if (route.startsWith(PUBLIC_ID_PATH)) {
    const rest = route.slice(PUBLIC_ID_PATH.length).replace(/\/+$/, "");

    if (rest.endsWith("/revoke")) {
      const publicId = rest.slice(0, -"/revoke".length);
      await handleRevoke(req, res, sendJson, publicId);
      return;
    }

    await handlePublicCertificate(req, res, sendJson, rest);
    return;
  }

  if (route.startsWith(LAB_PATH) && route.endsWith("/submit")) {
    const labId = route.slice(LAB_PATH.length, -"/submit".length).replace(/\/+$/, "");
    await handleSubmit(req, res, sendJson, labId);
    return;
  }

  throw new PortfolioError("Неизвестный метод API портфолио.", "NOT_FOUND", 404);
}

/**
 * Обрабатывает /api/portfolio/*. Возвращает true, если маршрут обработан.
 * Ошибки модуля преобразуются в JSON с машинным кодом: клиенту не нужны
 * stack trace и внутренние детали.
 *
 * @param {import("node:http").IncomingMessage} req
 * @param {import("node:http").ServerResponse} res
 * @param {URL} url
 * @param {(res: any, status: number, data: unknown, headers?: Record<string,string>) => void} sendJson
 */
export async function handlePortfolioApi(req, res, url, sendJson) {
  try {
    await routeRequest(req, res, sendJson, url);
  } catch (error) {
    const status = error instanceof PortfolioError ? error.status : 500;
    const code = error instanceof PortfolioError ? error.code : "INTERNAL_ERROR";
    const message =
      error instanceof PortfolioError
        ? error.message
        : "Не удалось обработать запрос портфолио.";

    if (status >= 500) {
      /* В лог — только класс и код: без персональных данных и путей. */
      console.error("  ✗ портфолио:", error.name || "Error", code);
    }

    if (!res.headersSent) {
      sendJson(
        res,
        status,
        {
          ok: false,
          error: message,
          code,
          ...(error && error.details ? { details: error.details } : {})
        },
        SECURITY_HEADERS
      );
    }
  }
  return true;
}

export { SECURITY_HEADERS as PORTFOLIO_SECURITY_HEADERS };
