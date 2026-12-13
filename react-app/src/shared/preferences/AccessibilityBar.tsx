import { A11Y_SIZES } from "./model";
import { usePreferences } from "./index";
import { useT } from "@/shared/i18n";

const SIZE_LABELS: Record<string, { short: string; aria: string }> = {
  m: { short: "A", aria: "Обычный шрифт" },
  l: { short: "A+", aria: "Крупный шрифт" },
  xl: { short: "A++", aria: "Очень крупный шрифт" },
};

/**
 * Верхняя панель версии для слабовидящих: размер шрифта и возврат
 * к обычной версии сайта. Показывается только при включённом режиме.
 */
export function AccessibilityBar() {
  const t = useT();
  const { a11y, a11ySize, setA11ySize, toggleA11y } = usePreferences();

  if (!a11y) return null;

  return (
    <div className="a11y-bar" role="region" aria-label={t("Версия для слабовидящих")}>
      <div className="container a11y-bar__inner">
        <span className="a11y-bar__title">
          <span className="a11y-bar__badge">A</span>
          {t("Версия для слабовидящих")}
        </span>

        <div className="a11y-bar__sizes" role="group" aria-label={t("Размер шрифта")}>
          <span className="a11y-bar__sizes-label">{t("Размер шрифта")}:</span>
          {A11Y_SIZES.map((size) => (
            <button
              key={size}
              type="button"
              className={"a11y-bar__size" + (a11ySize === size ? " is-active" : "")}
              aria-pressed={a11ySize === size}
              aria-label={t(SIZE_LABELS[size].aria)}
              title={t(SIZE_LABELS[size].aria)}
              onClick={() => setA11ySize(size)}
            >
              {SIZE_LABELS[size].short}
            </button>
          ))}
        </div>

        <button type="button" className="a11y-bar__exit" onClick={toggleA11y}>
          {t("Обычная версия")}
        </button>
      </div>
    </div>
  );
}
