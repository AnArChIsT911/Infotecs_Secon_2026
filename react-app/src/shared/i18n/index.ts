import { useCallback } from "react";
import { usePreferences } from "@/shared/preferences";
import type { Locale } from "@/shared/preferences/model";
import catalog from "./catalog";

/**
 * Перевод интерфейса на английский.
 *
 * Ключ словаря — исходная русская строка (подход gettext): в разметке
 * остаётся читаемый русский текст как значение по умолчанию, а слой
 * перевода подставляет английский, если для строки есть запись.
 * Поэтому непереведённая строка никогда не ломает страницу — она просто
 * остаётся на русском, и словарь можно пополнять постепенно.
 *
 * Пробелы и переносы строк в ключах нормализуются: многострочная JSX-строка
 * и такая же строка в словаре считаются одинаковыми.
 */

/** Нормализует строку для поиска в словаре: одиночные пробелы, без краёв. */
export function normalizeText(value: unknown): string {
  return String(value == null ? "" : value)
    .replace(/\s+/g, " ")
    .trim();
}

/** Возвращает перевод строки для указанного языка (fallback — исходный русский). */
export function translate(text: string, locale: Locale): string {
  if (locale !== "en") return text;
  const key = normalizeText(text);
  if (!key) return text;
  const translated = catalog[key];
  return typeof translated === "string" ? translated : text;
}

/**
 * Хук перевода. Возвращает функцию, которая на английской версии отдаёт
 * перевод русской строки, а на русской — исходный текст.
 *
 *   const t = useT();
 *   <h1>{t("Академия ИнфоТеКС")}</h1>
 */
export function useT(): (text: string) => string {
  const { locale } = usePreferences();
  return useCallback((text: string) => translate(text, locale), [locale]);
}

/** Текущий язык интерфейса — для числительных, дат и склонений. */
export function useLocale(): Locale {
  return usePreferences().locale;
}
