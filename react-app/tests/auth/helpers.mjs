/* ============================================================================
   Общие утилиты тестов авторизации (react-app/tests/auth/).

   ВАЖНО: переменные окружения задаются ДО импорта серверных модулей:
   auth-vault читает каталог хранилища при инициализации, master-key — ключ
   при первом обращении. Каждый тестовый файл Node запускает отдельным
   процессом, поэтому у каждого свой временный каталог.

   Модули грузятся динамически (loadVault/loadOtp/loadDelivery/loadApi) уже
   после настройки env, поэтому кэш модулей не мешает.
   ========================================================================== */

import crypto from "node:crypto";
import fsp from "node:fs/promises";
import path from "node:path";
import { Readable } from "node:stream";

const ROOT = path.resolve(
  process.cwd(),
  ".tmp",
  `test-auth-${process.pid}-${crypto.randomBytes(4).toString("hex")}`
);

/* Фиксированный мастер-ключ: тесты не должны зависеть от домашнего каталога. */
export const TEST_MASTER_KEY_HEX = "ab".repeat(32);
process.env.AUTH_MASTER_KEY = `hex:${TEST_MASTER_KEY_HEX}`;
process.env.AUTH_DATA_DIR = path.join(ROOT, "auth");
process.env.AUTH_KEY_FILE = path.join(ROOT, "master.key");

/* Dev-режим: devCode и console-доставка разрешены, production проверяется отдельно. */
process.env.NODE_ENV = "development";
process.env.OTP_DEV_ECHO = "1";
process.env.TRUST_PROXY = "0";

/* Никаких случайных настроек с машины разработчика. */
for (const name of [
  "OTP_TTL_SECONDS",
  "OTP_MAX_ATTEMPTS",
  "OTP_RESEND_SECONDS",
  "SMTP_HOST",
  "SMTP_PORT",
  "SMTP_USER",
  "SMTP_PASS",
  "SMTP_SECURE",
  "SMTP_REJECT_UNAUTHORIZED",
  "SMTP_FROM",
  "VOICE_PROVIDER",
  "VOICE_WEBHOOK_URL",
  "VOICE_WEBHOOK_TOKEN",
  "VOICE_WEBHOOK_TEMPLATE",
  "TWILIO_ACCOUNT_SID",
  "TWILIO_AUTH_TOKEN",
  "TWILIO_FROM",
  "COOKIE_SECURE",
  "HTTPS",
  "SESSION_TTL_HOURS"
]) {
  delete process.env[name];
}

await fsp.mkdir(ROOT, { recursive: true });

export const TEST_ROOT = ROOT;
export const MASTER_KEY = Buffer.from(TEST_MASTER_KEY_HEX, "hex");

export async function cleanup() {
  await fsp.rm(ROOT, { recursive: true, force: true });
}

export async function loadVault() {
  return import("../../lib/auth-vault.mjs");
}

export async function loadOtp() {
  return import("../../lib/otp-service.mjs");
}

export async function loadDelivery() {
  return import("../../lib/otp-delivery.mjs");
}

export async function loadApi() {
  return import("../../lib/auth-api.mjs");
}

export async function loadSession() {
  return import("../../lib/auth-session.mjs");
}

/** Временная подмена env на время теста (с восстановлением). */
export async function withEnv(values, task) {
  const saved = new Map();
  for (const [name, value] of Object.entries(values)) {
    saved.set(name, Object.prototype.hasOwnProperty.call(process.env, name) ? process.env[name] : undefined);
    if (value === undefined || value === null) delete process.env[name];
    else process.env[name] = String(value);
  }
  try {
    return await task();
  } finally {
    for (const [name, value] of saved) {
      if (value === undefined) delete process.env[name];
      else process.env[name] = value;
    }
  }
}

/**
 * Фейковый доставщик: запоминает отправленные коды (аналог «письмо пришло»).
 * Ничего не логирует и не ходит в сеть.
 */
export function createFakeDelivery({ emailConfigured = true, voiceConfigured = true } = {}) {
  const sent = [];
  return {
    sent,
    emailConfigured: () => emailConfigured,
    voiceConfigured: () => voiceConfigured,
    async send(message) {
      sent.push({ ...message, sentAt: Date.now() });
      return { delivered: true, mode: "console" };
    }
  };
}

export function lastCodeTo(delivery, target) {
  for (let index = delivery.sent.length - 1; index >= 0; index -= 1) {
    if (delivery.sent[index].target === target) return delivery.sent[index].code;
  }
  return "";
}

/** Логгер-перехватчик: проверяем, что в логи не попадают ПДн и код. */
export function createFakeLogger() {
  const lines = [];
  const write = (level) => (message, ...rest) => {
    lines.push([level, String(message), ...rest.map((item) => String(item))].join(" "));
  };
  return {
    lines,
    info: write("info"),
    warn: write("warn"),
    error: write("error"),
    debug: write("debug")
  };
}

export function validRegistration(overrides = {}) {
  const id = crypto.randomBytes(6).toString("hex");
  return {
    first_name: "Иван",
    last_name: "Петров",
    email: `student-${id}@mail.ru`,
    phone: "",
    organization: "МГТУ им. Баумана",
    status: "student",
    password: "Passw0rd-26",
    agree: true,
    news: false,
    ...overrides
  };
}

export function cookieFrom(headers) {
  const raw = headers && (headers["Set-Cookie"] || headers["set-cookie"]);
  if (!raw) return "";
  return String(raw).split(";")[0];
}

/**
 * Мини-клиент для handleAuthApi: подставляет фейковые req/res и отдаёт
 * { status, body, headers }. Тело запроса читается потоком, как у настоящего
 * node:http — серверный код не знает, что его вызвали из теста.
 */
export function createHarness(api, { defaultIp = "127.0.0.1" } = {}) {
  async function request({ method = "POST", path: requestPath, body, headers = {}, ip = defaultIp }) {
    const url = new URL(requestPath, "http://localhost:8099");
    const chunks =
      body === undefined
        ? []
        : [Buffer.from(typeof body === "string" ? body : JSON.stringify(body), "utf8")];

    const req = Readable.from(chunks);
    req.method = method;
    req.url = requestPath;
    req.headers = {
      host: "localhost:8099",
      "content-type": "application/json",
      ...headers
    };
    req.socket = { remoteAddress: ip };

    return new Promise((resolve, reject) => {
      const timer = setTimeout(
        () => reject(new Error(`таймаут запроса: ${method} ${requestPath}`)),
        20_000
      );
      const sendJson = (_res, status, data, extraHeaders) => {
        clearTimeout(timer);
        resolve({ status, body: data, headers: extraHeaders || {} });
      };
      api.handle(req, { writeHead() {}, end() {} }, url, sendJson).catch((error) => {
        clearTimeout(timer);
        reject(error);
      });
    });
  }

  return { request };
}
