import test from "node:test";
import assert from "node:assert/strict";
import fsp from "node:fs/promises";
import os from "node:os";
import path from "node:path";

/* Заявки конструктора содержат ПДн и на диск пишутся только зашифрованными,
   поэтому тесту нужен тот же мастер-ключ, что и серверу. */
process.env.AUTH_MASTER_KEY = process.env.AUTH_MASTER_KEY || "hex:" + "11".repeat(32);

const { createConstructorApi } = await import("../../lib/constructor-api.mjs");
const { createSecureFile } = await import("../../lib/secure-store.mjs");
const { resetRateLimitsForTests } = await import("../../lib/http-security.mjs");

/* Фейковый запрос: same-origin и JSON обязательны для POST заявки. */
const ORIGIN_HEADERS = {
  host: "academy.local",
  origin: "http://academy.local",
  "content-type": "application/json",
};
const LEADS_FILE = "constructor-leads.enc";
const LEGACY_FILE = "constructor-leads.jsonl";

const LEAD = {
  name: "Анна Смирнова",
  company: "АО «Пример»",
  position: "CISO",
  email: "a.smirnova@example.ru",
  phone: "+7 999 000-00-00",
  comment: "Старт в феврале",
  consent: true,
  planId: "ITX-NC0191",
  input: {
    industry: "cii",
    regulations: ["152fz", "187fz"],
    team: { ciso: { seats: 1, level: "pro" }, staff: { seats: 40, level: "base" } },
  },
  totals: {
    headcount: 41,
    modules: 10,
    hours: 400,
    total: 1200000,
    perSeat: 29268,
    discountRate: 0.03,
  },
  coverage: [{ regulationId: "152fz", coverage: 83, status: "partial" }],
};

function makeHandler(dir, body, { isAdmin = () => true } = {}) {
  const calls = [];
  const handler = createConstructorApi({
    dataDir: dir,
    readBody: async () => (typeof body === "string" ? body : JSON.stringify(body)),
    sendJson: (res, status, data) => calls.push({ status, data }),
    isAdmin,
  });
  return { handler, calls };
}

async function makeApi(body, { method = "POST", pathname = "/api/constructor/leads" } = {}) {
  const dir = await fsp.mkdtemp(path.join(os.tmpdir(), "constructor-api-"));
  const { handler, calls } = makeHandler(dir, body);

  const request = {
    method,
    headers: { ...ORIGIN_HEADERS },
    socket: { remoteAddress: "10.0.0.1" },
  };
  await handler(request, {}, new URL(pathname, "http://academy.local"));

  return { dir, calls, request, handler };
}

function leadsStore(dir) {
  return createSecureFile({ file: path.join(dir, LEADS_FILE), label: "leads/enc" });
}

test("валидная заявка сохраняется только в зашифрованный файл", async () => {
  const { dir, calls } = await makeApi(LEAD);
  const [response] = calls;

  assert.equal(response.status, 201);
  assert.equal(response.data.ok, true);
  assert.match(response.data.id, /^[0-9a-f-]{36}$/);

  /* Открытый JSONL-файл не создаётся. */
  await assert.rejects(fsp.readFile(path.join(dir, LEGACY_FILE), "utf8"), { code: "ENOENT" });

  const saved = await leadsStore(dir).readLines();
  assert.equal(saved.length, 1);
  assert.equal(saved[0].planId, "ITX-NC0191");
  assert.equal(saved[0].company, "АО «Пример»");
  assert.equal(saved[0].consent, true);
  assert.ok(saved[0].consentAt);
  assert.match(saved[0].ipHash, /^[0-9a-f]{16}$/);
  assert.equal(saved[0].input.team.staff.seats, 40);
  assert.equal(saved[0].source, "constructor");
  assert.equal(saved[0].email, "a.smirnova@example.ru");

  /* В самом файле нет открытых персональных данных. */
  const raw = await fsp.readFile(path.join(dir, LEADS_FILE), "utf8");
  assert.ok(!raw.includes("a.smirnova@example.ru"));
  assert.ok(!raw.includes("Анна Смирнова"));
  assert.ok(!raw.includes("АО «Пример»"));
  assert.ok(!raw.includes("+7 999 000-00-00"));

  await fsp.rm(dir, { recursive: true, force: true });
});

test("старый открытый JSONL миграция: шифруется, исходник удаляется", async () => {
  const dir = await fsp.mkdtemp(path.join(os.tmpdir(), "constructor-api-migrate-"));
  const legacyLead = {
    id: "11111111-1111-1111-1111-111111111111",
    createdAt: new Date().toISOString(),
    email: "old@example.ru",
    name: "Старая Заявка",
    company: "ООО Старое",
    planId: "ITX-ABC123",
    consent: true,
  };
  await fsp.writeFile(path.join(dir, LEGACY_FILE), JSON.stringify(legacyLead) + "\n", "utf8");

  const { handler, calls } = makeHandler(dir, LEAD);
  const request = { method: "GET", headers: { ...ORIGIN_HEADERS }, socket: { remoteAddress: "10.0.0.9" } };
  await handler(request, {}, new URL("/api/constructor/leads", "http://academy.local"));

  assert.equal(calls.at(-1).data.count, 1);
  await assert.rejects(fsp.readFile(path.join(dir, LEGACY_FILE), "utf8"), { code: "ENOENT" });

  const migrated = await leadsStore(dir).readLines();
  assert.equal(migrated.length, 1);
  assert.equal(migrated[0].email, "old@example.ru");

  const raw = await fsp.readFile(path.join(dir, LEADS_FILE), "utf8");
  assert.ok(!raw.includes("old@example.ru"));

  await fsp.rm(dir, { recursive: true, force: true });
});

test("GET отдаёт только счётчик без персональных данных", async () => {
  const dir = await fsp.mkdtemp(path.join(os.tmpdir(), "constructor-api-"));
  const { handler, calls } = makeHandler(dir, LEAD);
  const request = { method: "GET", headers: {}, socket: { remoteAddress: "10.0.0.2" } };
  const url = new URL("/api/constructor/leads", "http://academy.local");

  await handler(request, {}, url);
  assert.deepEqual(calls.at(-1).data, { ok: true, count: 0 });

  await handler({ ...request, method: "POST", headers: { ...ORIGIN_HEADERS } }, {}, url);
  await handler(request, {}, url);

  const last = calls.at(-1);
  assert.equal(last.status, 200);
  assert.equal(last.data.count, 1);
  assert.equal(Object.keys(last.data).sort().join(","), "count,ok");
  assert.ok(!JSON.stringify(last.data).includes("example.ru"));

  await fsp.rm(dir, { recursive: true, force: true });
});

test("GET счётчик без админ-сессии → 401", async () => {
  const dir = await fsp.mkdtemp(path.join(os.tmpdir(), "constructor-api-"));
  const { handler, calls } = makeHandler(dir, LEAD, { isAdmin: () => false });
  const request = { method: "GET", headers: {}, socket: { remoteAddress: "10.0.0.4" } };

  await handler(request, {}, new URL("/api/constructor/leads", "http://academy.local"));
  const response = calls.at(-1);
  assert.equal(response.status, 401);
  assert.equal(response.data.code, "UNAUTHORIZED");

  await fsp.rm(dir, { recursive: true, force: true });
});

test("чужая origin у POST заявки отклоняется с 403", async () => {
  const dir = await fsp.mkdtemp(path.join(os.tmpdir(), "constructor-api-"));
  const { handler, calls } = makeHandler(dir, LEAD);
  const url = new URL("/api/constructor/leads", "http://academy.local");

  await assert.rejects(
    handler(
      { method: "POST", headers: { host: "academy.local", origin: "http://evil.example" }, socket: { remoteAddress: "10.0.0.3" } },
      {},
      url
    ),
    (error) => error && error.status === 403 && error.code === "BAD_ORIGIN"
  );

  /* Нет Origin и нет Sec-Fetch-Site — тоже отказ (не браузерный клиент). */
  await assert.rejects(
    handler({ method: "POST", headers: { host: "academy.local" }, socket: { remoteAddress: "10.0.0.3" } }, {}, url),
    (error) => error && error.status === 403
  );

  assert.equal(calls.length, 0);
  await fsp.rm(dir, { recursive: true, force: true });
});

test("невалидные поля отклоняются с 422 и списком ошибок", async () => {
  const { dir, calls } = await makeApi({
    ...LEAD,
    name: "А",
    company: "",
    email: "not-an-email",
    consent: false,
    planId: "plan-1",
    input: { industry: "unknown", regulations: [], team: {} },
  });
  const [response] = calls;

  assert.equal(response.status, 422);
  assert.equal(response.data.ok, false);
  const text = response.data.details.join(" | ");
  assert.match(text, /name/);
  assert.match(text, /company/);
  assert.match(text, /email/);
  assert.match(text, /consent/);
  assert.match(text, /planId/);
  assert.match(text, /industry/);

  await fsp.rm(dir, { recursive: true, force: true });
});

test("битый JSON и слишком большое тело отклоняются", async () => {
  const broken = await makeApi("{not json");
  assert.equal(broken.calls[0].status, 400);

  const huge = await makeApi({ ...LEAD, comment: "x".repeat(40 * 1024) });
  assert.equal(huge.calls[0].status, 413);

  await fsp.rm(broken.dir, { recursive: true, force: true });
  await fsp.rm(huge.dir, { recursive: true, force: true });
});

test("девятая заявка в минуту с одного IP получает 429", async () => {
  /* Счётчики общие на процесс: предыдущие тесты уже тратили лимит. */
  resetRateLimitsForTests();
  const { dir, calls, handler, request } = await makeApi(LEAD);
  const url = new URL("/api/constructor/leads", "http://academy.local");

  /* makeApi уже отправил первую заявку — добираем до восьми разрешённых. */
  for (let index = 0; index < 7; index += 1) {
    await handler(request, {}, url);
  }
  assert.equal(calls.at(-1).status, 201);

  await handler(request, {}, url);
  assert.equal(calls.at(-1).status, 429);
  assert.match(calls.at(-1).data.error, /Слишком много/);

  await fsp.rm(dir, { recursive: true, force: true });
});

test("неизвестный путь и метод отдают 404", async () => {
  const wrongPath = await makeApi(LEAD, { pathname: "/api/constructor/unknown" });
  assert.equal(wrongPath.calls[0].status, 404);

  const wrongMethod = await makeApi(LEAD, { method: "DELETE" });
  assert.equal(wrongMethod.calls[0].status, 404);

  await fsp.rm(wrongPath.dir, { recursive: true, force: true });
  await fsp.rm(wrongMethod.dir, { recursive: true, force: true });
});
