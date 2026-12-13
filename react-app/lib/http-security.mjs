#!/usr/bin/env node
/* ============================================================================
   ИнфоТеКС Академия — общие HTTP-примитивы безопасности (только сервер).

   Здесь собрано то, что должно применяться единообразно во всех ручках:
   - HttpError и чтение JSON с ограничением размера;
   - строгая проверка same-origin для любых изменяющих запросов (CSRF);
   - определение IP клиента (X-Forwarded-For только при TRUST_PROXY=1);
   - базовые заголовки безопасности и CSP для страниц;
   - простой rate limit в памяти процесса.

   Правило same-origin: браузер присылает Origin и/или Sec-Fetch-Site.
   Запрос принимается, только если Origin присутствует и его хост совпадает
   с хостом запроса (или входит в PUBLIC_HOSTS), либо если
   Sec-Fetch-Site: same-origin. Origin: "null" и полное отсутствие обоих
   заголовков отклоняются: иначе CSRF-запросы без Origin проходили бы.
   ========================================================================== */

import fsp from "node:fs/promises";
import net from "node:net";
import path from "node:path";
import { fileURLToPath } from "node:url";

/* fileURLToPath обязателен: путь к репозиторию содержит кириллицу, а
   URL.pathname отдаёт её percent-encoded. */
const HERE = path.dirname(fileURLToPath(import.meta.url));
const REPO_ROOT = path.resolve(HERE, "..", "..");

const DEFAULT_CSP_FILE = path.join(REPO_ROOT, "build-react", "csp.json");

const STATUS_CODES = {
  400: "BAD_REQUEST",
  401: "UNAUTHORIZED",
  403: "FORBIDDEN",
  404: "NOT_FOUND",
  405: "METHOD_NOT_ALLOWED",
  409: "CONFLICT",
  410: "GONE",
  413: "PAYLOAD_TOO_LARGE",
  415: "UNSUPPORTED_MEDIA_TYPE",
  422: "VALIDATION_ERROR",
  429: "RATE_LIMITED",
  500: "INTERNAL_ERROR",
  503: "SERVICE_UNAVAILABLE",
};

export class HttpError extends Error {
  /**
   * @param {string} message
   * @param {number} status
   * @param {string} [code]
   * @param {unknown} [details]
   * @param {Record<string,string>} [headers]
   */
  constructor(message, status = 500, code, details, headers) {
    super(message);
    this.name = "HttpError";
    this.status = Number(status) || 500;
    this.code = code || STATUS_CODES[this.status] || "ERROR";
    this.details = details;
    this.headers = headers || null;
  }
}

/* ------------------------------------------------------------------ cookies */

/** Значение cookie по имени (или ""). */
export function readCookie(req, name) {
  const raw = req && req.headers ? req.headers.cookie : "";
  if (!raw) return "";

  for (const part of String(raw).split(";")) {
    const index = part.indexOf("=");
    if (index === -1) continue;
    if (part.slice(0, index).trim() !== name) continue;
    const value = part.slice(index + 1).trim();
    try {
      return decodeURIComponent(value);
    } catch {
      return value;
    }
  }
  return "";
}

/**
 * Set-Cookie одной сессионной cookie.
 * @param {string} name
 * @param {string} value
 * @param {{ maxAge?: number, secure?: boolean, httpOnly?: boolean,
 *           sameSite?: string, path?: string }} [options]
 */
export function serializeCookie(name, value, options = {}) {
  const sameSite = options.sameSite || "Lax";
  const parts = [
    `${name}=${encodeURIComponent(String(value))}`,
    `Path=${options.path || "/"}`,
    "HttpOnly",
    `SameSite=${sameSite}`,
  ];
  if (options.maxAge !== undefined && options.maxAge !== null) {
    parts.push(`Max-Age=${Math.max(0, Math.floor(options.maxAge))}`);
  }
  if (options.secure) parts.push("Secure");
  return parts.join("; ");
}

/** Set-Cookie, удаляющая cookie. */
export function clearCookie(name, options = {}) {
  return serializeCookie(name, "", {
    maxAge: 0,
    secure: options.secure,
    sameSite: options.sameSite || "Lax",
    path: options.path || "/",
  });
}

/* ---------------------------------------------------------------------- JSON */

/** Требует Content-Type: application/json (иначе 415). */
export function requireJson(req) {
  const type = String((req && req.headers && req.headers["content-type"]) || "");
  if (!/^application\/json\s*(;|$)/i.test(type)) {
    throw new HttpError("Ожидается application/json.", 415, "UNSUPPORTED_MEDIA_TYPE");
  }
}

/**
 * Читает и разбирает JSON-тело с ограничением размера.
 * @param {import("node:http").IncomingMessage} req
 * @param {number} maxBytes
 * @returns {Promise<object>}
 */
export function readJsonBody(req, maxBytes = 1024 * 1024) {
  return new Promise((resolve, reject) => {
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
        fail(new HttpError("Слишком большой запрос.", 413, "PAYLOAD_TOO_LARGE"));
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
          reject(new HttpError("Тело запроса должно быть JSON-объектом.", 400, "BODY_NOT_OBJECT"));
          return;
        }
        resolve(parsed);
      } catch {
        reject(new HttpError("Тело запроса — не JSON.", 400, "BODY_NOT_JSON"));
      }
    });

    req.on("error", (error) => fail(error));
    req.on("aborted", () => fail(new HttpError("Запрос прерван.", 400, "REQUEST_ABORTED")));
  });
}

/* ---------------------------------------------------------------- same-origin */

function trustedHosts() {
  const raw = String(process.env.PUBLIC_HOSTS || "").trim();
  if (!raw) return [];
  return raw
    .split(",")
    .map((item) => item.trim().toLowerCase())
    .filter(Boolean);
}

/* ALLOWED_ORIGINS — дополнительные доверенные origin (например, отдельный
   домен админки). PUBLIC_HOSTS ограничивает допустимые хосты, если задан. */
function trustedOrigins() {
  const raw = String(process.env.ALLOWED_ORIGINS || "").trim();
  if (!raw) return [];
  return raw
    .split(",")
    .map((item) => item.trim().toLowerCase().replace(/\/+$/, ""))
    .filter(Boolean);
}

/**
 * Строгая проверка same-origin для mutating-запросов.
 * @param {import("node:http").IncomingMessage} req
 * @returns {boolean}
 */
export function sameOrigin(req) {
  if (!req || !req.headers) return false;

  const secFetchSite = String(req.headers["sec-fetch-site"] || "").trim().toLowerCase();
  if (secFetchSite === "same-origin") return true;

  const originHeader = String(req.headers.origin || "").trim();
  if (!originHeader || originHeader.toLowerCase() === "null") return false;

  let parsed;
  try {
    parsed = new URL(originHeader);
  } catch {
    return false;
  }
  if (parsed.protocol !== "http:" && parsed.protocol !== "https:") return false;

  const normalizedOrigin = `${parsed.protocol}//${parsed.host}`.toLowerCase();
  if (trustedOrigins().includes(normalizedOrigin)) return true;

  const allowed = trustedHosts();
  if (allowed.length) return allowed.includes(parsed.host.toLowerCase());

  const hostHeader = String(req.headers.host || "").trim().toLowerCase();
  if (!hostHeader) return false;
  return parsed.host.toLowerCase() === hostHeader;
}

/** Бросает 403 BAD_ORIGIN, если запрос пришёл с чужого источника. */
export function assertSameOrigin(req) {
  if (!sameOrigin(req)) {
    throw new HttpError("Запрос с чужого источника отклонён.", 403, "BAD_ORIGIN");
  }
}

/* --------------------------------------------------------------------- client */

function normalizeIp(value) {
  const text = String(value || "").trim();
  if (!text) return "";
  const unmapped = text.toLowerCase().startsWith("::ffff:") ? text.slice(7) : text;
  return net.isIP(unmapped) ? unmapped : "";
}

/**
 * IP клиента: socket.remoteAddress либо первый валидный X-Forwarded-For,
 * но только при TRUST_PROXY=1. Невалидные значения игнорируются.
 */
export function clientIp(req) {
  const remote = normalizeIp(req && req.socket ? req.socket.remoteAddress : "");
  const trustProxy = String(process.env.TRUST_PROXY || "").trim() === "1";
  if (trustProxy && req && req.headers) {
    const forwarded = String(req.headers["x-forwarded-for"] || "");
    /* Берём ПРАВЫЙ валидный адрес: его дописал ближайший доверенный прокси
       (nginx), а всё левее мог подставить клиент. Так спуф X-Forwarded-For
       не обходит rate limit. */
    const parts = forwarded.split(",");
    for (let index = parts.length - 1; index >= 0; index -= 1) {
      const ip = normalizeIp(parts[index]);
      if (ip) return ip;
    }
  }
  return remote || "unknown";
}

/** Подключение защищено TLS (напрямую или доверенным прокси). */
export function isSecureRequest(req) {
  if (String(process.env.COOKIE_SECURE || "") === "1") return true;
  if (String(process.env.HTTPS || "") === "1") return true;
  // В production защищённые cookie обязательны: лучше не выдать cookie вовсе,
  // чем отправить её открытым текстом.
  if (String(process.env.NODE_ENV || "") === "production") return true;

  if (String(process.env.TRUST_PROXY || "").trim() === "1" && req && req.headers) {
    const proto = String(req.headers["x-forwarded-proto"] || "").split(",")[0].trim().toLowerCase();
    if (proto === "https") return true;
  }
  return Boolean(req && req.socket && req.socket.encrypted);
}

/* -------------------------------------------------------------------- headers */

export function baseSecurityHeaders() {
  return {
    "X-Content-Type-Options": "nosniff",
    "Referrer-Policy": "strict-origin-when-cross-origin",
    "X-Frame-Options": "SAMEORIGIN",
    "Cross-Origin-Opener-Policy": "same-origin",
    "Cross-Origin-Resource-Policy": "same-origin",
    "Permissions-Policy": "camera=(), microphone=(), geolocation=(), payment=(), usb=(), interest-cohort=()",
    "X-Permitted-Cross-Domain-Policies": "none",
  };
}

function isSensitivePath(pathname) {
  const value = String(pathname || "");
  return /^\/(admin|auth)(\/|$)/.test(value);
}

/* ------------------------------------------------------------------------ CSP */

let cspCache = { file: "", mtimeMs: -1, hashes: [] };

function distDir() {
  return path.resolve(String(process.env.REACT_DIST || "").trim() || path.join(REPO_ROOT, "build-react"));
}

/**
 * Хеши inline-скриптов из csp.json сборки. Кэш по mtime, при отсутствии
 * файла возвращается пустой массив (CSP всё равно остаётся строгим).
 * @param {string} [distPath] каталог сборки
 * @returns {Promise<string[]>}
 */
export async function loadCspHashes(distPath) {
  const file = path.join(distPath || distDir(), "csp.json");

  let stats;
  try {
    stats = await fsp.stat(file);
  } catch {
    cspCache = { file, mtimeMs: -1, hashes: [] };
    return [];
  }

  if (cspCache.file === file && cspCache.mtimeMs === stats.mtimeMs) return cspCache.hashes;

  let hashes = [];
  try {
    const parsed = JSON.parse(await fsp.readFile(file, "utf8"));
    const list = Array.isArray(parsed) ? parsed : parsed && parsed.scriptHashes;
    hashes = (Array.isArray(list) ? list : [])
      .filter((item) => typeof item === "string" && /^sha256-[A-Za-z0-9+/=_-]{20,}$/.test(item))
      .map((item) => (item.startsWith("'") ? item : `'${item}'`))
      .slice(0, 100);
  } catch {
    hashes = [];
  }

  cspCache = { file, mtimeMs: stats.mtimeMs, hashes };
  return hashes;
}

/** Заголовки CSP для HTML-страницы. */
export async function pageSecurityHeaders(pathname, { https = false } = {}) {
  const sensitive = isSensitivePath(pathname);
  const hashes = await loadCspHashes();

  const directives = [
    "default-src 'self'",
    "base-uri 'self'",
    "object-src 'none'",
    `frame-ancestors ${sensitive ? "'none'" : "'self'"}`,
    "form-action 'self'",
    "img-src 'self' data:",
    "font-src 'self' data:",
    "style-src 'self' 'unsafe-inline'",
    `script-src 'self' ${hashes.join(" ")}`.trim(),
    "connect-src 'self'",
    "worker-src 'self'",
    "manifest-src 'self'",
  ];

  const headers = {
    ...baseSecurityHeaders(),
    "Content-Security-Policy": directives.join("; "),
  };

  if (sensitive) headers["X-Robots-Tag"] = "noindex, nofollow";
  if (https) headers["Strict-Transport-Security"] = "max-age=31536000; includeSubDomains";

  return headers;
}

/* ---------------------------------------------------------------- rate limit */

const buckets = new Map();
const MAX_BUCKETS = 20000;

/**
 * Простое окно фиксированной длины.
 * @param {{ key: string, limit: number, windowMs: number }} options
 * @returns {{ allowed: boolean, retryAfter: number }}
 */
export function rateLimit({ key, limit, windowMs }) {
  const now = Date.now();
  const startOfWindow = now;

  if (buckets.size > MAX_BUCKETS) {
    for (const [entryKey, entry] of buckets) {
      if (entry.resetAt <= now) buckets.delete(entryKey);
    }
  }

  let bucket = buckets.get(key);
  if (!bucket || bucket.resetAt <= startOfWindow) {
    bucket = { count: 0, resetAt: startOfWindow + windowMs };
    buckets.set(key, bucket);
  }

  bucket.count += 1;
  const allowed = bucket.count <= limit;
  const retryAfter = allowed ? 0 : Math.max(1, Math.ceil((bucket.resetAt - now) / 1000));
  return { allowed, retryAfter };
}

/** Только для тестов. */
export function resetRateLimitsForTests() {
  buckets.clear();
}
