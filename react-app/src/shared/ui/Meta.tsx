import { useEffect } from "react";
import { useLocation } from "react-router-dom";
import { ROUTE_BY_PATH, routeUrl } from "@/shared/config/routes-meta.js";

function upsertMeta(selector, attrs) {
  let node = document.head.querySelector(selector);
  if (!node) {
    node = document.createElement("meta");
    document.head.appendChild(node);
  }
  Object.entries(attrs).forEach(([key, value]) => {
    node.setAttribute(key, value);
  });
}

function upsertCanonical(href) {
  let node = document.head.querySelector('link[rel="canonical"]');
  if (!node) {
    node = document.createElement("link");
    node.setAttribute("rel", "canonical");
    document.head.appendChild(node);
  }
  node.setAttribute("href", href);
}

/**
 * Обновляет заголовок и метаданные при клиентской навигации.
 * Для статической версии те же теги вставляет SSR/пререндер.
 */
export function usePageMeta() {
  const location = useLocation();
  const normalized =
    location.pathname !== "/" ? location.pathname.replace(/\/+$/, "") : "/";
  const route = ROUTE_BY_PATH[normalized] || ROUTE_BY_PATH[location.pathname];

  useEffect(() => {
    if (!route) {
      document.title = "Страница не найдена — ИнфоТеКС Академия";
      upsertMeta('meta[name="robots"]', { name: "robots", content: "noindex, nofollow" });
      return;
    }

    const canonical = routeUrl(route.path);

    document.title = route.title;
    upsertMeta('meta[name="description"]', { name: "description", content: route.description });
    upsertMeta('meta[property="og:title"]', { property: "og:title", content: route.title });
    upsertMeta('meta[property="og:description"]', {
      property: "og:description",
      content: route.description,
    });
    upsertMeta('meta[property="og:url"]', { property: "og:url", content: canonical });
    upsertCanonical(canonical);

    let robots = document.head.querySelector('meta[name="robots"]');
    if (route.noindex) {
      if (!robots) {
        robots = document.createElement("meta");
        robots.setAttribute("name", "robots");
        document.head.appendChild(robots);
      }
      robots.setAttribute("content", "noindex, nofollow");
    } else if (robots) {
      robots.remove();
    }
  }, [route]);
}
