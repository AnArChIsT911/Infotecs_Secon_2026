import { Icon } from "@/shared/ui/icons";
import { useT } from "@/shared/i18n";
import { usePreferences } from "./index";

/**
 * Переключатели отображения в шапке: язык страницы, версия для слабовидящих
 * и сезонная новогодняя тема.
 *
 * Новогодняя кнопка показывается только с 1 декабря по 31 января: сезон
 * вычисляется на клиенте, поэтому статический HTML от даты сборки не зависит.
 * `compact` прячет текстовые подписи (мобильная шапка, auth-страницы).
 */
export function PreferencesControls({ compact = false }: { compact?: boolean }) {
  const t = useT();
  const {
    locale,
    setLocale,
    a11y,
    toggleA11y,
    newYear,
    newYearSeason,
    toggleNewYear,
  } = usePreferences();

  return (
    <div
      className={`site-tools${compact ? " site-tools--compact" : ""}`}
      role="group"
      aria-label={t("Настройки отображения")}
    >
      <div className="lang-switch" role="group" aria-label={t("Язык страницы")}>
        <button
          type="button"
          className={"lang-switch__btn" + (locale === "ru" ? " is-active" : "")}
          lang="ru"
          aria-pressed={locale === "ru"}
          aria-label={t("Русская версия страницы")}
          title={t("Русская версия страницы")}
          onClick={() => setLocale("ru")}
        >
          RU
        </button>
        <button
          type="button"
          className={"lang-switch__btn" + (locale === "en" ? " is-active" : "")}
          lang="en"
          aria-pressed={locale === "en"}
          aria-label={t("Английская версия страницы")}
          title={t("Английская версия страницы")}
          onClick={() => setLocale("en")}
        >
          EN
        </button>
      </div>

      <button
        type="button"
        className={"tool-btn" + (a11y ? " is-active" : "")}
        aria-pressed={a11y}
        aria-label={a11y ? t("Обычная версия") : t("Версия для слабовидящих")}
        title={a11y ? t("Обычная версия") : t("Версия для слабовидящих")}
        onClick={toggleA11y}
      >
        <Icon name={a11y ? "eyeOff" : "eye"} />
        <span className="tool-btn__label">
          {a11y ? t("Обычная версия") : t("Для слабовидящих")}
        </span>
      </button>

      {newYearSeason ? (
        <button
          type="button"
          className={"tool-btn tool-btn--snow" + (newYear ? " is-active" : "")}
          aria-pressed={newYear}
          aria-label={t("Новогодняя тема")}
          title={newYear ? t("Выключить новогоднюю тему") : t("Включить новогоднюю тему")}
          onClick={toggleNewYear}
        >
          <Icon name="snowflake" />
          <span className="tool-btn__label">{t("Новый год")}</span>
        </button>
      ) : null}
    </div>
  );
}
