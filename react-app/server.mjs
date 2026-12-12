#!/usr/bin/env node
/* ============================================================================
   ИнфоТеКС Академия — локальный сервер React-версии.

   Отдаёт статическую сборку из ../build-react, API контента для админки и
   API авторизации. Без зависимостей, Node.js 18+.

     node server.mjs                 → http://127.0.0.1:8080
     node server.mjs --port 3000
     node server.mjs --host 0.0.0.0  (небезопасно: откроет сайт в локальной сети)

   API:
     GET  /api/health
     GET  /api/content
     PUT  /api/content
     GET  /api/backups
     POST /api/restore   { name }
     POST /api/auth/register | /api/auth/login | /api/auth/logout
     GET  /api/auth/me
   ========================================================================== */

import http from "node:http";
import fs from "node:fs";
import fsp from "node:fs/promises";
import path from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { handleAuthApi } from "./lib/auth-api.mjs";
import { getVaultInfo } from "./lib/auth-vault.mjs";
import { LEGACY_PATHS } from "./src/shared/config/routes-meta.js";

const ROOT = path.dirname(fileURLToPath(import.meta.url));
const DIST = path.resolve(process.env.REACT_DIST || path.join(ROOT, "..", "build-react"));

/* cms-schema.js — обычный ESM-модуль с default-экспортом схемы. */
const { default: SCHEMA } = await import(
  pathToFileURL(path.join(ROOT, "src", "entities", "content", "model", "cms-schema.js")).href
);
if (!SCHEMA) {
  console.error("Не удалось загрузить cms-schema.js");
  process.exit(1);
}

const CONTENT_FILE = path.join(DIST, "content.json");
const SOURCE_CONTENT_FILE = path.join(ROOT, "content.json");
const BACKUP_DIR = path.join(ROOT, ".data", "backups");
const MAX_BODY = 12 * 1024 * 1024;
const MAX_BACKUPS = 50;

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
  ".map": "application/json; charset=utf-8",
};

const SECURITY_HEADERS = {
  "X-Content-Type-Options": "nosniff",
  "Referrer-Policy": "strict-origin-when-cross-origin",
  "X-Frame-Options": "SAMEORIGIN",
};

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
    ...SECURITY_HEADERS,
    ...headers,
  });
  res.end(body);
}

function sendText(res, status, text, type = "text/plain; charset=utf-8") {
  const body = Buffer.from(text, "utf8");
  res.writeHead(status, {
    "Content-Type": type,
    "Content-Length": body.length,
    "Cache-Control": "no-store",
    ...SECURITY_HEADERS,
  });
  res.end(body);
}

function redirect(res, location, status = 301) {
  res.writeHead(status, { Location: location, "Cache-Control": "no-store" });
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
  return JSON.parse(await fsp.readFile(CONTENT_FILE, "utf8"));
}

async function ensureBackupDir() {
  await fsp.mkdir(BACKUP_DIR, { recursive: true });
}

async function backupCurrent() {
  try {
    const raw = await fsp.readFile(CONTENT_FILE, "utf8");
    await ensureBackupDir();
    const name = backupName();
    await fsp.writeFile(path.join(BACKUP_DIR, name), raw, "utf8");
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
  await fsp.writeFile(tmp, payload, "utf8");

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
  } catch (error) {
    console.warn("  ! не удалось обновить исходный content.json:", error.message);
  }
}

function validateOrThrow(content) {
  const report = SCHEMA.validateContent(content);
  if (!report.ok) {
    const error = new Error("Контент не прошёл проверку");
    error.status = 422;
    error.details = report.errors.slice(0, 30);
    throw error;
  }
  return report;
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

/* ------------------------------------------------------------------- API */
async function handleApi(req, res, url) {
  const route = url.pathname;

  if (route === "/api/health" && req.method === "GET") {
    let updatedAt = null;
    try {
      updatedAt = (await readContent()).updatedAt || null;
    } catch {
      updatedAt = null;
    }
    sendJson(res, 200, {
      ok: true,
      name: "infotecs-academy-react-cms",
      version: 1,
      node: process.version,
      updatedAt,
      dist: DIST,
    });
    return true;
  }

  if (route === "/api/content" && req.method === "GET") {
    sendJson(res, 200, await readContent());
    return true;
  }

  if (route === "/api/content" && req.method === "PUT") {
    const raw = await readBody(req);
    let content;
    try {
      content = JSON.parse(raw);
    } catch {
      sendJson(res, 400, { ok: false, error: "Тело запроса — не JSON" });
      return true;
    }
    content.version = 1;
    content.updatedAt = new Date().toISOString();
    const report = validateOrThrow(content);
    const backup = await backupCurrent();
    await writeContent(content);
    console.log(
      `  ✓ content.json сохранён (${report.stats.totalItems} элементов)` + (backup ? `, копия ${backup}` : "")
    );
    sendJson(res, 200, { ok: true, updatedAt: content.updatedAt, backup, stats: report.stats });
    return true;
  }

  if (route === "/api/backups" && req.method === "GET") {
    sendJson(res, 200, { ok: true, backups: await listBackups() });
    return true;
  }

  if (route === "/api/restore" && req.method === "POST") {
    const raw = await readBody(req);
    let payload;
    try {
      payload = JSON.parse(raw);
    } catch {
      sendJson(res, 400, { ok: false, error: "Тело запроса — не JSON" });
      return true;
    }
    const name = String(payload.name || "");
    if (!/^content-\d{8}-\d{6}\.json$/.test(name)) {
      sendJson(res, 400, { ok: false, error: "Некорректное имя резервной копии" });
      return true;
    }
    let content;
    try {
      content = JSON.parse(await fsp.readFile(path.join(BACKUP_DIR, name), "utf8"));
    } catch {
      sendJson(res, 404, { ok: false, error: "Резервная копия не найдена" });
      return true;
    }
    content.version = 1;
    content.updatedAt = new Date().toISOString();
    validateOrThrow(content);
    const backup = await backupCurrent();
    await writeContent(content);
    console.log(`  ↺ восстановлена копия ${name}` + (backup ? `, текущая сохранена как ${backup}` : ""));
    sendJson(res, 200, { ok: true, backup, content });
    return true;
  }

  sendJson(res, 404, { ok: false, error: "Неизвестный метод API" });
  return true;
}

/* --------------------------------------------------------------- static */
function resolveStatic(pathname) {
  let decoded;
  try {
    decoded = decodeURIComponent(pathname);
  } catch {
    return { error: 400 };
  }
  if (decoded.includes("\0")) return { error: 400 };
  if (decoded === "/" || decoded === "") decoded = "/index.html";

  const segments = decoded.split(/[\\/]+/).filter(Boolean);
  if (segments.some((segment) => segment.startsWith("."))) return { error: 404 };

  const absolute = path.resolve(DIST, "." + decoded);
  const relative = path.relative(DIST, absolute);
  if (relative.startsWith("..") || path.isAbsolute(relative)) return { error: 404 };

  return { file: absolute };
}

async function serveStatic(req, res, url) {
  if (req.method !== "GET" && req.method !== "HEAD") {
    sendText(res, 405, "Method Not Allowed");
    return;
  }

  const pathname = url.pathname;

  /* Старые .html-адреса → маршруты React-приложения. */
  if (LEGACY_PATHS[pathname]) {
    redirect(res, LEGACY_PATHS[pathname] + url.search, 301);
    return;
  }

  if (pathname === "/admin" || pathname === "/admin.html") {
    redirect(res, "/admin/", 301);
    return;
  }

  const resolved = resolveStatic(pathname === "/admin/" ? "/admin/index.html" : pathname);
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
    const notFound = path.join(DIST, "404.html");
    try {
      const body = await fsp.readFile(notFound);
      res.writeHead(404, {
        "Content-Type": MIME[".html"],
        "Content-Length": body.length,
        "Cache-Control": "no-store",
        ...SECURITY_HEADERS,
      });
      res.end(req.method === "HEAD" ? undefined : body);
    } catch {
      sendText(res, 404, "Not Found");
    }
    return;
  }

  const ext = path.extname(file).toLowerCase();
  const type = MIME[ext] || "application/octet-stream";
  const cache = ext === ".html" || ext === ".json" ? "no-store" : "public, max-age=3600";

  res.writeHead(200, {
    "Content-Type": type,
    "Content-Length": stats.size,
    "Cache-Control": cache,
    ...SECURITY_HEADERS,
  });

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

/* --------------------------------------------------------------- server */
const server = http.createServer(async (req, res) => {
  const started = Date.now();
  let url;
  try {
    url = new URL(req.url, `http://${req.headers.host || "localhost"}`);
  } catch {
    sendText(res, 400, "Bad Request");
    return;
  }

  res.on("finish", () => {
    const ms = Date.now() - started;
    if (url.pathname.startsWith("/api/")) {
      console.log(`  ${req.method} ${url.pathname} → ${res.statusCode} (${ms} ms)`);
    }
  });

  try {
    if (url.pathname.startsWith("/api/auth/")) {
      await handleAuthApi(req, res, url, sendJson);
      return;
    }
    if (url.pathname.startsWith("/api/")) {
      await handleApi(req, res, url);
      return;
    }
    await serveStatic(req, res, url);
  } catch (error) {
    const status = error.status || 500;
    if (status === 422) {
      console.warn("  ✗ контент отклонён:", error.details?.length || 0, "ошибок");
      sendJson(res, 422, {
        ok: false,
        error: error.message,
        details: error.details || [],
      });
      return;
    }
    console.error("  ✗", error);
    if (!res.headersSent) {
      sendJson(res, status, { ok: false, error: error.message || "Внутренняя ошибка" });
    } else {
      res.destroy();
    }
  }
});

server.on("error", (error) => {
  if (error.code === "EADDRINUSE") {
    console.error(`\nПорт ${PORT} уже занят. Запустите с другим портом:\n  node server.mjs --port 8081\n`);
  } else {
    console.error(error);
  }
  process.exitCode = 1;
});

if (!fs.existsSync(path.join(DIST, "index.html"))) {
  console.error(`\n  Сборка не найдена: ${DIST}\n  Сначала выполните:  npm run build\n`);
  process.exit(1);
}

server.listen(PORT, HOST, () => {
  const host = HOST === "0.0.0.0" ? "localhost" : HOST;
  const vault = getVaultInfo();
  console.log("");
  console.log("  ИнфоТеКС Академия — React-версия");
  console.log("  ────────────────────────────────────");
  console.log(`  Сайт:      http://${host}:${PORT}/`);
  console.log(`  Админка:   http://${host}:${PORT}/admin/`);
  console.log(`  Сборка:    ${DIST}`);
  console.log(`  Контент:   ${CONTENT_FILE}`);
  console.log(`  Копии:     ${BACKUP_DIR}`);
  console.log(`  Аккаунты:  ${vault.dataFile}`);
  console.log(
    `             AES-256-GCM, ${
      vault.insidePublicDir ? "ВНИМАНИЕ: путь внутри public — регистрация будет отклонена" : "вне public — статикой не отдаётся"
    }`
  );
  console.log(`  Ключ:      ${vault.keyFromEnv ? "AUTH_MASTER_KEY (переменная окружения)" : vault.keyFile}`);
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
