import test, { after } from "node:test";
import assert from "node:assert/strict";

import { api, rawRequest, startServer } from "./helpers.mjs";

const server = await startServer();

after(async () => {
  await server.stop();
});

const contentBody = { version: 2, pages: [] };

test("PUT /api/content, GET /api/backups, POST /api/restore без сессии → 401", async () => {
  const put = await api(server.base, "/api/content", { method: "PUT", body: contentBody });
  assert.equal(put.status, 401);
  assert.equal(put.data.ok, false);
  assert.equal(put.data.code, "UNAUTHORIZED");

  const backups = await api(server.base, "/api/backups");
  assert.equal(backups.status, 401);
  assert.equal(backups.data.code, "UNAUTHORIZED");

  const restore = await api(server.base, "/api/restore", {
    method: "POST",
    body: { name: "content-20260101-000000.json" },
  });
  assert.equal(restore.status, 401);
  assert.equal(restore.data.code, "UNAUTHORIZED");

  /* Невалидная/чужая cookie тоже не даёт доступа. */
  const withBadCookie = await api(server.base, "/api/backups", {
    cookie: "academy_admin=made-up-token",
  });
  assert.equal(withBadCookie.status, 401);
});

test("CSRF: Origin: null, чужой Origin и отсутствие Origin → 403 BAD_ORIGIN", async () => {
  const nullOrigin = await api(server.base, "/api/content", {
    method: "PUT",
    headers: { Origin: "null" },
    body: contentBody,
  });
  assert.equal(nullOrigin.status, 403);
  assert.equal(nullOrigin.data.code, "BAD_ORIGIN");

  const foreign = await api(server.base, "/api/content", {
    method: "PUT",
    headers: { Origin: "http://evil.example" },
    body: contentBody,
  });
  assert.equal(foreign.status, 403);
  assert.equal(foreign.data.code, "BAD_ORIGIN");

  /* Браузерных заголовков нет вовсе (curl без Origin) — тоже отказ. */
  const noOrigin = await rawRequest(server.base, "/api/content", {
    method: "PUT",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(contentBody),
  });
  assert.equal(noOrigin.status, 403);
  assert.match(noOrigin.body, /BAD_ORIGIN/);

  /* GET-запросы Origin не требуют. */
  const content = await api(server.base, "/api/content");
  assert.equal(content.status, 200);
});

test("CSRF покрывает constructor, portfolio и auth: чужой Origin → 403", async () => {
  const foreign = { Origin: "http://evil.example" };

  const constructor = await api(server.base, "/api/constructor/leads", {
    method: "POST",
    headers: foreign,
    body: { name: "Тест" },
  });
  assert.equal(constructor.status, 403);
  assert.equal(constructor.data.code, "BAD_ORIGIN");

  const portfolio = await api(server.base, "/api/portfolio/certificate", {
    method: "POST",
    headers: foreign,
    body: {},
  });
  assert.equal(portfolio.status, 403);
  assert.equal(portfolio.data.code, "BAD_ORIGIN");

  const auth = await api(server.base, "/api/auth/login", {
    method: "POST",
    headers: foreign,
    body: { email: "user@example.org", password: "whatever-12345" },
  });
  assert.equal(auth.status, 403);
  assert.equal(auth.data.code, "BAD_ORIGIN");
});

test("Sec-Fetch-Site: same-origin без Origin проходит CSRF-проверку", async () => {
  const response = await api(server.base, "/api/content", {
    method: "PUT",
    headers: { Origin: "", "Sec-Fetch-Site": "same-origin" },
    body: contentBody,
  });
  /* Проверка источника пройдена, дальше — отказ по отсутствию сессии. */
  assert.equal(response.status, 401);
  assert.equal(response.data.code, "UNAUTHORIZED");
});

test("чужой Sec-Fetch-Site не обходит проверку", async () => {
  const response = await api(server.base, "/api/content", {
    method: "PUT",
    headers: { Origin: "http://evil.example", "Sec-Fetch-Site": "cross-site" },
    body: contentBody,
  });
  assert.equal(response.status, 403);
});

test("PUT /api/content с чужим Origin отклоняется даже при валидной сессии", async () => {
  const login = await api(server.base, "/api/admin/login", {
    method: "POST",
    body: { email: "admin@example.org", password: "ChangeMe-12345" },
  });
  assert.equal(login.status, 200, login.text);

  const verify = await api(server.base, "/api/admin/login/verify", {
    method: "POST",
    body: { challengeId: login.data.challengeId, code: login.data.devCode },
  });
  assert.equal(verify.status, 200, verify.text);
  const cookie = (verify.setCookie[0] || "").split(";")[0];

  const foreign = await api(server.base, "/api/content", {
    method: "PUT",
    cookie,
    headers: { Origin: "http://evil.example" },
    body: contentBody,
  });
  assert.equal(foreign.status, 403);
  assert.equal(foreign.data.code, "BAD_ORIGIN");
});
