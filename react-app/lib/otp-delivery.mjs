#!/usr/bin/env node
/* ============================================================================
   ИнфоТеКС Академия — доставка одноразовых кодов (только сервер)

   Каналы:
     email — минимальный SMTP-клиент на node:net / node:tls без зависимостей:
             EHLO, STARTTLS, AUTH LOGIN/PLAIN, MAIL/RCPT/DATA, таймауты 10 с,
             заголовки From/To/Subject/Date/Message-ID, тело base64.
             Кириллица в заголовках кодируется по RFC 2047.
     phone — голосовой webhook (POST JSON с кодом и текстом) или Twilio Calls
             (Basic Auth, application/x-www-form-urlencoded, TwiML <Say ru-RU>).
     console — только при OTP_DEV_ECHO=1 и NODE_ENV !== "production":
             код печатается в консоль и одновременно уходит в devCode ответа.
             В production этот режим выключен принудительно.

   Правила:
   - Секреты и адреса только из env (см. .env.example), ничего не хардкодим.
   - В логи не попадают почта, телефон, код и текст письма — только id/классы
     ошибок (кроме dev-режима console, где код печатается осознанно).
   - Если канал не сконфигурирован, send() бросает OtpError 503
     CHANNEL_UNAVAILABLE; сервис кодов не создаёт «висящий» челлендж.
   - Таймауты 10 секунд на SMTP-команду и на голосовой HTTP-запрос.
   ========================================================================== */

import crypto from "node:crypto";
import net from "node:net";
import os from "node:os";
import tls from "node:tls";
import { OtpError, devEchoEnabled, maskTarget } from "./otp-service.mjs";

const SMTP_TIMEOUT_MS = 10_000;
const HTTP_TIMEOUT_MS = 10_000;
const TWILIO_URL_BASE = "https://api.twilio.com/2010-04-01/Accounts";

const DEFAULT_FROM = "ИнфоТеКС Академия <no-reply@example.org>";
const DEFAULT_TEMPLATE = "Код подтверждения: {code}. Действует {minutes} минут.";
const SUBJECT = "Код подтверждения ИнфоТеКС Академия";

/* ---------------------------------------------------------------- env/лог */

function env(name, fallback = "") {
  const value = process.env[name];
  return value === undefined || value === null ? fallback : String(value).trim();
}

function flag(name, fallback = false) {
  const value = env(name);
  if (!value) return fallback;
  return !["0", "false", "no", "off"].includes(value.toLowerCase());
}

function smtpConfigured() {
  return Boolean(env("SMTP_HOST"));
}

function voiceProvider() {
  const provider = env("VOICE_PROVIDER", "none").toLowerCase();
  return provider === "webhook" || provider === "twilio" ? provider : "none";
}

function webhookConfigured() {
  return voiceProvider() === "webhook" && Boolean(env("VOICE_WEBHOOK_URL"));
}

function twilioConfigured() {
  return (
    voiceProvider() === "twilio" &&
    Boolean(env("TWILIO_ACCOUNT_SID") && env("TWILIO_AUTH_TOKEN") && env("TWILIO_FROM"))
  );
}

/* ----------------------------------------------------------- текст и письмо */

function pluralMinutes(value) {
  const abs = Math.abs(value) % 100;
  const last = abs % 10;
  if (abs > 10 && abs < 20) return "минут";
  if (last === 1) return "минуту";
  if (last >= 2 && last <= 4) return "минуты";
  return "минут";
}

function minutesFromTtl(ttlSeconds) {
  const minutes = Math.max(1, Math.round(Number(ttlSeconds || 300) / 60));
  return `${minutes} ${pluralMinutes(minutes)}`;
}

function emailText(code, ttlSeconds) {
  return [
    "Здравствуйте!",
    "",
    `Код подтверждения: ${code}.`,
    `Код действует ${minutesFromTtl(ttlSeconds)}.`,
    "",
    "Если вы не запрашивали код, просто проигнорируйте это письмо.",
    "Никому не сообщайте код: сотрудники Академии его не спрашивают.",
    "",
    "ИнфоТеКС Академия"
  ].join("\n");
}

/**
 * RFC 2047 для кириллицы в заголовках. Длинный текст режется на несколько
 * encoded-word так, чтобы граница не рвала многобайтовый символ: декодеры
 * склеивают соседние encoded-word без разделителя (RFC 2047, п. 6.2).
 */
function encodeHeaderWord(value) {
  const text = String(value || "");
  if (/^[\x20-\x7e]*$/.test(text)) return text;

  const chunks = [];
  let current = "";
  for (const char of text) {
    if (current && Buffer.byteLength(current + char, "utf8") > 45) {
      chunks.push(current);
      current = char;
    } else {
      current += char;
    }
  }
  if (current) chunks.push(current);

  return chunks
    .map((chunk) => `=?UTF-8?B?${Buffer.from(chunk, "utf8").toString("base64")}?=`)
    .join("\r\n ");
}

/** "Академия <no-reply@example.org>" → { name, address }. */
function parseFrom(raw) {
  const text = String(raw || "").trim() || DEFAULT_FROM;
  const angled = /^(.*?)\s*<([^>]+)>\s*$/.exec(text);
  if (angled) {
    return { name: angled[1].trim(), address: angled[2].trim() };
  }
  return { name: "", address: text };
}

function buildEmail({ from, to, code, ttlSeconds }) {
  const parsed = parseFrom(from);
  const domain = (parsed.address.split("@")[1] || "localhost").replace(/[^A-Za-z0-9.-]/g, "") || "localhost";
  const body = Buffer.from(emailText(code, ttlSeconds), "utf8")
    .toString("base64")
    .replace(/(.{76})/g, "$1\r\n");

  const headers = [
    `From: ${parsed.name ? encodeHeaderWord(parsed.name) + " " : ""}<${parsed.address}>`,
    `To: <${to}>`,
    `Subject: ${encodeHeaderWord(SUBJECT)}`,
    `Date: ${new Date().toUTCString()}`,
    `Message-ID: <${crypto.randomBytes(16).toString("hex")}@${domain}>`,
    "MIME-Version: 1.0",
    "Content-Type: text/plain; charset=utf-8",
    "Content-Transfer-Encoding: base64",
    "Auto-Submitted: auto-generated"
  ];

  return `${headers.join("\r\n")}\r\n\r\n${body}\r\n`;
}

/* ------------------------------------------------------------ SMTP-клиент */

function smtpFailure(code) {
  const error = new Error("SMTP: сервер отклонил команду.");
  error.name = "SmtpError";
  error.smtpCode = code;
  return error;
}

/** Разбирает один полный SMTP-ответ из буфера. null — ответ ещё не пришёл. */
function takeResponse(raw) {
  let index = 0;
  const lines = [];

  while (true) {
    const end = raw.indexOf("\r\n", index);
    if (end === -1) return null;

    const line = raw.slice(index, end);
    const match = /^(\d{3})([- ])/.exec(line);
    if (!match) {
      /* Не по протоколу: сообщаем ошибку, иначе соединение «залипнет». */
      return { code: 0, text: "", lines: [], consumed: end + 2 };
    }

    lines.push(line.slice(4));
    index = end + 2;

    if (match[2] === " ") {
      return { code: Number(match[1]), text: lines.join("\n"), lines, consumed: index };
    }
  }
}

class SmtpConnection {
  constructor(socket) {
    this.socket = socket;
    this.raw = "";
    this.queue = [];
    this.pending = null;
    this.failure = null;

    socket.on("data", (chunk) => {
      this.raw += chunk.toString("utf8");
      this.pump();
    });
    socket.on("error", (error) => this.fail(error));
    socket.on("close", () => this.fail(new Error("SMTP: соединение закрыто.")));
  }

  fail(error) {
    if (!this.failure) this.failure = error;
    if (this.pending) {
      const waiter = this.pending;
      this.pending = null;
      waiter.reject(this.failure);
    }
  }

  pump() {
    while (true) {
      const parsed = takeResponse(this.raw);
      if (!parsed) return;
      this.raw = this.raw.slice(parsed.consumed);
      if (this.pending) {
        const waiter = this.pending;
        this.pending = null;
        waiter.resolve(parsed);
      } else {
        this.queue.push(parsed);
      }
    }
  }

  read() {
    if (this.failure) return Promise.reject(this.failure);
    if (this.queue.length) return Promise.resolve(this.queue.shift());
    return new Promise((resolve, reject) => {
      this.pending = { resolve, reject };
    });
  }

  command(line) {
    if (this.failure) return Promise.reject(this.failure);
    if (line !== null && line !== undefined) this.socket.write(line + "\r\n");
    return this.read();
  }

  writeRaw(text) {
    if (this.failure) return Promise.reject(this.failure);
    this.socket.write(text);
    return this.read();
  }
}

function connectPlain({ host, port }) {
  return new Promise((resolve, reject) => {
    const socket = net.connect({ host, port });
    socket.setTimeout(SMTP_TIMEOUT_MS, () => socket.destroy(new Error("SMTP: таймаут.")));
    socket.once("error", reject);
    socket.once("connect", () => {
      socket.removeListener("error", reject);
      resolve(socket);
    });
  });
}

function connectSecure({ host, port, rejectUnauthorized }) {
  return new Promise((resolve, reject) => {
    const socket = tls.connect(
      { host, port, servername: host, rejectUnauthorized },
      () => {
        socket.removeListener("error", reject);
        resolve(socket);
      }
    );
    socket.setTimeout(SMTP_TIMEOUT_MS, () => socket.destroy(new Error("SMTP: таймаут TLS.")));
    socket.once("error", reject);
  });
}

function upgradeToTls(socket, host, rejectUnauthorized) {
  return new Promise((resolve, reject) => {
    /* Старые слушатели читали шифротекст — их обязательно снимаем. */
    socket.removeAllListeners("data");
    socket.removeAllListeners("error");
    socket.removeAllListeners("close");
    socket.removeAllListeners("timeout");

    const secureSocket = tls.connect(
      { socket, servername: host, rejectUnauthorized },
      () => {
        secureSocket.removeListener("error", reject);
        resolve(secureSocket);
      }
    );
    secureSocket.setTimeout(SMTP_TIMEOUT_MS, () => secureSocket.destroy(new Error("SMTP: таймаут TLS.")));
    secureSocket.once("error", reject);
  });
}

async function expectCode(connection, command, allowed) {
  const response = await connection.command(command);
  if (!allowed.includes(response.code)) throw smtpFailure(response.code);
  return response;
}

/**
 * Отправка письма с кодом. Бросает ошибку (без адресатов в тексте),
 * чтобы вызывающий код не залогировал ПДн.
 */
async function sendSmtp({ host, port, secure, rejectUnauthorized, user, pass, from, to, code, ttlSeconds }) {
  let socket = secure
    ? await connectSecure({ host, port, rejectUnauthorized })
    : await connectPlain({ host, port });

  let connection = new SmtpConnection(socket);
  const guard = setTimeout(() => socket.destroy(new Error("SMTP: общий таймаут.")), SMTP_TIMEOUT_MS + 5_000);

  try {
    await expectCode(connection, null, [220]);

    const hostname = os.hostname() || "localhost";
    let ehlo = await expectCode(connection, `EHLO ${hostname}`, [250]);
    let capabilities = ehlo.text;
    let encrypted = Boolean(secure);

    if (!encrypted && /\bSTARTTLS\b/i.test(capabilities)) {
      await expectCode(connection, "STARTTLS", [220]);
      socket.removeAllListeners();
      socket = await upgradeToTls(socket, host, rejectUnauthorized);
      connection = new SmtpConnection(socket);
      ehlo = await expectCode(connection, `EHLO ${hostname}`, [250]);
      capabilities = ehlo.text;
      encrypted = true;
    }

    if (user) {
      if (!encrypted) {
        /* Пароль по открытому каналу не отправляем никогда. */
        throw smtpFailure("TLS_REQUIRED");
      }
      const login = Buffer.from(user, "utf8").toString("base64");
      const secret = Buffer.from(pass || "", "utf8").toString("base64");
      if (/\bAUTH\b[^\n]*\bPLAIN\b/i.test(capabilities)) {
        await expectCode(connection, `AUTH PLAIN ${Buffer.from(`\0${user}\0${pass}`).toString("base64")}`, [235]);
      } else {
        await expectCode(connection, "AUTH LOGIN", [334]);
        await expectCode(connection, login, [334]);
        await expectCode(connection, secret, [235]);
      }
    }

    await expectCode(connection, `MAIL FROM:<${parseFrom(from).address}>`, [250, 251]);
    await expectCode(connection, `RCPT TO:<${to}>`, [250, 251, 252]);
    await expectCode(connection, "DATA", [354]);

    const message = buildEmail({ from, to, code, ttlSeconds });
    /* Точка в начале строки экранируется, завершающая точка — отдельной строкой. */
    const payload = message.replace(/(^|\r\n)\./g, "$1..");
    const done = await connection.writeRaw(`${payload}\r\n.\r\n`);
    if (![250, 251].includes(done.code)) throw smtpFailure(done.code);

    await connection.command("QUIT").catch(() => undefined);
    return { delivered: true, mode: "smtp" };
  } finally {
    clearTimeout(guard);
    socket.destroy();
  }
}

/* --------------------------------------------------------- голосовые каналы */

function voiceText(code, ttlSeconds) {
  const template = env("VOICE_WEBHOOK_TEMPLATE") || DEFAULT_TEMPLATE;
  return template
    .replaceAll("{code}", code)
    .replaceAll("{minutes}", String(Math.max(1, Math.round(Number(ttlSeconds || 300) / 60))))
    .replaceAll("{purpose}", "")
    .replace(/\s{2,}/g, " ")
    .trim();
}

async function httpRequest(url, options, timeoutMs = HTTP_TIMEOUT_MS) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    return await fetch(url, { ...options, signal: controller.signal });
  } finally {
    clearTimeout(timer);
  }
}

async function sendVoiceWebhook({ target, code, purpose, ttlSeconds }) {
  const url = env("VOICE_WEBHOOK_URL");
  const token = env("VOICE_WEBHOOK_TOKEN");
  if (!url) throw new OtpError("CHANNEL_UNAVAILABLE", 503);

  const headers = { "Content-Type": "application/json" };
  if (token) headers.Authorization = `Bearer ${token}`;

  const response = await httpRequest(url, {
    method: "POST",
    headers,
    body: JSON.stringify({
      to: target,
      code,
      purpose,
      text: voiceText(code, ttlSeconds),
      ttlSeconds: Number(ttlSeconds || 300)
    })
  });

  if (!response.ok) throw smtpFailure(`HTTP_${response.status}`);
  return { delivered: true, mode: "voice-webhook" };
}

function escapeXml(value) {
  return String(value)
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&apos;");
}

function twimlForCode(code, ttlSeconds) {
  /* Цифры проговариваем по одной — так код лучше слышно в звонке. */
  const spaced = String(code).split("").join(" ");
  const minutes = Math.max(1, Math.round(Number(ttlSeconds || 300) / 60));
  return (
    '<Response><Say language="ru-RU">' +
    `Код подтверждения: ${escapeXml(spaced)}. ` +
    `Действует ${minutes} ${pluralMinutes(minutes)}.` +
    "</Say></Response>"
  );
}

async function sendTwilio({ target, code, ttlSeconds }) {
  const sid = env("TWILIO_ACCOUNT_SID");
  const token = env("TWILIO_AUTH_TOKEN");
  const from = env("TWILIO_FROM");
  if (!sid || !token || !from) throw new OtpError("CHANNEL_UNAVAILABLE", 503);

  const body = new URLSearchParams({
    To: target,
    From: from,
    Twiml: twimlForCode(code, ttlSeconds)
  });

  const response = await httpRequest(`${TWILIO_URL_BASE}/${encodeURIComponent(sid)}/Calls.json`, {
    method: "POST",
    headers: {
      "Content-Type": "application/x-www-form-urlencoded",
      Authorization: "Basic " + Buffer.from(`${sid}:${token}`).toString("base64")
    },
    body: body.toString()
  });

  if (!response.ok) throw smtpFailure(`HTTP_${response.status}`);
  return { delivered: true, mode: "voice-twilio" };
}

/* --------------------------------------------------------------- консоль */

function consoleDelivery({ channel, target, code, purpose, logger }) {
  /* Осознанный dev-режим: код печатается только при OTP_DEV_ECHO=1. */
  const line = `отп(dev): ${purpose}, ${channel} ${maskTarget(channel, target)} → код ${code}`;
  if (logger && typeof logger.info === "function") logger.info(line);
  else console.log("  " + line);
  return { delivered: true, mode: "console" };
}

/* -------------------------------------------------------------------- API */

/**
 * Создаёт доставщик кодов. Env читается в момент вызова, а не при создании:
 * тесты и админ-панель могут менять настройки между запросами.
 */
export function createDelivery({ logger = null } = {}) {
  async function send({ channel, target, code, purpose, ttlSeconds }) {
    if (channel === "email") {
      if (smtpConfigured()) {
        const from = env("SMTP_FROM") || DEFAULT_FROM;
        return sendSmtp({
          host: env("SMTP_HOST"),
          port: Number(env("SMTP_PORT", "587")) || 587,
          secure: flag("SMTP_SECURE", false),
          rejectUnauthorized: flag("SMTP_REJECT_UNAUTHORIZED", true),
          user: env("SMTP_USER"),
          pass: env("SMTP_PASS"),
          from,
          to: target,
          code,
          ttlSeconds
        });
      }
      if (devEchoEnabled()) return consoleDelivery({ channel, target, code, purpose, logger });
      throw new OtpError("CHANNEL_UNAVAILABLE", 503);
    }

    if (channel === "phone") {
      if (webhookConfigured()) return sendVoiceWebhook({ target, code, purpose, ttlSeconds });
      if (twilioConfigured()) return sendTwilio({ target, code, ttlSeconds });
      if (devEchoEnabled()) return consoleDelivery({ channel, target, code, purpose, logger });
      throw new OtpError("CHANNEL_UNAVAILABLE", 503);
    }

    throw new OtpError("CHANNEL_INVALID", 422);
  }

  return {
    emailConfigured: () => smtpConfigured() || devEchoEnabled(),
    voiceConfigured: () => webhookConfigured() || twilioConfigured() || devEchoEnabled(),
    send
  };
}

/** Что реально настроено — для логов запуска/диагностики (без секретов). */
export function describeDelivery() {
  const email = smtpConfigured() ? "smtp" : devEchoEnabled() ? "console" : "none";
  let voice = "none";
  if (webhookConfigured()) voice = "webhook";
  else if (twilioConfigured()) voice = "twilio";
  else if (devEchoEnabled()) voice = "console";
  return { email, voice };
}
