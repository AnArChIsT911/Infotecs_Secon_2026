// @ts-nocheck
/* ----------------------------------------------------------------------------
   Общие помощники админки для CMS v2: нормализация, страницы, коллекции,
   шаблоны записей, форматирование и экспорт.
   -------------------------------------------------------------------------- */

import { SITE_URL } from "@/admin/shared/lib/api";
import schema from "@/entities/content/model/schema";

/* ------------------------------------------------------------------ данные */
export function clone(value) {
  return JSON.parse(JSON.stringify(value));
}

/** Приводит контент любой версии к схеме v2 (или бросает понятную ошибку). */
export function normalizeContent(raw) {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) {
    throw new Error("Контент должен быть объектом JSON");
  }
  return schema.normalizeContent(raw);
}

/* ------------------------------------------------------------------- pages */
export function pagesOf(content) {
  return content && Array.isArray(content.pages) ? content.pages : [];
}

/** Страница по id, адресу («/grants») или id встроенной («grants.html»). */
export function findPage(content, idOrPath) {
  const pages = pagesOf(content);
  const key = String(idOrPath === undefined || idOrPath === null ? "" : idOrPath);
  if (!key) return null;
  const withoutSlash = key.replace(/^\/+/, "");
  return (
    pages.find((page) => page.id === key) ||
    pages.find((page) => page.path === key) ||
    pages.find((page) => page.path === `/${withoutSlash}`) ||
    pages.find((page) => page.slug && page.slug === withoutSlash) ||
    null
  );
}

export function pageLabel(content, idOrPath) {
  const page = findPage(content, idOrPath);
  if (page) return page.title || page.path || page.id;
  const known = schema.PAGES.find((entry) => entry.id === idOrPath);
  return known ? known.label : String(idOrPath || "");
}

export function pagesLabel(content, pages) {
  const list = Array.isArray(pages) ? pages : [];
  return list.map((entry) => pageLabel(content, entry)).join(", ");
}

/** Ссылка на страницу сайта по её path (встроенные и пользовательские). */
export function pageHref(page) {
  if (!page) return SITE_URL;
  const path = String(page.path || "/");
  return SITE_URL + path.replace(/^\/+/, "");
}

/** Ссылка на страницу по id/пути; терпит и «старые» id вида *.html. */
export function pageHrefById(content, idOrPath) {
  const page = findPage(content, idOrPath);
  if (page) return pageHref(page);
  const raw = String(idOrPath || "");
  if (/^https?:\/\//i.test(raw) || /^mailto:/i.test(raw)) return raw;
  return SITE_URL + raw.replace(/^\/+/, "");
}

export function blocksOf(page) {
  return page && Array.isArray(page.blocks) ? page.blocks : [];
}

export function blockMeta(block) {
  if (!block) return schema.BLOCK_TYPES.cards;
  return schema.BLOCK_TYPES[block.type] || schema.BLOCK_TYPES.cards;
}

export function blockTitle(block) {
  return schema.blockTitle(block);
}

/** Число записей самого блока (для коллекции/новостей — прочерк). */
export function blockItemsCount(block) {
  if (!block) return 0;
  const meta = blockMeta(block);
  if (meta.itemsKind === "collection") {
    return null;
  }
  if (meta.itemsKind === "news") {
    return null;
  }
  return Array.isArray(block.items) ? block.items.length : 0;
}

/* -------------------------------------------------------------- коллекции */
export function collectionsOf(content) {
  const groups = content && content.groups ? content.groups : {};
  return Object.keys(groups).map((id) => groups[id]);
}

export function templateOf(content, groupId) {
  if (groupId === "news") return "news";
  const group = content && content.groups ? content.groups[groupId] : null;
  return group ? group.template : "iconCard";
}

export function itemsOf(content, groupId) {
  if (!content) return [];
  if (groupId === "news") return Array.isArray(content.news) ? content.news : [];
  const group = content.groups ? content.groups[groupId] : null;
  return group && Array.isArray(group.items) ? group.items : [];
}

export function groupMeta(content, groupId) {
  if (groupId === "news") {
    return {
      id: "news",
      title: "Новости",
      description:
        "Лента на главной странице и полный список на странице новостей. Порядок записей задаёт админка.",
      pages: ["index.html", "news.html"],
      template: "news",
      items: content && Array.isArray(content.news) ? content.news : [],
      visible: true,
    };
  }
  const group = content && content.groups ? content.groups[groupId] : null;
  return (
    group || {
      id: groupId,
      title: groupId,
      description: "",
      pages: [],
      template: "iconCard",
      items: [],
      visible: true,
    }
  );
}

export function templateLabel(templateId) {
  return schema.templateLabel(templateId);
}

const TEMPLATE_ADD_LABELS = {
  news: "новость",
  format: "карточку формата",
  direction: "направление",
  iconCard: "карточку",
  numCard: "карточку",
  stat: "показатель",
  step: "шаг",
  faq: "вопрос",
  course: "курс",
};

/** Винительный падеж для кнопки «Добавить …» по шаблону записи. */
export function templateAddLabel(templateId) {
  return TEMPLATE_ADD_LABELS[templateId] || "запись";
}

export function moduleContent(content, moduleId) {
  const modules = content && content.modules ? content.modules : {};
  const value = modules[moduleId];
  return value && typeof value === "object" ? value : {};
}

/* --------------------------------------------------------------- форматирование */
export function formatDateTime(iso) {
  if (!iso) return "—";
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return String(iso);
  try {
    return date.toLocaleString("ru-RU", {
      day: "2-digit",
      month: "long",
      year: "numeric",
      hour: "2-digit",
      minute: "2-digit",
    });
  } catch (error) {
    return date.toISOString();
  }
}

export function formatDate(value) {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(value || ""));
  if (!match) return String(value || "");
  return `${match[3]}.${match[2]}.${match[1]}`;
}

export function plural(count, one, few, many) {
  const n = Math.abs(count) % 100;
  const n1 = n % 10;
  if (n > 10 && n < 20) return many;
  if (n1 > 1 && n1 < 5) return few;
  if (n1 === 1) return one;
  return many;
}

export function countLabel(number, forms) {
  return `${number} ${plural(number, forms[0], forms[1], forms[2])}`;
}

export function truncate(value, max) {
  const text = String(value || "");
  return text.length > max ? `${text.slice(0, max - 1).trim()}…` : text;
}

export function categoryLabel(content, id) {
  const categories = content && Array.isArray(content.newsCategories) ? content.newsCategories : [];
  const category = categories.find((entry) => entry.id === id);
  return category ? category.label : id;
}

export function themeLabel(value) {
  const theme = schema.THEMES.find((entry) => entry.value === value);
  if (theme) return theme.label;
  return value === "dark" ? "Тёмный фон" : value === "soft" ? "Серый фон" : "Светлый фон";
}

export function fileSize(bytes) {
  if (!Number.isFinite(bytes)) return "—";
  if (bytes < 1024) return `${bytes} Б`;
  return `${Math.round(bytes / 1024)} КБ`;
}

/* ------------------------------------------------------------------ экспорт */
export function downloadContent(content) {
  const date = new Date();
  const name = `content-${date.getFullYear()}-${String(date.getMonth() + 1).padStart(
    2,
    "0"
  )}-${String(date.getDate()).padStart(2, "0")}.json`;
  const blob = new Blob([`${JSON.stringify(content, null, 2)}\n`], {
    type: "application/json",
  });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = name;
  document.body.appendChild(link);
  link.click();
  link.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 2000);
}

export function errorText(error) {
  const message = error && error.message ? error.message : String(error || "Неизвестная ошибка");
  const details = error && Array.isArray(error.details) ? error.details : [];
  if (!details.length) return message;
  const extra = details
    .slice(0, 2)
    .map((entry) => (entry && entry.message ? entry.message : String(entry)))
    .join(" ");
  return extra ? `${message}: ${extra}` : message;
}
