import { Link } from "react-router-dom";
import { Icon } from "@/shared/ui/icons";
import { SmartLink, isExternalHref } from "@/shared/lib/links";
import { PageArt } from "@/widgets/hero/ReferenceVisuals";
import { useLocale, useT } from "@/shared/i18n";
import {
  categoryLabel,
  getGroup,
  pageBlocks,
  useContent,
  visibleItems,
} from "@/entities/content/model/content";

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
  const t = useT();
  return (
    <nav className="breadcrumbs" aria-label={t("Хлебные крошки")}>
      <Link to="/">{t("Главная")}</Link>{" "}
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
      <div className="container page-hero__container">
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
          <div className="page-hero__art">
            <PageArt variant={variant} art={artIcon} />
          </div>
          {aside ? <div className="page-hero__aside">{aside}</div> : null}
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
  const t = useT();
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
        <span className={chipClass}>{t(item.chip)}</span>
      </div>
      <h3 className="card__title format-card__title">{t(item.title)}</h3>
      <p className="format-card__text">{t(item.text)}</p>
      {item.bullets && item.bullets.length ? (
        <ul className="format-card__list">
          {item.bullets.map((bullet) => (
            <li key={bullet}>{t(bullet)}</li>
          ))}
        </ul>
      ) : null}
      <div className="card__spacer" />
      {item.linkHref ? (
        <LinkArrow href={href || item.linkHref} target={item.linkExternal ? "_blank" : undefined}>
          {t(item.linkLabel || "Подробнее")}
        </LinkArrow>
      ) : null}
    </article>
  );
}

export function DirectionCard({ item, index }: any) {
  const t = useT();
  const locale = useLocale();
  const count = (item.topics || []).length;
  const topicsLabel =
    locale === "en" ? (count === 1 ? "topic" : "topics") : plural(count, "тема", "темы", "тем");
  return (
    <article className={"direction reveal" + (index % 4 ? ` reveal--d${index % 4}` : "")}>
      <div className="direction__top">
        <span className="direction__index">{pad(index)}</span>
        <span className="direction__count">
          {count} {topicsLabel}
        </span>
      </div>
      {item.icon ? (
        <span className="card__icon">
          <Icon name={item.icon} />
        </span>
      ) : null}
      <h3 className="direction__title">{t(item.title)}</h3>
      <ul className="check-list">
        {(item.topics || []).map((topic) => (
          <li key={topic}>{t(topic)}</li>
        ))}
      </ul>
    </article>
  );
}

export function IconCard({ item, index, cardClass = "card card--hover" }: any) {
  const t = useT();
  const hasLink = item.linkLabel && item.linkHref;
  return (
    <article className={`${cardClass} reveal${index % 4 ? ` reveal--d${index % 4}` : ""}`}>
      {item.icon ? (
        <span className="card__icon">
          <Icon name={item.icon} />
        </span>
      ) : null}
      <h3 className="card__title">{t(item.title)}</h3>
      <p className="card__text">{t(item.text)}</p>
      {hasLink ? (
        <>
          <div className="card__spacer" />
          <LinkArrow href={item.linkHref} target={item.linkExternal ? "_blank" : undefined}>
            {t(item.linkLabel)}
          </LinkArrow>
        </>
      ) : null}
    </article>
  );
}

export function NumCard({ item, index }: any) {
  const t = useT();
  const icon = /^mailto:/i.test(item.linkHref || "") ? "mail" : "doc";
  return (
    <div className={"card reveal" + (index % 4 ? ` reveal--d${index % 4}` : "")}>
      <span className="card__num">{pad(index)}</span>
      <h3 className="card__title">{t(item.title)}</h3>
      <p className="card__text">{t(item.text)}</p>
      {item.linkHref ? (
        <LinkArrow href={item.linkHref} icon={icon} target={item.linkExternal ? "_blank" : undefined}>
          {t(item.linkLabel || "Подробнее")}
        </LinkArrow>
      ) : null}
    </div>
  );
}

export function Stat({ item, index = 0, className = "" }: any) {
  const t = useT();
  return (
    <div className={`stat${className ? " " + className : ""}${index ? " reveal reveal--d" + (index % 4) : ""}`}>
      <span className="stat__value">{t(item.value)}</span>
      <span className="stat__label">{t(item.label)}</span>
    </div>
  );
}

export function Step({ item, index }: any) {
  const t = useT();
  return (
    <div className={"step reveal" + (index % 4 ? ` reveal--d${index % 4}` : "")}>
      <span className="step__num">{pad(index)}</span>
      <h3 className="step__title">{t(item.title)}</h3>
      <p className="step__text">{t(item.text)}</p>
    </div>
  );
}

export function Paragraphs({ text }: any) {
  const t = useT();
  return String(text || "")
    .split(/\n\s*\n/)
    .map((part) => part.trim())
    .filter(Boolean)
    .map((part, index) => <p key={index}>{t(part)}</p>);
}

export function FaqItem({ item, index }: any) {
  const t = useT();
  return (
    <details className={"accordion__item reveal" + (index % 4 ? ` reveal--d${index % 4}` : "")}>
      <summary className="accordion__summary">{t(item.question)}</summary>
      <div className="accordion__body">
        <Paragraphs text={item.answer} />
      </div>
    </details>
  );
}

export function NewsCard({ item, index, content }: any) {
  const t = useT();
  const hasImage = Boolean(item.image);
  const label = t(categoryLabel(content, item.category));
  const external = isExternalHref(item.url);
  const title = (
    <>
      {t(item.title)}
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
            alt={t(item.imageAlt || "")}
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
          <span>{t(item.source || "ИнфоТеКС Академия")}</span>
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

/* ------------------------------------------------------------- блоки CMS v2 */

function cmsId(block) {
  return `cms-block-${String(block.id || "new").replace(/[^a-z0-9_-]/gi, "-")}`;
}

function gridForCount(count) {
  if (count <= 2) return "grid--2";
  if (count === 3) return "grid--3";
  return "grid--4";
}

/** Фон секции блока: theme из админки + особый случай «цифры на тёмном». */
function blockSurfaceClass(block) {
  if (block.type === "stats") return " section--dark";
  if (block.theme === "soft") return " section--soft";
  if (block.theme === "dark") return " section--dark";
  return "";
}

/** Надзаголовок секции для коллекции — зависит от шаблона её записей. */
const COLLECTION_EYEBROW = {
  format: "Форматы",
  direction: "Направления",
  iconCard: "Дополнительно",
  numCard: "Дополнительно",
  stat: "Цифры",
  step: "Этапы",
  faq: "Вопросы",
  course: "Программы",
  news: "Новости",
};

/** Карточка курса из коллекции (шаблон course). */
export function CourseCard({ item, index = 0 }: any) {
  const t = useT();
  const href = item.linkHref || item.href || "";
  return (
    <article className={"cs-course reveal" + (index % 4 ? ` reveal--d${index % 4}` : "")}>
      {item.tag ? <span className="cs-course__tag">{t(item.tag)}</span> : null}
      <h3 className="cs-course__title">{t(item.title)}</h3>
      <p className="cs-course__text">{t(item.text)}</p>
      <div className="cs-course__foot">
        <span className="cs-course__meta">{t(item.meta)}</span>
        {href ? (
          <SmartLink className="cs-course__link" href={href}>
            {t("Подробнее")} →
          </SmartLink>
        ) : null}
      </div>
    </article>
  );
}

/**
 * Блоки страницы из админки (CMS v2).
 * page — id встроенной страницы ("index.html"), путь ("/grants") или slug.
 * Если content не передан, берётся из ContentProvider.
 */
export function PageBlocks({ content: providedContent, page }: any) {
  const { content: contextContent } = useContent();
  const content = providedContent || contextContent;
  const blocks = pageBlocks(content, page);

  if (!blocks.length) return null;

  return (
    <>
      {blocks.map((block) => (
        <CmsBlock key={block.id} block={block} content={content} />
      ))}
    </>
  );
}

/** Единый рендерер одного блока страницы. */
export function CmsBlock({ block, content }: any) {
  if (!block || typeof block !== "object") return null;
  if (block.type === "collection") return <CollectionBlock block={block} content={content} />;
  if (block.type === "news") return <NewsBlock block={block} content={content} />;
  return <CustomBlock block={block} />;
}

/** Блок-коллекция: секция с записями выбранной коллекции. */
function CollectionBlock({ block, content }) {
  const t = useT();
  const group = getGroup(content, block.collectionId);
  if (!group) return null;

  const items = visibleItems(group.items);
  if (!items.length) return null;

  const template = COLLECTION_EYEBROW[group.template] ? group.template : "iconCard";
  const id = cmsId(block);
  const title = t(block.title || group.title);
  const lead = t(block.lead || group.description);
  const sectionClass =
    template === "stat"
      ? " section--dark"
      : block.theme === "dark"
        ? " section--dark"
        : block.theme === "soft"
          ? " section--soft"
          : "";
  /* Необязательные настройки оформления коллекции из схемы (grid/cardClass). */
  const grid =
    typeof group.grid === "string" && /^grid--(2|3|4)$/.test(group.grid)
      ? group.grid
      : gridForCount(items.length);
  const cardClass =
    group.cardClass || (block.theme === "dark" ? "card card--dark" : "card card--hover");

  let body = null;

  if (template === "format") {
    body = (
      <div className={`grid ${grid}`}>
        {items.map((item, index) => (
          <FormatCard key={item.id || index} item={item} index={index} />
        ))}
      </div>
    );
  } else if (template === "direction") {
    body = (
      <div className={`grid ${grid}`}>
        {items.map((item, index) => (
          <DirectionCard key={item.id || index} item={item} index={index} />
        ))}
      </div>
    );
  } else if (template === "numCard") {
    body = (
      <div className={`grid ${grid}`}>
        {items.map((item, index) => (
          <NumCard key={item.id || index} item={item} index={index} />
        ))}
      </div>
    );
  } else if (template === "stat") {
    body = (
      <div className={`grid ${grid}`}>
        {items.map((item, index) => (
          <Stat key={item.id || index} item={item} index={index} />
        ))}
      </div>
    );
  } else if (template === "step") {
    body = (
      <div className="steps">
        {items.map((item, index) => (
          <Step key={item.id || index} item={item} index={index} />
        ))}
      </div>
    );
  } else if (template === "faq") {
    body = (
      <div className="accordion">
        {items.map((item, index) => (
          <FaqItem key={item.id || index} item={item} index={index} />
        ))}
      </div>
    );
  } else if (template === "course") {
    body = (
      <div className={`grid ${grid}`}>
        {items.map((item, index) => (
          <CourseCard key={item.id || index} item={item} index={index} />
        ))}
      </div>
    );
  } else if (template === "news") {
    body = (
      <div className="news-grid">
        {items.map((item, index) => (
          <NewsCard key={item.id || index} item={item} index={index} content={content} />
        ))}
      </div>
    );
  } else {
    body = (
      <div className={`grid ${grid}`}>
        {items.map((item, index) => (
          <IconCard key={item.id || index} item={item} index={index} cardClass={cardClass} />
        ))}
      </div>
    );
  }

  return (
    <section
      className={`section${sectionClass}`}
      aria-labelledby={title ? id : undefined}
      data-cms-block="collection"
      data-cms-block-id={block.id}
    >
      <div className={"container" + (template === "faq" ? " container--narrow" : "")}>
        {title ? (
          <SectionHead
            eyebrow={t(COLLECTION_EYEBROW[template])}
            title={title}
            titleId={id}
            lead={lead}
          />
        ) : null}
        {body}
      </div>
    </section>
  );
}

/** Блок-лента новостей: последние видимые новости сайта. */
function NewsBlock({ block, content }) {
  const t = useT();
  const limit = Number(block.limit) > 0 ? Math.round(Number(block.limit)) : 3;
  const items = visibleItems(content && content.news)
    .slice()
    .sort((left, right) => String(right.date || "").localeCompare(String(left.date || "")))
    .slice(0, limit);

  if (!items.length) return null;

  const id = cmsId(block);

  return (
    <section
      className={`section${blockSurfaceClass(block)}`}
      aria-labelledby={id}
      data-cms-block="news"
      data-cms-block-id={block.id}
    >
      <div className="container">
        <SectionHead
          eyebrow={t("Новости")}
          title={t(block.title || "Новости Академии")}
          titleId={id}
          lead={block.lead ? t(block.lead) : block.lead}
        />
        <div className="news-grid">
          {items.map((item, index) => (
            <NewsCard key={item.id || index} item={item} index={index} content={content} />
          ))}
        </div>
      </div>
    </section>
  );
}

/** Универсальные блоки cards/checklist/text/stats/faq (бывший CustomSections). */
function CustomBlock({ block }) {
  const t = useT();
  const id = cmsId(block);
  const items = Array.isArray(block.items) ? block.items : [];
  const themeClass = blockSurfaceClass(block);
  const grid = gridForCount(items.length);

  return (
    <section
      className={`section${themeClass}`}
      aria-labelledby={id}
      data-cms-custom-section
      data-cms-block={block.type}
      data-cms-block-id={block.id}
    >
      <div className={"container" + (block.type === "faq" ? " container--narrow" : "")}>
        {block.type === "cards" ? (
          <>
            <SectionHead
              eyebrow={t("Дополнительно")}
              title={t(block.title || "")}
              titleId={id}
              lead={block.lead ? t(block.lead) : block.lead}
            />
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
                  <h3 className="card__title">{t(item.title)}</h3>
                  <p className="card__text">{t(item.text)}</p>
                  {item.linkLabel && item.linkHref ? (
                    <>
                      <div className="card__spacer" />
                      <LinkArrow href={item.linkHref} target={item.linkExternal ? "_blank" : undefined}>
                        {t(item.linkLabel)}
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
              <p className="eyebrow">{t("Дополнительно")}</p>
              <h2 id={id}>{t(block.title || "")}</h2>
              {block.lead ? <p className="lead">{t(block.lead)}</p> : null}
            </div>
            <div className="card card--flat reveal">
              <ul className="check-list">
                {items.map((item, index) => (
                  <li key={item.id || index}>{t(item.text)}</li>
                ))}
              </ul>
            </div>
          </div>
        ) : null}

        {block.type === "text" ? (
          <div className="split">
            <div className="stack reveal">
              <p className="eyebrow">{t("Дополнительно")}</p>
              <h2 id={id}>{t(block.title || "")}</h2>
              {block.lead ? <p className="lead">{t(block.lead)}</p> : null}
            </div>
            <div className="stack reveal">
              <Paragraphs text={items.length ? items.map((item) => item.text).join("\n\n") : block.paragraphs} />
            </div>
          </div>
        ) : null}

        {block.type === "stats" ? (
          <>
            <SectionHead
              eyebrow={t("Цифры")}
              title={t(block.title || "")}
              titleId={id}
              lead={block.lead ? t(block.lead) : block.lead}
            />
            <div className="stats">
              {items.map((item, index) => (
                <Stat key={item.id || index} item={item} index={index} />
              ))}
            </div>
          </>
        ) : null}

        {block.type === "faq" ? (
          <>
            <SectionHead
              eyebrow={t("Вопросы")}
              title={t(block.title || "")}
              titleId={id}
              lead={block.lead ? t(block.lead) : block.lead}
            />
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
