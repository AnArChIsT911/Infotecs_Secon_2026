#!/usr/bin/env node
/**
 * Сборка React-версии: клиентские бандлы → SSR-бандл → статические HTML.
 *
 *   npm run build
 *   PUBLIC_BASE=/Infotecs_Secon_2026/ npm run build   (для GitHub Pages)
 *   SITE_URL=https://academy.example.ru npm run build  (canonical/sitemap/robots)
 */
import crypto from "node:crypto";
import { spawnSync } from "node:child_process";
import fs from "node:fs";
import fsp from "node:fs/promises";
import path from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const DIST = path.resolve(process.env.REACT_OUT_DIR || path.join(ROOT, "..", "build-react"));
const SSR_DIR = path.join(ROOT, ".ssr");
const VITE_BIN = path.join(ROOT, "node_modules", "vite", "bin", "vite.js");
const { DEFAULT_SITE_URL, ROUTES, routeUrl } = await import(
  pathToFileURL(path.join(ROOT, "src", "shared", "config", "routes-meta.js")).href
);
/* SITE_URL — из окружения (сборка для конкретного домена), иначе адрес GitHub
   Pages: локальные сборки и превью должны работать без настройки. */
const SITE_URL =
  String(process.env.SITE_URL || "")
    .trim()
    .replace(/\/+$/, "") || DEFAULT_SITE_URL;
/* PUBLIC_BASE — путь размещения на статическом хостинге: "/" или "/repo/". */
const PUBLIC_BASE = (
  String(process.env.PUBLIC_BASE || "/").trim() || "/"
)
  .replace(/^([^/])/, "/$1")
  .replace(/\/+$/, "") || "/";
const PUBLIC_BASE_TRIMMED = PUBLIC_BASE === "/" ? "" : PUBLIC_BASE;
const BASENAME = PUBLIC_BASE === "/" ? undefined : PUBLIC_BASE.replace(/\/$/, "");

/* Источник контента: по умолчанию react-app/content.json. CONTENT_FILE нужен
   для проверок сборки на временной копии контента (исходный файл не трогаем). */
const CONTENT_PATH = path.resolve(process.env.CONTENT_FILE || path.join(ROOT, "content.json"));

/* Схема CMS — обычный ESM-модуль: нормализует и v1, и v2 к актуальной версии. */
const { default: schema } = await import(
  pathToFileURL(path.join(ROOT, "src", "entities", "content", "model", "cms-schema.js")).href
);
const rawContent = JSON.parse(await fsp.readFile(CONTENT_PATH, "utf8"));
if (!schema || typeof schema.normalizeContent !== "function") {
  throw new Error("Не удалось загрузить normalizeContent из cms-schema.js");
}
/* Работаем с нормализованной копией: исходный content.json не перезаписываем. */
const content = schema.normalizeContent(rawContent);
if (!content || typeof content !== "object" || Array.isArray(content)) {
  throw new Error(`content.json: ожидается объект контента (${CONTENT_PATH})`);
}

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
    route.jsonLd
      ? `<script id="page-jsonld" type="application/ld+json">${JSON.stringify(route.jsonLd).replace(
          /</g,
          "\\u003c"
        )}</script>`
      : "",
    route.ogImage ? `<meta property="og:image" content="${escapeHtml(route.ogImage)}">` : "",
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

/* Страницы, созданные в админке (content.pages, builtIn:false), тоже получают
   статический HTML: /my-page → DIST/my-page/index.html. Заголовок и описание
   берутся из SEO-полей страницы, адрес — из slug. */
function buildCustomRoutes() {
  const occupied = new Set(ROUTES.map((route) => route.path));
  const routes = [];
  const pages = Array.isArray(content.pages) ? content.pages : [];

  for (const page of pages) {
    if (!page || page.builtIn || page.visible === false) continue;

    const slug = typeof page.slug === "string" ? page.slug.trim() : "";
    const pagePath = page.path || (slug ? "/" + slug : "");

    if (!slug || !schema.isValidSlug || !schema.isValidSlug(slug)) {
      console.warn(
        `  ! страница CMS пропущена: некорректный адрес «${slug || pagePath || "?"}» (${page.title || page.id || "без названия"})`
      );
      continue;
    }
    if (!pagePath.startsWith("/") || pagePath === "/" || occupied.has(pagePath)) {
      console.warn(`  ! страница CMS пропущена: адрес «${pagePath || "/"}» занят`);
      continue;
    }

    occupied.add(pagePath);
    routes.push({
      custom: true,
      slug,
      path: pagePath,
      canonical: `${pagePath.replace(/^\//, "")}/index.html`,
      canonicalUrl: routeUrl(pagePath),
      title: page.seoTitle || `${page.title || slug} — ИнфоТеКС Академия`,
      description: page.seoDescription || page.description || "",
      noindex: Boolean(page.noindex),
    });
  }

  return routes;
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

const CUSTOM_ROUTES = buildCustomRoutes();
const ALL_ROUTES = [...ROUTES, ...CUSTOM_ROUTES];

const template = await fsp.readFile(path.join(DIST, "index.html"), "utf8");

/* Оболочка для CMS-страниц, созданных уже после сборки: пустой #root, чтобы
   клиент отрисовал страницу с нуля, без hydration-конфликта с главной.
   Сервер отдаёт её только когда статического HTML страницы ещё нет. */
const shellTemplate = template
  .replaceAll("__PAGE_TITLE__", escapeHtml("ИнфоТеКС Академия"))
  .replaceAll(
    "__PAGE_DESCRIPTION__",
    escapeHtml(
      "Программа поддержки молодых специалистов и инновационных разработок в области информационной безопасности."
    )
  )
  .replaceAll("__PAGE_CANONICAL__", escapeHtml(`${SITE_URL}/`))
  .replace("<!--app-head-->", '<meta name="robots" content="noindex, nofollow">')
  .replace(/<div id="root">[\s\S]*?<\/div>/, '<div id="root"></div>');
await fsp.writeFile(path.join(DIST, "cms-shell.html"), shellTemplate, "utf8");

console.log("→ Статическая генерация страниц…");
for (const route of ALL_ROUTES) {
  const location = BASENAME ? BASENAME + (route.path === "/" ? "/" : route.path) : route.path;
  const { html } = render(location, content, BASENAME);
  const document = renderDocument(template, route, html);
  const target = route.custom
    ? path.join(DIST, route.slug, "index.html")
    : route.path === "/"
      ? path.join(DIST, "index.html")
      : path.join(DIST, route.path.replace(/^\//, ""), "index.html");

  await fsp.mkdir(path.dirname(target), { recursive: true });
  await fsp.writeFile(target, document, "utf8");
  console.log("   " + route.path + (route.custom ? "  (страница CMS)" : ""));
}

/* Навигатор ролей грузится отдельным чанком. Его CSS и JS подключаем прямо в
   статический HTML: иначе первый экран /professions мигает без стилей, пока
   не выполнится динамический импорт. */
const assetsJs = path.join(DIST, "assets", "js");
const assetsCss = path.join(DIST, "assets", "css");
const careerChunk = fs.existsSync(assetsJs)
  ? fs
      .readdirSync(assetsJs)
      .filter((name) => name.startsWith("ProfessionsPage-") && name.endsWith(".js"))
      .sort()[0]
  : null;
const careerStyles = fs.existsSync(assetsCss)
  ? fs.readdirSync(assetsCss).find((name) => name.startsWith("ProfessionsPage-") && name.endsWith(".css"))
  : null;
const professionsFile = path.join(DIST, "professions", "index.html");
if (fs.existsSync(professionsFile)) {
  let html = await fsp.readFile(professionsFile, "utf8");
  const links = [
    careerStyles
      ? `<link rel="stylesheet" href="${PUBLIC_BASE}assets/css/${careerStyles}">`
      : "",
    careerChunk ? `<link rel="modulepreload" href="${PUBLIC_BASE}assets/js/${careerChunk}">` : "",
  ]
    .filter(Boolean)
    .join("\n    ");
  if (links) html = html.replace("</head>", `${links}\n</head>`);
  await fsp.writeFile(professionsFile, html, "utf8");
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
   На своём сервере их обрабатывает 301 в server.mjs. Inline-JS здесь не нужен:
   достаточно <meta http-equiv="refresh"> — так страница не требует CSP-хеша. */
for (const route of ROUTES) {
  if (!route.file || route.file === "index.html") continue;
  /* PUBLIC_BASE_TRIMMED избавляет от "//grants/" (протокол-относительный URL,
     на который браузер уходил бы на хост «grants»). */
  const target = `${PUBLIC_BASE_TRIMMED}${route.path === "/" ? "/" : route.path + "/"}`;
  const html = `<!doctype html>
<html lang="ru">
  <head>
    <meta charset="utf-8">
    <meta name="robots" content="noindex, follow">
    <meta http-equiv="refresh" content="0; url=${target}">
    <link rel="canonical" href="${routeUrl(route.path)}">
    <title>Переход — ИнфоТеКС Академия</title>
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

/* ---------------------------------------------------------- CSP-манифест
   Сервер добавляет в script-src CSP хеши inline-скриптов (boot-скрипт из
   index.html и JSON-LD). Манифест собирается после генерации ВСЕХ HTML:
   страниц, 404, cms-shell и .html-редиректов. Формат: {"scriptHashes":[...]}. */
async function collectHtmlFiles(dir) {
  const out = [];
  let entries;
  try {
    entries = await fsp.readdir(dir, { withFileTypes: true });
  } catch {
    return out;
  }
  for (const entry of entries) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) out.push(...(await collectHtmlFiles(full)));
    else if (entry.isFile() && entry.name.toLowerCase().endsWith(".html")) out.push(full);
  }
  return out;
}

async function cspHashesFor(file) {
  const html = await fsp.readFile(file, "utf8");
  const hashes = [];
  const scriptRe = /<script\b([^>]*)>([\s\S]*?)<\/script\s*>/gi;
  for (const match of html.matchAll(scriptRe)) {
    const attrs = match[1] || "";
    if (/\bsrc\s*=/i.test(attrs)) continue; /* внешний скрипт — хеш не нужен */
    const body = match[2] || "";
    if (!body.trim()) continue;
    const digest = crypto.createHash("sha256").update(body, "utf8").digest("base64");
    hashes.push(`sha256-${digest}`);
  }
  return hashes;
}

async function writeCspManifest() {
  const files = await collectHtmlFiles(DIST);
  const hashes = new Set();
  for (const file of files) {
    for (const hash of await cspHashesFor(file)) hashes.add(hash);
  }
  const manifest = { scriptHashes: [...hashes].sort() };
  await fsp.writeFile(path.join(DIST, "csp.json"), JSON.stringify(manifest, null, 2) + "\n", "utf8");
  return { files: files.length, hashes: manifest.scriptHashes.length };
}

const cspInfo = await writeCspManifest();

// Контент, который читает сайт и редактирует админка: нормализованная копия
// под схему v2 (исходный react-app/content.json не перезаписываем).
await fsp.writeFile(
  path.join(DIST, "content.json"),
  JSON.stringify(content, null, 2) + "\n",
  "utf8"
);

// SEO-файлы под новый роутинг.
const sitemapRoutes = ALL_ROUTES.filter((route) => !route.noindex);
const sitemap = [
  '<?xml version="1.0" encoding="UTF-8"?>',
  '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">',
  ...sitemapRoutes.map((route) => {
    const loc = xmlEscape(routeUrl(route.path));
    const priority = route.custom
      ? "0.6"
      : route.path === "/"
        ? "1.0"
        : route.path === "/grants" ||
            route.path === "/accelerator" ||
            route.path === "/professions"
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
  [
    "User-agent: *",
    "Allow: /",
    "Disallow: /admin/",
    "Disallow: /auth/",
    "Disallow: /api/",
    "",
    `Sitemap: ${SITE_URL}/sitemap.xml`,
    "",
  ].join("\n"),
  "utf8"
);

// GitHub Pages: отключаем Jekyll, иначе папки с подчёркиванием могут не отдаваться.
await fsp.writeFile(path.join(DIST, ".nojekyll"), "", "utf8");

await fsp.rm(SSR_DIR, { recursive: true, force: true });

const htmlPages = ALL_ROUTES.length + 1; /* + 404.html */
console.log("");
console.log(`✓ Готово за ${((Date.now() - started) / 1000).toFixed(1)} с`);
console.log(`  Папка: ${DIST}`);
console.log(`  SITE_URL: ${SITE_URL}`);
console.log(`  HTML-страниц: ${htmlPages} (+ admin/index.html)`);
console.log(`  Страниц CMS: ${CUSTOM_ROUTES.length}`);
console.log(`  CSP: ${cspInfo.hashes} хеша inline-скриптов (${cspInfo.files} HTML-файлов)`);
console.log(`  Контент: ${path.join(DIST, "content.json")} (схема v${content.version})`);
