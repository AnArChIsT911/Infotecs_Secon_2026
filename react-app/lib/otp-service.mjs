#!/usr/bin/env node
/* ============================================================================
   ИнфоТеКС Академия — одноразовые коды подтверждения (только сервер)

   Один модуль на все сценарии: регистрация, вход с вторым фактором,
   восстановление пароля, подтверждение телефона, вход в админку.

   Что важно для безопасности:
   - Сам код нигде не хранится: в памяти лежит только
     HMAC-SHA256(otpKey, challengeId + ":" + code) и сравнивается
     timing-safe. Ключ выводится из мастер-ключа приложения (deriveKey("otp")).
   - Код живёт OTP_TTL_SECONDS, попыток OTP_MAX_ATTEMPTS, повторная отправка
     не чаще OTP_RESEND_SECONDS. Просроченные челленджи вычищаются.
   - После успешной проверки челлендж одноразово уничтожается; повторная
     отправка кода заменяет прежний код (старый становится неверным).
   - Челлендж помнит purpose, канал, получателя и (если есть) userId:
     проверить регистрационный челлендж ради сброса пароля нельзя.
   - devCode отдаётся наружу только при OTP_DEV_ECHO=1 и не в production;
     в production флаг принудительно выключен, код не попадает ни в ответ,
     ни в лог.
   - Лимиты: 10 отправок на IP за 15 минут и 6 отправок на получателя за час,
     отдельный общий лимит на проверки кодов (30 за 15 минут с одного IP).
     В ответе — Retry-After.

   Модуль отдаёт наружу только служебные поля; код едет только в ответе
   (devCode) и в модуль доставки (otp-delivery.mjs).
   ========================================================================== */

import crypto from "node:crypto";
import { deriveKey } from "./master-key.mjs";

/* ------------------------------------------------------------------ лимиты */

const CHALLENGE_MIN_TTL = 30;
const CHALLENGE_MAX_TTL = 15 * 60; /* pending-заявка живёт не дольше 15 минут */
const RESEND_MIN_SECONDS = 1;
const RESEND_MAX_SECONDS = 10 * 60;
const ATTEMPTS_MIN = 1;
const ATTEMPTS_MAX = 10;
const MAX_CHALLENGES = 5000;

const ISSUE_IP_LIMIT = 10;
const ISSUE_IP_WINDOW_MS = 15 * 60 * 1000;
const ISSUE_TARGET_LIMIT = 6;
const ISSUE_TARGET_WINDOW_MS = 60 * 60 * 1000;
const VERIFY_IP_LIMIT = 30;
const VERIFY_IP_WINDOW_MS = 15 * 60 * 1000;

const PURPOSES = new Set(["register", "login", "recover", "phone-verify", "admin-login"]);
const CHANNELS = new Set(["email", "phone"]);

const MESSAGES = {
  OTP_INVALID: "Неверный код подтверждения.",
  OTP_EXPIRED: "Код истёк. Запросите новый.",
  OTP_NOT_FOUND: "Код истёк. Запросите новый.",
  OTP_ATTEMPTS: "Слишком много неверных попыток. Запросите новый код.",
  RESEND_COOLDOWN: "Новый код можно запросить чуть позже.",
  RATE_LIMITED: "Слишком много запросов кодов. Попробуйте позже.",
  CHANNEL_UNAVAILABLE: "Отправка кодов на этот канал не настроена.",
  CHANNEL_INVALID: "Этот канал подтверждения недоступен.",
  TARGET_INVALID: "Укажите корректный адрес почты или номер телефона.",
  PURPOSE_INVALID: "Некорректный сценарий подтверждения.",
  FINAL: "Ошибка подтверждения."
};

/** Ошибка OTP-сценария: status для HTTP, code для клиента. */
export class OtpError extends Error {
  constructor(code, status = 400, message, extra = {}) {
    super(message || MESSAGES[code] || MESSAGES.FINAL);
    this.name = "OtpError";
    this.code = code || "OTP_ERROR";
    this.status = status;
    if (extra.attemptsLeft !== undefined) this.attemptsLeft = extra.attemptsLeft;
    if (extra.retryAfter !== undefined) this.retryAfter = extra.retryAfter;
    if (extra.delivered !== undefined) this.delivered = extra.delivered;
  }
}

/* ------------------------------------------------------------- окружение */

function intFromEnv(name, fallback, min, max) {
  const value = Number(process.env[name]);
  if (!Number.isFinite(value)) return fallback;
  return Math.min(max, Math.max(min, Math.trunc(value)));
}

/** devCode/console-доставка разрешены только в разработке при OTP_DEV_ECHO=1. */
export function devEchoEnabled() {
  if (String(process.env.NODE_ENV || "").trim() === "production") return false;
  return String(process.env.OTP_DEV_ECHO || "").trim() === "1";
}

/* ------------------------------------------------------------- получатель */

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[A-Za-zА-Яа-яЁё]{2,}$/;
const PHONE_RE = /^\+?[0-9\s()-]{10,24}$/;

/** Приводит получателя к каноническому виду, иначе OtpError 422. */
export function normalizeTarget(channel, target) {
  if (channel === "email") {
    const email = String(target || "").trim().toLowerCase();
    if (email.length > 254 || !EMAIL_RE.test(email)) {
      throw new OtpError("TARGET_INVALID", 422);
    }
    return email;
  }

  if (channel === "phone") {
    const phone = String(target || "").trim().replace(/\s+/g, " ");
    if (!PHONE_RE.test(phone)) throw new OtpError("TARGET_INVALID", 422);
    return phone;
  }

  throw new OtpError("CHANNEL_INVALID", 422);
}

/**
 * Маска получателя для ответа клиенту: a***@mail.ru, +7 *** ***-12-34.
 * Показывает только то, что и так знает сам пользователь.
 */
export function maskTarget(channel, target) {
  if (channel === "email") {
    const email = String(target || "").trim();
    const at = email.indexOf("@");
    if (at <= 0) return "***";
    const local = email.slice(0, at);
    const domain = email.slice(at + 1);
    return `${local.slice(0, 1)}***@${domain}`;
  }

  const digits = String(target || "").replace(/\D/g, "");
  if (digits.length < 4) return "***";
  const tail = digits.slice(-4);
  const country = digits.length > 10 ? digits.slice(0, 1) : "";
  return `+${country} *** ***-${tail.slice(0, 2)}-${tail.slice(2)}`;
}

/**
 * Захардкоженный на процесс «никакой» хеш нужен только auth-vault (портфолио
 * тесты), поэтому здесь оставлен общий хелпер для формирования кода.
 */
function generateCode() {
  return String(crypto.randomInt(0, 1_000_000)).padStart(6, "0");
}

function publicChallenge(challenge) {
  return {
    challengeId: challenge.id,
    purpose: challenge.purpose,
    channel: challenge.channel,
    target: challenge.target,
    maskedTarget: challenge.maskedTarget,
    userId: challenge.userId,
    payload: challenge.payload,
    attempts: challenge.attempts,
    maxAttempts: challenge.maxAttempts,
    availableChannels: [...challenge.availableChannels],
    createdAt: challenge.createdAt,
    expiresAt: challenge.expiresAt,
    resendAt: challenge.resendAt,
    dummy: challenge.dummy
  };
}

/**
 * Создаёт изолированный сервис кодов. Всё состояние (челленджи и лимиты) —
 * внутри замыкания, поэтому тесты могут поднимать свой экземпляр.
 *
 * @param {{delivery: object, logger?: object, ttlSeconds?: number,
 *          maxAttempts?: number, resendSeconds?: number,
 *          now?: () => number, hmacKey?: Buffer}} options
 */
export function createOtpService({
  delivery,
  logger = null,
  ttlSeconds,
  maxAttempts,
  resendSeconds,
  now = () => Date.now(),
  hmacKey = null
} = {}) {
  if (!delivery || typeof delivery.send !== "function") {
    throw new TypeError("createOtpService: нужен delivery с методом send()");
  }

  const ttl = Math.min(
    CHALLENGE_MAX_TTL,
    Math.max(CHALLENGE_MIN_TTL, Math.trunc(ttlSeconds ?? intFromEnv("OTP_TTL_SECONDS", 300, CHALLENGE_MIN_TTL, CHALLENGE_MAX_TTL)))
  );
  const attemptsLimit = Math.min(
    ATTEMPTS_MAX,
    Math.max(ATTEMPTS_MIN, Math.trunc(maxAttempts ?? intFromEnv("OTP_MAX_ATTEMPTS", 5, ATTEMPTS_MIN, ATTEMPTS_MAX)))
  );
  const cooldown = Math.min(
    RESEND_MAX_SECONDS,
    Math.max(RESEND_MIN_SECONDS, Math.trunc(resendSeconds ?? intFromEnv("OTP_RESEND_SECONDS", 60, RESEND_MIN_SECONDS, RESEND_MAX_SECONDS)))
  );

  /** @type {Map<string, object>} */
  const challenges = new Map();
  /** @type {Map<string, {count: number, resetAt: number}>} */
  const limits = new Map();

  let keyPromise = null;

  function otpKey() {
    if (hmacKey && Buffer.isBuffer(hmacKey) && hmacKey.length >= 16) return Promise.resolve(hmacKey);
    if (!keyPromise) {
      keyPromise = deriveKey("otp").catch((error) => {
        keyPromise = null;
        logger?.error?.("отп: ключ кодов недоступен", error?.code || error?.name || "KEY_ERROR");
        throw new OtpError("CHANNEL_UNAVAILABLE", 503, "Подтверждение кодами временно недоступно.");
      });
    }
    return keyPromise;
  }

  function codeHash(key, challengeId, code) {
    return crypto.createHmac("sha256", key).update(`${challengeId}:${code}`, "utf8").digest();
  }

  function purge() {
    const moment = now();
    for (const [id, challenge] of challenges) {
      if (challenge.expiresAt <= moment) challenges.delete(id);
    }
    for (const [key, bucket] of limits) {
      if (bucket.resetAt <= moment) limits.delete(key);
    }
    if (challenges.size > MAX_CHALLENGES) {
      const byAge = [...challenges.values()].sort((a, b) => a.createdAt - b.createdAt);
      const excess = challenges.size - MAX_CHALLENGES;
      for (let index = 0; index < excess; index += 1) challenges.delete(byAge[index].id);
    }
    if (limits.size > MAX_CHALLENGES) {
      const oldest = limits.keys().next().value;
      if (oldest !== undefined) limits.delete(oldest);
    }
  }

  /** Скользящее окно: не более limit событий за windowMs. */
  function takeLimit(key, limit, windowMs) {
    if (!key) return;
    const moment = now();
    purge();
    const bucket = limits.get(key);
    if (!bucket || bucket.resetAt <= moment) {
      limits.set(key, { count: 1, resetAt: moment + windowMs });
      return;
    }
    bucket.count += 1;
    if (bucket.count > limit) {
      throw new OtpError("RATE_LIMITED", 429, undefined, {
        retryAfter: Math.max(1, Math.ceil((bucket.resetAt - moment) / 1000))
      });
    }
  }

  function targetKey(channel, target) {
    const digest = crypto.createHash("sha256").update(`${channel}:${target}`, "utf8").digest("hex");
    return `target:${digest}`;
  }

  function takeIssueLimits(ip, channel, target) {
    takeLimit(ip ? `issue-ip:${ip}` : "", ISSUE_IP_LIMIT, ISSUE_IP_WINDOW_MS);
    takeLimit(targetKey(channel, target), ISSUE_TARGET_LIMIT, ISSUE_TARGET_WINDOW_MS);
  }

  function assertPurpose(purpose) {
    if (!PURPOSES.has(String(purpose || ""))) {
      throw new OtpError("PURPOSE_INVALID", 422);
    }
  }

  /** Канал сконфигурирован? console-режим delivery учитывает сам. */
  function assertChannelAvailable(channel, allowUndelivered) {
    const configured =
      channel === "email" ? delivery.emailConfigured?.() === true : delivery.voiceConfigured?.() === true;
    if (configured || allowUndelivered) return;
    throw new OtpError("CHANNEL_UNAVAILABLE", 503);
  }

  /**
   * Отправляет код через delivery. Ошибки доставки не раскрывают получателя
   * в логах: только код ошибки и id челленджа.
   */
  async function dispatch(challenge, code, waitForDelivery) {
    const task = Promise.resolve().then(() =>
      delivery.send({
        channel: challenge.channel,
        target: challenge.target,
        code,
        purpose: challenge.purpose,
        ttlSeconds: ttl
      })
    );

    if (waitForDelivery) {
      try {
        const result = await task;
        return result && result.delivered === false ? false : true;
      } catch (error) {
        logger?.warn?.("отп: доставка не выполнена", challenge.id, error?.code || error?.name || "DELIVERY_ERROR");
        if (error instanceof OtpError && error.status === 503) throw error;
        throw new OtpError("CHANNEL_UNAVAILABLE", 503, "Не удалось отправить код. Попробуйте позже.");
      }
    }

    task.catch((error) => {
      logger?.warn?.("отп: фоновая доставка не выполнена", challenge.id, error?.code || error?.name || "DELIVERY_ERROR");
    });
    return true;
  }

  function descriptor(challenge, devCode) {
    const moment = now();
    const result = {
      challengeId: challenge.id,
      channel: challenge.channel,
      maskedTarget: challenge.maskedTarget,
      expiresIn: Math.max(1, Math.ceil((challenge.expiresAt - moment) / 1000)),
      resendIn: Math.max(1, Math.ceil((challenge.resendAt - moment) / 1000))
    };
    if (devCode) result.devCode = devCode;
    return result;
  }

  function findChallenge(challengeId) {
    if (!challengeId) return null;
    return challenges.get(String(challengeId)) || null;
  }

  /** Для чтения: просроченный челлендж не отдаём и вычищаем. */
  function getChallenge(challengeId) {
    const challenge = findChallenge(challengeId);
    if (!challenge) return null;
    if (challenge.expiresAt <= now()) {
      challenges.delete(challenge.id);
      return null;
    }
    return challenge;
  }

  /** Просроченный челлендж нужно отличать от несуществующего (410/410). */
  function requireLiveChallenge(challengeId) {
    const challenge = findChallenge(challengeId);
    if (!challenge) throw new OtpError("OTP_NOT_FOUND", 410);
    if (challenge.expiresAt <= now()) {
      challenges.delete(challenge.id);
      throw new OtpError("OTP_EXPIRED", 410);
    }
    return challenge;
  }

  /**
   * Создаёт челлендж и отправляет код.
   *
   * @param {{purpose: string, channel: "email"|"phone", target: string,
   *          payload?: object, targets?: Record<string,string>, ip?: string,
   *          userId?: string, deliver?: boolean, waitForDelivery?: boolean,
   *          allowUndelivered?: boolean, dummy?: boolean}} input
   */
  async function issue({
    purpose,
    channel = "email",
    target,
    payload = null,
    targets = null,
    ip = "",
    userId = null,
    deliver = true,
    waitForDelivery = true,
    allowUndelivered = false,
    dummy = false
  }) {
    assertPurpose(purpose);
    if (!CHANNELS.has(String(channel || ""))) throw new OtpError("CHANNEL_INVALID", 422);

    const normalized = normalizeTarget(channel, target);
    if (deliver) assertChannelAvailable(channel, allowUndelivered);

    takeIssueLimits(ip, channel, normalized);
    purge();

    const moment = now();
    const challengeId = crypto.randomBytes(18).toString("base64url");
    const code = generateCode();
    const key = await otpKey();

    /* Дополнительные подтверждённые каналы (например, email + phone у входа). */
    const normalizedTargets = { [channel]: normalized };
    const availableChannels = [channel];
    if (targets && typeof targets === "object") {
      for (const [name, value] of Object.entries(targets)) {
        if (!CHANNELS.has(name) || value === undefined || value === null || value === "") continue;
        try {
          normalizedTargets[name] = normalizeTarget(name, value);
        } catch {
          continue;
        }
        if (!availableChannels.includes(name)) availableChannels.push(name);
      }
    }

    const challenge = {
      id: challengeId,
      purpose,
      channel,
      target: normalized,
      targets: normalizedTargets,
      availableChannels,
      maskedTarget: dummy ? "***" : maskTarget(channel, normalized),
      userId: userId ? String(userId) : null,
      payload: payload && typeof payload === "object" ? payload : null,
      dummy: Boolean(dummy),
      hash: codeHash(key, challengeId, code),
      attempts: 0,
      maxAttempts: attemptsLimit,
      createdAt: moment,
      expiresAt: moment + ttl * 1000,
      resendAt: moment + cooldown * 1000
    };

    challenges.set(challengeId, challenge);

    if (deliver && !dummy) {
      try {
        await dispatch(challenge, code, waitForDelivery);
      } catch (error) {
        /* Код не ушёл — не оставляем «висящий» челлендж. */
        challenges.delete(challengeId);
        throw error;
      }
    }

    return descriptor(challenge, devEchoEnabled() ? code : null);
  }

  /**
   * Проверяет код. Челлендж одноразовый: после успеха удаляется.
   * При исчерпании попыток челлендж уничтожается (401, OTP_ATTEMPTS).
   */
  async function verify({ challengeId, code, purpose = null, userId = null, ip = "" }) {
    takeLimit(ip ? `verify-ip:${ip}` : "", VERIFY_IP_LIMIT, VERIFY_IP_WINDOW_MS);

    const challenge = requireLiveChallenge(challengeId);
    if (purpose && challenge.purpose !== purpose) {
      /* Чужой сценарий не должен сжигать чужой челлендж. */
      throw new OtpError("OTP_NOT_FOUND", 410);
    }
    if (userId && challenge.userId && String(userId) !== challenge.userId) {
      throw new OtpError("OTP_INVALID", 401, undefined, {
        attemptsLeft: Math.max(0, challenge.maxAttempts - challenge.attempts)
      });
    }
    if (challenge.attempts >= challenge.maxAttempts) {
      challenges.delete(challenge.id);
      throw new OtpError("OTP_ATTEMPTS", 401, undefined, { attemptsLeft: 0 });
    }

    const candidate = String(code ?? "").trim();
    let matches = false;

    if (!challenge.dummy && /^\d{6}$/.test(candidate)) {
      const key = await otpKey();
      const expected = challenge.hash;
      const actual = codeHash(key, challenge.id, candidate);
      matches = expected.length === actual.length && crypto.timingSafeEqual(expected, actual);
    }

    if (!matches) {
      challenge.attempts += 1;
      const attemptsLeft = Math.max(0, challenge.maxAttempts - challenge.attempts);
      if (attemptsLeft === 0) {
        challenges.delete(challenge.id);
        throw new OtpError("OTP_ATTEMPTS", 401, undefined, { attemptsLeft: 0 });
      }
      throw new OtpError("OTP_INVALID", 401, undefined, { attemptsLeft });
    }

    /* Код одноразовый: успешная проверка сразу сжигает челлендж. */
    challenges.delete(challenge.id);
    return { challenge: publicChallenge(challenge) };
  }

  /**
   * Повторная отправка: выдаёт новый код (старый перестаёт работать),
   * обновляет TTL и уважает cooldown. При желании меняет канал.
   */
  async function resend({ challengeId, channel = null, purpose = null, ip = "" }) {
    const challenge = requireLiveChallenge(challengeId);
    if (purpose && challenge.purpose !== purpose) throw new OtpError("OTP_NOT_FOUND", 410);

    const nextChannel = channel ? String(channel) : challenge.channel;
    if (!CHANNELS.has(nextChannel)) throw new OtpError("CHANNEL_INVALID", 422);
    if (!challenge.availableChannels.includes(nextChannel)) {
      throw new OtpError("CHANNEL_INVALID", 422);
    }

    const target = challenge.targets[nextChannel];
    if (!target) throw new OtpError("CHANNEL_INVALID", 422);

    const moment = now();
    if (challenge.resendAt > moment) {
      throw new OtpError("RESEND_COOLDOWN", 429, undefined, {
        retryAfter: Math.max(1, Math.ceil((challenge.resendAt - moment) / 1000))
      });
    }

    assertChannelAvailable(nextChannel, challenge.dummy);
    takeIssueLimits(ip, nextChannel, target);

    const code = generateCode();
    const key = await otpKey();

    challenge.channel = nextChannel;
    challenge.target = target;
    challenge.maskedTarget = challenge.dummy ? "***" : maskTarget(nextChannel, target);
    challenge.hash = codeHash(key, challenge.id, code);
    challenge.attempts = 0;
    challenge.expiresAt = moment + ttl * 1000;
    challenge.resendAt = moment + cooldown * 1000;

    if (!challenge.dummy) {
      try {
        await dispatch(challenge, code, true);
      } catch (error) {
        /* Новый код не доставлен: прежний уже недействителен, челлендж не нужен. */
        challenges.delete(challenge.id);
        throw error;
      }
    }

    return descriptor(challenge, devEchoEnabled() ? code : null);
  }

  function get(challengeId) {
    const challenge = getChallenge(challengeId);
    return challenge ? publicChallenge(challenge) : null;
  }

  function drop(challengeId) {
    if (challengeId) challenges.delete(String(challengeId));
  }

  return { issue, verify, resend, get, drop };
}
