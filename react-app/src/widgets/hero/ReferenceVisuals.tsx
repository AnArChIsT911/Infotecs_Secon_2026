import { Icon } from "@/shared/ui/icons";
import { BrandArt } from "@/shared/ui/brand-art";
import { useT } from "@/shared/i18n";

/**
 * Hero-графика в плоском фирменном стиле: белая панель с 3D-иллюстрацией,
 * белая карточка программы и плоская пиксельная мозаика из цветов брендбука.
 * Без стекла, свечений и вращений.
 */
export function HeroVisual() {
  const t = useT();
  return (
    <div className="hero-art" aria-hidden="true">
      <div className="hero-art__mosaic">
        {Array.from({ length: 16 }).map((_, index) => (
          <span key={index} />
        ))}
      </div>

      <div className="hero-art__figure">
        <BrandArt name="grants" className="hero-art__object" />
      </div>

      <div className="hero-art__card">
        <span className="hero-art__kicker">{t("Программа 2026")}</span>
        <strong>{t("Академия ИнфоТеКС")}</strong>
        <p>{t("Стажировки, гранты и акселератор в одном месте")}</p>
        <ul className="hero-art__rows">
          <li>
            <span>{t("Гранты на исследования")}</span>
            <b>{t("до 1 млн ₽")}</b>
          </li>
          <li>
            <span>{t("Акселератор команд вузов")}</span>
            <b>{t("3 месяца")}</b>
          </li>
          <li>
            <span>{t("Стажировки в АО «ИнфоТеКС»")}</span>
            <b>{t("5 городов")}</b>
          </li>
        </ul>
      </div>
    </div>
  );
}

/**
 * Иллюстрация внутренних страниц: белая панель с 3D-объектом и плоская
 * пиксельная мозаика — в одном визуальном языке с главной.
 */
export function PageArt({ variant = "default", art }: { variant?: string; art?: string }) {
  const name = art || variant;
  return (
    <div className="page-art" aria-hidden="true">
      <div className="page-art__mosaic">
        {Array.from({ length: 12 }).map((_, index) => (
          <span key={index} />
        ))}
      </div>
      <div className="page-art__panel">
        <BrandArt name={name} className="page-art__object" />
      </div>
    </div>
  );
}

/** Строка преимуществ под hero. */
export function Advantages({ items }: any) {
  const t = useT();
  return (
    <section className="advantages" aria-labelledby="advantages-title">
      <div className="container advantages__inner">
        <h2 className="advantages__title" id="advantages-title">
          {t("Наши")} <span>{t("преимущества")}</span>
        </h2>
        <div className="advantages__items">
          {items.map((item) => (
            <div className="advantage" key={item.title}>
              <span className="advantage__icon">
                <Icon name={item.icon} />
              </span>
              <div>
                <h3>{t(item.title)}</h3>
                <p>{t(item.text)}</p>
              </div>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}
