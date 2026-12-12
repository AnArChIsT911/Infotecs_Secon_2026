import { Link } from "react-router-dom";
import { Icon } from "@/shared/ui/icons";
import { SmartLink, isExternalHref } from "@/shared/lib/links";
import { categoryLabel, visibleItems } from "@/entities/content/model/content";

export function pad(index) {
  return String(index + 1).padStart(2, "0");
}

export function plural(count, one, few, many) {
  const n = Math.abs(count) % 100;
  const n1 = n % 10;
  if (n > 10 && n < 20) return many;
  if (n1 > 1 && n1 < 5) return few;
  if (n1 === 1) return one;
  return many;
}

export function formatDate(value) {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(value || ""));
  if (!match) return value || "";
  return `${match[3]}.${match[2]}.${match[1]}`;
}

export function revealClass(index, extra = "") {
  const delay = index % 4;
  return `${extra} reveal${delay ? ` reveal--d${delay}` : ""}`.trim();
}

export function revealDelay(index) {
  const delay = index % 4;
  return delay ? { "data-delay": String(delay) } : {};
}

export function Eyebrow({ num, children }: any) {
  return (
    <p className="eyebrow">
      {num ? <span className="eyebrow__num">{num}</span> : null} {children}
    </p>
  );
}

export function SectionHead({ num, eyebrow, title, titleId, lead, action, center }: any) {
  return (
    <div className={"section-head" + (center ? " section-head--center" : "")}>
      {eyebrow ? <Eyebrow num={num}>{eyebrow}</Eyebrow> : null}
      <h2 id={titleId}>{title}</h2>
      {lead ? <p className="section-head__lead">{lead}</p> : null}
      {action}
    </div>
  );
}

export function Section({
  soft,
  tight,
  dark,
  narrow,
  statsSplit,
  newsSplit,
  className = "",
  children,
  label,
}: any) {
  const classes = [
    "section",
    soft ? "section--soft" : "",
    tight ? "section--tight" : "",
    dark ? "section--dark" : "",
    statsSplit ? "section--stats-split" : "",
    newsSplit ? "section--news-split" : "",
    className,
  ]
    .filter(Boolean)
    .join(" ");

  return (
    <section className={classes} aria-labelledby={label}>
      <div className={"container" + (narrow ? " container--narrow" : "")}>{children}</div>
    </section>
  );
}

export function Breadcrumbs({ current }: any) {
  return (
    <nav className="breadcrumbs" aria-label="Хлебные крошки">
      <Link to="/">Главная</Link>{" "}
      <span className="breadcrumbs__sep" aria-hidden="true">
        /
      </span>{" "}
      <span>{current}</span>
    </nav>
  );
}

export function PageHero({
  variant,
  num,
  eyebrow,
  title,
  titleId = "page-title",
  lead,
  actions,
  aside,
  features,
  artIcon = "graduation",
  breadcrumb,
  solo,
}: any) {
  return (
    <section className={`page-hero page-hero--${variant}`}>
      <div className="container">
        {breadcrumb ? <Breadcrumbs current={breadcrumb} /> : null}
        <div className={"page-hero__inner" + (solo ? " page-hero__inner--solo" : "")}>
          <div className="page-hero__content">
            <Eyebrow num={num}>{eyebrow}</Eyebrow>
            <h1 className="page-hero__title" id={titleId}>
              {title}
            </h1>
            {lead ? <p className="page-hero__lead">{lead}</p> : null}
            {actions ? <div className="page-hero__actions">{actions}</div> : null}
          </div>
          {aside ? (
            <div className="page-hero__aside">{aside}</div>
          ) : (
            <div className="page-hero__art" aria-hidden="true">
              <span className="page-hero__art-icon">
                <Icon name={artIcon} />
              </span>
            </div>
          )}
        </div>
        {features && features.length ? (
          <ul className="page-hero__features">
            {features.map((feature) => (
              <li className="page-hero__feature" key={feature.label}>
                <Icon name={feature.icon} />
                <span>{feature.label}</span>
              </li>
            ))}
          </ul>
        ) : null}
      </div>
    </section>
  );
}

export function LinkArrow({ href, children, light, icon = "arrow", className = "", ...rest }: any) {
  return (
    <SmartLink href={href} className={`link-arrow${light ? " link-arrow--light" : ""} ${className}`.trim()} {...rest}>
      {children} <Icon name={icon} />
    </SmartLink>
  );
}

export function FormatCard({ item, index, href }: any) {
  const chipClass = item.chipVariant === "accent" ? "chip chip--accent" : "chip chip--brand";
  const artIcon = ["graduation", "doc", "rocket"][index % 3];
  return (
    <article
      className={
        "card card--hover format-card" +
        (item.accent ? " format-card--accent" : "") +
        " reveal" +
        (index % 4 ? ` reveal--d${index % 4}` : "")
      }
    >
      <div className="format-card__meta">
        <span className="format-card__meta-icon" aria-hidden="true">
          <Icon name={artIcon} />
        </span>
        <span className="card__num">{pad(index)}</span>
        <span className={chipClass}>{item.chip}</span>
      </div>
      <h3 className="card__title format-card__title">{item.title}</h3>
      <p className="format-card__text">{item.text}</p>
      {item.bullets && item.bullets.length ? (
        <ul className="format-card__list">
          {item.bullets.map((bullet) => (
            <li key={bullet}>{bullet}</li>
          ))}
        </ul>
      ) : null}
      <div className="card__spacer" />
      {item.linkHref ? (
        <LinkArrow href={href || item.linkHref} target={item.linkExternal ? "_blank" : undefined}>
          {item.linkLabel || "Подробнее"}
        </LinkArrow>
      ) : null}
    </article>
  );
}

export function DirectionCard({ item, index }: any) {
  const count = (item.topics || []).length;
  return (
    <article className={"direction reveal" + (index % 4 ? ` reveal--d${index % 4}` : "")}>
      <div className="direction__top">
        <span className="direction__index">{pad(index)}</span>
        <span className="direction__count">
          {count} {plural(count, "тема", "темы", "тем")}
        </span>
      </div>
      {item.icon ? (
        <span className="card__icon">
          <Icon name={item.icon} />
        </span>
      ) : null}
      <h3 className="direction__title">{item.title}</h3>
      <ul className="check-list">
        {(item.topics || []).map((topic) => (
          <li key={topic}>{topic}</li>
        ))}
      </ul>
    </article>
  );
}

export function IconCard({ item, index, cardClass = "card card--hover" }: any) {
  const hasLink = item.linkLabel && item.linkHref;
  return (
    <article className={`${cardClass} reveal${index % 4 ? ` reveal--d${index % 4}` : ""}`}>
      {item.icon ? (
        <span className="card__icon">
          <Icon name={item.icon} />
        </span>
      ) : null}
      <h3 className="card__title">{item.title}</h3>
      <p className="card__text">{item.text}</p>
      {hasLink ? (
        <>
          <div className="card__spacer" />
          <LinkArrow href={item.linkHref} target={item.linkExternal ? "_blank" : undefined}>
            {item.linkLabel}
          </LinkArrow>
        </>
      ) : null}
    </article>
  );
}

export function NumCard({ item, index }: any) {
  const icon = /^mailto:/i.test(item.linkHref || "") ? "mail" : "doc";
  return (
    <div className={"card reveal" + (index % 4 ? ` reveal--d${index % 4}` : "")}>
      <span className="card__num">{pad(index)}</span>
      <h3 className="card__title">{item.title}</h3>
      <p className="card__text">{item.text}</p>
      {item.linkHref ? (
        <LinkArrow href={item.linkHref} icon={icon} target={item.linkExternal ? "_blank" : undefined}>
          {item.linkLabel || "Подробнее"}
        </LinkArrow>
      ) : null}
    </div>
  );
}

export function Stat({ item, index = 0, className = "" }: any) {
  return (
    <div className={`stat${className ? " " + className : ""}${index ? " reveal reveal--d" + (index % 4) : ""}`}>
      <span className="stat__value">{item.value}</span>
      <span className="stat__label">{item.label}</span>
    </div>
  );
}

export function Step({ item, index }: any) {
  return (
    <div className={"step reveal" + (index % 4 ? ` reveal--d${index % 4}` : "")}>
      <h3 className="step__title">{item.title}</h3>
      <p className="step__text">{item.text}</p>
    </div>
  );
}

export function Paragraphs({ text }: any) {
  return String(text || "")
    .split(/\n\s*\n/)
    .map((part) => part.trim())
    .filter(Boolean)
    .map((part, index) => <p key={index}>{part}</p>);
}

export function FaqItem({ item, index }: any) {
  return (
    <details className={"accordion__item reveal" + (index % 4 ? ` reveal--d${index % 4}` : "")}>
      <summary className="accordion__summary">{item.question}</summary>
      <div className="accordion__body">
        <Paragraphs text={item.answer} />
      </div>
    </details>
  );
}

export function NewsCard({ item, index, content }: any) {
  const hasImage = Boolean(item.image);
  const label = categoryLabel(content, item.category);
  const external = isExternalHref(item.url);
  const title = (
    <>
      {item.title}
    </>
  );

  return (
    <article
      className={`news-card${hasImage ? " news-card--image" : ""} reveal${
        index % 4 ? ` reveal--d${index % 4}` : ""
      }`}
    >
      <div className={"news-card__cover" + (hasImage ? " news-card__cover--image" : "")}>
        {hasImage ? (
          <img
            className="news-card__img"
            src={item.image}
            alt={item.imageAlt || ""}
            loading="lazy"
            decoding="async"
          />
        ) : null}
        <span className="news-card__date">{formatDate(item.date)}</span>
        <span className="news-card__tag">{label}</span>
      </div>
      <div className="news-card__body">
        <h3 className="news-card__title">
          {external ? (
            <a href={item.url} target="_blank" rel="noopener">
              {title}
            </a>
          ) : (
            <SmartLink href={item.url}>{title}</SmartLink>
          )}
        </h3>
        <div className="news-card__foot">
          <span>{label}</span>
          <span aria-hidden="true">·</span>
          <span>{item.source || "ИнфоТеКС Академия"}</span>
        </div>
      </div>
    </article>
  );
}

export function CtaPanel({ title, text, actions, id }: any) {
  return (
    <div className="cta-panel reveal">
      <div>
        <h2 className="cta-panel__title" id={id}>
          {title}
        </h2>
        {typeof text === "string" ? <p className="cta-panel__text">{text}</p> : text}
      </div>
      <div className="cta-panel__actions">{actions}</div>
    </div>
  );
}

/** Отрисовка дополнительных разделов из админки. */
export function CustomSections({ content, page }: any) {
  const blocks = (content.customSections || []).filter(
    (block) => block && block.visible !== false && block.page === page
  );

  return blocks.map((block) => <CustomSection key={block.id} block={block} />);
}

function CustomSection({ block }) {
  const id = `cms-section-${String(block.id || "new").replace(/[^a-z0-9_-]/gi, "-")}`;
  const items = Array.isArray(block.items) ? block.items : [];
  const themeClass =
    block.type === "stats"
      ? " section--dark"
      : block.theme === "soft"
        ? " section--soft"
        : block.theme === "dark"
          ? " section--dark"
          : "";
  const grid = items.length <= 2 ? "grid--2" : items.length === 3 ? "grid--3" : "grid--4";

  return (
    <section
      className={`section${themeClass}`}
      aria-labelledby={id}
      data-cms-custom-section
    >
      <div className={"container" + (block.type === "faq" ? " container--narrow" : "")}>
        {block.type === "cards" ? (
          <>
            <SectionHead eyebrow="Дополнительно" title={block.title} titleId={id} lead={block.lead} />
            <div className={`grid ${grid}`}>
              {items.map((item, index) => (
                <article
                  key={item.id || index}
                  className={`card ${block.theme === "dark" ? "card--dark" : "card--hover"} reveal${
                    index % 4 ? ` reveal--d${index % 4}` : ""
                  }`}
                >
                  {item.icon ? (
                    <span className="card__icon">
                      <Icon name={item.icon} />
                    </span>
                  ) : null}
                  <h3 className="card__title">{item.title}</h3>
                  <p className="card__text">{item.text}</p>
                  {item.linkLabel && item.linkHref ? (
                    <>
                      <div className="card__spacer" />
                      <LinkArrow href={item.linkHref} target={item.linkExternal ? "_blank" : undefined}>
                        {item.linkLabel}
                      </LinkArrow>
                    </>
                  ) : null}
                </article>
              ))}
            </div>
          </>
        ) : null}

        {block.type === "checklist" ? (
          <div className="split">
            <div className="stack reveal">
              <p className="eyebrow">Дополнительно</p>
              <h2 id={id}>{block.title}</h2>
              {block.lead ? <p className="lead">{block.lead}</p> : null}
            </div>
            <div className="card card--flat reveal">
              <ul className="check-list">
                {items.map((item, index) => (
                  <li key={item.id || index}>{item.text}</li>
                ))}
              </ul>
            </div>
          </div>
        ) : null}

        {block.type === "text" ? (
          <div className="split">
            <div className="stack reveal">
              <p className="eyebrow">Дополнительно</p>
              <h2 id={id}>{block.title}</h2>
              {block.lead ? <p className="lead">{block.lead}</p> : null}
            </div>
            <div className="stack reveal">
              <Paragraphs text={items.length ? items.map((item) => item.text).join("\n\n") : block.paragraphs} />
            </div>
          </div>
        ) : null}

        {block.type === "stats" ? (
          <>
            <SectionHead eyebrow="Цифры" title={block.title} titleId={id} lead={block.lead} />
            <div className="stats">
              {items.map((item, index) => (
                <Stat key={item.id || index} item={item} index={index} />
              ))}
            </div>
          </>
        ) : null}

        {block.type === "faq" ? (
          <>
            <SectionHead eyebrow="Вопросы" title={block.title} titleId={id} lead={block.lead} />
            <div className="accordion">
              {items.map((item, index) => (
                <FaqItem key={item.id || index} item={item} index={index} />
              ))}
            </div>
          </>
        ) : null}
      </div>
    </section>
  );
}

export function groupCards(content: any, id: string, renderItem: any, { limit, gridClass }: any = {}) {
  const group = content.groups ? content.groups[id] : null;
  if (!group) return null;
  let items = visibleItems(group.items);
  if (limit) items = items.slice(0, limit);
  return items.map((item, index) => renderItem(item, index, group));
}
