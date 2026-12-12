/**
 * Клиент API авторизации + контекст сессии.
 *
 * Сервер (build/lib/auth-api.mjs) держит сессию в HttpOnly-cookie, поэтому в
 * браузере нет ни профиля, ни пароля: всё общение идёт через /api/auth/*.
 * Модуль не трогает window/document на верхнем уровне — безопасен для SSR.
 */

import { createContext, createElement, useCallback, useContext, useMemo, useState } from "react";

export const OFFLINE_MESSAGE =
  "Сервер авторизации недоступен. Запустите сайт командой npm start и откройте http://localhost:8080 — без сервера регистрация и вход не работают.";

const JSON_HEADERS = {
  "Content-Type": "application/json",
  Accept: "application/json",
};

/**
 * fetch + безопасный разбор JSON. Возвращает { status, data } и не падает,
 * если тело пустое или не является JSON.
 */
export async function requestJson(url: string, options: any = {}) {
  const { headers, ...rest } = options;
  const response = await fetch(url, {
    credentials: "same-origin",
    cache: "no-store",
    ...rest,
    headers: { ...JSON_HEADERS, ...headers },
  });

  let data = null;
  try {
    data = await response.json();
  } catch {
    data = null;
  }

  return { status: response.status, data: data || {} };
}

/** Текущий пользователь или null: нет сессии, нет сервера — всё равно null. */
export async function getSession() {
  try {
    const { status, data } = await requestJson("/api/auth/me", {
      method: "GET",
      headers: { Accept: "application/json" },
    });
    if (status !== 200) return null;
    return data && data.user ? data.user : null;
  } catch {
    return null;
  }
}

export function login(payload) {
  return requestJson("/api/auth/login", {
    method: "POST",
    body: JSON.stringify(payload),
  });
}

export function register(payload) {
  return requestJson("/api/auth/register", {
    method: "POST",
    body: JSON.stringify(payload),
  });
}

/** Выход. Cookie всё равно очистится на следующем ответе сервера. */
export async function logout() {
  try {
    await requestJson("/api/auth/logout", { method: "POST" });
  } catch {
    /* нет сервера — сессии на клиенте всё равно нет */
  }
}

/* ------------------------------------------------------------- сессия UI */

const FALLBACK_SESSION = {
  user: null,
  setUser: () => {},
  logout: async () => {},
};

export const AuthSessionContext = createContext(null);

/**
 * Хранит пользователя для шапки AuthLayout и страниц кабинета.
 * Сам ничего не запрашивает: каждую страницу наполняет её собственный эффект,
 * иначе /api/auth/me вызывался бы дважды.
 */
export function AuthSessionProvider({ children, initialUser = null }) {
  const [user, setUser] = useState(initialUser);

  const signOut = useCallback(async () => {
    await logout();
    setUser(null);
  }, []);

  const value = useMemo(
    () => ({ user, setUser, logout: signOut }),
    [user, signOut]
  );

  return createElement(AuthSessionContext.Provider, { value }, children);
}

export function useAuthSession() {
  return useContext(AuthSessionContext) || FALLBACK_SESSION;
}
