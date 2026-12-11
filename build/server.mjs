#!/usr/bin/env node
/* ============================================================================
   InfoteCS Academy — локальный сервер
   Отдаёт статический сайт и даёт админке сохранять assets/data/content.json.

   Без зависимостей. Требуется Node.js 18+.

     node server.mjs                 → http://127.0.0.1:8080
     node server.mjs --port 3000
     node server.mjs --host 0.0.0.0  (небезопасно: откроет сайт в локальной сети)

   API:
     GET  /api/health
     POST /api/auth/register   { профиль }   регистрация (шифруется на диске)
     GET  /api/content
     PUT  /api/content
     GET  /api/backups
     POST /api/restore   { name }
   ========================================================================== */

import http from "node:http";
import fs from "node:fs";
import fsp from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { createRequire } from "node:module";
import { handleAuthApi } from "./lib/auth-api.mjs";
import { getVaultInfo } from "./lib/auth-vault.mjs";

const ROOT = path.dirname(fileURLToPath(import.meta.url));
const require = createRequire(import.meta.url);
const SCHEMA = require("./assets/js/cms-schema.js");

const CONTENT_FILE = path.join(ROOT, "assets", "data", "content.json");
const BACKUP_DIR = path.join(ROOT, "assets", "data", "backups");
const MAX_BODY = 12 * 1024 * 1024; /* 12 MB — хватает на base64-обложки */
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
  ".woff2": "font/woff2",
  ".txt": "text/plain; charset=utf-8",
  ".xml": "application/xml; charset=utf-8",
  ".md": "text/markdown; charset=utf-8",
  ".map": "application/json; charset=utf-8"
};

/* lib/ — серверный код шифрования и хранилища, в браузер его отдавать незачем. */
const DENY_SEGMENTS = new Set([".git", ".tmp", "node_modules", "lib"]);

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
    ...headers
  });
  res.end(body);
}

function sendText(res, status, text, type = "text/plain; charset=utf-8") {
  const body = Buffer.from(text, "utf8");
  res.writeHead(status, {
    "Content-Type": type,
    "Content-Length": body.length,
    "Cache-Control": "no-store"
  });
  res.end(body);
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
  const iso = new Date().toISOString(); /* 2026-12-08T07:15:26.123Z */
  return iso.replace(/[-:]/g, "").replace("T", "-").slice(0, 15);
}

function backupName() {
  return `content-${timestamp()}.json`;
}

async function readContent() {
  const raw = await fsp.readFile(CONTENT_FILE, "utf8");
  return JSON.parse(raw);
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
  await Promise.all(
    excess.map((name) =>
      fsp.unlink(path.join(BACKUP_DIR, name)).catch(() => {})
    )
  );
}

async function writeContent(content) {
  const payload = JSON.stringify(content, null, 2) + "\n";
  const tmp = `${CONTENT_FILE}.${process.pid}.tmp`;
  await fsp.writeFile(tmp, payload, "utf8");

  /* На Windows/OneDrive rename поверх существующего файла иногда блокируется
     синхронизацией или антивирусом. Пробуем несколько раз, затем пишем напрямую. */
  for (let attempt = 0; attempt < 4; attempt += 1) {
    try {
      await fsp.rename(tmp, CONTENT_FILE);
      return;
    } catch (error) {
      if (!["EPERM", "EBUSY", "EACCES"].includes(error.code)) throw error;
      if (attempt < 3) {
        await new Promise((resolve) => setTimeout(resolve, 80 * (attempt + 1)));
      }
    }
  }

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
    } catch (error) {
      updatedAt = null;
    }
    sendJson(res, 200, {
      ok: true,
      name: "infotecs-academy-cms",
      version: 1,
      node: process.version,
      updatedAt
    });
    return true;
  }

  if (route === "/api/content" && req.method === "GET") {
    const content = await readContent();
    sendJson(res, 200, content);
    return true;
  }

  if (route === "/api/content" && req.method === "PUT") {
    const raw = await readBody(req);
    let content;
    try {
      content = JSON.parse(raw);
    } catch (error) {
      sendJson(res, 400, { ok: false, error: "Тело запроса — не JSON" });
      return true;
    }
    content.version = 1;
    content.updatedAt = new Date().toISOString();
    const report = validateOrThrow(content);
    const backup = await backupCurrent();
    await writeContent(content);
    console.log(
      `  ✓ content.json сохранён (${report.stats.totalItems} элементов)` +
        (backup ? `, копия ${backup}` : "")
    );
    sendJson(res, 200, {
      ok: true,
      updatedAt: content.updatedAt,
      backup,
      stats: report.stats
    });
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
    } catch (error) {
      sendJson(res, 400, { ok: false, error: "Тело запроса — не JSON" });
      return true;
    }
    const name = String(payload.name || "");
    if (!/^content-\d{8}-\d{6}\.json$/.test(name)) {
      sendJson(res, 400, { ok: false, error: "Некорректное имя резервной копии" });
      return true;
    }
    const file = path.join(BACKUP_DIR, name);
    let content;
    try {
      content = JSON.parse(await fsp.readFile(file, "utf8"));
    } catch (error) {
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
  } catch (error) {
    return { error: 400 };
  }
  if (decoded.includes("\0")) return { error: 400 };
  if (decoded === "/" || decoded === "") decoded = "/index.html";
  if (/^\/assets\/data\/backups(\/|$)/i.test(decoded)) return { error: 404 };

  const segments = decoded.split(/[\\/]+/).filter(Boolean);
  if (segments.some((segment) => DENY_SEGMENTS.has(segment) || segment.startsWith("."))) {
    return { error: 404 };
  }

  const absolute = path.resolve(ROOT, "." + decoded);
  const relative = path.relative(ROOT, absolute);
  if (relative.startsWith("..") || path.isAbsolute(relative)) return { error: 404 };

  return { file: absolute };
}

async function serveStatic(req, res, url) {
  if (req.method !== "GET" && req.method !== "HEAD") {
    sendText(res, 405, "Method Not Allowed");
    return;
  }

  /* Модуль админки живёт в /admin/ — без слэша относительные пути ломаются. */
  if (url.pathname === "/admin" || url.pathname === "/admin.html") {
    res.writeHead(301, { Location: "/admin/", "Cache-Control": "no-store" });
    res.end();
    return;
  }

  const resolved = resolveStatic(url.pathname);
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
  } catch (error) {
    const notFound = path.join(ROOT, "404.html");
    try {
      const body = await fsp.readFile(notFound);
      res.writeHead(404, {
        "Content-Type": MIME[".html"],
        "Content-Length": body.length,
        "Cache-Control": "no-store"
      });
      res.end(req.method === "HEAD" ? undefined : body);
    } catch (inner) {
      sendText(res, 404, "Not Found");
    }
    return;
  }

  const ext = path.extname(file).toLowerCase();
  const type = MIME[ext] || "application/octet-stream";
  const cache = ext === ".html" || ext === ".json" ? "no-store" : "no-cache";

  res.writeHead(200, {
    "Content-Type": type,
    "Content-Length": stats.size,
    "Cache-Control": cache,
    "X-Content-Type-Options": "nosniff"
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
  } catch (error) {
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
        details: error.details || []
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
    console.error(
      `\nПорт ${PORT} уже занят. Запустите с другим портом:\n  node server.mjs --port 8081\n`
    );
  } else {
    console.error(error);
  }
  process.exitCode = 1;
});

server.listen(PORT, HOST, () => {
  const host = HOST === "0.0.0.0" ? "localhost" : HOST;
  const vault = getVaultInfo();
  console.log("");
  console.log("  ИнфоТеКС Академия — локальный сервер");
  console.log("  ────────────────────────────────────");
  console.log(`  Сайт:      http://${host}:${PORT}/`);
  console.log(`  Админка:   http://${host}:${PORT}/admin/`);
  console.log(`  Контент:   assets/data/content.json`);
  console.log(`  Копии:     assets/data/backups/`);
  console.log(`  Аккаунты:  ${vault.dataFile}`);
  console.log(
    `             AES-256-GCM, ${
      vault.insidePublicDir
        ? "ВНИМАНИЕ: путь внутри build/ — регистрация будет отклонена"
        : "вне build/ — статикой не отдаётся"
    }`
  );
  console.log(
    `  Ключ:      ${vault.keyFromEnv ? "AUTH_MASTER_KEY (переменная окружения)" : vault.keyFile}`
  );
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
