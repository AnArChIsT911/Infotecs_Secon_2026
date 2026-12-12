// @ts-nocheck
/* Черновик неопубликованных изменений в localStorage. */

export const DRAFT_KEY = "cms:draft:v1";

export function saveDraft(content) {
  if (!content) return;
  try {
    localStorage.setItem(
      DRAFT_KEY,
      JSON.stringify({ savedAt: new Date().toISOString(), content })
    );
  } catch (error) {
    /* quota / disabled storage — игнорируем, экспорт всё равно доступен */
  }
}

export function readDraft() {
  try {
    const raw = localStorage.getItem(DRAFT_KEY);
    if (!raw) return null;
    const draft = JSON.parse(raw);
    if (!draft || !draft.content || typeof draft.content !== "object") return null;
    return draft;
  } catch (error) {
    return null;
  }
}

export function clearDraft() {
  try {
    localStorage.removeItem(DRAFT_KEY);
  } catch (error) {
    /* ignore */
  }
}
