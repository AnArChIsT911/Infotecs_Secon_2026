import { useEffect } from "react";
import { useLocation } from "react-router-dom";
import { ROUTES, ROUTE_BY_PATH, routeUrl } from "@/shared/config/routes-meta.js";
import { getPage, useContent } from "@/entities/content/model/content";
import { useT } from "@/shared/i18n";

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

/** JSON-LD конкретной страницы (например, ItemList ролей на /professions). */
function setPageJsonLd(data) {
  const existing = document.getElementById("page-jsonld");
  if (!data) {
    if (existing) existing.remove();
    return;
  }
  const script: HTMLScriptElement =
    (existing as HTMLScriptElement) || document.createElement("script");
  script.id = "page-jsonld";
  script.type = "application/ld+json";
  script.textContent = JSON.stringify(data);
  if (!existing) document.head.appendChild(script);
}

/** og:image есть не у всех страниц: при переходе убираем чужую картинку. */
function setOgImage(href) {
  const node = document.head.querySelector('meta[property="og:image"]');
  if (!href) {
    if (node) node.remove();
    return;
  }
  upsertMeta('meta[property="og:image"]', { property: "og:image", content: href });
}

/** robots: null — тег не нужен странице. */
function setRobots(content) {
  let robots = document.head.querySelector('meta[name="robots"]');
  if (!content) {
    if (robots) robots.remove();
    return;
  }
  if (!robots) {
    robots = document.createElement("meta");
    robots.setAttribute("name", "robots");
    document.head.appendChild(robots);
  }
  robots.setAttribute("content", content);
}

/**
 * Страница, созданная в админке (CMS v2). Встроенные страницы живут по
 * метаданным routes-meta.js — у них свои заголовки и описания.
 */
function cmsPageFor(content, pathname) {
  if (!content || pathname === "/") return null;
  const page = getPage(content, pathname);
  if (!page || page.builtIn || page.visible === false) return null;
  return page;
}

/**
 * Обновляет заголовок и метаданные при клиентской навигации.
 * Для статической версии те же теги вставляет SSR/пререндер.
 *
 * Динамические маршруты (например /verify/<publicId>) описаны одной записью
 * с matchPrefix: страница сама управляет заголовком (dynamic: true), а
 * robots/canonical задаёт общий слой, чтобы страница с ФИО не индексировалась.
 */
export function usePageMeta() {
  const location = useLocation();
  const { content } = useContent();
  const t = useT();
  const normalized =
    location.pathname !== "/" ? location.pathname.replace(/\/+$/, "") : "/";
  const route =
    ROUTE_BY_PATH[normalized] ||
    ROUTE_BY_PATH[location.pathname] ||
    ROUTES.find((item) => item.matchPrefix && normalized.startsWith(item.matchPrefix));
  const cmsPage = cmsPageFor(content, normalized);

  useEffect(() => {
    if (cmsPage) {
      const title = t(cmsPage.seoTitle || `${cmsPage.title} — ИнфоТеКС Академия`);
      const description = t(cmsPage.seoDescription || cmsPage.description || "");
      const canonical = routeUrl(cmsPage.path);

      document.title = title;
      upsertMeta('meta[name="description"]', { name: "description", content: description });
      upsertMeta('meta[property="og:title"]', { property: "og:title", content: title });
      upsertMeta('meta[property="og:description"]', {
        property: "og:description",
        content: description,
      });
      upsertMeta('meta[property="og:url"]', { property: "og:url", content: canonical });
      upsertCanonical(canonical);
      setPageJsonLd(null);
      setOgImage(null);
      /* noindex для CMS-страницы берётся из самой страницы: так SSG и клиент
         показывают поисковику одно и то же. */
      setRobots(cmsPage.noindex ? "noindex, nofollow" : null);
      return;
    }

    if (!route) {
      document.title = t("Страница не найдена — ИнфоТеКС Академия");
      setRobots("noindex, nofollow");
      setPageJsonLd(null);
      setOgImage(null);
      return;
    }

    const canonical = routeUrl(route.path);

    const title = t(route.title);
    const description = t(route.description);

    if (!route.dynamic) document.title = title;
    upsertMeta('meta[name="description"]', { name: "description", content: description });
    upsertMeta('meta[property="og:title"]', { property: "og:title", content: title });
    upsertMeta('meta[property="og:description"]', {
      property: "og:description",
      content: description,
    });
    if (!route.dynamic) {
      upsertMeta('meta[property="og:url"]', { property: "og:url", content: canonical });
      upsertCanonical(canonical);
    }

    setPageJsonLd(route.jsonLd || null);
    setOgImage(route.ogImage || null);

    setRobots(route.noindex ? "noindex, nofollow" : null);
  }, [route, cmsPage, t]);
}
