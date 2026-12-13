import test, { after } from "node:test";
import assert from "node:assert/strict";
import fsp from "node:fs/promises";
import path from "node:path";

import { CSP_HASH, api, cookieFrom, rawRequest, startServer } from "./helpers.mjs";

const server = await startServer();

after(async () => {
  await server.stop();
});

test("GET /: CSP из csp.json и базовые заголовки безопасности", async () => {
  const page = await api(server.base, "/");

  assert.equal(page.status, 200);
  assert.match(page.header("content-type"), /text\/html/);
  assert.equal(page.header("x-content-type-options"), "nosniff");
  assert.equal(page.header("referrer-policy"), "strict-origin-when-cross-origin");
  assert.equal(page.header("x-frame-options"), "SAMEORIGIN");
  assert.equal(page.header("cross-origin-opener-policy"), "same-origin");
  assert.ok(page.header("permissions-policy"));
  assert.equal(page.header("cache-control"), "no-store");

  const csp = page.header("content-security-policy") || "";
  assert.match(csp, /default-src 'self'/);
  assert.match(csp, /object-src 'none'/);
  assert.match(csp, /base-uri 'self'/);
  assert.match(csp, /frame-ancestors 'self'/);
  assert.match(csp, /form-action 'self'/);
  assert.match(csp, /img-src 'self' data:/);
  assert.match(csp, /style-src 'self' 'unsafe-inline'/);
  assert.match(csp, /script-src 'self' 'sha256-/);
  assert.ok(csp.includes(`'${CSP_HASH}'`), "в script-src должен быть хеш из csp.json");
  assert.match(csp, /connect-src 'self'/);

  /* Без HTTPS HSTS не отправляем. */
  assert.equal(page.header("strict-transport-security"), null);
});

test("/admin/ и /auth/: noindex и frame-ancestors 'none', страница открывается", async () => {
  for (const pathname of ["/admin/", "/auth/"]) {
    const page = await api(server.base, pathname);
    assert.equal(page.status, 200, `${pathname} должен открываться без сессии`);

    const csp = page.header("content-security-policy") || "";
    assert.match(csp, /frame-ancestors 'none'/, `${pathname}: frame-ancestors 'none'`);
    assert.match(page.header("x-robots-tag") || "", /noindex/, `${pathname}: X-Robots-Tag noindex`);

    /* Но API под этими разделами без сессии недоступны. */
    const adminApi = await api(server.base, "/api/admin/me");
    assert.equal(adminApi.status, 401);
  }
});

test("API-ответы: no-store, nosniff, без HSTS", async () => {
  const health = await api(server.base, "/api/health");
  assert.equal(health.status, 200);
  assert.equal(health.header("cache-control"), "no-store");
  assert.equal(health.header("x-content-type-options"), "nosniff");
  assert.equal(health.header("strict-transport-security"), null);
});

test("редиректы на /admin сохраняют заголовки безопасности", async () => {
  for (const pathname of ["/admin", "/admin.html"]) {
    const result = await rawRequest(server.base, pathname);
    assert.equal(result.status, 301, `${pathname} должен редиректить`);
    assert.equal(result.headers.location, "/admin/");
    assert.equal(result.headers["x-content-type-options"], "nosniff");
    assert.match(result.headers["x-robots-tag"] || "", /noindex/);
  }
});

test("/api/health: строго минимальный ответ без путей и env", async () => {
  const health = await api(server.base, "/api/health");
  const body = health.data;

  assert.equal(body.ok, true);
  assert.equal(body.name, "infotecs-academy");
  assert.ok(body.version);
  assert.deepEqual(Object.keys(body).sort(), ["name", "ok", "updatedAt", "version"]);

  const serialized = health.text;
  for (const forbidden of ["dist", "node", "storage", "react-app", "PORT", "AUTH_", server.root, server.dist]) {
    assert.ok(!serialized.includes(forbidden), `health не должен содержать "${forbidden}"`);
  }
});

test("path traversal, NTFS ADS и служебные файлы статикой не отдаются", async () => {
  const attempts = [
    "/../etc/passwd",
    "/%2e%2e/%2e%2e/etc/passwd",
    "/..%2f..%2fetc%2fpasswd",
    "/index.html::$DATA",
    "/.env",
    "/app.js.map",
    "/users.enc",
    "/storage/users.enc",
    "/lib/secret.mjs",
    "/node_modules/secret.js",
  ];

  for (const attempt of attempts) {
    const result = await rawRequest(server.base, attempt);
    assert.ok(
      result.status === 403 || result.status === 404,
      `${attempt}: ожидался 403/404, получен ${result.status}`
    );
    assert.ok(!result.body.includes("ciphertext"), `${attempt}: содержимое .enc не отдано`);
    assert.ok(!result.body.includes("export const secret"), `${attempt}: содержимое lib/ не отдано`);
    assert.ok(!result.body.includes("SECRET=1"), `${attempt}: содержимое .env не отдано`);
    assert.ok(!result.body.includes(server.root), `${attempt}: путь сервера не утёк`);
  }

  /* Обычная статика при этом работает. */
  const app = await api(server.base, "/app.js");
  assert.equal(app.status, 200);
  assert.match(app.header("content-type"), /javascript/);
  assert.equal(app.header("x-content-type-options"), "nosniff");
});

test("404 не раскрывает путь установки", async () => {
  const missing = await api(server.base, "/no-such-page-here");
  assert.equal(missing.status, 404);
  assert.ok(!missing.text.includes(server.root));
  assert.ok(!missing.text.includes(server.dist));
});

test("неизвестный API отвечает JSON-ошибкой с заголовками", async () => {
  const unknown = await api(server.base, "/api/no-such-endpoint");
  assert.equal(unknown.status, 404);
  assert.equal(unknown.data.ok, false);
  assert.equal(unknown.header("cache-control"), "no-store");
  assert.equal(unknown.header("x-content-type-options"), "nosniff");
  assert.ok(!unknown.text.includes(server.root));
});

test("HTTPS=1: HSTS на страницах и Secure у админ-cookie", async () => {
  const secureServer = await startServer({ env: { HTTPS: "1", COOKIE_SECURE: "" } });
  try {
    const page = await api(secureServer.base, "/");
    assert.equal(
      page.header("strict-transport-security"),
      "max-age=31536000; includeSubDomains"
    );

    const login = await api(secureServer.base, "/api/admin/login", {
      method: "POST",
      body: { email: "admin@example.org", password: "ChangeMe-12345" },
    });
    assert.equal(login.status, 200, login.text);
    assert.match(login.data.devCode, /^\d{6}$/);

    const verify = await api(secureServer.base, "/api/admin/login/verify", {
      method: "POST",
      body: { challengeId: login.data.challengeId, code: login.data.devCode },
    });
    assert.equal(verify.status, 200, verify.text);

    const cookie = verify.setCookie.join("; ");
    assert.match(cookie, /academy_admin=/);
    assert.match(cookie, /Secure/i);
    assert.ok(cookieFrom(verify.setCookie, "academy_admin"));
  } finally {
    await secureServer.stop();
  }
});

test("production: generic-500 без сообщения, стека и путей", async () => {
  const prod = await startServer({ env: { NODE_ENV: "production", COOKIE_SECURE: "1" } });
  try {
    /* Портим контент уже после старта сервера. */
    await fsp.writeFile(path.join(prod.dist, "content.json"), "not-json{{{", "utf8");

    const response = await api(prod.base, "/api/content");
    assert.equal(response.status, 500);
    assert.equal(response.data.ok, false);
    assert.equal(response.data.error, "Внутренняя ошибка сервера.");
    assert.equal(response.data.code, "INTERNAL_ERROR");

    const text = response.text;
    assert.ok(!text.includes("content.json"));
    assert.ok(!text.includes(prod.root));
    assert.ok(!/SyntaxError|Unexpected|stack|at\s/i.test(text), "ответ не должен содержать стек/детали парсинга");
    assert.equal(response.header("x-content-type-options"), "nosniff");
    assert.equal(response.header("cache-control"), "no-store");
  } finally {
    await prod.stop();
  }
});
