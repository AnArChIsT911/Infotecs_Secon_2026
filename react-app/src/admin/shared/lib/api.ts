// @ts-nocheck
/* ----------------------------------------------------------------------------
   API-слой админ-панели.
   API_BASE — локальный сервер (Vite проксирует /api на 127.0.0.1:8080).
   CONTENT_URL — статический fallback: собранный content.json рядом с админкой.
   -------------------------------------------------------------------------- */

export const API_BASE = "/api";
export const SITE_URL = import.meta.env.BASE_URL || "/";
export const CONTENT_URL = `${SITE_URL}content.json`;
export const ADMIN_URL = `${SITE_URL}admin/`;

export async function apiJson(path, options) {
  const response = await fetch(path, { cache: "no-store", ...(options || {}) });
  let data = {};
  try {
    data = await response.json();
  } catch (error) {
    data = {};
  }
  if (!response.ok) {
    const error = new Error((data && data.error) || `HTTP ${response.status}`);
    error.status = response.status;
    error.details = (data && data.details) || (data && data.errors) || null;
    throw error;
  }
  return data;
}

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
    const response = await fetch(`${CONTENT_URL}?t=${Date.now()}`, { cache: "no-store" });
    if (!response.ok) {
      throw new Error(`Не удалось прочитать content.json (HTTP ${response.status})`);
    }
    const content = await response.json();
    if (!content || typeof content !== "object") {
      throw new Error("content.json имеет неожиданный формат");
    }
    return { content, online: false };
  }
}

export async function saveContent(content) {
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

export async function restoreBackupRequest(name) {
  return apiJson(`${API_BASE}/restore`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ name }),
  });
}
