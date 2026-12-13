import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useLayoutEffect,
  useMemo,
  useState,
} from "react";
import type { ReactNode } from "react";
import {
  A11yFontSize,
  DEFAULT_PREFERENCES,
  Locale,
  PREFERENCES_KEY,
  StoredPreferences,
  applyPreferencesToDocument,
  isNewYearSeason,
  readStoredPreferences,
  resolveNewYear,
  writeStoredPreferences,
} from "./model";

type PreferencesContextValue = {
  /** Язык интерфейса (по умолчанию — русский). */
  locale: Locale;
  /** Включена ли версия для слабовидящих. */
  a11y: boolean;
  /** Размер шрифта в версии для слабовидящих. */
  a11ySize: A11yFontSize;
  /** Итоговое состояние новогодней темы: учитывает период и выбор пользователя. */
  newYear: boolean;
  /** Идёт ли новогодний период (1 декабря — 31 января). Только на клиенте. */
  newYearSeason: boolean;
  /** Первый клиентский рендер завершён: можно показывать клиентские контролы. */
  mounted: boolean;
  setLocale: (locale: Locale) => void;
  toggleLocale: () => void;
  toggleA11y: () => void;
  setA11ySize: (size: A11yFontSize) => void;
  toggleNewYear: () => void;
};

const noop = () => {};

const PreferencesContext = createContext<PreferencesContextValue>({
  locale: "ru",
  a11y: false,
  a11ySize: "m",
  newYear: false,
  newYearSeason: false,
  mounted: false,
  setLocale: noop,
  toggleLocale: noop,
  toggleA11y: noop,
  setA11ySize: noop,
  toggleNewYear: noop,
});

/**
 * В SSR `useLayoutEffect` не выполняется, поэтому используем `useEffect`
 * на сервере. На клиенте макетный эффект успевает применить настройки
 * до первой отрисовки — без «мигания» чужой темы.
 */
const useIsomorphicLayoutEffect = typeof window !== "undefined" ? useLayoutEffect : useEffect;

function browserStorage(): Storage | null {
  if (typeof window === "undefined") return null;
  try {
    return window.localStorage;
  } catch {
    return null;
  }
}

export function PreferencesProvider({ children }: { children: ReactNode }) {
  const [stored, setStored] = useState<StoredPreferences>(DEFAULT_PREFERENCES);
  const [mounted, setMounted] = useState(false);
  /* Сезон всегда стартует с false: статический HTML не должен зависеть от
     даты сборки, а первый клиентский рендер — расходиться с гидратацией. */
  const [season, setSeason] = useState(false);

  /* Читаем сохранённые настройки до первой отрисовки, чтобы не мигать темой. */
  useIsomorphicLayoutEffect(() => {
    setStored(readStoredPreferences(browserStorage()));
    setSeason(isNewYearSeason(new Date()));
    setMounted(true);
  }, []);

  /* Настройки могут поменяться в другой вкладке — синхронизируемся. */
  useEffect(() => {
    const onStorage = (event: StorageEvent) => {
      if (event.key !== null && event.key !== PREFERENCES_KEY) return;
      setStored(readStoredPreferences(browserStorage()));
    };
    window.addEventListener("storage", onStorage);
    return () => window.removeEventListener("storage", onStorage);
  }, []);

  const newYear = mounted ? resolveNewYear(stored.newYear) : false;

  const applied = useMemo(
    () => ({
      locale: stored.locale,
      a11y: stored.a11y,
      a11ySize: stored.a11ySize,
      newYear,
    }),
    [stored.locale, stored.a11y, stored.a11ySize, newYear]
  );

  useIsomorphicLayoutEffect(() => {
    applyPreferencesToDocument(document, applied);
  }, [applied]);

  const update = useCallback((patch: Partial<StoredPreferences>) => {
    setStored((current) => {
      const next = { ...current, ...patch };
      writeStoredPreferences(next, browserStorage());
      return next;
    });
  }, []);

  const setLocale = useCallback((locale: Locale) => update({ locale }), [update]);
  const toggleLocale = useCallback(
    () => update({ locale: stored.locale === "en" ? "ru" : "en" }),
    [stored.locale, update]
  );
  const toggleA11y = useCallback(() => update({ a11y: !stored.a11y }), [stored.a11y, update]);
  const setA11ySize = useCallback(
    (a11ySize: A11yFontSize) => update({ a11ySize }),
    [update]
  );
  const toggleNewYear = useCallback(
    () => update({ newYear: !resolveNewYear(stored.newYear) }),
    [stored.newYear, update]
  );

  const value = useMemo(
    () => ({
      locale: stored.locale,
      a11y: stored.a11y,
      a11ySize: stored.a11ySize,
      newYear,
      newYearSeason: season,
      mounted,
      setLocale,
      toggleLocale,
      toggleA11y,
      setA11ySize,
      toggleNewYear,
    }),
    [
      stored.locale,
      stored.a11y,
      stored.a11ySize,
      newYear,
      season,
      mounted,
      setLocale,
      toggleLocale,
      toggleA11y,
      setA11ySize,
      toggleNewYear,
    ]
  );

  return <PreferencesContext.Provider value={value}>{children}</PreferencesContext.Provider>;
}

export function usePreferences(): PreferencesContextValue {
  return useContext(PreferencesContext);
}
