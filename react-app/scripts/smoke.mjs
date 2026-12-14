#!/usr/bin/env node
/**
 * Smoke-проверка собранного сайта и сервера.
 *
 *   npm run smoke                    # сборка build-react/
 *   REACT_DIST=.tmp/build-check npm run smoke
 *
 * Поднимает react-app/server.mjs дочерним процессом на свободном порту с
 * временными каталогами данных и проверяет контракт выкладки: статику, заголовки
 * безопасности (CSP/nosniff), закрытость админ-API, полный вход админа с 2FA и
 * cookie-флаги. Ничего в репозитории не изменяет: все данные — во временном
 * каталоге .tmp/smoke-*, он удаляется в конце. Выход ≠0 при первом провале.
 *
 * Внимание: для получения devCode сервер запускается с NODE_ENV=development и
 * второй фактор — приложение-аутентификатор: тест сам считает TOTP-код.
 */
import { spawn } from "node:child_process";
import crypto from "node:crypto";
import fs from "node:fs";
import fsp from "node:fs/promises";
import net from "node:net";
import path from "node:path";
import { fileURLToPath } from "node:url";
import * as totp from "../lib/totp.mjs";

const APP_ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const REPO_ROOT = path.resolve(APP_ROOT, "..");
const DIST = path.resolve(process.env.REACT_DIST || path.join(REPO_ROOT, "build-react"));
const SERVER_ENTRY = path.join(APP_ROOT, "server.mjs");
const TMP_ROOT = path.join(REPO_ROOT, ".tmp", `smoke-${Date.now()}`);

const ADMIN_EMAIL = "smoke-admin@example.org";
const ADMIN_PASSWORD = "SmokeAdmin-12345";
const START_TIMEOUT_MS = 60_000;

const results = [];
let failures = 0;
let server = null;
let serverLog = "";
let baseUrl = "";

function log(message) {
  console.log(message);
}

function record(ok, name, details) {
  results.push({ ok, name, details });
  if (ok) log(`  ✓ ${name}`);
  else log(`  ✗ ${name}${details ? `\n      ${String(details).split("\n").join("\n      ")}` : ""}`);
}

async function check(name, fn) {
  try {
    const details = await fn();
    record(true, name, details && typeof details === "string" ? details : "");
  } catch (error) {
    failures += 1;
    record(false, name, error && error.message ? error.message : error);
  }
}

function assert(condition, message) {
  if (!condition) throw new Error(message);
}

/* --------------------------------------------------------------- HTTP-клиент */
function setCookiesOf(res) {
  if (typeof res.headers.getSetCookie === "function") return res.headers.getSetCookie();
  const raw = res.headers.get("set-cookie");
  return raw ? [raw] : [];
}

async function request(pathname, options = {}) {
  const { method = "GET", body, cookie, origin = false } = options;
  const headers = {};
  if (cookie) headers.Cookie = cookie;
  if (origin) headers.Origin = baseUrl;
  let payload;
  if (body !== undefined) {
    headers["Content-Type"] = "application/json";
    payload = typeof body === "string" ? body : JSON.stringify(body);
  }
  const res = await fetch(baseUrl + pathname, {
    method,
    headers,
    body: payload,
    redirect: "manual",
    signal: AbortSignal.timeout(15_000),
  });
  const text = await res.text();
  let json = null;
  try {
    json = JSON.parse(text);
  } catch {
    json = null;
  }
  return { status: res.status, headers: res.headers, text, json, setCookies: setCookiesOf(res) };
}

function expectStatus(res, ...expected) {
  if (expected.includes(res.status)) return;
  const excerpt = res.text.slice(0, 240).replace(/\s+/g, " ");
  throw new Error(`ожидался статус ${expected.join("/")}, получен ${res.status}: ${excerpt}`);
}

function parseSetCookie(raw) {
  const [pair, ...attrs] = String(raw).split(";");
  const index = pair.indexOf("=");
  const name = pair.slice(0, index).trim();
  const value = pair.slice(index + 1).trim();
  const attributes = {};
  for (const attr of attrs) {
    const eq = attr.indexOf("=");
    const key = (eq === -1 ? attr : attr.slice(0, eq)).trim().toLowerCase();
    attributes[key] = eq === -1 ? "" : attr.slice(eq + 1).trim();
  }
  return { name, value, attributes, raw };
}

function findCookie(setCookies, name) {
  return setCookies.map(parseSetCookie).find((cookie) => cookie.name === name) || null;
}

function hasDirective(csp, directive) {
  return String(csp || "").toLowerCase().includes(directive.toLowerCase());
}

/* ----------------------------------------------------- запуск/остановка сервера */
function freePort() {
  return new Promise((resolve, reject) => {
    const probe = net.createServer();
    probe.unref();
    probe.once("error", reject);
    probe.listen(0, "127.0.0.1", () => {
      const { port } = probe.address();
      probe.close(() => resolve(port));
    });
  });
}

async function waitForServer() {
  const started = Date.now();
  while (Date.now() - started < START_TIMEOUT_MS) {
    assert(!server || server.exitCode === null, `сервер завершился с кодом ${server ? server.exitCode : "?"}`);
    try {
      await fetch(`${baseUrl}/api/health`, { signal: AbortSignal.timeout(1500) });
      return;
    } catch {
      await new Promise((resolve) => setTimeout(resolve, 250));
    }
  }
  throw new Error(`сервер не ответил за ${START_TIMEOUT_MS / 1000} с`);
}

async function stopServer() {
  if (!server || server.exitCode !== null) return;
  await new Promise((resolve) => {
    const timer = setTimeout(() => {
      try {
        server.kill("SIGKILL");
      } catch {
        /* уже завершён */
      }
      resolve();
    }, 5000);
    server.once("exit", () => {
      clearTimeout(timer);
      resolve();
    });
    try {
      server.kill("SIGTERM");
    } catch {
      clearTimeout(timer);
      resolve();
    }
  });
}

/* ------------------------------------------------------------- проверки */
const checks = [];
let adminChallengeId = null;
let adminDevCode = null;
let adminCookieHeader = "";
let cspManifest = null;

function cspHashTokens(text) {
  return [...String(text).matchAll(/sha256-[A-Za-z0-9+/=]+/g)].map((match) => match[0]);
}

function mainChecks() {
  /* ------------------------------------------------ публичные страницы */
  checks.push([
    "GET / → 200, HTML и nosniff",
    async () => {
      const res = await request("/");
      expectStatus(res, 200);
      assert(/text\/html/i.test(res.headers.get("content-type") || ""), "не text/html");
      assert(res.text.includes('id="root"'), "нет точки монтирования #root");
      assert(res.headers.get("x-content-type-options") === "nosniff", "нет X-Content-Type-Options: nosniff");
    },
  ]);

  checks.push([
    "CSP страницы: базовые директивы и хеши inline-скриптов",
    async () => {
      const res = await request("/");
      const csp = res.headers.get("content-security-policy") || "";
      assert(csp, "нет заголовка Content-Security-Policy");
      for (const directive of [
        "default-src 'self'",
        "base-uri 'self'",
        "object-src 'none'",
        "form-action 'self'",
        "script-src 'self'",
        "connect-src 'self'",
        "img-src 'self' data:",
        "font-src 'self' data:",
        "frame-ancestors 'self'",
      ]) {
        assert(hasDirective(csp, directive), `в CSP нет «${directive}»`);
      }
      assert(hasDirective(csp, "'unsafe-inline'"), "в CSP нет 'unsafe-inline' для стилей");
      if (cspManifest && cspManifest.scriptHashes.length) {
        const tokens = new Set(cspHashTokens(csp));
        const missing = cspManifest.scriptHashes.filter((hash) => !tokens.has(hash));
        assert(
          missing.length === 0,
          `в CSP нет ${missing.length} хешей из csp.json (первый: ${missing[0]}) — сервер не читает csp.json из DIST`
        );
      }
      return `${cspManifest ? cspManifest.scriptHashes.length : 0} хешей проверено`;
    },
  ]);

  checks.push([
    "GET /api/health → 200, без утечек",
    async () => {
      const res = await request("/api/health");
      expectStatus(res, 200);
      assert(res.headers.get("x-content-type-options") === "nosniff", "нет nosniff");
      assert(/no-store/i.test(res.headers.get("cache-control") || ""), "нет Cache-Control: no-store");
      const body = res.json;
      assert(body && body.ok === true, "ответ не {ok:true}");
      assert(body.name === "infotecs-academy", "name должен быть infotecs-academy");
      for (const key of Object.keys(body)) {
        assert(
          ["ok", "name", "version", "updatedAt"].includes(key),
          `лишнее поле «${key}» в /api/health`
        );
      }
      const leak = /(dist|node_modules|build-react|storage|\.data|[A-Za-z]:[\\/]|\/(home|Users|opt|srv|app)\/|AUTH_MASTER_KEY|process\.env)/i;
      assert(!leak.test(res.text), "в ответе /api/health есть пути/окружение");
    },
  ]);

  checks.push([
    "GET /api/content → 200 (публичный контент)",
    async () => {
      const res = await request("/api/content");
      expectStatus(res, 200);
      assert(res.json && typeof res.json === "object", "ответ не JSON-объект");
    },
  ]);

  /* --------------------------------- админ-API без сессии: только 401 */
  checks.push([
    "PUT /api/content без сессии → 401",
    async () => {
      const res = await request("/api/content", { method: "PUT", origin: true, body: { pages: [] } });
      expectStatus(res, 401);
      assert(res.json && res.json.ok === false, "ответ не {ok:false}");
    },
  ]);

  checks.push([
    "GET /api/backups без сессии → 401",
    async () => {
      const res = await request("/api/backups");
      expectStatus(res, 401);
    },
  ]);

  checks.push([
    "POST /api/restore без сессии → 401",
    async () => {
      const res = await request("/api/restore", {
        method: "POST",
        origin: true,
        body: { name: "content-00000000-000000.json" },
      });
      expectStatus(res, 401);
    },
  ]);

  /* ------------------------------------------------------- админка/страницы */
  checks.push([
    "GET /admin/ → 200, CSP frame-ancestors 'none', X-Robots-Tag",
    async () => {
      const res = await request("/admin/");
      expectStatus(res, 200);
      assert(res.text.includes("admin-root"), "нет точки монтирования админки");
      assert(res.headers.get("x-content-type-options") === "nosniff", "нет nosniff");
      const csp = res.headers.get("content-security-policy") || "";
      assert(hasDirective(csp, "frame-ancestors 'none'"), "CSP для /admin/ без frame-ancestors 'none'");
      assert(/noindex/i.test(res.headers.get("x-robots-tag") || ""), "нет X-Robots-Tag: noindex");
    },
  ]);

  checks.push([
    "GET /auth/login/ → 200 и X-Robots-Tag: noindex",
    async () => {
      const res = await request("/auth/login/");
      expectStatus(res, 200);
      assert(/noindex/i.test(res.headers.get("x-robots-tag") || ""), "нет X-Robots-Tag: noindex");
    },
  ]);

  /* --------------------------------------- статика: служебные пути закрыты */
  checks.push([
    "Служебные пути не отдаются статикой (/storage, /lib, /.env)",
    async () => {
      for (const pathname of ["/storage/auth/users.enc", "/lib/auth-api.mjs", "/.env"]) {
        const res = await request(pathname);
        assert(
          res.status === 403 || res.status === 404,
          `${pathname}: статус ${res.status}, ожидался 403/404`
        );
        assert(!res.text.includes("scrypt") && !res.text.includes("export "), `${pathname}: похоже на утечку содержимого`);
      }
    },
  ]);

  /* -------------------------------------------- полный вход админа с 2FA */
  checks.push([
    "POST /api/admin/login → челлендж приложения-аутентификатора",
    async () => {
      /* Bootstrap админа (scrypt) выполняется при старте сервера: первый запрос
         может прийти раньше и получить временный 503 ADMIN_NOT_CONFIGURED. */
      let res = null;
      for (let attempt = 0; attempt < 40; attempt += 1) {
        res = await request("/api/admin/login", {
          method: "POST",
          origin: true,
          body: { email: ADMIN_EMAIL, password: ADMIN_PASSWORD },
        });
        const notReady = res.status === 503 && res.json && res.json.code === "ADMIN_NOT_CONFIGURED";
        if (!notReady) break;
        await new Promise((resolve) => setTimeout(resolve, 500));
      }
      expectStatus(res, 200);
      const body = res.json || {};
      assert(body.ok === true, "ответ не {ok:true}");
      assert(body.pending === true, "нет pending:true");
      assert(typeof body.challengeId === "string" && body.challengeId.length >= 16, "нет challengeId");
      assert(body.mode === "enroll", "на свежем сервере ожидается режим enroll");
      assert(
        body.totp && /^[A-Z2-7]{20,}$/.test(String(body.totp.secretRaw || "")),
        "нет секрета приложения-аутентификатора"
      );
      adminChallengeId = body.challengeId;
      adminDevCode = totp.totp(body.totp.secretRaw, { now: Date.now() });
      assert(/no-store/i.test(res.headers.get("cache-control") || ""), "нет Cache-Control: no-store");
    },
  ]);

  checks.push([
    "POST /api/admin/login/verify → cookie academy_admin с флагами",
    async () => {
      assert(adminChallengeId && adminDevCode, "пропущено: не получен OTP-челлендж");
      const res = await request("/api/admin/login/verify", {
        method: "POST",
        origin: true,
        body: { challengeId: adminChallengeId, code: adminDevCode },
      });
      expectStatus(res, 200);
      const body = res.json || {};
      assert(body.ok === true, "ответ не {ok:true}");
      assert(body.admin && body.admin.email === ADMIN_EMAIL, "в ответе нет admin.email");
      const cookie = findCookie(res.setCookies, "academy_admin");
      assert(cookie, "нет Set-Cookie academy_admin");
      assert("httponly" in cookie.attributes, "cookie без HttpOnly");
      assert((cookie.attributes.samesite || "").toLowerCase() === "strict", "cookie без SameSite=Strict");
      assert(cookie.attributes.path === "/", "cookie без Path=/");
      const maxAge = Number(cookie.attributes["max-age"] || 0);
      assert(cookie.attributes.expires || maxAge > 0, "cookie без Max-Age/Expires");
      assert(!("secure" in cookie.attributes), "Secure-cookie на http (ожидается только при HTTPS/COOKIE_SECURE=1)");
      adminCookieHeader = `${cookie.name}=${cookie.value}`;
    },
  ]);

  checks.push([
    "GET /api/admin/me по cookie → 200",
    async () => {
      assert(adminCookieHeader, "пропущено: нет cookie админа");
      const res = await request("/api/admin/me", { cookie: adminCookieHeader });
      expectStatus(res, 200);
      const body = res.json || {};
      assert(body.ok === true && body.admin && body.admin.email === ADMIN_EMAIL, "ответ без admin.email");
    },
  ]);

  checks.push([
    "POST /api/admin/logout → 200, cookie очищается, /me → 401",
    async () => {
      assert(adminCookieHeader, "пропущено: нет cookie админа");
      const res = await request("/api/admin/logout", {
        method: "POST",
        origin: true,
        body: {},
        cookie: adminCookieHeader,
      });
      expectStatus(res, 200);
      assert(res.json && res.json.ok === true, "ответ не {ok:true}");
      const cleared = findCookie(res.setCookies, "academy_admin");
      assert(cleared, "logout не очищает cookie academy_admin");
      const maxAge = Number(cleared.attributes["max-age"] ?? 1);
      assert(maxAge === 0 || /1970|Thu, 01 Jan 1970/i.test(cleared.attributes.expires || ""), "cookie не очищена (Max-Age≠0)");

      const after = await request("/api/admin/me", { cookie: adminCookieHeader });
      expectStatus(after, 401);
    },
  ]);

  /* ------------------------------- регистрация: выдаётся OTP-челлендж */
  checks.push([
    "POST /api/auth/register/start → 201, секрет приложения-аутентификатора",
    async () => {
      const res = await request("/api/auth/register/start", {
        method: "POST",
        origin: true,
        body: {
          first_name: "Смоук",
          last_name: "Проверка",
          email: `smoke-user-${Date.now()}@example.org`,
          phone: "",
          organization: "ИнфоТеКС Академия",
          status: "student",
          password: "SmokeUser-12345",
          agree: true,
          news: false,
          program: "",
          program_role: "",
        },
      });
      expectStatus(res, 201);
      const body = res.json || {};
      assert(body.ok === true && body.pending === true, "ответ не {ok:true,pending:true}");
      assert(typeof body.challengeId === "string" && body.challengeId.length >= 16, "нет challengeId");
      assert(body.mode === "enroll" && body.method === "authenticator", "ожидался режим подключения приложения");
      assert(
        body.totp && /^[A-Z2-7]{20,}$/.test(String(body.totp.secretRaw || "")),
        "нет секрета приложения-аутентификатора"
      );
    },
  ]);
}

/* --------------------------------------------------------------- main */
async function main() {
  if (!fs.existsSync(path.join(DIST, "index.html"))) {
    throw new Error(`Сборка не найдена: ${DIST}\nСначала выполните: npm run build`);
  }
  if (fs.existsSync(path.join(DIST, "csp.json"))) {
    try {
      const manifest = JSON.parse(await fsp.readFile(path.join(DIST, "csp.json"), "utf8"));
      if (Array.isArray(manifest.scriptHashes)) cspManifest = manifest;
    } catch {
      cspManifest = null;
    }
  }

  await fsp.mkdir(TMP_ROOT, { recursive: true });
  const dirs = {
    auth: path.join(TMP_ROOT, "auth"),
    admin: path.join(TMP_ROOT, "admin"),
    backups: path.join(TMP_ROOT, "backups"),
    leads: path.join(TMP_ROOT, "leads"),
    portfolio: path.join(TMP_ROOT, "portfolio"),
    key: path.join(TMP_ROOT, "auth-master.key"),
  };
  await Promise.all(
    [dirs.auth, dirs.admin, dirs.backups, dirs.leads, dirs.portfolio].map((dir) =>
      fsp.mkdir(dir, { recursive: true })
    )
  );

  const port = await freePort();
  baseUrl = `http://127.0.0.1:${port}`;

  const env = {
    ...process.env,
    /* Smoke — локальная проверка: devCode нужен только здесь. */
    NODE_ENV: "development",
    PORT: String(port),
    HOST: "127.0.0.1",
    REACT_DIST: DIST,
    HTTPS: "0",
    COOKIE_SECURE: "0",
    TRUST_PROXY: "0",
    ADMIN_EMAIL,
    ADMIN_PASSWORD,
    /* Ключ и все данные — только во временном каталоге. */
    AUTH_MASTER_KEY: `hex:${crypto.randomBytes(32).toString("hex")}`,
    AUTH_KEY_FILE: dirs.key,
    AUTH_DATA_DIR: dirs.auth,
    ADMIN_DATA_DIR: dirs.admin,
    BACKUP_DIR: dirs.backups,
    LEADS_DATA_DIR: dirs.leads,
    PORTFOLIO_DATA_DIR: dirs.portfolio,
    PORTFOLIO_SIGNING_KEY_FILE: path.join(dirs.portfolio, "signing-key.pem"),
    PORTFOLIO_STORE_KEY_FILE: path.join(dirs.portfolio, "store.key"),
  };

  log("");
  log("Smoke-проверка сборки");
  log(`  Сборка:  ${DIST}`);
  log(`  Сервер:  ${SERVER_ENTRY}`);
  log(`  Порт:    ${port} (временный)`);
  log("");

  server = spawn(process.execPath, [SERVER_ENTRY], {
    cwd: APP_ROOT,
    env,
    stdio: ["ignore", "pipe", "pipe"],
    windowsHide: true,
  });
  const appendLog = (chunk) => {
    serverLog += chunk.toString("utf8");
    if (serverLog.length > 40_000) serverLog = serverLog.slice(-20_000);
  };
  server.stdout.on("data", appendLog);
  server.stderr.on("data", appendLog);

  try {
    await waitForServer();
  } catch (error) {
    throw new Error(`${error.message}\n\nЛог сервера:\n${serverLog.slice(-4000)}`);
  }

  mainChecks();
  for (const [name, fn] of checks) {
    await check(name, fn);
  }
}

let exitCode = 0;
try {
  await main();
} catch (error) {
  failures += 1;
  console.error("\n✗ Smoke не выполнен: " + (error && error.message ? error.message : error));
} finally {
  await stopServer();
  try {
    await fsp.rm(TMP_ROOT, { recursive: true, force: true, maxRetries: 3 });
  } catch {
    /* Временный каталог может остаться, если файл ещё занят — не критично. */
  }
}

if (failures > 0) {
  console.error(`\nSmoke провален: ${failures} из ${results.length} проверок не прошли.`);
  if (serverLog && !process.env.SMOKE_QUIET) {
    console.error("\nПоследние строки лога сервера:");
    console.error(serverLog.split("\n").slice(-40).join("\n"));
  }
  exitCode = 1;
} else {
  console.log(`\n✓ Smoke пройден: ${results.length} проверок.`);
}

process.exit(exitCode);
