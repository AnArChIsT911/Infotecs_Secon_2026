/**
 * REST API конструктора обучения.
 *
 *   POST /api/constructor/leads   — заявка с конфигурацией и сметой
 *   GET  /api/constructor/leads   — счётчик заявок (без персональных данных,
 *                                    только с админ-сессией)
 *
 * Заявки содержат персональные данные, поэтому на диск они пишутся ТОЛЬКО
 * зашифрованными: `.data/constructor-leads.enc`, по одной AES-256-GCM-записи
 * на строку (ключ выводится из мастер-ключа, lib/secure-store.mjs). Права:
 * каталог 0700, файл 0600.
 *
 * При первом обращении выполняется миграция старого открытого
 * `constructor-leads.jsonl`: записи шифруются, исходный файл удаляется.
 *
 * Модуль не зависит от фреймворка: в NestJS его логику можно перенести в
 * контроллер ConstructorController с теми же DTO.
 */

import fsp from "node:fs/promises";
import path from "node:path";
import crypto from "node:crypto";
import { createSecureFile } from "./secure-store.mjs";
import { assertSameOrigin, clientIp, rateLimit, requireJson } from "./http-security.mjs";
import { deriveKey } from "./master-key.mjs";

const MAX_BODY = 32 * 1024;
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
const PLAN_ID_RE = /^ITX-[A-Z0-9]{6}$/;
const INDUSTRIES = new Set(["cii", "finance", "gov", "it"]);
const RATE_WINDOW_MS = 60_000;
const RATE_LIMIT = 8;

const LEADS_FILE = "constructor-leads.enc";
const LEGACY_LEADS_FILE = "constructor-leads.jsonl";
const LEADS_KEY_LABEL = "leads/enc";

function str(value, max = 200) {
  return typeof value === "string" ? value.trim().slice(0, max) : "";
}

function num(value, min = 0, max = 1_000_000_000) {
  const number = Number(value);
  if (!Number.isFinite(number)) return null;
  return Math.min(max, Math.max(min, Math.round(number)));
}

function validateLead(payload) {
  const errors = [];
  if (!payload || typeof payload !== "object") return ["Тело заявки — не JSON-объект"];

  const name = str(payload.name, 120);
  const company = str(payload.company, 160);
  const email = str(payload.email, 160).toLowerCase();
  const position = str(payload.position, 160);
  const phone = str(payload.phone, 40);
  const comment = str(payload.comment, 2000);
  const planId = str(payload.planId, 16);
  const consent = payload.consent === true;

  if (name.length < 2) errors.push("name: укажите имя");
  if (company.length < 2) errors.push("company: укажите компанию");
  if (!EMAIL_RE.test(email)) errors.push("email: некорректная почта");
  if (!consent) errors.push("consent: нужно согласие на обработку данных");
  if (!PLAN_ID_RE.test(planId)) errors.push("planId: некорректный идентификатор");

  const input = payload.input;
  if (!input || typeof input !== "object" || !INDUSTRIES.has(input.industry)) {
    errors.push("input.industry: неизвестная отрасль");
  }
  const regulations = Array.isArray(input?.regulations)
    ? input.regulations.filter((id) => typeof id === "string").slice(0, 30)
    : [];
  const team = {};
  if (input?.team && typeof input.team === "object") {
    for (const [roleId, value] of Object.entries(input.team).slice(0, 12)) {
      if (!/^[a-z]{2,12}$/.test(roleId) || !value || typeof value !== "object") continue;
      const seats = num(value.seats, 0, 5000);
      if (seats === null) continue;
      team[roleId] = { seats, level: value.level === "pro" ? "pro" : "base" };
    }
  }

  const totals = payload.totals && typeof payload.totals === "object" ? payload.totals : {};
  const cleanTotals = {
    headcount: num(totals.headcount, 0, 100_000) || 0,
    modules: num(totals.modules, 0, 500) || 0,
    hours: num(totals.hours, 0, 1_000_000) || 0,
    total: num(totals.total, 0, 1_000_000_000) || 0,
    perSeat: num(totals.perSeat, 0, 10_000_000) || 0,
    discountRate: Math.min(1, Math.max(0, Number(totals.discountRate) || 0)),
  };

  const coverage = Array.isArray(payload.coverage)
    ? payload.coverage
        .filter((item) => item && typeof item.regulationId === "string")
        .slice(0, 30)
        .map((item) => ({
          regulationId: str(item.regulationId, 40),
          coverage: num(item.coverage, 0, 100) || 0,
          status: ["full", "partial", "gap"].includes(item.status) ? item.status : "gap",
        }))
    : [];

  if (errors.length) return errors;

  return {
    payload: {
      name,
      company,
      position: position || null,
      email,
      phone: phone || null,
      comment: comment || null,
      consent: true,
      consentAt: new Date().toISOString(),
      planId,
      input: { industry: input.industry, regulations, team },
      totals: cleanTotals,
      coverage,
      source: "constructor",
    },
  };
}

export function createConstructorApi({ dataDir, readBody, sendJson, isAdmin = () => false }) {
  const dir = path.resolve(dataDir);
  const legacyFile = path.join(dir, LEGACY_LEADS_FILE);
  const store = createSecureFile({ file: path.join(dir, LEADS_FILE), label: LEADS_KEY_LABEL });

  /* Соль для необратимого хеша IP: из env, иначе выводится из мастер-ключа.
     Предсказуемая константа позволяла бы перебором сопоставить IP с заявкой. */
  let saltPromise = null;
  function ipSalt() {
    const configured = String(process.env.CONSTRUCTOR_IP_SALT || "").trim();
    if (configured) return Promise.resolve(configured);
    if (!saltPromise) {
      saltPromise = deriveKey("leads/ip")
        .then((key) => key.toString("hex"))
        .catch((error) => {
          saltPromise = null;
          throw error;
        });
    }
    return saltPromise;
  }

  let migrationPromise = null;

  /* Старые открытые заявки переносим в шифрованный файл и удаляем исходник. */
  function ensureMigrated() {
    if (!migrationPromise) {
      migrationPromise = migrateLegacyLeads().catch((error) => {
        /* Не блокируем приём новых заявок из-за проблем миграции. */
        console.warn("  ! миграция старых заявок конструктора не выполнена:", error && error.name ? error.name : "Error");
      });
    }
    return migrationPromise;
  }

  async function migrateLegacyLeads() {
    let raw;
    try {
      raw = await fsp.readFile(legacyFile, "utf8");
    } catch (error) {
      if (error.code === "ENOENT") return;
      throw error;
    }

    const lines = raw.split("\n").filter((line) => line.trim());
    let migrated = 0;
    for (const line of lines) {
      let lead;
      try {
        lead = JSON.parse(line);
      } catch {
        continue;
      }
      if (!lead || typeof lead !== "object") continue;
      await store.appendLine(lead);
      migrated += 1;
    }

    await fsp.unlink(legacyFile).catch(() => {});
    if (migrated > 0) {
      console.log(`  ↻ заявки конструктора перенесены в шифрованное хранилище: ${migrated}`);
    }
  }

  async function appendLead(lead) {
    await fsp.mkdir(dir, { recursive: true, mode: 0o700 });
    await store.appendLine(lead);
  }

  /* Счётчик считаем по строкам шифрованного файла: расшифровывать не нужно,
     и персональные данные в ответ не попадают. */
  async function countLeads() {
    try {
      const raw = await fsp.readFile(store.file, "utf8");
      return raw.split("\n").filter((line) => line.trim()).length;
    } catch (error) {
      if (error.code === "ENOENT") return 0;
      throw error;
    }
  }

  const handler = async function handleConstructorApi(req, res, url) {
    if (url.pathname === "/api/constructor/leads" && req.method === "GET") {
      if (!isAdmin(req)) {
        sendJson(res, 401, { ok: false, error: "Требуется вход", code: "UNAUTHORIZED" });
        return true;
      }
      await ensureMigrated();
      sendJson(res, 200, { ok: true, count: await countLeads() });
      return true;
    }

    if (url.pathname !== "/api/constructor/leads" || req.method !== "POST") {
      sendJson(res, 404, { ok: false, error: "Неизвестный метод API конструктора" });
      return true;
    }

    await ensureMigrated();

    /* Строгая same-origin проверка: заявка создаёт ПДн, чужие источники — 403. */
    assertSameOrigin(req);
    requireJson(req);

    const ip = clientIp(req);
    const limit = rateLimit({ key: `constructor-leads:${ip}`, limit: RATE_LIMIT, windowMs: RATE_WINDOW_MS });
    if (!limit.allowed) {
      sendJson(
        res,
        429,
        { ok: false, error: "Слишком много заявок. Попробуйте через минуту.", code: "RATE_LIMITED" },
        { "Retry-After": String(limit.retryAfter) }
      );
      return true;
    }

    let raw;
    try {
      raw = await readBody(req);
    } catch (error) {
      sendJson(res, 413, { ok: false, error: "Заявка слишком большая" });
      return true;
    }
    if (raw.length > MAX_BODY) {
      sendJson(res, 413, { ok: false, error: "Заявка слишком большая" });
      return true;
    }

    let body;
    try {
      body = JSON.parse(raw);
    } catch {
      sendJson(res, 400, { ok: false, error: "Тело запроса — не JSON" });
      return true;
    }

    const result = validateLead(body);
    if (Array.isArray(result)) {
      sendJson(res, 422, { ok: false, error: "Проверьте поля заявки", details: result });
      return true;
    }

    const id = crypto.randomUUID();
    const createdAt = new Date().toISOString();
    const salt = await ipSalt();
    const ipHash = crypto
      .createHash("sha256")
      .update(`${ip}|${salt}`)
      .digest("hex")
      .slice(0, 16);

    const lead = { id, createdAt, ipHash, ...result.payload };
    await appendLead(lead);
    /* В лог — только идентификатор: ни почты, ни имени, ни телефона. */
    console.log(`  ✓ заявка конструктора сохранена (${id.slice(0, 8)})`);

    sendJson(res, 201, { ok: true, id, createdAt });
    return true;
  };

  /* Сервер может дождаться миграции старого файла при старте. */
  handler.ready = ensureMigrated;
  return handler;
}
