/**
 * Сохранение результата чек-апа. Данные лежат только в браузере: сервер не
 * участвует, аккаунт не требуется. Формат версионирован, чтобы старые ответы
 * можно было безопасно игнорировать.
 */

import { QUESTIONS, ROLES, type RoleId } from "@/entities/career/model/career";

export type Answers = Record<string, number>;

const KEY = "infotecs.career.v1";
const DRAFT_KEY = "infotecs.career.draft.v1";
const VERSION = 1;

export interface SavedCareer {
  version: number;
  roleId: RoleId;
  answers: Answers;
  savedAt: string;
}

export interface CareerDraft {
  version: number;
  roleId: RoleId | "auto";
  answers: Answers;
  current: number;
  savedAt: string;
}

function isRoleId(value: string): value is RoleId {
  return ROLES.some((role) => role.id === value);
}

export function isValidAnswers(value: unknown): value is Answers {
  if (!value || typeof value !== "object") return false;
  const answers = value as Answers;
  return QUESTIONS.every((question) => {
    const index = answers[question.id];
    return Number.isInteger(index) && index >= 0 && index < question.options.length;
  });
}

/** Частичные ответы: ключи только из банка вопросов, значения — валидные индексы. */
export function isValidPartialAnswers(value: unknown): value is Answers {
  if (!value || typeof value !== "object" || Array.isArray(value)) return false;
  const ids = new Set(QUESTIONS.map((question) => question.id));
  return Object.entries(value as Answers).every(([id, index]) => {
    const question = QUESTIONS.find((item) => item.id === id);
    return Boolean(question) && ids.has(id) && Number.isInteger(index) && index >= 0 && index < question.options.length;
  });
}

export function saveDraft(
  roleId: RoleId | "auto",
  answers: Answers,
  current: number
): CareerDraft | null {
  if (typeof window === "undefined") return null;
  if (!(roleId === "auto" || isRoleId(roleId))) return null;
  if (!isValidPartialAnswers(answers)) return null;
  if (!Number.isInteger(current) || current < 0 || current >= QUESTIONS.length) return null;
  const payload: CareerDraft = {
    version: VERSION,
    roleId,
    answers: { ...answers },
    current,
    savedAt: new Date().toISOString(),
  };
  try {
    window.sessionStorage.setItem(DRAFT_KEY, JSON.stringify(payload));
    return payload;
  } catch {
    return null;
  }
}

export function readDraft(): CareerDraft | null {
  if (typeof window === "undefined") return null;
  try {
    const raw = window.sessionStorage.getItem(DRAFT_KEY);
    if (!raw) return null;
    const data = JSON.parse(raw) as CareerDraft;
    if (!data || data.version !== VERSION) return null;
    if (!(data.roleId === "auto" || isRoleId(data.roleId))) return null;
    if (!isValidPartialAnswers(data.answers)) return null;
    if (!Number.isInteger(data.current) || data.current < 0 || data.current >= QUESTIONS.length) return null;
    return data;
  } catch {
    return null;
  }
}

export function clearDraft(): void {
  if (typeof window === "undefined") return;
  try {
    window.sessionStorage.removeItem(DRAFT_KEY);
  } catch {
    /* приватный режим — молча пропускаем */
  }
}

export function saveCareer(roleId: RoleId, answers: Answers): SavedCareer | null {
  if (typeof window === "undefined" || !isRoleId(roleId) || !isValidAnswers(answers)) return null;
  const payload: SavedCareer = {
    version: VERSION,
    roleId,
    answers: { ...answers },
    savedAt: new Date().toISOString(),
  };
  try {
    window.localStorage.setItem(KEY, JSON.stringify(payload));
    return payload;
  } catch {
    return null;
  }
}

export function readCareer(): SavedCareer | null {
  if (typeof window === "undefined") return null;
  try {
    const raw = window.localStorage.getItem(KEY);
    if (!raw) return null;
    const data = JSON.parse(raw) as SavedCareer;
    if (!data || data.version !== VERSION || !isRoleId(data.roleId) || !isValidAnswers(data.answers)) {
      return null;
    }
    return data;
  } catch {
    return null;
  }
}

export function clearCareer(): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.removeItem(KEY);
  } catch {
    /* приватный режим или запрет хранилища — молча пропускаем */
  }
}

export function formatSavedAt(value: string): string {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "";
  return date.toLocaleDateString("ru-RU", { day: "numeric", month: "long", year: "numeric" });
}
