#!/usr/bin/env node
/* ============================================================================
   ИнфоТеКС Академия — серверные сессии админ-панели.

   Отдельно от сессий личного кабинета:
   - cookie `academy_admin`, HttpOnly, SameSite=Strict, Path=/, Max-Age 8 ч
     (ADMIN_SESSION_TTL_HOURS), Secure при HTTPS;
   - живое состояние только в памяти процесса, cookie хранит случайный токен;
   - после успешного OTP-подтверждения выдаётся НОВАЯ сессия (ротация),
     прежняя cookie (если была) уничтожается;
   - при смене пароля админа уничтожаются все сессии, кроме текущей.
   ========================================================================== */

import crypto from "node:crypto";

export const ADMIN_SESSION_COOKIE = "academy_admin";

const DEFAULT_TTL_HOURS = 8;
const MAX_SESSIONS = 1000;

const adminSessions = new Map();

export function adminSessionTtlHours() {
  const value = Number(process.env.ADMIN_SESSION_TTL_HOURS);
  if (!Number.isFinite(value) || value <= 0 || value > 24 * 7) return DEFAULT_TTL_HOURS;
  return value;
}

function purgeExpired() {
  const now = Date.now();
  for (const [token, session] of adminSessions) {
    if (session.expiresAt <= now) adminSessions.delete(token);
  }
}

/**
 * Создаёт админ-сессию.
 * @param {string} email
 * @param {number} [ttlHours]
 * @returns {{ token: string, maxAge: number, expiresAt: number }}
 */
export function createAdminSession(email, ttlHours) {
  purgeExpired();

  if (adminSessions.size >= MAX_SESSIONS) {
    const oldest = adminSessions.keys().next().value;
    if (oldest) adminSessions.delete(oldest);
  }

  const explicit = Number(ttlHours);
  const hours =
    Number.isFinite(explicit) && explicit > 0 && explicit <= 24 * 7 ? explicit : adminSessionTtlHours();

  const token = crypto.randomBytes(32).toString("base64url");
  const expiresAt = Date.now() + hours * 60 * 60 * 1000;
  adminSessions.set(token, { email: String(email || ""), createdAt: Date.now(), expiresAt });

  return { token, maxAge: Math.floor(hours * 3600), expiresAt };
}

/**
 * Живая админ-сессия по токену.
 * @param {string} token
 * @returns {{ email: string } | null}
 */
export function getAdminSession(token) {
  if (!token) return null;

  const session = adminSessions.get(token);
  if (!session || session.expiresAt <= Date.now()) {
    if (session) adminSessions.delete(token);
    return null;
  }
  return { email: session.email };
}

export function destroyAdminSession(token) {
  if (token) adminSessions.delete(token);
}

/**
 * Уничтожает все админ-сессии (смена пароля, принудительный выход).
 * @param {string} [exceptToken] сессию с этим токеном оставить
 * @returns {number}
 */
export function destroyAllAdminSessions(exceptToken) {
  let removed = 0;
  for (const token of [...adminSessions.keys()]) {
    if (exceptToken && token === exceptToken) continue;
    adminSessions.delete(token);
    removed += 1;
  }
  return removed;
}
