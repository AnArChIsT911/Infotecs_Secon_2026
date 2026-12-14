/**
 * Клиент API авторизации + контекст сессии.
 *
 * Второй фактор — только приложение-аутентификатор (TOTP): код генерирует
 * телефон, почта и звонки для входа не используются. Сессия после проверки
 * кода живёт в HttpOnly-cookie и в браузере не хранится.
 *
 * Модуль не трогает window/document на верхнем уровне — безопасен для SSR.
 */

import { createContext, createElement, useCallback, useContext, useMemo, useState } from "react";

export const OFFLINE_MESSAGE =
  "Сервер авторизации недоступен. Проверьте соединение и попробуйте ещё раз.";

/** Данные для подключения приложения-аутентификатора. */
export interface TotpEnrollment {
  secret: string;
  secretRaw?: string;
  otpauthUrl?: string;
  issuer?: string;
  account?: string;
  digits?: number;
  period?: number;
  algorithm?: string;
}

/** Профиль участника из /api/auth/me и verify-ответов. */
export interface VerifiedChannels {
  email: boolean;
  phone: boolean;
}

export interface AuthUser {
  id?: string;
  firstName?: string;
  lastName?: string;
  email?: string;
  phone?: string;
  organization?: string;
  status?: string;
  createdAt?: string;
  program?: string;
  programRole?: string;
  career?: any;
  verified?: VerifiedChannels;
  totpEnabled?: boolean;
  recoveryCodesLeft?: number;
}

/** Челлендж входа/подключения второго фактора. */
export interface AuthChallenge {
  challengeId: string;
  /** verify — код из уже подключённого приложения; enroll — первичное подключение. */
  mode: "verify" | "enroll";
  totp?: TotpEnrollment;
  recoveryAllowed?: boolean;
  expiresIn: number;
}

export interface AuthResult {
  status: number;
  data: any;
}

export interface RegisterPayload {
  first_name: string;
  last_name: string;
  email: string;
  phone: string;
  organization: string;
  status: string;
  password: string;
  agree: boolean;
  news: boolean;
  program: string;
  program_role: string;
}

export interface LoginPayload {
  email: string;
  password: string;
  remember?: boolean;
}

const JSON_HEADERS = {
  "Content-Type": "application/json",
  Accept: "application/json",
};

/**
 * fetch + безопасный разбор JSON. Возвращает { status, data } и не падает,
 * если тело пустое или не является JSON.
 */
export async function requestJson(url: string, options: any = {}): Promise<AuthResult> {
  const { headers, ...rest } = options;
  const response = await fetch(url, {
    credentials: "same-origin",
    cache: "no-store",
    ...rest,
    headers: { ...JSON_HEADERS, ...headers },
  });

  let data: any = null;
  try {
    data = await response.json();
  } catch {
    data = null;
  }

  return { status: response.status, data: data || {} };
}

function postJson(url: string, payload: any): Promise<AuthResult> {
  return requestJson(url, { method: "POST", body: JSON.stringify(payload) });
}

/** Приводит ответ start/login к челленджу; null — если сервер его не прислал. */
export function toChallenge(data: any): AuthChallenge | null {
  if (!data || typeof data !== "object" || !data.challengeId) return null;
  return {
    challengeId: String(data.challengeId),
    mode: data.mode === "enroll" ? "enroll" : "verify",
    totp: data.totp && typeof data.totp === "object" ? (data.totp as TotpEnrollment) : undefined,
    recoveryAllowed: data.recoveryAllowed === true,
    expiresIn: Number(data.expiresIn) || 0,
  };
}

/** Текущий пользователь или null: нет сессии, нет сервера — всё равно null. */
export async function getSession(): Promise<AuthUser | null> {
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

/* ------------------------------------------------- кэш сессии для шапки сайта */

let sessionUser: AuthUser | null = null;
let sessionLoaded = false;
let sessionRequest: Promise<AuthUser | null> | null = null;

/** undefined — ещё не спрашивали сервер, null — спросили, сессии нет. */
export function peekSessionUser(): AuthUser | null | undefined {
  return sessionLoaded ? sessionUser : undefined;
}

export function setSessionUser(user: AuthUser | null) {
  sessionUser = user || null;
  sessionLoaded = true;
  sessionRequest = null;
}

export function resetSessionUser() {
  sessionUser = null;
  sessionLoaded = false;
  sessionRequest = null;
}

export function loadSessionUser(): Promise<AuthUser | null> {
  if (sessionLoaded) return Promise.resolve(sessionUser);
  if (!sessionRequest) {
    sessionRequest = getSession().then((user) => {
      setSessionUser(user);
      return user;
    });
  }
  return sessionRequest;
}

/* --------------------------------------------------------------- запросы */

/** Шаг 1 регистрации: анкета → секрет для приложения-аутентификатора. */
export async function registerStart(payload: RegisterPayload): Promise<AuthResult> {
  return postJson("/api/auth/register/start", payload);
}

/** Шаг 2 регистрации: первый код из приложения → аккаунт и сессия. */
export async function registerVerify(challengeId: string, code: string): Promise<AuthResult> {
  const result = await postJson("/api/auth/register/verify", { challengeId, code });
  if (result.status === 200 && result.data && result.data.user) {
    setSessionUser(result.data.user);
  }
  return result;
}

/** Шаг 1 входа: почта и пароль → челлендж (verify или enroll). */
export async function login(payload: LoginPayload): Promise<AuthResult> {
  return postJson("/api/auth/login", payload);
}

/** Шаг 2 входа: код из приложения или резервный код → сессия. */
export async function loginVerify(challengeId: string, code: string): Promise<AuthResult> {
  const result = await postJson("/api/auth/login/verify", { challengeId, code });
  if (result.status === 200 && result.data && result.data.user) {
    setSessionUser(result.data.user);
  }
  return result;
}

/** Восстановление пароля: почта + код приложения/резервный + новый пароль. */
export async function recoverVerify(
  email: string,
  code: string,
  password: string
): Promise<AuthResult> {
  return postJson("/api/auth/recover/verify", { email, code, password });
}

/** Перевыпуск резервных кодов (нужны пароль и текущий код). */
export async function rotateRecoveryCodes(password: string, code: string): Promise<AuthResult> {
  return postJson("/api/auth/totp/recovery", { password, code });
}

/* Очередь сохраняет порядок PUT/DELETE: быстрые переключения ролей не гоняются. */
let careerQueue: Promise<any> = Promise.resolve();

function enqueueCareer(task: () => Promise<any>) {
  const run = careerQueue.then(task, task);
  careerQueue = run.then(
    () => undefined,
    () => undefined
  );
  return run;
}

/** Сохраняет радар в аккаунт. Без сессии молча пропускаем — без 401 в консоли. */
export function saveCareerToAccount(career: any) {
  return enqueueCareer(async () => {
    const user = await getSession();
    if (!user) return { status: 200, data: { ok: true, skipped: true } };
    return requestJson("/api/auth/career", {
      method: "PUT",
      body: JSON.stringify(career),
    });
  });
}

/** Удаляет серверную копию радара. Без сессии — no-op. */
export function deleteCareerFromAccount() {
  return enqueueCareer(async () => {
    const user = await getSession();
    if (!user) return { status: 200, data: { ok: true, skipped: true } };
    return requestJson("/api/auth/career", { method: "DELETE" });
  });
}

/** Выход. Cookie всё равно очистится на следующем ответе сервера. */
export async function logout() {
  try {
    await requestJson("/api/auth/logout", { method: "POST" });
  } catch {
    /* нет сервера — сессии на клиенте всё равно нет */
  } finally {
    resetSessionUser();
  }
}

/* ------------------------------------------------------------- сессия UI */

const FALLBACK_SESSION = {
  user: null as AuthUser | null,
  setUser: (_user: AuthUser | null) => {},
  logout: async () => {},
};

export const AuthSessionContext = createContext<null | {
  user: AuthUser | null;
  setUser: (user: AuthUser | null) => void;
  logout: () => Promise<void>;
}>(null);

export function AuthSessionProvider({ children, initialUser = null }: any) {
  const [user, setUser] = useState<AuthUser | null>(initialUser);

  const signOut = useCallback(async () => {
    await logout();
    setUser(null);
  }, []);

  const updateUser = useCallback((next: AuthUser | null) => {
    setUser(next);
    setSessionUser(next);
  }, []);

  const value = useMemo(
    () => ({ user, setUser: updateUser, logout: signOut }),
    [user, updateUser, signOut]
  );

  return createElement(AuthSessionContext.Provider, { value }, children);
}

export function useAuthSession(): {
  user: AuthUser | null;
  setUser: (user: AuthUser | null) => void;
  logout: () => Promise<void>;
} {
  return useContext(AuthSessionContext) || FALLBACK_SESSION;
}
