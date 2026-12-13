/**
 * Модель пользовательских настроек отображения.
 *
 * Здесь нет React и DOM на верхнем уровне: чистые функции читают/пишут
 * localStorage и решают, доступна ли новогодняя тема. Это позволяет
 * тестировать логику в Node (`npm run test:preferences`).
 *
 * Настройки общие для всего сайта:
 *   - locale   — язык интерфейса: русский или английский;
 *   - a11y     — версия для слабовидящих (контрастная тема, крупный шрифт);
 *   - a11ySize — размер шрифта в версии для слабовидящих: m | l | xl;
 *   - newYear  — новогодняя тема (снежинки и декор). null означает
 *                «автоматически»: включена с 1 декабря по 31 января.
 */

export type Locale = "ru" | "en";
export type A11yFontSize = "m" | "l" | "xl";

export type StoredPreferences = {
  locale: Locale;
  a11y: boolean;
  a11ySize: A11yFontSize;
  /** null — автоматический режим: включено, пока идёт новогодний период. */
  newYear: boolean | null;
};

export const PREFERENCES_KEY = "infotecs-academy.preferences";
export const LOCALE_STORAGE_KEY = "infotecs-academy.locale";

export const A11Y_SIZES: A11yFontSize[] = ["m", "l", "xl"];

export const DEFAULT_PREFERENCES: StoredPreferences = {
  locale: "ru",
  a11y: false,
  a11ySize: "m",
  newYear: null,
};

/**
 * Новогодний период — с 1 декабря по 31 января включительно.
 * Считаем по локальной дате пользователя: тема привязана к календарю,
 * а не к часовому поясу сервера.
 */
export function isNewYearSeason(date: Date = new Date()): boolean {
  const month = date.getMonth();
  return month === 11 || month === 0;
}

/**
 * Итоговое состояние новогодней темы: вне периода она всегда выключена,
 * даже если пользователь включал её раньше. Внутри периода явный выбор
 * пользователя важнее автоматического значения.
 */
export function resolveNewYear(newYear: boolean | null, date: Date = new Date()): boolean {
  if (!isNewYearSeason(date)) return false;
  return newYear === null ? true : Boolean(newYear);
}

/** Безопасно читает настройки из localStorage (битые данные — значения по умолчанию). */
export function readStoredPreferences(storage?: Storage | null): StoredPreferences {
  if (!storage) return { ...DEFAULT_PREFERENCES };
  try {
    const raw = storage.getItem(PREFERENCES_KEY);
    if (!raw) {
      /* Раньше язык мог храниться отдельным ключом — переносим его. */
      const legacy = storage.getItem(LOCALE_STORAGE_KEY);
      if (legacy === "en" || legacy === "ru") {
        return { ...DEFAULT_PREFERENCES, locale: legacy };
      }
      return { ...DEFAULT_PREFERENCES };
    }
    return normalizePreferences(JSON.parse(raw));
  } catch {
    return { ...DEFAULT_PREFERENCES };
  }
}

/** Приводит произвольный объект (из localStorage/админки) к валидным настройкам. */
export function normalizePreferences(value: any): StoredPreferences {
  const source = value && typeof value === "object" ? value : {};
  return {
    locale: source.locale === "en" ? "en" : "ru",
    a11y: Boolean(source.a11y),
    a11ySize: A11Y_SIZES.includes(source.a11ySize) ? source.a11ySize : "m",
    newYear:
      source.newYear === true ? true : source.newYear === false ? false : null,
  };
}

/** Сохраняет настройки; ошибки storage (приватный режим) не должны ломать сайт. */
export function writeStoredPreferences(
  preferences: StoredPreferences,
  storage?: Storage | null
): void {
  if (!storage) return;
  try {
    storage.setItem(PREFERENCES_KEY, JSON.stringify(preferences));
    storage.setItem(LOCALE_STORAGE_KEY, preferences.locale);
  } catch {
    /* localStorage может быть недоступен — молча работаем без сохранения. */
  }
}

export type AppliedPreferences = {
  locale: Locale;
  a11y: boolean;
  a11ySize: A11yFontSize;
  newYear: boolean;
};

/** Применяет настройки к корневому элементу документа (классы, lang, data-атрибуты). */
export function applyPreferencesToDocument(doc: Document, preferences: AppliedPreferences): void {
  const root = doc.documentElement;
  if (!root) return;

  root.lang = preferences.locale;
  root.dataset.locale = preferences.locale;
  root.dataset.a11ySize = preferences.a11ySize;
  root.classList.toggle("lang-en", preferences.locale === "en");
  root.classList.toggle("a11y-mode", preferences.a11y);
  root.classList.toggle("new-year", preferences.newYear);

  const themeColor = doc.querySelector('meta[name="theme-color"]');
  if (themeColor) {
    themeColor.setAttribute("content", preferences.a11y ? "#000000" : "#05275a");
  }
}
