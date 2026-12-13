/**
 * Клиент API авторизации + контекст сессии.
 *
 * Сервер (lib/auth-api.mjs) держит сессию в HttpOnly-cookie, поэтому в
 * браузере нет ни профиля, ни пароля: всё общение идёт через /api/auth/*.
 * Вход и регистрация двухшаговые: пароль/профиль → код на почту или звонком,
 * и только verify создаёт сессию (контракт, разделы 3.1–3.5).
 *
 * Модуль не трогает window/document на верхнем уровне — безопасен для SSR.
 */

import { createContext, createElement, useCallback, useContext, useMemo, useState } from "react";

export const OFFLINE_MESSAGE =
  "Сервер авторизации недоступен. Проверьте соединение и попробуйте ещё раз.";

/** Каналы второго фактора. */
export type OtpChannel = "email" | "phone";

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
}

/** Челлендж OTP: ответ start/resend любого шага подтверждения. */
export interface OtpChallenge {
  challengeId: string;
  method: OtpChannel;
  maskedTarget: string;
  expiresIn: number;
  resendIn: number;
  devCode?: string;
  availableMethods?: OtpChannel[];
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
  channel: OtpChannel;
}

export interface LoginPayload {
  email: string;
  password: string;
  remember?: boolean;
  channel?: OtpChannel;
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

/* ------------------------------------------------------- разбор челленджа */

/** Приводит ответ start/resend к OtpChallenge; null — если сервер его не прислал. */
export function toChallenge(data: any): OtpChallenge | null {
  if (!data || typeof data !== "object" || !data.challengeId) return null;
  return {
    challengeId: String(data.challengeId),
    method: data.method === "phone" ? "phone" : "email",
    maskedTarget: typeof data.maskedTarget === "string" ? data.maskedTarget : "",
    expiresIn: Number(data.expiresIn) || 0,
    resendIn: Number(data.resendIn) || 0,
    devCode: typeof data.devCode === "string" && data.devCode ? data.devCode : undefined,
    availableMethods: Array.isArray(data.availableMethods)
      ? data.availableMethods.filter((item: unknown) => item === "email" || item === "phone")
      : undefined,
  };
}

/** Обновляет таймеры уже показанного челленджа после resend. */
export function mergeChallenge(
  current: OtpChallenge | null,
  data: any
): OtpChallenge | null {
  if (!current) return toChallenge(data);
  const next = toChallenge(data);
  if (!next) return current;
  return {
    ...current,
    ...next,
    challengeId: next.challengeId || current.challengeId,
    availableMethods: next.availableMethods || current.availableMethods,
  };
}

/* ------------------------------------------------------ регистрация (3.1) */

export function registerStart(payload: RegisterPayload): Promise<AuthResult> {
  return postJson("/api/auth/register/start", payload);
}

export function registerVerify(challengeId: string, code: string): Promise<AuthResult> {
  return postJson("/api/auth/register/verify", { challengeId, code });
}

export function registerResend(challengeId: string): Promise<AuthResult> {
  return postJson("/api/auth/register/resend", { challengeId });
}

/* ------------------------------------------------------- вход 2FA (3.2) */

export function loginStart(payload: LoginPayload): Promise<AuthResult> {
  return postJson("/api/auth/login", payload);
}

export function loginVerify(
  challengeId: string,
  code: string,
  remember?: boolean
): Promise<AuthResult> {
  return postJson("/api/auth/login/verify", { challengeId, code, remember });
}

export function loginResend(challengeId: string, channel?: OtpChannel): Promise<AuthResult> {
  return postJson("/api/auth/login/resend", { challengeId, channel });
}

/* --------------------------------------------- восстановление пароля (3.3) */

export function recoverStart(email: string, channel: OtpChannel = "email"): Promise<AuthResult> {
  return postJson("/api/auth/recover/start", { email, channel });
}

export function recoverVerify(
  challengeId: string,
  code: string,
  password: string
): Promise<AuthResult> {
  return postJson("/api/auth/recover/verify", { challengeId, code, password });
}

/* -------------------------------------------- телефон как фактор (3.4) */

export function phoneStart(phone: string): Promise<AuthResult> {
  return postJson("/api/auth/phone/start", { phone });
}

export function phoneVerify(challengeId: string, code: string): Promise<AuthResult> {
  return postJson("/api/auth/phone/verify", { challengeId, code });
}

/* ------------------------------------------------------------- сессия (3.5) */

/** Текущий пользователь или null: нет сессии, нет сервера — всё равно null. */
export async function getSession(): Promise<AuthUser | null> {
  try {
    const { status, data } = await requestJson("/api/auth/me", {
      method: "GET",
      headers: { Accept: "application/json" },
    });
    if (status !== 200) return null;
    return data && data.user ? (data.user as AuthUser) : null;
  } catch {
    return null;
  }
}

/* ------------------------------------------------- кэш сессии для шапки сайта
   Публичные страницы (главная и разделы) не обёрнуты в AuthSessionProvider,
   но шапке нужно знать, вошёл ли человек: иначе кнопка всегда «Войти».
   Держим один результат /api/auth/me на загрузку страницы. */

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

/** Сбрасывает кэш: после выхода шапка должна снова показать «Войти». */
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
  user: null,
  setUser: (_user: AuthUser | null) => {},
  logout: async () => {},
};

export const AuthSessionContext = createContext<any>(FALLBACK_SESSION);

/**
 * Хранит пользователя для шапки AuthLayout и страниц кабинета.
 * Сам ничего не запрашивает: каждую страницу наполняет её собственный эффект,
 * иначе /api/auth/me вызывался бы дважды.
 */
export function AuthSessionProvider({ children, initialUser = null }: any) {
  const [user, setUser] = useState<AuthUser | null>(initialUser);

  const signOut = useCallback(async () => {
    await logout();
    setUser(null);
  }, []);

  /* Страницы кабинета наполняют сессию сами — держим кэш шапки в актуальном
     состоянии, иначе после входа на главной останется «Войти». */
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
