import test, { after } from "node:test";
import assert from "node:assert/strict";

import { ADMIN_EMAIL, api, startServer } from "./helpers.mjs";

const server = await startServer();

after(async () => {
  await server.stop();
});

test("POST /api/constructor/leads: девятая заявка в минуту → 429 с Retry-After", async () => {
  const statuses = [];
  for (let index = 0; index < 9; index += 1) {
    const response = await api(server.base, "/api/constructor/leads", {
      method: "POST",
      body: {},
    });
    statuses.push(response.status);
    if (index === 8) {
      assert.equal(response.status, 429);
      assert.equal(response.data.code, "RATE_LIMITED");
      assert.ok(Number(response.header("retry-after")) > 0, "должен быть Retry-After");
    }
  }

  assert.deepEqual(statuses.slice(0, 8), Array(8).fill(422));
  assert.equal(statuses[8], 429);
});

test("POST /api/admin/login: перебор с одного IP → 429 с Retry-After", async () => {
  let limited = null;
  for (let index = 0; index < 12; index += 1) {
    const response = await api(server.base, "/api/admin/login", {
      method: "POST",
      body: { email: `nobody-${index}@example.org`, password: "Whatever-12345" },
    });
    if (response.status === 429) {
      limited = response;
      break;
    }
    assert.equal(response.status, 401);
  }

  assert.ok(limited, "после серии попыток должен прийти 429");
  assert.equal(limited.data.code, "RATE_LIMITED");
  assert.ok(Number(limited.header("retry-after")) > 0);
});

test("POST /api/admin/login: лимит на аккаунт не обходится сменой IP", async () => {
  const local = await startServer({ env: { TRUST_PROXY: "1" } });
  try {
    for (let index = 0; index < 5; index += 1) {
      const response = await api(local.base, "/api/admin/login", {
        method: "POST",
        headers: { "X-Forwarded-For": `203.0.113.${index + 1}` },
        body: { email: ADMIN_EMAIL, password: "Wrong-Password-1" },
      });
      assert.equal(response.status, 401, response.text);
    }

    const blocked = await api(local.base, "/api/admin/login", {
      method: "POST",
      headers: { "X-Forwarded-For": "203.0.113.99" },
      body: { email: ADMIN_EMAIL, password: "Wrong-Password-1" },
    });
    assert.equal(blocked.status, 429, blocked.text);
    assert.equal(blocked.data.code, "RATE_LIMITED");
  } finally {
    await local.stop();
  }
});
