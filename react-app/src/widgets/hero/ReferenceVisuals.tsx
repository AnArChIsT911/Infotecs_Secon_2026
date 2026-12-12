import { Icon } from "@/shared/ui/icons";

/** Крупные ленты и мозаика на фоне hero — как в референсах. */
export function HeroDecor() {
  return (
    <div className="hero-decor" aria-hidden="true">
      <svg viewBox="0 0 1440 900" preserveAspectRatio="xMidYMid slice">
        <defs>
          <linearGradient id="ref-ribbon-a" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0" stopColor="#7beaff" stopOpacity="0.55" />
            <stop offset="0.55" stopColor="#2bb8ff" stopOpacity="0.22" />
            <stop offset="1" stopColor="#b06bff" stopOpacity="0.24" />
          </linearGradient>
          <linearGradient id="ref-ribbon-b" x1="1" y1="0" x2="0" y2="1">
            <stop offset="0" stopColor="#9df7ff" stopOpacity="0.4" />
            <stop offset="1" stopColor="#1d7be0" stopOpacity="0.05" />
          </linearGradient>
          <linearGradient id="ref-square" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0" stopColor="#9ef4ff" stopOpacity="0.3" />
            <stop offset="1" stopColor="#43c8ff" stopOpacity="0.06" />
          </linearGradient>
        </defs>

        <path
          d="M-120 640C170 420 390 760 700 590s460-420 820-300"
          fill="none"
          stroke="url(#ref-ribbon-a)"
          strokeWidth="92"
          strokeLinecap="round"
        />
        <path
          d="M-80 780C240 600 430 880 760 700s470-330 780-250"
          fill="none"
          stroke="url(#ref-ribbon-b)"
          strokeWidth="34"
          strokeLinecap="round"
        />

        <g fill="url(#ref-square)">
          <rect x="1080" y="120" width="82" height="82" rx="10" />
          <rect x="1172" y="212" width="120" height="120" rx="12" />
          <rect x="1302" y="120" width="58" height="58" rx="8" />
          <rect x="1050" y="290" width="54" height="54" rx="8" />
          <rect x="120" y="740" width="64" height="64" rx="9" />
          <rect x="194" y="814" width="98" height="98" rx="11" />
        </g>
      </svg>
    </div>
  );
}

/** Композиция справа в hero: стеклянная плитка, карточка и плавающие бейджи. */
export function HeroVisual() {
  return (
    <div className="hero-art" aria-hidden="true">
      <span className="hero-art__halo" />
      <span className="hero-art__ring" />
      <div className="hero-art__frame">
        <span className="hero-art__icon">
          <Icon name="graduation" />
        </span>
      </div>

      <div className="hero-art__card">
        <span className="hero-art__kicker">Программа 2026</span>
        <strong>Академия ИнфоТеКС</strong>
        <p>Стажировки, гранты и акселератор в одном месте</p>
        <ul className="hero-art__rows">
          <li>
            <span>Гранты на исследования</span>
            <b>до 1 млн ₽</b>
          </li>
          <li>
            <span>Акселератор команд вузов</span>
            <b>3 месяца</b>
          </li>
          <li>
            <span>Стажировки в АО «ИнфоТеКС»</span>
            <b>5 городов</b>
          </li>
        </ul>
      </div>
    </div>
  );
}
/** Строка преимуществ под hero. */
export function Advantages({ items }: any) {
  return (
    <section className="advantages" aria-labelledby="advantages-title">
      <div className="container advantages__inner">
        <h2 className="advantages__title" id="advantages-title">
          Наши <span>преимущества</span>
        </h2>
        <div className="advantages__items">
          {items.map((item) => (
            <div className="advantage" key={item.title}>
              <span className="advantage__icon">
                <Icon name={item.icon} />
              </span>
              <div>
                <h3>{item.title}</h3>
                <p>{item.text}</p>
              </div>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}
