import { createContext, useCallback, useContext, useEffect, useMemo, useState } from "react";
import bundledContent from "@content";

const ContentContext = createContext({
  content: bundledContent,
  status: "bundled",
  reload: () => {},
});

const CONTENT_URL = `${import.meta.env.BASE_URL}content.json`;

function normalize(content) {
  if (!content || typeof content !== "object" || !content.groups) return null;
  return content;
}

/**
 * Контент приходит из content.json: на сборке он вшивается в HTML,
 * в браузере — перечитывается, чтобы правки из админки были видны сразу.
 */
export function ContentProvider({ initialContent, children }: { initialContent?: any; children: any }) {
  const [content, setContent] = useState(() => normalize(initialContent) || bundledContent);
  const [status, setStatus] = useState("ready");

  const reload = useCallback(async () => {
    if (typeof window === "undefined" || typeof window.fetch !== "function") return;
    try {
      const response = await fetch(CONTENT_URL, { cache: "no-store" });
      if (!response.ok) throw new Error(`HTTP ${response.status}`);
      const data = normalize(await response.json());
      if (!data) throw new Error("Неожиданный формат content.json");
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

export function getGroup(content, id) {
  if (!content) return null;
  if (id === "news") {
    return {
      id: "news",
      template: "news",
      items: content.news || [],
      pages: ["index.html", "news.html"],
    };
  }
  return content.groups ? content.groups[id] || null : null;
}

export function groupItems(content, id) {
  const group = getGroup(content, id);
  return group ? visibleItems(group.items) : [];
}

export function categoryLabel(content, id) {
  const category = (content && content.newsCategories ? content.newsCategories : []).find(
    (entry) => entry.id === id
  );
  return category ? category.label : id;
}
