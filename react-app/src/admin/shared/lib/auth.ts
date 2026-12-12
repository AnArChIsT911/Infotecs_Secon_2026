// @ts-nocheck
/* ----------------------------------------------------------------------------
   Пароль администратора и сессия.
   Пароль хранится как SHA-256 в localStorage — это защита от случайных правок
   на локальной машине, а не полноценная серверная аутентификация.
   -------------------------------------------------------------------------- */

export const DEFAULT_PASSWORD_HASH =
  "8c6976e5b5410415bde908bd4dee15dfb167a9c873fc4bb8a81f6f2ab448a918"; /* admin */
export const AUTH_KEY = "cms:auth:v1";
export const SESSION_KEY = "cms:session:v1";

export async function sha256(text) {
  const cryptoObject = typeof window !== "undefined" ? window.crypto : null;
  if (!cryptoObject || !cryptoObject.subtle) {
    throw new Error(
      "Браузер не поддерживает Web Crypto. Откройте админку по http://localhost (или http://127.0.0.1)."
    );
  }
  const data = new TextEncoder().encode(text);
  const buffer = await cryptoObject.subtle.digest("SHA-256", data);
  return Array.prototype.map
    .call(new Uint8Array(buffer), (byte) => byte.toString(16).padStart(2, "0"))
    .join("");
}

export function authRecord() {
  try {
    return JSON.parse(localStorage.getItem(AUTH_KEY) || "null");
  } catch (error) {
    return null;
  }
}

export function sessionActive() {
  try {
    return sessionStorage.getItem(SESSION_KEY) === "1";
  } catch (error) {
    return false;
  }
}

export function setSession(value) {
  try {
    if (value) sessionStorage.setItem(SESSION_KEY, "1");
    else sessionStorage.removeItem(SESSION_KEY);
  } catch (error) {
    /* хранилище недоступно — сессия просто не сохранится */
  }
}

export async function verifyPassword(password) {
  const record = authRecord();
  const expected = record && record.hash ? record.hash : DEFAULT_PASSWORD_HASH;
  const hash = await sha256(password);
  return hash === expected;
}

export function savePasswordHash(hash) {
  localStorage.setItem(AUTH_KEY, JSON.stringify({ hash }));
}

export function resetPasswordRecord() {
  try {
    localStorage.removeItem(AUTH_KEY);
  } catch (error) {
    /* ignore */
  }
}
