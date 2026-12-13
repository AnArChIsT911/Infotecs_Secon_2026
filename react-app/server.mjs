#!/usr/bin/env node
/* ============================================================================
   ИнфоТеКС Академия — сервер React-версии (Node.js, без зависимостей).

   Отдаёт статическую сборку из ../build-react, CMS-контент, авторизацию,
   портфолио, заявки конструктора и серверную админ-панель.

     node server.mjs                 → http://127.0.0.1:8080
     node server.mjs --port 3000
     node server.mjs --host 0.0.0.0  (небезопасно: откроет сайт в локальной сети)

   Публичные ручки:
     GET  /api/health              {ok, name, version, updatedAt} — без путей/env
     GET  /api/content             контент сайта
     GET  /api/portfolio/...       портфолио (публичные страницы/ключ)
     POST /api/auth/...            регистрация/вход с 2FA (lib/auth-api.mjs)
     POST /api/constructor/leads   заявка конструктора (шифруется на диске)

   Только с админ-сессией (cookie academy_admin, HttpOnly, SameSite=Strict):
     PUT  /api/content             сохранение контента
     GET  /api/backups             список резервных копий
     POST /api/restore             восстановление из копии

   Вход администратора: POST /api/admin/login (email+пароль) → OTP на e-mail
   админа → POST /api/admin/login/verify → cookie. См. lib/admin-api.mjs.

   Безопасность: строгий same-origin для всех mutating-запросов, CSP из
   build-react/csp.json, HSTS при HTTPS, rate limit, generic-500 без утечек,
   запрет отдачи служебных файлов (/lib/, /storage/, .enc, .map, .env, ADS).
   ========================================================================== */

/* .env и рабочий каталог — строго до остальных импортов: модули читают env. */
import { ENV_INFO } from "./lib/load-env.mjs";

import http from "node:http";
import fs from "node:fs";
import fsp from "node:fs/promises";
import path from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

import { handleAuthApi } from "./lib/auth-api.mjs";
import { createConstructorApi } from "./lib/constructor-api.mjs";
import { getVaultInfo } from "./lib/auth-vault.mjs";
import { handlePortfolioApi } from "./portfolio/api.mjs";
import { getPublicKeyInfo } from "./portfolio/keys.mjs";
import { getStoreInfo } from "./portfolio/store.mjs";
import { LEGACY_PATHS } from "./src/shared/config/routes-meta.js";

import {
  HttpError,
  assertSameOrigin,
  readJsonBody,
  requireJson,
  baseSecurityHeaders,
  pageSecurityHeaders,
  isSecureRequest,
  clearCookie,
} from "./lib/http-security.mjs";
import { getKeyInfo } from "./lib/master-key.mjs";
import { handleAdminApi, getAdminFromRequest } from "./lib/admin-api.mjs";
import { ADMIN_SESSION_COOKIE } from "./lib/admin-session.mjs";
import { ensureAdminConfigured, getAdminStoreInfo } from "./lib/admin-vault.mjs";

const ROOT = path.dirname(fileURLToPath(import.meta.url));
const DIST = path.resolve(process.env.REACT_DIST || path.join(ROOT, "..", "build-react"));
const PRODUCTION = String(process.env.NODE_ENV || "").trim() === "production";

/* Публичные страницы портфолио рендерятся на клиенте: /verify/<publicId>
   нельзя пререндерить заранее, поэтому сервер отдаёт оболочку /verify/. */
const VERIFY_SHELL = path.join(DIST, "verify", "index.html");
const VERIFY_PATH_RE = /^\/verify\/[A-Za-z0-9_-]{1,128}\/?$/;

/* cms-schema.js — обычный ESM-модуль с default-экспортом схемы. */
const { default: SCHEMA } = await import(
  pathToFileURL(path.join(ROOT, "src", "entities", "content", "model", "cms-schema.js")).href
);
if (!SCHEMA) {
  console.error("Не удалось загрузить cms-schema.js");
  process.exit(1);
}

const CONTENT_FILE = path.join(DIST, "content.json");
/* Исходный content.json держим в актуальном состоянии после сохранений.
   CONTENT_SOURCE_FILE позволяет проверить сохранение на временной копии. */
const SOURCE_CONTENT_FILE = path.resolve(
  process.env.CONTENT_SOURCE_FILE || path.join(ROOT, "content.json")
);

function resolveDir(value, fallback) {
  const raw = String(value || "").trim();
  if (!raw) return fallback;
  /* Относительные пути из .env считаем от корня репозитория (load-env
     переводит туда рабочий каталог), абсолютные — как есть. */
  return path.resolve(process.cwd(), raw);
}

const BACKUP_DIR = resolveDir(process.env.BACKUP_DIR, path.join(ROOT, ".data", "backups"));
const LEADS_DATA_DIR = resolveDir(process.env.LEADS_DATA_DIR, path.join(ROOT, ".data"));

const MAX_BODY = 12 * 1024 * 1024;
const MAX_BACKUPS = 50;
const MUTATING_METHODS = new Set(["POST", "PUT", "PATCH", "DELETE"]);

/* Заявки конструктора обучения: зашифрованный append-only файл вне public. */
const handleConstructorApi = createConstructorApi({
  dataDir: LEADS_DATA_DIR,
  readBody,
  sendJson,
});

const MIME = {
  ".html": "text/html; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
  ".mjs": "text/javascript; charset=utf-8",
  ".json": "application/json; charset=utf-8",
  ".svg": "image/svg+xml",
  ".png": "image/png",
  ".jpg": "image/jpeg",
  ".jpeg": "image/jpeg",
  ".webp": "image/webp",
  ".gif": "image/gif",
  ".ico": "image/x-icon",
  ".avif": "image/avif",
  ".woff": "font/woff",
  ".woff2": "font/woff2",
  ".txt": "text/plain; charset=utf-8",
  ".xml": "application/xml; charset=utf-8",
  ".md": "text/markdown; charset=utf-8",
};

/* Сегменты, которые статикой не отдаются ни при каких условиях. */
const DENY_SEGMENTS = new Set([
  "lib",
  "storage",
  "tests",
  "portfolio",
  "scripts",
  "node_modules",
  "deploy",
  ".git",
  ".data",
  ".tmp",
]);

/* ------------------------------------------------------------------- args */
function argValue(names, fallback) {
  for (const name of names) {
    const index = process.argv.indexOf(name);
    if (index !== -1 && process.argv[index + 1]) return process.argv[index + 1];
    const prefixed = process.argv.find((arg) => arg.startsWith(name + "="));
    if (prefixed) return prefixed.slice(name.length + 1);
  }
  return fallback;
}

const PORT = Number(argValue(["--port", "-p"], process.env.PORT || 8080));
const HOST = argValue(["--host", "-h"], process.env.HOST || "127.0.0.1");

/* ----------------------------------------------------------------- helpers */
function sendJson(res, status, data, headers) {
  const body = Buffer.from(JSON.stringify(data));
  res.writeHead(status, {
    "Content-Type": "application/json; charset=utf-8",
    "Content-Length": body.length,
    "Cache-Control": "no-store",
    ...baseSecurityHeaders(),
    ...headers,
  });
  res.end(body);
}

function sendText(res, status, text, type = "text/plain; charset=utf-8", headers) {
  const body = Buffer.from(text, "utf8");
  res.writeHead(status, {
    "Content-Type": type,
    "Content-Length": body.length,
    "Cache-Control": "no-store",
    ...baseSecurityHeaders(),
    ...headers,
  });
  res.end(body);
}

function redirect(req, res, location, status = 301) {
  const headers = {
    Location: location,
    "Cache-Control": "no-store",
    ...baseSecurityHeaders(),
  };
  if (/^\/(admin|auth)(\/|$)/.test(location)) headers["X-Robots-Tag"] = "noindex, nofollow";
  res.writeHead(status, headers);
  res.end();
}

function readBody(req) {
  return new Promise((resolve, reject) => {
    let size = 0;
    const chunks = [];
    req.on("data", (chunk) => {
      size += chunk.length;
      if (size > MAX_BODY) {
        reject(Object.assign(new Error("Слишком большой запрос"), { status: 413 }));
        req.destroy();
        return;
      }
      chunks.push(chunk);
    });
    req.on("end", () => resolve(Buffer.concat(chunks).toString("utf8")));
    req.on("error", reject);
  });
}

function timestamp() {
  const iso = new Date().toISOString();
  return iso.replace(/[-:]/g, "").replace("T", "-").slice(0, 15);
}

function backupName() {
  return `content-${timestamp()}.json`;
}

async function readContent() {
  try {
    return JSON.parse(await fsp.readFile(CONTENT_FILE, "utf8"));
  } catch (error) {
    if (error.code === "ENOENT") {
      return JSON.parse(await fsp.readFile(SOURCE_CONTENT_FILE, "utf8"));
    }
    throw error;
  }
}

/* Приводит любой присланный документ к схеме v2; сохраняем уже нормализованный
   контент, чтобы админка, сайт и сборка видели одну и ту же версию. */
function normalizeContentOrThrow(raw) {
  let content;
  try {
    content = SCHEMA.normalizeContent(raw);
  } catch {
    throw new HttpError("Контент не удалось нормализовать.", 400, "CONTENT_INVALID");
  }
  if (!content || typeof content !== "object" || Array.isArray(content)) {
    throw new HttpError("Контент должен быть объектом JSON.", 400, "CONTENT_INVALID");
  }
  return content;
}

function validateOrThrow(content) {
  const report = SCHEMA.validateContent(content);
  if (!report.ok) {
    throw new HttpError(
      "Контент не прошёл проверку.",
      422,
      "CONTENT_INVALID",
      report.errors.slice(0, 30)
    );
  }
  return report;
}

/* ------------------------------------------------------------------ CMS-страницы
   Пользовательские страницы из content.json рендерятся на клиенте. Сборка кладёт
   для них статический HTML в DIST/<slug>/index.html; если его ещё нет (страницу
   только что создали в админке), отдаём SPA-оболочку с кодом 200, а не 404. */
const cmsPagesCache = { file: "", mtimeMs: -1, size: -1, paths: null };

function requestedPagePath(pathname) {
  let decoded;
  try {
    decoded = decodeURIComponent(pathname);
  } catch {
    return null;
  }
  if (!decoded.startsWith("/")) decoded = "/" + decoded;
  const trimmed = decoded.replace(/\/+$/, "");
  return trimmed || "/";
}

async function cmsPagePaths() {
  for (const file of [CONTENT_FILE, SOURCE_CONTENT_FILE]) {
    let stats;
    try {
      stats = await fsp.stat(file);
    } catch (error) {
      if (error.code === "ENOENT" || error.code === "ENOTDIR") continue;
      continue;
    }

    if (cmsPagesCache.file === file && cmsPagesCache.mtimeMs === stats.mtimeMs && cmsPagesCache.size === stats.size) {
      return cmsPagesCache.paths;
    }

    try {
      const raw = JSON.parse(await fsp.readFile(file, "utf8"));
      const content = SCHEMA.normalizeContent(raw);
      const paths = new Set();
      (Array.isArray(content.pages) ? content.pages : []).forEach((page) => {
        if (!page || page.builtIn || page.visible === false) return;
        if (typeof page.path !== "string" || !page.path || page.path === "/") return;
        /* Некорректный slug сборка не генерирует — и fallback для него не нужен. */
        if (typeof SCHEMA.isValidSlug === "function" && !SCHEMA.isValidSlug(page.slug)) return;
        paths.add(page.path.replace(/\/+$/, ""));
      });
      cmsPagesCache.file = file;
      cmsPagesCache.mtimeMs = stats.mtimeMs;
      cmsPagesCache.size = stats.size;
      cmsPagesCache.paths = paths;
      return paths;
    } catch {
      /* Битый/недописанный content.json не должен ронять сервер. */
    }
  }
  return new Set();
}

async function isCmsPageRequest(pathname) {
  const pagePath = requestedPagePath(pathname);
  if (!pagePath || pagePath === "/") return false;
  const paths = await cmsPagePaths();
  return paths.has(pagePath);
}

/* --------------------------------------------------------------- резервные копии */
async function ensureBackupDir() {
  await fsp.mkdir(BACKUP_DIR, { recursive: true, mode: 0o700 });
  if (process.platform !== "win32") {
    await fsp.chmod(BACKUP_DIR, 0o700).catch(() => {});
  }
}

async function backupCurrent() {
  try {
    const raw = await fsp.readFile(CONTENT_FILE, "utf8");
    await ensureBackupDir();
    const name = backupName();
    await fsp.writeFile(path.join(BACKUP_DIR, name), raw, { encoding: "utf8", mode: 0o600 });
    await pruneBackups();
    return name;
  } catch (error) {
    if (error.code === "ENOENT") return null;
    throw error;
  }
}

async function pruneBackups() {
  const files = (await fsp.readdir(BACKUP_DIR)).filter((name) => /^content-\d{8}-\d{6}\.json$/.test(name));
  if (files.length <= MAX_BACKUPS) return;
  files.sort();
  const excess = files.slice(0, files.length - MAX_BACKUPS);
  await Promise.all(excess.map((name) => fsp.unlink(path.join(BACKUP_DIR, name)).catch(() => {})));
}

async function writeContent(content) {
  const payload = JSON.stringify(content, null, 2) + "\n";
  const tmp = `${CONTENT_FILE}.${process.pid}.tmp`;
  await fsp.writeFile(tmp, payload, { encoding: "utf8", mode: 0o600 });

  /* На Windows/OneDrive rename поверх существующего файла иногда блокируется. */
  let renamed = false;
  for (let attempt = 0; attempt < 4; attempt += 1) {
    try {
      await fsp.rename(tmp, CONTENT_FILE);
      renamed = true;
      break;
    } catch (error) {
      if (!["EPERM", "EBUSY", "EACCES"].includes(error.code)) throw error;
      await new Promise((resolve) => setTimeout(resolve, 80 * (attempt + 1)));
    }
  }

  if (!renamed) {
    for (let attempt = 0; ; attempt += 1) {
      try {
        await fsp.writeFile(CONTENT_FILE, payload, "utf8");
        break;
      } catch (error) {
        if (!["EPERM", "EBUSY", "EACCES"].includes(error.code) || attempt >= 4) throw error;
        await new Promise((resolve) => setTimeout(resolve, 120 * (attempt + 1)));
      }
    }
    await fsp.unlink(tmp).catch(() => {});
  }

  /* Держим исходный content.json в react-app/ в актуальном состоянии:
     иначе следующая сборка вернула бы старые данные. */
  try {
    await fsp.writeFile(SOURCE_CONTENT_FILE, payload, "utf8");
  } catch {
    console.warn("  ! не удалось обновить исходный content.json");
  }
}

async function listBackups() {
  try {
    const files = await fsp.readdir(BACKUP_DIR);
    const backups = [];
    for (const name of files) {
      if (!/^content-\d{8}-\d{6}\.json$/.test(name)) continue;
      const stats = await fsp.stat(path.join(BACKUP_DIR, name));
      backups.push({ name, size: stats.size, mtime: stats.mtime.toISOString() });
    }
    backups.sort((a, b) => (a.name < b.name ? 1 : -1));
    return backups;
  } catch (error) {
    if (error.code === "ENOENT") return [];
    throw error;
  }
}

/* ------------------------------------------------------------- админ-сессия */
function requireAdminSession(req, res) {
  const admin = getAdminFromRequest(req);
  if (admin) return admin;

  sendJson(
    res,
    401,
    { ok: false, error: "Требуется вход", code: "UNAUTHORIZED" },
    {
      "Set-Cookie": clearCookie(ADMIN_SESSION_COOKIE, {
        secure: isSecureRequest(req),
        sameSite: "Strict",
        path: "/",
      }),
    }
  );
  return null;
}

/* ------------------------------------------------------------------- API */
async function handleApi(req, res, url) {
  const route = url.pathname;
  const isRead = req.method === "GET" || req.method === "HEAD";

  if (route === "/api/health" && isRead) {
    let updatedAt = null;
    try {
      const content = await readContent();
      updatedAt = content && content.updatedAt ? content.updatedAt : null;
    } catch {
      updatedAt = null;
    }
    /* Минимальный публичный ответ: никаких путей, версий Node и env. */
    sendJson(res, 200, {
      ok: true,
      name: "infotecs-academy",
      version: SCHEMA.CONTENT_VERSION,
      updatedAt,
    });
    return true;
  }

  if (route === "/api/content" && isRead) {
    sendJson(res, 200, await readContent());
    return true;
  }

  if (route === "/api/content" && req.method === "PUT") {
    if (!requireAdminSession(req, res)) return true;
    assertSameOrigin(req);
    requireJson(req);

    const payload = await readJsonBody(req, MAX_BODY);
    /* Сохраняем уже нормализованный контент (схема v2), а не то, что прислали. */
    const content = normalizeContentOrThrow(payload);
    content.updatedAt = new Date().toISOString();
    const report = validateOrThrow(content);
    const backup = await backupCurrent();
    await writeContent(content);
    console.log(
      `  ✓ контент сохранён (v${content.version}: страниц ${report.stats.pages}, блоков ${report.stats.blocks}, элементов ${report.stats.totalItems})` +
        (backup ? `, копия ${backup}` : "")
    );
    sendJson(res, 200, { ok: true, updatedAt: content.updatedAt, backup, stats: report.stats });
    return true;
  }

  if (route === "/api/backups" && isRead) {
    if (!requireAdminSession(req, res)) return true;
    /* Имена копий — без абсолютных путей. */
    sendJson(res, 200, { ok: true, backups: await listBackups() });
    return true;
  }

  if (route === "/api/restore" && req.method === "POST") {
    if (!requireAdminSession(req, res)) return true;
    assertSameOrigin(req);
    requireJson(req);

    const payload = await readJsonBody(req, 64 * 1024);
    const name = String(payload.name || "");
    if (!/^content-\d{8}-\d{6}\.json$/.test(name)) {
      throw new HttpError("Некорректное имя резервной копии.", 400, "RESTORE_NAME_INVALID");
    }

    let content;
    try {
      content = JSON.parse(await fsp.readFile(path.join(BACKUP_DIR, name), "utf8"));
    } catch {
      throw new HttpError("Резервная копия не найдена.", 404, "BACKUP_NOT_FOUND");
    }

    content = normalizeContentOrThrow(content);
    content.updatedAt = new Date().toISOString();
    validateOrThrow(content);
    const backup = await backupCurrent();
    await writeContent(content);
    console.log(`  ↺ восстановлена копия ${name}` + (backup ? `, текущая сохранена как ${backup}` : ""));
    sendJson(res, 200, { ok: true, backup, content });
    return true;
  }

  throw new HttpError("Неизвестный метод API.", 404, "NOT_FOUND");
}

/* --------------------------------------------------------------- static */
/* Запрет служебных сегментов: .env, *.enc, *.map, /lib/, /storage/, /.data/,
   NTFS-ADS ("file:stream"), точки в начале сегмента (в т.ч. ".."). */
function denyReason(decoded) {
  if (decoded.includes("\0")) return 400;
  const segments = decoded.split(/[\\/]+/).filter(Boolean);

  for (const segment of segments) {
    if (segment.includes(":")) return 404;
    const lower = segment.toLowerCase();
    if (segment.startsWith(".")) return 404;
    if (DENY_SEGMENTS.has(lower)) return 404;
    if (lower.endsWith(".enc") || lower.endsWith(".map")) return 404;
    if (lower === ".env" || lower.startsWith(".env.")) return 404;
  }
  return 0;
}

function resolveStatic(pathname) {
  let decoded;
  try {
    decoded = decodeURIComponent(pathname);
  } catch {
    return { error: 400 };
  }
  if (decoded === "/" || decoded === "") decoded = "/index.html";

  const denied = denyReason(decoded);
  if (denied) return { error: denied };

  const absolute = path.resolve(DIST, "." + decoded);
  const relative = path.relative(DIST, absolute);
  if (relative.startsWith("..") || path.isAbsolute(relative)) return { error: 404 };

  return { file: absolute };
}

async function sendHtmlFile(req, res, file, status, pathname) {
  let body;
  try {
    body = await fsp.readFile(file);
  } catch {
    return false;
  }
  res.writeHead(status, {
    "Content-Type": MIME[".html"],
    "Content-Length": body.length,
    "Cache-Control": "no-store",
    ...(await pageSecurityHeaders(pathname, { https: isSecureRequest(req) })),
  });
  res.end(req.method === "HEAD" ? undefined : body);
  return true;
}

async function serveStatic(req, res, url) {
  if (req.method !== "GET" && req.method !== "HEAD") {
    sendText(res, 405, "Method Not Allowed");
    return;
  }

  const pathname = url.pathname;

  /* Старые .html-адреса → маршруты React-приложения. */
  if (LEGACY_PATHS[pathname]) {
    redirect(req, res, LEGACY_PATHS[pathname] + url.search, 301);
    return;
  }

  if (pathname === "/admin" || pathname === "/admin.html") {
    redirect(req, res, "/admin/", 301);
    return;
  }

  const resolved = VERIFY_PATH_RE.test(pathname)
    ? { file: VERIFY_SHELL }
    : resolveStatic(pathname === "/admin/" ? "/admin/index.html" : pathname);
  if (resolved.error) {
    sendText(res, resolved.error, resolved.error === 400 ? "Bad Request" : "Not Found");
    return;
  }

  let file = resolved.file;
  let stats;
  try {
    stats = await fsp.stat(file);
    if (stats.isDirectory()) {
      file = path.join(file, "index.html");
      stats = await fsp.stat(file);
    }
  } catch {
    /* Файла нет. Если адрес принадлежит видимой пользовательской странице CMS,
       отдаём оболочку сборки с кодом 200: клиентский роутер отрендерит страницу
       по content.json. Для остальных адресов — прежняя 404.html. */
    if (await isCmsPageRequest(pathname)) {
      const shell = path.join(DIST, "cms-shell.html");
      const fallback = (await fsp.stat(shell).then((entry) => entry.isFile()).catch(() => false))
        ? shell
        : path.join(DIST, "index.html");
      if (await sendHtmlFile(req, res, fallback, 200, pathname)) return;
    }
    if (await sendHtmlFile(req, res, path.join(DIST, "404.html"), 404, pathname)) return;
    sendText(res, 404, "Not Found");
    return;
  }

  const ext = path.extname(file).toLowerCase();
  const type = MIME[ext] || "application/octet-stream";
  const cache = ext === ".html" || ext === ".json" ? "no-store" : "public, max-age=3600";

  const headers = {
    "Content-Type": type,
    "Content-Length": stats.size,
    "Cache-Control": cache,
  };
  if (ext === ".html") {
    Object.assign(headers, await pageSecurityHeaders(pathname, { https: isSecureRequest(req) }));
  } else {
    Object.assign(headers, baseSecurityHeaders());
  }

  res.writeHead(200, headers);

  if (req.method === "HEAD") {
    res.end();
    return;
  }

  const stream = fs.createReadStream(file);
  stream.on("error", () => {
    if (!res.headersSent) sendText(res, 500, "Internal Server Error");
    else res.destroy();
  });
  stream.pipe(res);
}

/* ------------------------------------------------------------------- ошибки */
function respondError(req, res, error) {
  if (res.headersSent) {
    res.destroy();
    return;
  }

  const status = Number(error && error.status) || 500;
  const code = (error && error.code) || (status === 500 ? "INTERNAL_ERROR" : undefined);

  if (status >= 500) {
    /* В лог — только метод/путь/класс: без сообщений, ПДн и стеков. */
    console.error(
      `  ✗ ${req.method} ${String(req.url || "").slice(0, 160)} → ${status} (${(error && error.name) || "Error"}${
        code ? ":" + code : ""
      })`
    );
  }

  const body = {
    ok: false,
    error:
      status >= 500
        ? PRODUCTION
          ? "Внутренняя ошибка сервера."
          : (error && error.message) || "Внутренняя ошибка сервера."
        : (error && error.message) || "Ошибка запроса.",
    code,
  };
  if (error && Array.isArray(error.details)) body.details = error.details;

  sendJson(res, status, body, error && error.headers ? error.headers : undefined);
}

/* --------------------------------------------------------------- server */
const server = http.createServer(async (req, res) => {
  const started = Date.now();
  let url;
  try {
    /* Фиксированная база: Host из запроса не влияет на разбор URL (Host poisoning).
       Ведущие "//" схлопываем, чтобы "//host/path" не превращался в чужой host. */
    const rawUrl = String(req.url || "/");
    const safeUrl = rawUrl.startsWith("/") ? rawUrl.replace(/^\/{2,}/, "/") : "/";
    url = new URL(safeUrl, "http://localhost");
  } catch {
    sendText(res, 400, "Bad Request");
    return;
  }

  res.on("finish", () => {
    if (url.pathname.startsWith("/api/")) {
      const ms = Date.now() - started;
      console.log(`  ${req.method} ${url.pathname.slice(0, 120)} → ${res.statusCode} (${ms} ms)`);
    }
  });

  try {
    if (url.pathname.startsWith("/api/")) {
      /* Единая CSRF-проверка для всех изменяющих запросов, включая auth/admin. */
      if (MUTATING_METHODS.has(req.method)) assertSameOrigin(req);

      if (url.pathname.startsWith("/api/admin/")) {
        await handleAdminApi(req, res, url, sendJson);
        return;
      }
      if (url.pathname.startsWith("/api/constructor/")) {
        await handleConstructorApi(req, res, url);
        return;
      }
      if (url.pathname.startsWith("/api/portfolio/")) {
        await handlePortfolioApi(req, res, url, sendJson);
        return;
      }
      if (url.pathname.startsWith("/api/auth/")) {
        await handleAuthApi(req, res, url, sendJson);
        return;
      }
      await handleApi(req, res, url);
      return;
    }
    await serveStatic(req, res, url);
  } catch (error) {
    respondError(req, res, error);
  }
});

/* Таймауты и лимиты: медленные/огромные заголовки не должны держать процесс. */
server.headersTimeout = 20_000;
server.requestTimeout = 120_000;
server.keepAliveTimeout = 5_000;
server.maxHeadersCount = 100;

server.on("clientError", (error, socket) => {
  if (!socket || !socket.writable) {
    if (socket) socket.destroy();
    return;
  }
  if (error && ["ECONNRESET", "EPIPE"].includes(error.code)) {
    socket.destroy();
    return;
  }
  try {
    socket.end("HTTP/1.1 400 Bad Request\r\nConnection: close\r\nContent-Length: 0\r\n\r\n");
  } catch {
    socket.destroy();
  }
});

server.on("error", (error) => {
  if (error.code === "EADDRINUSE") {
    console.error(`\nПорт ${PORT} уже занят. Запустите с другим портом:\n  node server.mjs --port ${PORT + 1}\n`);
  } else {
    console.error("Не удалось запустить сервер:", error.code || error.name);
  }
  process.exitCode = 1;
});

if (!fs.existsSync(path.join(DIST, "index.html"))) {
  console.error(`\n  Сборка не найдена: ${DIST}\n  Сначала выполните:  npm run build\n`);
  process.exit(1);
}

if (PRODUCTION && String(process.env.COOKIE_SECURE || "") !== "1" && String(process.env.HTTPS || "") !== "1") {
  console.warn(
    "  ! production без COOKIE_SECURE=1/HTTPS=1: cookie всё равно будут помечены Secure, " +
      "но снаружи должен быть TLS-терминатор."
  );
}

/* Вся асинхронная инициализация — ДО listen: запрос не должен застать сервер
   без созданного админа и без ключей шифрования. */
async function bootstrap() {
  let adminState = null;
  try {
    adminState = await ensureAdminConfigured();
  } catch (error) {
    console.warn(`  ! админ-хранилище недоступно: ${(error && error.name) || "Error"}`);
  }

  try {
    await handleConstructorApi.ready?.();
  } catch {
    /* миграция не критична для старта */
  }

  let portfolio = null;
  try {
    portfolio = {
      key: await getPublicKeyInfo(),
      store: getStoreInfo(),
    };
  } catch (error) {
    console.warn(`  ! портфолио: ключ подписи недоступен — ${(error && error.name) || "Error"}`);
  }

  let delivery = { email: "none", voice: "none" };
  try {
    const { describeDelivery } = await import("./lib/otp-delivery.mjs");
    delivery = describeDelivery();
  } catch (error) {
    console.warn(`  ! доставка кодов недоступна: ${(error && error.name) || "Error"}`);
  }

  return {
    vault: getVaultInfo(),
    keyInfo: getKeyInfo(),
    adminStore: getAdminStoreInfo(),
    adminState,
    portfolio,
    delivery,
  };
}

const bootstrapped = await bootstrap();

server.listen(PORT, HOST, () => {
  const host = HOST === "0.0.0.0" ? "localhost" : HOST;

  console.log("");
  console.log("  ИнфоТеКС Академия — сервер");
  console.log("  ────────────────────────────────────");
  if (ENV_INFO.rootFile || ENV_INFO.appFile) {
    console.log(`  Окружение: ${[ENV_INFO.rootFile, ENV_INFO.appFile].filter(Boolean).join(", ")}`);
  }
  console.log(`  Сайт:      http://${host}:${PORT}/`);
  console.log(`  Админка:   http://${host}:${PORT}/admin/`);
  console.log(`  Сборка:    ${DIST}`);
  console.log(`  Контент:   ${CONTENT_FILE}`);
  console.log(`  Копии:     ${BACKUP_DIR}`);
  console.log(`  Аккаунты:  ${bootstrapped.vault.dataFile}`);
  console.log(
    `  Ключ:      ${
      bootstrapped.keyInfo.keyFromEnv ? "AUTH_MASTER_KEY (переменная окружения)" : bootstrapped.keyInfo.keyFile
    }`
  );
  console.log(`  Админ:     ${bootstrapped.adminStore.file}`);

  const state = bootstrapped.adminState;
  console.log(
    state && state.configured
      ? `             ${state.bootstrapped ? "создан из ADMIN_EMAIL/ADMIN_PASSWORD" : "настроен"}`
      : "             не настроен: задайте ADMIN_EMAIL и ADMIN_PASSWORD (≥ 12 символов, буквы и цифры)"
  );

  if (bootstrapped.portfolio) {
    console.log(`  Портфолио: http://${host}:${PORT}/verify/<publicId>`);
    console.log(
      `  Подпись:   ${bootstrapped.portfolio.key.keyId} (${bootstrapped.portfolio.key.algorithm}, ${bootstrapped.portfolio.key.source})`
    );
    console.log(`  Хранилище: ${bootstrapped.portfolio.store.file}`);
  }

  console.log(`  Заявки:    ${path.join(LEADS_DATA_DIR, "constructor-leads.enc")} (шифрованные)`);

  /* Доставка кодов второго фактора: предупреждаем сразу, а не при первом входе. */
  const delivery = bootstrapped.delivery || { email: "none", voice: "none" };
  console.log(`  Коды:      почта — ${delivery.email}, звонок — ${delivery.voice}`);
  if (delivery.email === "none") {
    console.warn(
      "  ! коды на почту не настроены (SMTP_*): регистрация, вход и админка будут недоступны."
    );
    console.warn(
      "    Для локальной проверки задайте OTP_DEV_ECHO=1 (в production запрещено), для выкладки — SMTP_*."
    );
  }
  if (delivery.voice === "none") {
    console.warn(
      "  ! коды звонком не настроены (VOICE_PROVIDER=none): подтверждение телефона будет недоступно."
    );
  }
  if (delivery.email === "console" || delivery.voice === "console") {
    console.warn("  ! OTP_DEV_ECHO=1: коды видны в ответе API и в логе — только для локальной проверки.");
  }

  console.log("");
  console.log("  Ctrl+C — остановить.");
  console.log("");
});

for (const signal of ["SIGINT", "SIGTERM"]) {
  process.on(signal, () => {
    console.log("\n  Сервер остановлен.");
    server.close(() => process.exit(0));
    setTimeout(() => process.exit(0), 1500).unref();
  });
}
