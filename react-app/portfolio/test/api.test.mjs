import test, { after } from "node:test";
import assert from "node:assert/strict";
import http from "node:http";

import "./helpers.mjs";
import { createUser, completeLabs, cleanup, TEST_ADMIN_TOKEN } from "./helpers.mjs";

const { handlePortfolioApi } = await import("../api.mjs");
const { createSession } = await import("../../lib/auth-session.mjs");
const { LABS } = await import("../catalog.mjs");

function sendJson(res, status, data, headers) {
  const body = Buffer.from(JSON.stringify(data));
  res.writeHead(status, {
    "Content-Type": "application/json; charset=utf-8",
    "Content-Length": body.length,
    "Cache-Control": "no-store",
    ...headers,
  });
  res.end(body);
}

const server = http.createServer(async (req, res) => {
  const url = new URL(req.url, "http://localhost");
  if (url.pathname.startsWith("/api/portfolio/")) {
    await handlePortfolioApi(req, res, url, sendJson);
    return;
  }
  sendJson(res, 404, { ok: false, error: "Нет такого маршрута" });
});

await new Promise((resolve) => server.listen(0, "127.0.0.1", resolve));
const base = `http://127.0.0.1:${server.address().port}`;

after(async () => {
  await new Promise((resolve) => server.close(resolve));
  await cleanup();
});

async function api(path, options = {}) {
  /* Мутирующие ручки требуют строгий same-origin: Origin должен совпадать
     с хостом запроса (или приходить Sec-Fetch-Site: same-origin). */
  const method = String(options.method || "GET").toUpperCase();
  const headers = { ...(options.headers || {}) };
  if (method !== "GET" && method !== "HEAD") headers.Origin = base;

  const response = await fetch(base + path, { ...options, headers });
  const text = await response.text();
  let data;
  try {
    data = JSON.parse(text);
  } catch {
    data = text;
  }
  return { status: response.status, data, headers: response.headers };
}

function cookieFor(userId) {
  const session = createSession(userId, false);
  return `academy_session=${encodeURIComponent(session.token)}`;
}

const userA = await createUser({ firstName: "Анна", lastName: "Публикова" });

test("GET /api/portfolio/me без сессии отвечает 401", async () => {
  const result = await api("/api/portfolio/me");
  assert.equal(result.status, 401);
  assert.equal(result.data.code, "UNAUTHENTICATED");
});

test("GET /api/portfolio/me с сессией отдаёт только свои данные", async () => {
  const result = await api("/api/portfolio/me", { headers: { Cookie: cookieFor(userA.id) } });

  assert.equal(result.status, 200);
  assert.equal(result.data.labs.length, LABS.length);
  assert.equal(result.data.progress.passed, 0);
  assert.equal(result.data.certificate, null);

  const serialized = JSON.stringify(result.data);
  assert.ok(!serialized.includes(userA.email));
  assert.ok(!/\"password\"/.test(serialized));
});

test("каталог практикума публичен, но без правильных ответов", async () => {
  const result = await api("/api/portfolio/program");
  assert.equal(result.status, 200);
  assert.equal(result.data.labs.length, LABS.length);

  const serialized = JSON.stringify(result.data);
  assert.ok(!serialized.includes('"answer"'));
  assert.ok(!serialized.includes("explanation"));
});

test("публичный ключ отдаётся, приватный — никогда", async () => {
  const result = await api("/api/portfolio/public-key");
  assert.equal(result.status, 200);
  assert.equal(result.data.key.algorithm, "Ed25519");
  assert.match(result.data.key.publicKeyPem, /BEGIN PUBLIC KEY/);

  const serialized = JSON.stringify(result.data);
  assert.ok(!serialized.includes("PRIVATE KEY"));
  assert.equal(result.data.key.privateKey, undefined);
});

test("отправка ответов требует сессии и JSON", async () => {
  const path = `/api/portfolio/labs/${LABS[0].id}/submit`;

  const anonymous = await api(path, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ answers: [0, 0, 0] }),
  });
  assert.equal(anonymous.status, 401);

  const wrongType = await api(path, {
    method: "POST",
    headers: { "Content-Type": "text/plain", Cookie: cookieFor(userA.id) },
    body: JSON.stringify({ answers: [0, 0, 0] }),
  });
  assert.equal(wrongType.status, 415);

  const tooLarge = await api(path, {
    method: "POST",
    headers: { "Content-Type": "application/json", Cookie: cookieFor(userA.id) },
    body: "x".repeat(20000),
  });
  assert.equal(tooLarge.status, 413);
});

test("сервер проверяет ответы и пишет реальный прогресс", async () => {
  const lab = LABS[0];
  const answers = lab.questions.map((question) => question.answer);

  const result = await api(`/api/portfolio/labs/${lab.id}/submit`, {
    method: "POST",
    headers: { "Content-Type": "application/json", Cookie: cookieFor(userA.id) },
    body: JSON.stringify({ answers }),
  });

  assert.equal(result.status, 200);
  assert.equal(result.data.passed, true);
  assert.equal(result.data.details.length, lab.questions.length);

  const summary = await api("/api/portfolio/me", { headers: { Cookie: cookieFor(userA.id) } });
  assert.equal(summary.data.progress.passed, 1);
});

test("до завершения программы выдача отклоняется (409)", async () => {
  const result = await api("/api/portfolio/certificate", {
    method: "POST",
    headers: { Cookie: cookieFor(userA.id) },
  });

  assert.equal(result.status, 409);
  assert.equal(result.data.code, "NOT_ELIGIBLE");
  assert.ok(result.data.details.progress.required > 0);
});

test("после всех работ сертификат выдаётся и доступен публично", async () => {
  await completeLabs(userA.id);

  const issued = await api("/api/portfolio/certificate", {
    method: "POST",
    headers: { Cookie: cookieFor(userA.id) },
  });

  assert.equal(issued.status, 201);
  assert.equal(issued.data.verification.valid, true);
  assert.equal(issued.data.created, true);

  userA.publicId = issued.data.certificate.publicId;
  userA.number = issued.data.certificate.number;

  const repeated = await api("/api/portfolio/certificate", {
    method: "POST",
    headers: { Cookie: cookieFor(userA.id) },
  });
  assert.equal(repeated.status, 200);
  assert.equal(repeated.data.certificate.publicId, userA.publicId);

  const published = await api(`/api/portfolio/certificates/${userA.publicId}`);
  assert.equal(published.status, 200);
  assert.equal(published.data.verification.valid, true);
  assert.equal(published.data.certificate.graduate.fullName, "Анна Публикова");
  assert.equal(published.headers.get("cache-control"), "no-store");

  const serialized = JSON.stringify(published.data);
  assert.ok(!serialized.includes(userA.email));
  assert.ok(!serialized.includes(userA.id));
});

test("публичная ручка не находит чужой/несуществующий документ", async () => {
  const missing = await api(`/api/portfolio/certificates/${"q".repeat(43)}`);
  assert.equal(missing.status, 404);
  assert.equal(missing.data.code, "CERTIFICATE_NOT_FOUND");

  const malformed = await api("/api/portfolio/certificates/not-a-valid-id");
  assert.equal(malformed.status, 400);
  assert.equal(malformed.data.code, "PUBLIC_ID_INVALID");
});

test("IDOR: чужой id в запросе не даёт доступа к личным данным", async () => {
  const stranger = await createUser();

  const attempt = await api(`/api/portfolio/me?userId=${encodeURIComponent(userA.id)}`, {
    headers: { Cookie: cookieFor(stranger.id) },
  });

  assert.equal(attempt.status, 200);
  assert.equal(attempt.data.certificate, null);
  assert.equal(attempt.data.progress.passed, 0);

  const serialized = JSON.stringify(attempt.data);
  assert.ok(!serialized.includes(userA.number));
  assert.ok(!serialized.includes(userA.publicId));
});

test("отзыв защищён серверным токеном и меняет публичный статус", async () => {
  const path = `/api/portfolio/certificates/${userA.publicId}/revoke`;

  const forbidden = await api(path, {
    method: "POST",
    headers: { Authorization: "Bearer wrong-token", "Content-Type": "application/json" },
    body: JSON.stringify({ reason: "попытка" }),
  });
  assert.equal(forbidden.status, 403);

  const revoked = await api(path, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${TEST_ADMIN_TOKEN}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({ reason: "ошибка в данных выпускника" }),
  });
  assert.equal(revoked.status, 200);
  assert.equal(revoked.data.verification.status, "revoked");

  const published = await api(`/api/portfolio/certificates/${userA.publicId}`);
  assert.equal(published.data.verification.valid, false);
  assert.equal(published.data.verification.status, "revoked");
});

test("неизвестный маршрут и неподходящий метод", async () => {
  const unknown = await api("/api/portfolio/nope");
  assert.equal(unknown.status, 404);

  const method = await api("/api/portfolio/certificate");
  assert.equal(method.status, 405);
  assert.equal(method.headers.get("allow"), "POST");
});
