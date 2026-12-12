// @ts-nocheck
import { SITE_URL } from "@/admin/shared/lib/api";
import schema from "@/entities/content/model/schema";

/* ------------------------------------------------------------------ данные */
export function clone(value) {
  return JSON.parse(JSON.stringify(value));
}

export function normalizeContent(raw) {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) {
    throw new Error("Контент должен быть объектом JSON");
  }
  const content = raw;
  content.news = Array.isArray(content.news) ? content.news : [];
  content.newsCategories = Array.isArray(content.newsCategories) ? content.newsCategories : [];
  content.groups =
    content.groups && typeof content.groups === "object" && !Array.isArray(content.groups)
      ? content.groups
      : {};
  content.customSections = Array.isArray(content.customSections) ? content.customSections : [];
  return content;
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
        "Лента на главной странице (3 последние) и полный список на странице новостей.",
      pages: ["index.html", "news.html"],
      template: "news",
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
    }
  );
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

export function pageLabel(id) {
  const page = schema.PAGES.find((entry) => entry.id === id);
  return page ? page.label : id;
}

export function pagesLabel(pages) {
  return (Array.isArray(pages) ? pages : []).map(pageLabel).join(", ");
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

/* Маршруты React-сайта: content.json хранит *.html, а сайт живёт на /news и т.п. */
const PAGE_ROUTES = {
  "index.html": "",
  "grants.html": "grants",
  "accelerator.html": "accelerator",
  "news.html": "news",
  "about.html": "about",
  "contacts.html": "contacts",
};

export function siteHref(pageId) {
  const route = Object.prototype.hasOwnProperty.call(PAGE_ROUTES, pageId)
    ? PAGE_ROUTES[pageId]
    : String(pageId || "").replace(/\.html?$/i, "");
  return SITE_URL + route;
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
