// @ts-nocheck
/* ----------------------------------------------------------------------------
   API-слой админ-панели.
   Админка работает с сервером: контент и резервные копии защищены серверной
   сессией (cookie academy_admin), вход — почта + пароль + код из
   приложения-аутентификатора (TOTP). В браузере нет паролей и хешей.
   -------------------------------------------------------------------------- */

export const API_BASE = "/api";
export const SITE_URL = import.meta.env.BASE_URL || "/";
export const CONTENT_URL = `${SITE_URL}content.json`;
export const ADMIN_URL = `${SITE_URL}admin/`;

/** Ошибка API: status — HTTP-код, code — машинный код сервера. */
export class ApiError extends Error {
  status: number;
  code: string | null;
  details: any;
  attemptsLeft?: number;

  constructor(message: string, status: number, code?: string | null, details?: any) {
    super(message);
    this.name = "ApiError";
    this.status = status;
    this.code = code || null;
    this.details = details || null;
  }
}

/** 401 — сессия админа истекла или её нет: экран входа. */
export function isUnauthorized(error: any): boolean {
  return Boolean(error && Number(error.status) === 401);
}

export async function apiJson(path: string, options: any = {}) {
  const { headers, ...rest } = options || {};
  const requestHeaders: Record<string, string> = { Accept: "application/json", ...headers };
  if (rest.body && !requestHeaders["Content-Type"]) {
    requestHeaders["Content-Type"] = "application/json";
  }

  const response = await fetch(path, {
    credentials: "same-origin",
    cache: "no-store",
    ...rest,
    headers: requestHeaders,
  });

  let data: any = {};
  try {
    data = await response.json();
  } catch (error) {
    data = {};
  }

  if (!response.ok) {
    const error = new ApiError(
      (data && data.error) || `HTTP ${response.status}`,
      response.status,
      data && data.code,
      (data && data.details) || (data && data.errors) || null
    );
    if (data && Number.isFinite(Number(data.attemptsLeft))) {
      error.attemptsLeft = Number(data.attemptsLeft);
    }
    throw error;
  }

  return data;
}

/* --------------------------------------------------------------- контент */

export async function detectServer() {
  try {
    const health = await apiJson(`${API_BASE}/health`);
    return { online: Boolean(health && health.ok), info: health || null };
  } catch (error) {
    return { online: false, info: null };
  }
}

/**
 * Пытается прочитать контент через API, при недоступности — из статического
 * content.json. Возвращает нормализованный объект и признак живого сервера.
 */
export async function fetchContent() {
  try {
    const content = await apiJson(`${API_BASE}/content`);
    if (!content || typeof content !== "object" || !content.groups || !Array.isArray(content.news)) {
      throw new Error("API вернул не контент");
    }
    return { content, online: true };
  } catch (apiError) {
    if (isUnauthorized(apiError)) throw apiError;
    const response = await fetch(`${CONTENT_URL}?t=${Date.now()}`, { cache: "no-store" });
    if (!response.ok) {
      throw new Error(`Не удалось прочитать контент (HTTP ${response.status})`);
    }
    const content = await response.json();
    if (!content || typeof content !== "object") {
      throw new Error("Контент имеет неожиданный формат");
    }
    return { content, online: false };
  }
}

export async function saveContent(content: any) {
  return apiJson(`${API_BASE}/content`, {
    method: "PUT",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(content),
  });
}

export async function fetchBackups() {
  const result = await apiJson(`${API_BASE}/backups`);
  return Array.isArray(result.backups) ? result.backups : [];
}

export async function restoreBackupRequest(name: string) {
  return apiJson(`${API_BASE}/restore`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ name }),
  });
}

/* ------------------------------------------------------------ админ-вход */

/** POST /api/admin/login: почта и пароль → челлендж второго фактора. */
export async function adminLogin(email: string, password: string) {
  return apiJson(`${API_BASE}/admin/login`, {
    method: "POST",
    body: JSON.stringify({ email, password }),
  });
}

/** POST /api/admin/login/verify: код приложения/резервный → cookie сессии. */
export async function adminLoginVerify(challengeId: string, code: string) {
  return apiJson(`${API_BASE}/admin/login/verify`, {
    method: "POST",
    body: JSON.stringify({ challengeId, code }),
  });
}

/** GET /api/admin/me: текущий администратор и статус второго фактора. */
export async function adminMe(): Promise<any | null> {
  try {
    const data = await apiJson(`${API_BASE}/admin/me`);
    return data && data.admin ? data.admin : null;
  } catch (error) {
    if (isUnauthorized(error)) return null;
    throw error;
  }
}

/** POST /api/admin/logout: очищает cookie сессии. */
export async function adminLogout() {
  try {
    await apiJson(`${API_BASE}/admin/logout`, { method: "POST" });
  } catch (error) {
    /* cookie очистится на следующем ответе сервера — не мешаем выходу */
  }
}

/** POST /api/admin/password: смена пароля администратора. */
export async function adminChangePassword(currentPassword: string, newPassword: string) {
  return apiJson(`${API_BASE}/admin/password`, {
    method: "POST",
    body: JSON.stringify({
      current_password: currentPassword,
      new_password: newPassword,
    }),
  });
}

/** POST /api/admin/email: смена почты для входа. */
export async function adminChangeEmail(currentPassword: string, newEmail: string) {
  return apiJson(`${API_BASE}/admin/email`, {
    method: "POST",
    body: JSON.stringify({
      current_password: currentPassword,
      new_email: newEmail,
    }),
  });
}

/** POST /api/admin/totp/recovery: перевыпуск резервных кодов (пароль + код). */
export async function adminRotateRecoveryCodes(currentPassword: string, code: string) {
  return apiJson(`${API_BASE}/admin/totp/recovery`, {
    method: "POST",
    body: JSON.stringify({ current_password: currentPassword, code }),
  });
}
