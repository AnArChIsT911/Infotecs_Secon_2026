#!/usr/bin/env node
/* ============================================================================
   Серверные сессии личного кабинета.

   Cookie хранит только случайный токен: ни почты, ни имени, ни пароля в нём
   нет. Сами сессии живут в памяти процесса — после перезапуска сервера вход
   нужно повторить (для локального сайта это ожидаемо). Пароль проверяется по
   scrypt-хешу в зашифрованном хранилище (auth-vault.mjs).

   Админ-сессии живут отдельно (lib/admin-session.mjs) со своей cookie.
   ========================================================================== */

import crypto from "node:crypto";

export const SESSION_COOKIE_NAME = "academy_session";
export const SESSION_COOKIE = SESSION_COOKIE_NAME;

const REMEMBER_TTL_HOURS = 30 * 24; /* 30 дней */
const DEFAULT_TTL_HOURS = 12;
const MAX_SESSIONS = 5000;

const sessions = new Map();

function ttlHoursFromEnv() {
  const value = Number(process.env.SESSION_TTL_HOURS);
  if (!Number.isFinite(value) || value <= 0 || value > REMEMBER_TTL_HOURS) return DEFAULT_TTL_HOURS;
  return value;
}

function purgeExpired() {
  const now = Date.now();
  for (const [token, session] of sessions) {
    if (session.expiresAt <= now) sessions.delete(token);
  }
}

/**
 * Создаёт сессию.
 * @param {string} userId
 * @param {boolean} [remember] cookie переживёт закрытие браузера
 * @param {number} [ttlHours] необязательный TTL в часах (иначе SESSION_TTL_HOURS)
 * @returns {{ token: string, maxAge: number }}
 */
export function createSession(userId, remember, ttlHours) {
  purgeExpired();

  if (sessions.size >= MAX_SESSIONS) {
    const oldest = sessions.keys().next().value;
    if (oldest) sessions.delete(oldest);
  }

  const token = crypto.randomBytes(32).toString("base64url");
  const explicitHours = Number(ttlHours);
  const hours =
    Number.isFinite(explicitHours) && explicitHours > 0 && explicitHours <= REMEMBER_TTL_HOURS
      ? explicitHours
      : ttlHoursFromEnv();
  const ttl = remember ? REMEMBER_TTL_HOURS * 60 * 60 * 1000 : hours * 60 * 60 * 1000;

  sessions.set(token, {
    userId,
    expiresAt: Date.now() + ttl,
    remember: Boolean(remember),
  });

  return {
    token,
    maxAge: remember ? Math.floor(REMEMBER_TTL_HOURS * 3600) : 0,
  };
}

/** Возвращает { userId } для живого токена или null. */
export function getSession(token) {
  if (!token) return null;

  const session = sessions.get(token);
  if (!session || session.expiresAt <= Date.now()) {
    if (session) sessions.delete(token);
    return null;
  }

  return { userId: session.userId };
}

export function destroySession(token) {
  if (token) sessions.delete(token);
}

/**
 * Уничтожает все сессии пользователя (смена/сброс пароля).
 * @param {string} userId
 * @returns {number} сколько сессий удалено
 */
export function destroySessionsForUser(userId) {
  if (!userId) return 0;
  let removed = 0;
  for (const [token, session] of sessions) {
    if (session.userId === userId) {
      sessions.delete(token);
      removed += 1;
    }
  }
  return removed;
}
