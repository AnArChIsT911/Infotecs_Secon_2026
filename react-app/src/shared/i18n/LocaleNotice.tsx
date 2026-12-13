import { usePreferences } from "@/shared/preferences";

/**
 * Плашка для интерактивных инструментов, которые пока переведены только
 * на русский (конструктор обучения, навигатор ролей, портфолио).
 * Показывается только в английской версии сайта.
 */
export function LocaleNotice() {
  const { locale, setLocale } = usePreferences();

  if (locale !== "en") return null;

  return (
    <div className="locale-notice" role="note">
      <div className="container locale-notice__inner">
        <p>
          This interactive tool is currently available in Russian only. Navigation,
          page titles and the rest of the website are translated.
        </p>
        <button type="button" className="locale-notice__action" onClick={() => setLocale("ru")}>
          Switch to Russian
        </button>
      </div>
    </div>
  );
}
