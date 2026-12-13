/**
 * Тесты пользовательских настроек: сезон новогодней темы, сохранение
 * в localStorage, нормализация и словарь переводов.
 *
 * Запуск: npm run test:preferences (в react-app/).
 */
import test from "node:test";
import assert from "node:assert/strict";

import {
  DEFAULT_PREFERENCES,
  applyPreferencesToDocument,
  isNewYearSeason,
  normalizePreferences,
  readStoredPreferences,
  resolveNewYear,
  writeStoredPreferences,
} from "../../src/shared/preferences/model.ts";
import { translate } from "../../src/shared/i18n/index.ts";
import catalog from "../../src/shared/i18n/catalog/index.ts";

/** Минимальная реализация Storage для Node. */
function createStorage(initial = {}) {
  const data = new Map(Object.entries(initial));
  return {
    getItem: (key) => (data.has(key) ? data.get(key) : null),
    setItem: (key, value) => data.set(key, String(value)),
    removeItem: (key) => data.delete(key),
    clear: () => data.clear(),
    key: (index) => Array.from(data.keys())[index] ?? null,
    get length() {
      return data.size;
    },
  };
}

test("новогодний период: с 1 декабря по 31 января включительно", () => {
  assert.equal(isNewYearSeason(new Date(2026, 11, 1, 0, 0)), true);
  assert.equal(isNewYearSeason(new Date(2026, 11, 31, 23, 59)), true);
  assert.equal(isNewYearSeason(new Date(2027, 0, 1, 0, 0)), true);
  assert.equal(isNewYearSeason(new Date(2027, 0, 31, 23, 59)), true);

  assert.equal(isNewYearSeason(new Date(2026, 10, 30, 23, 59)), false);
  assert.equal(isNewYearSeason(new Date(2027, 1, 1, 0, 0)), false);
  assert.equal(isNewYearSeason(new Date(2027, 5, 15, 12, 0)), false);
});

test("вне новогоднего периода тема принудительно выключена", () => {
  const summer = new Date(2027, 6, 1);
  const winter = new Date(2026, 11, 15);

  assert.equal(resolveNewYear(null, winter), true);
  assert.equal(resolveNewYear(false, winter), false);
  assert.equal(resolveNewYear(true, winter), true);

  assert.equal(resolveNewYear(null, summer), false);
  assert.equal(resolveNewYear(true, summer), false);
  assert.equal(resolveNewYear(false, summer), false);
});

test("настройки по умолчанию: русский язык, обычная версия, авто-тема", () => {
  assert.deepEqual(readStoredPreferences(createStorage()), DEFAULT_PREFERENCES);
  assert.deepEqual(readStoredPreferences(null), DEFAULT_PREFERENCES);
});

test("битые и неполные настройки нормализуются", () => {
  const normalized = normalizePreferences({
    locale: "de",
    a11y: "yes",
    a11ySize: "huge",
    newYear: "off",
  });

  assert.equal(normalized.locale, "ru");
  assert.equal(normalized.a11y, true);
  assert.equal(normalized.a11ySize, "m");
  assert.equal(normalized.newYear, null);
});

test("сохранение и чтение настроек из localStorage", () => {
  const storage = createStorage();
  const preferences = {
    locale: "en",
    a11y: true,
    a11ySize: "xl",
    newYear: false,
  };

  writeStoredPreferences(preferences, storage);
  assert.deepEqual(readStoredPreferences(storage), preferences);

  /* Старый отдельный ключ языка поддерживается как миграция. */
  const legacy = createStorage({ "infotecs-academy.locale": "en" });
  assert.equal(readStoredPreferences(legacy).locale, "en");

  /* Мусор вместо JSON не должен ронять чтение. */
  const broken = createStorage({ "infotecs-academy.preferences": "{oops" });
  assert.deepEqual(readStoredPreferences(broken), DEFAULT_PREFERENCES);
});

test("применение настроек к документу: классы, lang и размер шрифта", () => {
  const classes = new Set();
  const root = {
    lang: "ru",
    dataset: {},
    classList: {
      toggle(name, force) {
        if (force) classes.add(name);
        else classes.delete(name);
      },
    },
  };
  const theme = { content: "", setAttribute(name, value) { this[name] = value; } };
  const doc = { documentElement: root, querySelector: () => theme };

  applyPreferencesToDocument(doc, {
    locale: "en",
    a11y: true,
    a11ySize: "l",
    newYear: true,
  });

  assert.equal(root.lang, "en");
  assert.equal(root.dataset.locale, "en");
  assert.equal(root.dataset.a11ySize, "l");
  assert.ok(classes.has("lang-en"));
  assert.ok(classes.has("a11y-mode"));
  assert.ok(classes.has("new-year"));

  applyPreferencesToDocument(doc, {
    locale: "ru",
    a11y: false,
    a11ySize: "m",
    newYear: false,
  });

  assert.equal(root.lang, "ru");
  assert.equal(classes.size, 0);
});

test("словарь переводит оболочку и терпим к пробелам", () => {
  assert.equal(translate("Главная", "en"), "Home");
  assert.equal(translate("  Главная\n", "en"), "Home");
  assert.equal(translate("Главная", "ru"), "Главная");
  /* Непереведённая строка остаётся русской — страница не ломается. */
  assert.equal(translate("Строка без перевода", "en"), "Строка без перевода");
  assert.equal(translate("", "en"), "");
});

test("в словаре нет пустых переводов и лишних пробелов в ключах", () => {
  const entries = Object.entries(catalog);
  assert.ok(entries.length > 20, "словарь должен быть заполнен");

  for (const [key, value] of entries) {
    assert.equal(typeof key, "string");
    assert.equal(key, key.replace(/\s+/g, " ").trim(), `ключ с лишними пробелами: ${key}`);
    assert.equal(typeof value, "string");
    assert.ok(value.trim().length > 0, `пустой перевод для «${key}»`);
    assert.ok(!/\s{2,}/.test(value), `двойные пробелы в переводе «${key}»`);
  }
});
