import { createContext, useCallback, useContext, useEffect, useMemo, useState } from "react";
import bundledContent from "@content";
import schema from "@/entities/content/model/cms-schema.js";
import { features as featureDefaults } from "../../../../features.config.js";

const ContentContext = createContext({
  content: schema.normalizeContent(bundledContent),
  status: "bundled",
  reload: () => {},
});

const CONTENT_URL = `${import.meta.env.BASE_URL}content.json`;

function normalize(content) {
  if (!content || typeof content !== "object" || !content.groups) return null;
  return schema.normalizeContent(content);
}

/**
 * Контент приходит из опубликованного снимка: на сборке он вшивается в HTML,
 * в браузере — перечитывается, чтобы правки из админки были видны сразу.
 */
export function ContentProvider({ initialContent, children }: { initialContent?: any; children: any }) {
  const [content, setContent] = useState(() => normalize(initialContent) || normalize(bundledContent));
  const [status, setStatus] = useState("ready");

  const reload = useCallback(async () => {
    if (typeof window === "undefined" || typeof window.fetch !== "function") return;
    try {
      const response = await fetch(CONTENT_URL, { cache: "no-store" });
      if (!response.ok) throw new Error(`HTTP ${response.status}`);
      const data = normalize(await response.json());
      if (!data) throw new Error("Неожиданный формат данных контента");
      setContent(data);
      setStatus("ready");
    } catch (error) {
      setStatus("fallback");
      if (window.console && console.info) {
        console.info("[CMS] используется контент со сборки: " + error.message);
      }
    }
  }, []);

  useEffect(() => {
    reload();
  }, [reload]);

  const value = useMemo(() => ({ content, status, reload }), [content, status, reload]);
  return <ContentContext.Provider value={value}>{children}</ContentContext.Provider>;
}

export function useContent() {
  return useContext(ContentContext);
}

/** Видимые элементы списка. */
export function visibleItems(list) {
  return (Array.isArray(list) ? list : []).filter((item) => item && item.visible !== false);
}

/** Коллекция по id; новости остаются отдельной лентой. */
export function getGroup(content, id) {
  if (!content) return null;
  if (id === "news") {
    return {
      id: "news",
      template: "news",
      items: content.news || [],
      pages: ["index.html", "news.html"],
      title: "Новости",
    };
  }
  const group = content.groups ? content.groups[id] || null : null;
  if (group && group.visible === false) return null;
  return group;
}

export function groupItems(content, id) {
  const group = getGroup(content, id);
  return group ? visibleItems(group.items) : [];
}

/** Все коллекции в порядке хранения (админка строит по ним экраны). */
export function collectionsOf(content) {
  const groups = (content && content.groups) || {};
  return Object.keys(groups).map((id) => groups[id]);
}

export function categoryLabel(content, id) {
  const category = (content && content.newsCategories ? content.newsCategories : []).find(
    (entry) => entry.id === id
  );
  return category ? category.label : id;
}

/* ------------------------------------------------------------- страницы/блоки */

export function pagesOf(content) {
  return (content && Array.isArray(content.pages) ? content.pages : []).slice();
}

export function getPage(content, idOrPath) {
  const pages = pagesOf(content);
  return (
    pages.find((page) => page.id === idOrPath) ||
    pages.find((page) => page.path === idOrPath) ||
    pages.find((page) => page.slug === String(idOrPath || "").replace(/^\//, "")) ||
    null
  );
}

export function pageBlocks(content, idOrPath) {
  const page = getPage(content, idOrPath);
  if (!page || page.visible === false) return [];
  return (page.blocks || []).filter((block) => block && block.visible !== false);
}

/* ---------------------------------------------------------------- функции */

function configEnabled(name) {
  return Boolean(featureDefaults && featureDefaults[name] && featureDefaults[name].enabled);
}

/**
 * Флаг функции: контент из админки главнее конфига в коде.
 * Так feature.config.js остаётся «значением по умолчанию».
 */
export function featureEnabled(content, name) {
  const map = content && content.features ? content.features : null;
  if (map && typeof map[name] === "boolean") return map[name];
  return configEnabled(name);
}

export function moduleContent(content, key) {
  const modules = content && content.modules ? content.modules : null;
  const value = modules ? modules[key] : null;
  return value && typeof value === "object" ? value : {};
}
