#!/usr/bin/env node
/**
 * Сборка React-версии: клиентские бандлы → SSR-бандл → статические HTML.
 *
 *   npm run build
 *   PUBLIC_BASE=/Infotecs_Secon_2026/ npm run build   (для GitHub Pages)
 */
import { spawnSync } from "node:child_process";
import fs from "node:fs";
import fsp from "node:fs/promises";
import path from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const DIST = path.resolve(process.env.REACT_OUT_DIR || path.join(ROOT, "..", "build-react"));
const SSR_DIR = path.join(ROOT, ".ssr");
const VITE_BIN = path.join(ROOT, "node_modules", "vite", "bin", "vite.js");
const SITE_URL = "https://anarchist911.github.io/Infotecs_Secon_2026";
const PUBLIC_BASE = process.env.PUBLIC_BASE || "/";
const BASENAME = PUBLIC_BASE === "/" ? undefined : PUBLIC_BASE.replace(/\/$/, "");

const content = JSON.parse(await fsp.readFile(path.join(ROOT, "content.json"), "utf8"));

function runVite(args, env = {}) {
  const result = spawnSync(process.execPath, [VITE_BIN, "build", ...args], {
    cwd: ROOT,
    env: { ...process.env, ...env },
    stdio: "inherit",
  });
  if (result.status !== 0) {
    throw new Error(`Vite build завершился с кодом ${result.status}`);
  }
}

function escapeHtml(value) {
  return String(value == null ? "" : value)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

function orgJsonLd() {
  return JSON.stringify({
    "@context": "https://schema.org",
    "@type": "Organization",
    name: "ИнфоТеКС Академия",
    url: `${SITE_URL}/`,
    description:
      "Программа поддержки и развития молодых специалистов и инновационных разработок в области информационной безопасности.",
    foundingDate: "2011",
    parentOrganization: { "@type": "Organization", name: "АО «ИнфоТеКС»" },
    address: {
      "@type": "PostalAddress",
      addressCountry: "RU",
      addressLocality: "Москва",
      postalCode: "127273",
      streetAddress: "Отрадная ул., 2Б строение 1",
    },
    contactPoint: {
      "@type": "ContactPoint",
      telephone: "+7-495-737-6192",
      email: "academy@infotecs.ru",
      contactType: "customer support",
      availableLanguage: "Russian",
    },
    sameAs: ["https://vk.ru/infotecs_academy", "https://max.ru/channel_infotecs_academy"],
  });
}

function renderDocument(template, route, appHtml) {
  const head = [
    route.noindex
      ? '<meta name="robots" content="noindex, nofollow">'
      : '<meta name="robots" content="index, follow">',
    route.path === "/"
      ? `<script type="application/ld+json">${orgJsonLd()}</script>`
      : "",
  ]
    .filter(Boolean)
    .join("\n    ");

  return template
    .replaceAll("__PAGE_TITLE__", escapeHtml(route.title))
    .replaceAll("__PAGE_DESCRIPTION__", escapeHtml(route.description))
    .replaceAll("__PAGE_CANONICAL__", escapeHtml(route.canonicalUrl || routeUrl(route.path)))
    .replace("<!--app-head-->", head)
    .replace(/<div id="root">[\s\S]*?<\/div>/, () => `<div id="root">${appHtml}</div>`);
}

function xmlEscape(value) {
  return value.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
}

const started = Date.now();
console.log("→ Клиентская сборка Vite…");
runVite([], { BUILD_TARGET: "client", REACT_OUT_DIR: DIST });

console.log("→ SSR-сборка…");
runVite(["--ssr", "src/app/entry-server.tsx"], {
  BUILD_TARGET: "ssr",
  REACT_OUT_DIR: SSR_DIR,
});

const serverEntry = path.join(SSR_DIR, "entry-server.js");
if (!fs.existsSync(serverEntry)) {
  throw new Error("SSR-бандл не найден: " + serverEntry);
}

const { render } = await import(pathToFileURL(serverEntry).href + "?t=" + Date.now());
const { ROUTES, routeUrl } = await import(
  pathToFileURL(path.join(ROOT, "src", "shared", "config", "routes-meta.js")).href + "?t=" + Date.now()
);

const template = await fsp.readFile(path.join(DIST, "index.html"), "utf8");

console.log("→ Статическая генерация страниц…");
for (const route of ROUTES) {
  const location = BASENAME ? BASENAME + (route.path === "/" ? "/" : route.path) : route.path;
  const { html } = render(location, content, BASENAME);
  const document = renderDocument(template, route, html);
  const target =
    route.path === "/"
      ? path.join(DIST, "index.html")
      : path.join(DIST, route.path.replace(/^\//, ""), "index.html");

  await fsp.mkdir(path.dirname(target), { recursive: true });
  await fsp.writeFile(target, document, "utf8");
  console.log("   " + route.path);
}

// 404: тот же shell, но с noindex и без prerender-контента страницы.
const notFoundRoute = {
  path: "/404",
  title: "Страница не найдена — ИнфоТеКС Академия",
  description: "Возможно, ссылка устарела или в адресе опечатка.",
  canonical: "404.html",
  canonicalUrl: `${SITE_URL}/404.html`,
  noindex: true,
};
const notFoundHtml = render(BASENAME ? `${BASENAME}/404` : "/404", content, BASENAME).html;
await fsp.writeFile(
  path.join(DIST, "404.html"),
  renderDocument(template, notFoundRoute, notFoundHtml),
  "utf8"
);

/* Старые .html-адреса на статическом хостинге: маленькие страницы-редиректы.
   На своём сервере их обрабатывает 301 в server.mjs. */
for (const route of ROUTES) {
  if (!route.file || route.file === "index.html") continue;
  const target = `${PUBLIC_BASE}${route.path === "/" ? "" : route.path + "/"}`;
  const html = `<!doctype html>
<html lang="ru">
  <head>
    <meta charset="utf-8">
    <meta name="robots" content="noindex, follow">
    <meta http-equiv="refresh" content="0; url=${target}">
    <link rel="canonical" href="${routeUrl(route.path)}">
    <title>Переход — ИнфоТеКС Академия</title>
    <script>location.replace(${JSON.stringify(target)} + location.hash);</script>
  </head>
  <body>
    <p>Страница переехала: <a href="${target}">${target}</a></p>
  </body>
</html>
`;
  const targetFile = path.join(DIST, route.file);
  await fsp.mkdir(path.dirname(targetFile), { recursive: true });
  await fsp.writeFile(targetFile, html, "utf8");
}

// Контент, который читает сайт и редактирует админка.
await fsp.copyFile(path.join(ROOT, "content.json"), path.join(DIST, "content.json"));

// SEO-файлы под новый роутинг.
const sitemapRoutes = ROUTES.filter((route) => !route.noindex);
const sitemap = [
  '<?xml version="1.0" encoding="UTF-8"?>',
  '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">',
  ...sitemapRoutes.map((route) => {
    const loc = xmlEscape(routeUrl(route.path));
    const priority =
      route.path === "/"
        ? "1.0"
        : route.path === "/grants" || route.path === "/accelerator"
          ? "0.9"
          : "0.7";
    return `  <url>\n    <loc>${loc}</loc>\n    <changefreq>monthly</changefreq>\n    <priority>${priority}</priority>\n  </url>`;
  }),
  "</urlset>",
  "",
].join("\n");
await fsp.writeFile(path.join(DIST, "sitemap.xml"), sitemap, "utf8");

await fsp.writeFile(
  path.join(DIST, "robots.txt"),
  ["User-agent: *", "Allow: /", "Disallow: /admin/", "Disallow: /auth/", "", `Sitemap: ${SITE_URL}/sitemap.xml`, ""].join(
    "\n"
  ),
  "utf8"
);

// GitHub Pages: отключаем Jekyll, иначе папки с подчёркиванием могут не отдаваться.
await fsp.writeFile(path.join(DIST, ".nojekyll"), "", "utf8");

await fsp.rm(SSR_DIR, { recursive: true, force: true });

const count = ROUTES.length + 1;
console.log("");
console.log(`✓ Готово за ${((Date.now() - started) / 1000).toFixed(1)} с`);
console.log(`  Папка: ${DIST}`);
console.log(`  HTML-страниц: ${count} (+ admin/index.html)`);
console.log(`  Контент: ${path.join(DIST, "content.json")}`);
