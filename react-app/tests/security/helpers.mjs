/* ============================================================================
   Общие помощники тестов безопасности бэкенда.

   Тесты поднимают НАСТОЯЩИЙ сервер дочерним процессом на свободном порту,
   с временными каталогами данных и собственной минимальной сборкой (REACT_DIST).
   Старый сервер на 127.0.0.1:8080 не затрагивается.
   ========================================================================== */

import { spawn } from "node:child_process";
import fsp from "node:fs/promises";
import http from "node:http";
import net from "node:net";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";
import * as totp from "../../lib/totp.mjs";

const HERE = path.dirname(fileURLToPath(import.meta.url));
const REACT_APP = path.resolve(HERE, "..", "..");
const SERVER = path.join(REACT_APP, "server.mjs");

export const TEST_MASTER_KEY = "hex:" + "5a".repeat(32);
export const ADMIN_EMAIL = "admin@example.org";
export const ADMIN_PASSWORD = "ChangeMe-12345";
export const CSP_HASH = "sha256-" + "A".repeat(43);

/** Свободный локальный порт. */
export function getFreePort() {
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

async function write(file, content) {
  await fsp.mkdir(path.dirname(file), { recursive: true });
  await fsp.writeFile(file, content, "utf8");
}

/** Минимальная сборка: страницы + контент + csp.json + служебные файлы для deny-тестов. */
export async function createDist(root, { cspHashes = [CSP_HASH] } = {}) {
  const dist = path.join(root, "dist");
  await write(
    path.join(dist, "index.html"),
    '<!doctype html><html><head><meta charset="utf-8"><title>Академия</title>' +
      "<script>window.__BOOT__=1</script></head><body><div id=\"root\"></div></body></html>"
  );
  await write(path.join(dist, "admin", "index.html"), "<!doctype html><html><body>admin</body></html>");
  await write(path.join(dist, "auth", "index.html"), "<!doctype html><html><body>auth</body></html>");
  await write(path.join(dist, "404.html"), "<!doctype html><html><body>404</body></html>");
  await write(path.join(dist, "cms-shell.html"), "<!doctype html><html><body>shell</body></html>");
  await write(
    path.join(dist, "content.json"),
    JSON.stringify({ version: 2, updatedAt: "2026-01-01T00:00:00.000Z", pages: [] })
  );
  await write(path.join(dist, "csp.json"), JSON.stringify({ scriptHashes: cspHashes }));
  await write(path.join(dist, "app.js"), "console.log('app');");
  await write(path.join(dist, "app.js.map"), "{}");
  await write(path.join(dist, ".env"), "SECRET=1");
  await write(path.join(dist, "users.enc"), "ciphertext");
  await write(path.join(dist, "lib", "secret.mjs"), "export const secret = 1;");
  await write(path.join(dist, "storage", "users.enc"), "ciphertext");
  return dist;
}

/**
 * Поднимает сервер дочерним процессом.
 * @param {object} [options]
 * @param {Record<string,string>} [options.env] переопределения окружения
 * @param {string[]} [options.cspHashes]
 * @returns {Promise<{child:import("node:child_process").ChildProcess, base:string, port:number,
 *   root:string, dist:string, output:()=>string, stop:()=>Promise<void>}>}
 */
export async function startServer(options = {}) {
  const root = await fsp.mkdtemp(path.join(os.tmpdir(), "ita-security-"));
  const dist = await createDist(root, { cspHashes: options.cspHashes });
  const port = await getFreePort();

  const env = {
    ...process.env,
    PORT: String(port),
    HOST: "127.0.0.1",
    NODE_ENV: "development",
    COOKIE_SECURE: "0",
    HTTPS: "",
    TRUST_PROXY: "",
    PUBLIC_HOSTS: "",
    AUTH_MASTER_KEY: TEST_MASTER_KEY,
    AUTH_KEY_FILE: path.join(root, "auth-master.key"),
    AUTH_DATA_DIR: path.join(root, "storage", "auth"),
    ADMIN_DATA_DIR: path.join(root, "storage", "admin"),
    BACKUP_DIR: path.join(root, "data", "backups"),
    LEADS_DATA_DIR: path.join(root, "data", "leads"),
    CONTENT_SOURCE_FILE: path.join(root, "content-source.json"),
    REACT_DIST: dist,
    ADMIN_EMAIL,
    ADMIN_PASSWORD,
    PORTFOLIO_SIGNING_KEY_FILE: path.join(root, "portfolio-signing-key.pem"),
    PORTFOLIO_STORE_KEY_FILE: path.join(root, "portfolio-store.key"),
    PORTFOLIO_DATA_DIR: path.join(root, "storage", "portfolio"),
    ...(options.env || {}),
  };

  const child = spawn(process.execPath, [SERVER], {
    cwd: REACT_APP,
    env,
    stdio: ["ignore", "pipe", "pipe"],
  });

  let output = "";
  child.stdout?.on("data", (chunk) => {
    output += chunk.toString();
  });
  child.stderr?.on("data", (chunk) => {
    output += chunk.toString();
  });

  const base = `http://127.0.0.1:${port}`;
  const deadline = Date.now() + 25_000;

  /* Ждём финальную строку старта: после неё bootstrap админа уже выполнен. */
  while (!output.includes("Ctrl+C") && !output.includes("Сервер остановлен.")) {
    if (child.exitCode !== null) {
      throw new Error("Сервер завершился до старта:\n" + output);
    }
    if (Date.now() > deadline) {
      child.kill("SIGKILL");
      throw new Error("Сервер не стартовал за 25 с:\n" + output);
    }
    await new Promise((resolve) => setTimeout(resolve, 50));
  }

  const health = await fetch(base + "/api/health");
  if (!health.ok) {
    child.kill("SIGKILL");
    throw new Error("Сервер стартовал, но /api/health недоступен: " + health.status + "\n" + output);
  }
  await health.arrayBuffer();

  async function stop() {
    if (child.exitCode === null) {
      child.kill("SIGTERM");
      await new Promise((resolve) => {
        const timer = setTimeout(() => {
          child.kill("SIGKILL");
          resolve();
        }, 4000);
        child.once("exit", () => {
          clearTimeout(timer);
          resolve();
        });
      });
    }
    await fsp.rm(root, { recursive: true, force: true }).catch(() => {});
  }

  return { child, base, port, root, dist, output: () => output, stop };
}

/**
 * HTTP-запрос через fetch: JSON-ответ разбирается, Set-Cookie собирается.
 * Для mutating-запросов по умолчанию подставляется same-origin Origin.
 */
export async function api(base, pathname, options = {}) {
  const method = String(options.method || "GET").toUpperCase();
  const headers = { ...(options.headers || {}) };

  if (method !== "GET" && method !== "HEAD") {
    if (!Object.keys(headers).some((name) => name.toLowerCase() === "origin")) {
      headers.Origin = base;
    }
    if (options.body !== undefined && !Object.keys(headers).some((name) => name.toLowerCase() === "content-type")) {
      headers["Content-Type"] = "application/json";
    }
  }
  if (options.cookie) headers.Cookie = options.cookie;

  const body =
    options.body === undefined
      ? undefined
      : typeof options.body === "string"
        ? options.body
        : JSON.stringify(options.body);

  const response = await fetch(base + pathname, { method, headers, body, redirect: "manual" });
  const text = await response.text();
  let data = null;
  try {
    data = text ? JSON.parse(text) : null;
  } catch {
    data = null;
  }

  const setCookie =
    typeof response.headers.getSetCookie === "function"
      ? response.headers.getSetCookie()
      : [response.headers.get("set-cookie")].filter(Boolean);

  return {
    status: response.status,
    headers: response.headers,
    setCookie,
    header: (name) => response.headers.get(name),
    text,
    data,
  };
}

/** Запрос с «сырым» путём (fetch нормализует /../ и %2e%2e). */
export function rawRequest(base, rawPath, options = {}) {
  const target = new URL(base);
  return new Promise((resolve, reject) => {
    const body = options.body === undefined ? null : Buffer.from(String(options.body), "utf8");
    const headers = { ...(options.headers || {}) };
    if (body) headers["Content-Length"] = String(body.length);

    const request = http.request(
      {
        host: target.hostname,
        port: target.port,
        method: options.method || "GET",
        path: rawPath,
        headers,
      },
      (response) => {
        const chunks = [];
        response.on("data", (chunk) => chunks.push(chunk));
        response.on("end", () =>
          resolve({
            status: response.statusCode,
            headers: response.headers,
            body: Buffer.concat(chunks).toString("utf8"),
          })
        );
      }
    );
    request.on("error", reject);
    if (body) request.write(body);
    request.end();
  });
}

/** Достаёт cookie сессии из Set-Cookie для повторных запросов. */
export function cookieFrom(setCookie, name) {
  for (const line of setCookie || []) {
    const first = String(line).split(";")[0];
    const index = first.indexOf("=");
    if (index === -1) continue;
    if (first.slice(0, index).trim() === name) return first.trim();
  }
  return "";
}

/**
 * Полный вход в админку: пароль → код приложения.
 * На свежем сервере второй фактор ещё не подключён, поэтому сервер отвечает
 * режимом enroll с секретом — тест сразу подтверждает первый код.
 * @returns {{start: object, verify: object|null, code: string, cookie: string}}
 */
export async function adminLogin(base, { email = ADMIN_EMAIL, password = ADMIN_PASSWORD } = {}) {
  const start = await api(base, "/api/admin/login", {
    method: "POST",
    body: { email, password },
  });
  if (start.status !== 200 || !start.data || !start.data.challengeId) {
    return { start, verify: null, code: "", cookie: "" };
  }

  let code = "";
  if (start.data.mode === "enroll" && start.data.totp && start.data.totp.secretRaw) {
    code = totp.totp(start.data.totp.secretRaw, { now: Date.now() });
  }

  const verify = code
    ? await api(base, "/api/admin/login/verify", {
        method: "POST",
        body: { challengeId: start.data.challengeId, code },
      })
    : null;

  return {
    start,
    verify,
    code,
    cookie: verify ? cookieFrom(verify.setCookie, "academy_admin") : "",
  };
}

/**
 * Возвращает функцию повторного входа администратора в рамках одного сервера:
 * первый вход подключает приложение (enroll), последующие используют резервные
 * коды из первого входа, чтобы не зависеть от 30-секундного шага TOTP.
 */
export function createAdminAuthenticator(base) {
  let secret = "";
  let recoveryCodes = [];
  let recoveryIndex = 0;

  return async function loginAdmin({ email = ADMIN_EMAIL, password = ADMIN_PASSWORD } = {}) {
    if (!secret) {
      const start = await api(base, "/api/admin/login", {
        method: "POST",
        body: { email, password },
      });
      if (start.data && start.data.mode === "enroll" && start.data.totp) {
        secret = start.data.totp.secretRaw;
        const code = totp.totp(secret, { now: Date.now() });
        const verify = await api(base, "/api/admin/login/verify", {
          method: "POST",
          body: { challengeId: start.data.challengeId, code },
        });
        recoveryCodes = (verify.data && verify.data.recoveryCodes) || [];
        return cookieFrom(verify.setCookie, "academy_admin");
      }
      throw new Error("Ожидался первый вход администратора (enroll): " + start.text);
    }

    const start = await api(base, "/api/admin/login", {
      method: "POST",
      body: { email, password },
    });
    if (start.status !== 200 || !start.data || !start.data.challengeId) {
      throw new Error("Не удалось начать вход администратора: " + start.text);
    }
    const code = recoveryCodes[recoveryIndex++];
    if (!code) throw new Error("Закончились резервные коды для повторного входа в тесте");
    const verify = await api(base, "/api/admin/login/verify", {
      method: "POST",
      body: { challengeId: start.data.challengeId, code },
    });
    return cookieFrom(verify.setCookie, "academy_admin");
  };
}
