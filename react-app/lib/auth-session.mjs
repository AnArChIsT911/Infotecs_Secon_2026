#!/usr/bin/env node
/* ============================================================================
   Серверные сессии личного кабинета.

   Cookie хранит только случайный токен: ни почты, ни имени, ни пароля в нём
   нет. Сами сессии живут в памяти процесса — после перезапуска сервера вход
   нужно повторить (для локального сайта это ожидаемо). Пароль проверяется по
   scrypt-хешу в зашифрованном хранилище (auth-vault.mjs).
   ========================================================================== */

import crypto from "node:crypto";

export const SESSION_COOKIE = "academy_session";

const REMEMBER_TTL = 30 * 24 * 60 * 60 * 1000; /* 30 дней */
const SESSION_TTL = 12 * 60 * 60 * 1000; /* 12 часов */
const MAX_SESSIONS = 5000;

const sessions = new Map();

function purgeExpired() {
  const now = Date.now();
  for (const [token, session] of sessions) {
    if (session.expiresAt <= now) sessions.delete(token);
  }
}

/** Создаёт сессию. remember === true — cookie переживёт закрытие браузера. */
export function createSession(userId, remember) {
  purgeExpired();

  if (sessions.size >= MAX_SESSIONS) {
    const oldest = sessions.keys().next().value;
    if (oldest) sessions.delete(oldest);
  }

  const token = crypto.randomBytes(32).toString("base64url");
  const ttl = remember ? REMEMBER_TTL : SESSION_TTL;

  sessions.set(token, {
    userId,
    expiresAt: Date.now() + ttl,
    remember: Boolean(remember)
  });

  return {
    token,
    maxAge: remember ? Math.floor(REMEMBER_TTL / 1000) : 0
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
