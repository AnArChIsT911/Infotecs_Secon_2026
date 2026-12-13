// @ts-nocheck
/* ----------------------------------------------------------------------------
   Предпросмотр карточек в iframe. Собирает HTML теми же классами, что и сайт,
   а стили сайта приходят строками через Vite `?inline`.
   -------------------------------------------------------------------------- */

import tokensCss from "@/shared/styles/site/tokens.css?inline";
import baseCss from "@/shared/styles/site/base.css?inline";
import componentsCss from "@/shared/styles/site/components.css?inline";
import pagesCss from "@/shared/styles/site/pages.css?inline";
import themeCss from "@/shared/styles/site/theme.css?inline";

const SITE_CSS = [tokensCss, baseCss, componentsCss, pagesCss, themeCss]
  .join("\n")
  .replace(/<\/style/gi, "<\\/style");

const PREVIEW_CSS = `
html { scroll-behavior: auto; }
body { margin: 0; padding: 16px; background: var(--bg); color: var(--text); }
.section { padding: 0 !important; }
.container, .container--narrow { max-width: none; padding: 0; }
.grid { gap: 12px; }
.reveal { opacity: 1 !important; transform: none !important; transition: none !important; }
.step::before { position: static; display: block; padding: 0; background: none; }
.section--dark.step-wrap { background: var(--surface-dark); border-radius: 16px; padding: 22px !important; }
/* Карточка курса: минимальный набор стилей, чтобы превью не зависело от модуля. */
.cs-course { display: flex; flex-direction: column; gap: 6px; padding: 18px; border: 1px solid var(--line-soft); border-radius: 16px; background: var(--surface); }
.cs-course__tag { align-self: flex-start; padding: 2px 8px; border-radius: 999px; background: var(--brand-soft); color: var(--brand-strong); font-size: 11px; font-weight: 600; }
.cs-course__title { margin: 0; font-size: 1.05rem; color: var(--text-strong); }
.cs-course__text { margin: 0; font-size: 0.9rem; color: var(--text-muted); }
.cs-course__foot { display: flex; flex-wrap: wrap; align-items: center; justify-content: space-between; gap: 8px; margin-top: auto; padding-top: 8px; }
.cs-course__meta { font-size: 0.78rem; color: var(--text-muted); }
.cs-course__link { display: inline-flex; align-items: center; gap: 6px; font-size: 0.85rem; font-weight: 600; color: var(--brand-strong); text-decoration: none; }
.cs-course__link svg { width: 15px; height: 15px; }
`;

const ESCAPES = {
  "&": "&amp;",
  "<": "&lt;",
  ">": "&gt;",
  '"': "&quot;",
  "'": "&#39;",
};

export function escapeHtml(value) {
  return String(value === undefined || value === null ? "" : value).replace(
    /[&<>"']/g,
    (character) => ESCAPES[character]
  );
}

const SVG_OPEN =
  '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" ' +
  'stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false">';
const SVG_CLOSE = "</svg>";

const PATHS = {
  stack:
    '<path d="m12 3 9 5-9 5-9-5 9-5Z"/><path d="m3 12.5 9 5 9-5"/><path d="m3 17 9 5 9-5"/>',
  shield:
    '<path d="m12 3 7 3v6c0 4.4-3 7.9-7 9-4-1.1-7-4.6-7-9V6l7-3Z"/><path d="m9 12 2 2 4-4"/>',
  atom:
    '<circle cx="12" cy="12" r="2.1"/><ellipse cx="12" cy="12" rx="9" ry="4" transform="rotate(30 12 12)"/>' +
    '<ellipse cx="12" cy="12" rx="9" ry="4" transform="rotate(-30 12 12)"/>',
  briefcase:
    '<rect x="3" y="7.5" width="18" height="12" rx="2.6"/><path d="M8.5 7.5V6.2a2 2 0 0 1 2-2h3a2 2 0 0 1 2 2v1.3"/>' +
    '<path d="M3 12.6h18"/>',
  doc:
    '<path d="M14 3H7a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V8l-5-5Z"/><path d="M14 3v5h5"/>' +
    '<path d="M9 13h6M9 17h4"/>',
  rocket:
    '<path d="M13.5 4.5c2.5-1.2 5-1 6 0s1.2 3.5 0 6c-1.6 3.3-4.6 6-8 7l-3-3c1-3.4 3.7-6.4 7-8Z"/>' +
    '<circle cx="15" cy="9" r="1.6"/><path d="M8.5 15.5 5 19M4 15l1.5 3.5L9 20"/>',
  graduation:
    '<path d="m12 4 9 4.5-9 4.5-9-4.5L12 4Z"/><path d="M7 11v4.6c0 1.7 2.2 3 5 3s5-1.3 5-3V11"/>',
  people:
    '<circle cx="9" cy="8" r="3.2"/><path d="M3 20c0-3.3 2.7-6 6-6s6 2.7 6 6"/>' +
    '<path d="M16 5.4a3.2 3.2 0 0 1 0 5.2"/><path d="M17.6 14.4c2.1.9 3.4 2.9 3.4 5.1"/>',
  calendar:
    '<rect x="3.5" y="5" width="17" height="16" rx="3"/><path d="M8 3v4M16 3v4M3.5 10h17"/>',
  flag: '<path d="M5 21V4"/><path d="M5 4h10l-2.2 3.4L15 11H5"/>',
  target:
    '<circle cx="12" cy="12" r="8.4"/><circle cx="12" cy="12" r="4.2"/><circle cx="12" cy="12" r="0.9"/>',
  code: '<path d="m9 8-4 4 4 4M15 8l4 4-4 4"/>',
  mail: '<rect x="3" y="5" width="18" height="14" rx="3"/><path d="m4 7.5 8 5.6 8-5.6"/>',
  clock: '<circle cx="12" cy="12" r="8.5"/><path d="M12 7.5V12l3 2"/>',
  book:
    '<path d="M4 5.5A2.5 2.5 0 0 1 6.5 3H20v15H6.5A2.5 2.5 0 0 0 4 20.5v-15Z"/>' +
    '<path d="M4 20.5A2.5 2.5 0 0 1 6.5 18H20"/>',
  chart: '<path d="M4 20V10M10 20V4M16 20v-7M22 20H2"/>',
  arrow: '<path d="M5 12h14M13 6l6 6-6 6"/>',
};

function iconMarkup(key) {
  if (!key || !PATHS[key]) return "";
  return SVG_OPEN + PATHS[key] + SVG_CLOSE;
}

function iconSpan(key) {
  const markup = iconMarkup(key);
  if (!markup) return "";
  return `<span class="card__icon">${markup}</span>`;
}

function safeUrl(value) {
  const url = String(value || "").trim();
  if (!url) return "#";
  if (/^javascript:/i.test(url) || /^data:(?!image\/)/i.test(url)) return "#";
  return url;
}

function isExternal(url) {
  return /^https?:\/\//i.test(String(url || ""));
}

function linkAttrs(item) {
  if (item.linkExternal || isExternal(item.linkHref)) {
    return ' target="_blank" rel="noopener"';
  }
  return "";
}

function safeImage(value) {
  const url = String(value || "").trim();
  if (!url) return "";
  if (/^javascript:/i.test(url)) return "";
  return escapeHtml(url);
}

function formatDate(value) {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(value || ""));
  if (!match) return escapeHtml(value || "");
  return `${match[3]}.${match[2]}.${match[1]}`;
}

function pad(index) {
  return String(index + 1).padStart(2, "0");
}

function plural(count, one, few, many) {
  const n = Math.abs(count) % 100;
  const n1 = n % 10;
  if (n > 10 && n < 20) return many;
  if (n1 > 1 && n1 < 5) return few;
  if (n1 === 1) return one;
  return many;
}

function categoryLabel(content, id) {
  let label = id;
  if (content && Array.isArray(content.newsCategories)) {
    content.newsCategories.forEach((category) => {
      if (category.id === id) label = category.label;
    });
  }
  return label;
}

function paragraphs(text) {
  return String(text || "")
    .split(/\n\s*\n/)
    .map((part) => part.trim())
    .filter(Boolean)
    .map((part) => `<p>${escapeHtml(part)}</p>`)
    .join("");
}

/* ---------------------------------------------------------------- карточки */
function renderFormat(item, index) {
  const chipClass = item.chipVariant === "accent" ? "chip chip--accent" : "chip chip--brand";
  const articleClass = `card card--hover format-card${item.accent ? " format-card--accent" : ""}`;
  const bullets = (item.bullets || [])
    .map((bullet) => `<li>${escapeHtml(bullet)}</li>`)
    .join("");
  return (
    `<article class="${articleClass}">` +
    '<div class="format-card__meta">' +
    `<span class="card__num">${pad(index)}</span>` +
    `<span class="${chipClass}">${escapeHtml(item.chip)}</span></div>` +
    `<h3 class="card__title format-card__title">${escapeHtml(item.title)}</h3>` +
    `<p class="format-card__text">${escapeHtml(item.text)}</p>` +
    (bullets ? `<ul class="format-card__list">${bullets}</ul>` : "") +
    '<div class="card__spacer"></div>' +
    (item.linkHref
      ? `<a class="link-arrow" href="${escapeHtml(safeUrl(item.linkHref))}"${linkAttrs(item)}>` +
        `${escapeHtml(item.linkLabel || "Подробнее")} ${iconMarkup("arrow")}</a>`
      : "") +
    "</article>"
  );
}

function renderDirection(item, index) {
  const topics = (item.topics || []).map((topic) => `<li>${escapeHtml(topic)}</li>`).join("");
  const count = (item.topics || []).length;
  return (
    '<article class="direction">' +
    '<div class="direction__top">' +
    `<span class="direction__index">${pad(index)}</span>` +
    `<span class="direction__count">${count} ${plural(count, "тема", "темы", "тем")}</span></div>` +
    iconSpan(item.icon) +
    `<h3 class="direction__title">${escapeHtml(item.title)}</h3>` +
    `<ul class="check-list">${topics}</ul>` +
    "</article>"
  );
}

function renderIconCard(item, group) {
  const cardClass = (group && group.cardClass) || "card card--hover";
  let link = "";
  if (item.linkLabel && item.linkHref) {
    link =
      `<a class="link-arrow" href="${escapeHtml(safeUrl(item.linkHref))}"${linkAttrs(item)}>` +
      `${escapeHtml(item.linkLabel)} ${iconMarkup("arrow")}</a>`;
  }
  return (
    `<article class="${cardClass}">` +
    iconSpan(item.icon) +
    `<h3 class="card__title">${escapeHtml(item.title)}</h3>` +
    `<p class="card__text">${escapeHtml(item.text)}</p>` +
    (link ? `<div class="card__spacer"></div>${link}` : "") +
    "</article>"
  );
}

function renderNumCard(item, index) {
  const href = safeUrl(item.linkHref);
  let linkIcon = "arrow";
  if (/^mailto:/i.test(href)) linkIcon = "mail";
  else if (/documents|anketa|policy/i.test(href)) linkIcon = "doc";
  const link = item.linkHref
    ? `<a class="link-arrow" href="${escapeHtml(href)}"${linkAttrs(item)}>` +
      `${iconMarkup(linkIcon)} ${escapeHtml(item.linkLabel || "Подробнее")}</a>`
    : "";
  return (
    '<div class="card">' +
    `<span class="card__num">${pad(index)}</span>` +
    `<h3 class="card__title">${escapeHtml(item.title)}</h3>` +
    `<p class="card__text">${escapeHtml(item.text)}</p>` +
    link +
    "</div>"
  );
}

function renderStat(item) {
  return (
    '<div class="stat">' +
    `<span class="stat__value">${escapeHtml(item.value)}</span>` +
    `<span class="stat__label">${escapeHtml(item.label)}</span>` +
    "</div>"
  );
}

function renderStep(item) {
  return (
    '<div class="step">' +
    `<h3 class="step__title">${escapeHtml(item.title)}</h3>` +
    `<p class="step__text">${escapeHtml(item.text)}</p>` +
    "</div>"
  );
}

function renderFaq(item) {
  return (
    '<details class="accordion__item" open>' +
    `<summary class="accordion__summary">${escapeHtml(item.question)}</summary>` +
    `<div class="accordion__body">${paragraphs(item.answer)}</div>` +
    "</details>"
  );
}

function renderNews(item, content) {
  const hasImage = Boolean(item.image);
  const coverClass = `news-card__cover${hasImage ? " news-card__cover--image" : ""}`;
  const articleClass = `news-card${hasImage ? " news-card--image" : ""}`;
  const image = hasImage
    ? `<img class="news-card__img" src="${safeImage(item.image)}" alt="${escapeHtml(
        item.imageAlt || ""
      )}" loading="lazy" decoding="async">`
    : "";
  const label = categoryLabel(content, item.category);
  const attrs = isExternal(item.url) ? ' target="_blank" rel="noopener"' : "";
  return (
    `<article class="${articleClass}">` +
    `<div class="${coverClass}">${image}` +
    `<span class="news-card__date">${formatDate(item.date)}</span>` +
    `<span class="news-card__tag">${escapeHtml(label)}</span></div>` +
    '<div class="news-card__body">' +
    `<h3 class="news-card__title"><a href="${escapeHtml(safeUrl(item.url))}"${attrs}>` +
    `${escapeHtml(item.title)}</a></h3>` +
    '<div class="news-card__foot">' +
    `<span>${escapeHtml(label)}</span>` +
    '<span aria-hidden="true">·</span>' +
    `<span>${escapeHtml(item.source || "ИнфоТеКС Академия")}</span>` +
    "</div></div></article>"
  );
}

function renderCourse(item) {
  const link = item.linkHref
    ? `<a class="cs-course__link" href="${escapeHtml(safeUrl(item.linkHref))}"${linkAttrs(item)}>` +
      `Подробнее ${iconMarkup("arrow")}</a>`
    : "";
  return (
    '<article class="cs-course">' +
    `<span class="cs-course__tag">${escapeHtml(item.tag || "Курс")}</span>` +
    `<h3 class="cs-course__title">${escapeHtml(item.title)}</h3>` +
    `<p class="cs-course__text">${escapeHtml(item.text)}</p>` +
    '<div class="cs-course__foot">' +
    `<span class="cs-course__meta">${escapeHtml(item.meta || "")}</span>` +
    link +
    "</div></article>"
  );
}

/**
 * HTML карточки в том же окружении, в котором она стоит на сайте.
 * @returns {string} markup для iframe.srcdoc (уже обёрнут в section/container)
 */
export function renderPreviewHtml(template, item, group, content) {
  let inner = "";
  let wrapperClass = "grid grid--3";
  let sectionClass = "section";

  if (template === "news") {
    inner = renderNews(item, content);
    wrapperClass = "news-grid";
  } else if (template === "format") {
    inner = renderFormat(item, 0);
  } else if (template === "direction") {
    inner = renderDirection(item, 0);
    wrapperClass = "directions";
  } else if (template === "iconCard") {
    inner = renderIconCard(item, group);
  } else if (template === "numCard") {
    inner = renderNumCard(item, 0);
  } else if (template === "stat") {
    inner = renderStat(item);
    wrapperClass = "stats";
    sectionClass = "section section--dark";
  } else if (template === "step") {
    inner = renderStep(item);
    wrapperClass = "steps";
  } else if (template === "faq") {
    inner = renderFaq(item);
    wrapperClass = "accordion";
  } else if (template === "course") {
    inner = renderCourse(item);
  } else {
    inner = `<p class="card__text">${escapeHtml("Нет предпросмотра для этого типа")}</p>`;
  }

  return (
    `<section class="${sectionClass}"><div class="container">` +
    `<div class="${wrapperClass}">${inner}</div>` +
    "</div></section>"
  );
}

/* ----------------------------------------------------- блоки страниц (v2) */
function gridFor(count) {
  if (count <= 2) return "grid--2";
  if (count === 3) return "grid--3";
  return "grid--4";
}

function themeClass(block) {
  if (block.type === "stats") return " section--dark";
  if (block.theme === "soft") return " section--soft";
  if (block.theme === "dark") return " section--dark";
  return "";
}

function sectionHeading(block, eyebrow, fallbackTitle) {
  const title = block.title || fallbackTitle || "Раздел";
  return (
    '<div class="section-head">' +
    `<p class="eyebrow">${escapeHtml(eyebrow || "Раздел")}</p>` +
    `<h2>${escapeHtml(title)}</h2>` +
    (block.lead ? `<p class="section-head__lead">${escapeHtml(block.lead)}</p>` : "") +
    "</div>"
  );
}

function customCard(item) {
  let link = "";
  if (item.linkLabel && item.linkHref) {
    link =
      '<div class="card__spacer"></div>' +
      `<a class="link-arrow" href="${escapeHtml(safeUrl(item.linkHref))}"${linkAttrs(item)}>` +
      `${escapeHtml(item.linkLabel)} ${iconMarkup("arrow")}</a>`;
  }
  return (
    '<article class="card card--hover">' +
    iconSpan(item.icon) +
    `<h3 class="card__title">${escapeHtml(item.title)}</h3>` +
    `<p class="card__text">${escapeHtml(item.text)}</p>` +
    link +
    "</article>"
  );
}

function placeholderSection(message, theme) {
  return (
    `<section class="section${theme || ""}"><div class="container">` +
    `<div class="card card--flat"><p class="card__text">${escapeHtml(message)}</p></div>` +
    "</div></section>"
  );
}

function sampleNews(content) {
  const categories =
    content && Array.isArray(content.newsCategories) ? content.newsCategories : [];
  const today = new Date();
  const month = String(today.getMonth() + 1).padStart(2, "0");
  const day = String(today.getDate()).padStart(2, "0");
  return {
    id: "preview-news",
    title: "Заголовок новости",
    date: `${today.getFullYear()}-${month}-${day}`,
    category: categories.length ? categories[0].id : "",
    url: "#",
    source: "ИнфоТеКС Академия",
    image: "",
    imageAlt: "",
    visible: true,
  };
}

function renderCollectionBlock(block, content) {
  const groups = content && content.groups ? content.groups : {};
  const group = block.collectionId ? groups[block.collectionId] : null;
  if (!group) {
    return placeholderSection(
      block.collectionId
        ? `Коллекция «${block.collectionId}» не найдена — выберите другую в настройках блока.`
        : "В блоке не выбрана коллекция.",
      themeClass(block)
    );
  }
  const template = group.template || "iconCard";
  const items = (Array.isArray(group.items) ? group.items : []).filter(
    (item) => item && item.visible !== false
  );
  const heading = sectionHeading(block, "Коллекция", group.title || group.id);

  let body = "";
  if (template === "faq") {
    body = `<div class="accordion">${items.map((item) => renderFaq(item)).join("")}</div>`;
  } else if (template === "stat") {
    body = `<div class="stats">${items.map((item) => renderStat(item)).join("")}</div>`;
  } else if (template === "step") {
    body = `<div class="steps">${items.map((item) => renderStep(item)).join("")}</div>`;
  } else if (template === "direction") {
    body = `<div class="directions">${items
      .map((item, index) => renderDirection(item, index))
      .join("")}</div>`;
  } else if (template === "format") {
    body = `<div class="grid ${gridFor(items.length)}">${items
      .map((item, index) => renderFormat(item, index))
      .join("")}</div>`;
  } else if (template === "numCard") {
    body = `<div class="grid ${gridFor(items.length)}">${items
      .map((item, index) => renderNumCard(item, index))
      .join("")}</div>`;
  } else if (template === "course") {
    body = `<div class="grid ${gridFor(items.length)}">${items
      .map((item) => renderCourse(item))
      .join("")}</div>`;
  } else {
    body = `<div class="grid ${gridFor(items.length)}">${items
      .map((item) => renderIconCard(item, group))
      .join("")}</div>`;
  }

  const empty = items.length
    ? ""
    : `<p class="lead">В коллекции пока нет видимых записей — блок будет пустым.</p>`;

  return (
    `<section class="section${themeClass(block)}"><div class="container">` +
    heading +
    empty +
    body +
    "</div></section>"
  );
}

function renderNewsBlock(block, content) {
  const limit = Math.min(12, Math.max(1, Number(block.limit) || 3));
  const news = content && Array.isArray(content.news) ? content.news : [];
  const visible = news.filter((item) => item && item.visible !== false).slice(0, limit);
  const sample = !visible.length;
  const items = sample ? [sampleNews(content)] : visible;
  return (
    `<section class="section${themeClass(block)}"><div class="container">` +
    sectionHeading(block, "Новости", "Новости Академии") +
    `<div class="news-grid">${items.map((item) => renderNews(item, content)).join("")}</div>` +
    (sample
      ? '<p class="lead">Так будет выглядеть карточка новости — в ленте пока нет записей.</p>'
      : "") +
    "</div></section>"
  );
}

/**
 * HTML произвольного блока страницы (CMS v2). Для блока «коллекция» рисуются
 * карточки выбранной коллекции, для «ленты новостей» — карточки новостей или
 * карточку-образец, если новостей нет.
 */
export function renderBlockPreview(block, content) {
  if (!block) return placeholderSection("Блок не выбран.");
  const items = Array.isArray(block.items) ? block.items : [];

  if (block.type === "collection") return renderCollectionBlock(block, content);
  if (block.type === "news") return renderNewsBlock(block, content);

  let html = `<section class="section${themeClass(block)}"><div class="container${
    block.type === "faq" ? " container--narrow" : ""
  }">`;

  if (block.type === "cards") {
    html += sectionHeading(block, "Карточки");
    html += `<div class="grid ${gridFor(items.length)}">`;
    html += items.map((item) => customCard(item)).join("");
    html += "</div>";
  } else if (block.type === "checklist") {
    html += '<div class="split"><div class="stack">';
    html += '<p class="eyebrow">Чек-лист</p>';
    html += `<h2>${escapeHtml(block.title || "Раздел")}</h2>`;
    if (block.lead) html += `<p class="lead">${escapeHtml(block.lead)}</p>`;
    html += "</div>";
    html += '<div class="card card--flat"><ul class="check-list">';
    html += items.map((item) => `<li>${escapeHtml(item.text || "")}</li>`).join("");
    html += "</ul></div></div>";
  } else if (block.type === "text") {
    const body = items.length
      ? items.map((item) => escapeHtml(item.text || "")).join("\n\n")
      : block.paragraphs || "";
    html += '<div class="split"><div class="stack">';
    html += '<p class="eyebrow">Текст</p>';
    html += `<h2>${escapeHtml(block.title || "Раздел")}</h2>`;
    if (block.lead) html += `<p class="lead">${escapeHtml(block.lead)}</p>`;
    html += "</div>";
    html += `<div class="stack">${paragraphs(body)}</div></div>`;
  } else if (block.type === "stats") {
    html += sectionHeading(block, "Цифры");
    html += '<div class="stats">';
    html += items.map((item) => renderStat(item)).join("");
    html += "</div>";
  } else if (block.type === "faq") {
    html += sectionHeading(block, "Вопросы");
    html += '<div class="accordion">';
    html += items.map((item) => renderFaq(item)).join("");
    html += "</div>";
  } else {
    html += '<p class="lead">Нет предпросмотра для этого типа блока.</p>';
  }

  html += "</div></section>";
  return html;
}

/**
 * Предпросмотр всей страницы: только её CMS-блоки (встроенная вёрстка
 * страницы живёт в React-коде и здесь не участвует).
 */
export function renderPagePreview(page, content) {
  const blocks = (page && Array.isArray(page.blocks) ? page.blocks : []).filter(
    (block) => block && block.visible !== false
  );
  if (!blocks.length) {
    return placeholderSection(
      page && page.builtIn
        ? "У этой встроенной страницы пока нет блоков. Блоки из CMS выводятся после основного содержимого страницы."
        : "На странице пока нет блоков. Добавьте первый блок — он станет содержимым страницы."
    );
  }
  return blocks.map((block) => renderBlockPreview(block, content)).join("");
}

export function buildPreviewDocument(body) {
  return (
    "<!DOCTYPE html><html lang=\"ru\" class=\"js\"><head><meta charset=\"utf-8\">" +
    '<meta name="viewport" content="width=device-width, initial-scale=1">' +
    `<style>${SITE_CSS}</style><style>${PREVIEW_CSS}</style></head>` +
    `<body>${body}</body></html>`
  );
}
