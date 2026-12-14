#!/usr/bin/env node
/**
 * Проверка готовой React-сборки: статические страницы, страницы CMS, ассеты,
 * контент (схема v2), админка, CSP-манифест и отсутствие dev/исходников.
 *   npm run check
 */
import crypto from "node:crypto";
import fs from "node:fs";
import fsp from "node:fs/promises";
import path from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const DIST = path.resolve(process.env.REACT_OUT_DIR || path.join(ROOT, "..", "build-react"));

const { default: schema } = await import(
  pathToFileURL(path.join(ROOT, "src", "entities", "content", "model", "cms-schema.js")).href
);
const { ROUTES, routeUrl } = await import(
  pathToFileURL(path.join(ROOT, "src", "shared", "config", "routes-meta.js")).href
);

const errors = [];
const warnings = [];
const ok = [];
const checkedPages = [];

function fileExists(file) {
  try {
    return fs.statSync(file).isFile();
  } catch {
    return false;
  }
}

function escapeHtml(value) {
  return String(value == null ? "" : value)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

function xmlEscape(value) {
  return value.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
}

/** Путь к собранному HTML страницы: статические — по path, CMS — по slug. */
function pageFile(page) {
  if (page.file) return path.join(DIST, page.file);
  if (page.custom) return path.join(DIST, page.slug, "index.html");
  if (page.path === "/") return path.join(DIST, "index.html");
  return path.join(DIST, page.path.replace(/^\//, ""), "index.html");
}

async function checkPage(page) {
  const file = pageFile(page);
  if (!fileExists(file)) {
    errors.push(`Нет страницы: ${path.relative(DIST, file)}${page.custom ? " (страница CMS)" : ""}`);
    return;
  }

  const html = await fsp.readFile(file, "utf8");
  const label = page.path;

  if (!/<div id="root">[\s\S]+<\/div>/.test(html)) {
    errors.push(`${label}: пустой #root (SSG не сработал)`);
  }
  const title = String(page.title || "");
  const titleOk =
    (title && html.includes(`<title>${escapeHtml(title)}</title>`)) ||
    html.includes(`<title>${title}</title>`) ||
    (title && html.includes(escapeHtml(title)));
  if (!titleOk) {
    errors.push(`${label}: в <title> нет ожидаемого заголовка`);
  }
  if (page.description && !html.includes(escapeHtml(page.description))) {
    errors.push(`${label}: нет <meta name="description"> с текстом страницы`);
  }
  if (page.custom) {
    const canonical = escapeHtml(routeUrl(page.path));
    if (!html.includes(`rel="canonical" href="${canonical}"`)) {
      errors.push(`${label}: нет canonical ${canonical}`);
    }
  }
  if (html.includes("__PAGE_") || html.includes("<!--app-head-->")) {
    errors.push(`${label}: остались незаполненные placeholder'ы`);
  }
  if (page.noindex && !/name="robots" content="noindex/.test(html)) {
    errors.push(`${label}: ожидается noindex`);
  }
  if (!page.noindex && /name="robots" content="noindex/.test(html)) {
    warnings.push(`${label}: неожиданный noindex`);
  }

  const assets = [...html.matchAll(/(?:src|href)="(\/assets\/[^"]+)"/g)].map((match) => match[1]);
  for (const asset of assets) {
    if (!fileExists(path.join(DIST, asset))) {
      errors.push(`${label}: не найден ассет ${asset}`);
    }
  }

  checkedPages.push(label);
  ok.push(label);
}

if (!fs.existsSync(DIST)) {
  console.error(`Сборка не найдена: ${DIST}\nСначала выполните: npm run build`);
  process.exit(1);
}

/* ------------------------------------------------------------- контент CMS */
let content = null;
try {
  const raw = JSON.parse(await fsp.readFile(path.join(DIST, "content.json"), "utf8"));
  const report = schema.validateContent(raw);
  content = schema.normalizeContent(raw);
  if (!content || typeof content !== "object" || Array.isArray(content)) {
    content = null;
    errors.push("content.json: ожидается объект контента");
  } else {
    if (!report.ok) {
      report.errors
        .slice(0, 10)
        .forEach((error) => errors.push(`content.json: ${error.path} — ${error.message}`));
      if (report.errors.length > 10) {
        errors.push(`content.json: ещё ${report.errors.length - 10} ошибок (см. migrate-content.mjs)`);
      }
    }
    report.warnings.slice(0, 5).forEach((warning) => {
      warnings.push(`content.json: ${warning.path} — ${warning.message}`);
    });
    if (report.warnings.length > 5) {
      warnings.push(`content.json: ещё ${report.warnings.length - 5} предупреждений`);
    }
    ok.push(
      `content.json (схема v${content.version}: страниц ${report.stats.pages}, блоков ${report.stats.blocks}, элементов ${report.stats.totalItems})`
    );
  }
} catch (error) {
  errors.push(`content.json не читается: ${error.message}`);
}

/* ---------------------------------------------------------------- страницы */
const pages = ROUTES.map((route) => ({
  path: route.path,
  title: route.title,
  description: route.description || "",
  noindex: Boolean(route.noindex),
  custom: false,
}));

const customPages = [];
if (content) {
  for (const page of content.pages || []) {
    if (!page || page.builtIn || page.visible === false) continue;
    if (!schema.isValidSlug(page.slug)) {
      /* Ошибку про slug уже сообщила validateContent — без неё некуда писать HTML. */
      continue;
    }
    const pagePath = page.path || "/" + page.slug;
    customPages.push({
      path: pagePath,
      slug: page.slug,
      title: page.seoTitle || `${page.title || page.slug} — ИнфоТеКС Академия`,
      description: page.seoDescription || page.description || "",
      noindex: Boolean(page.noindex),
      custom: true,
    });
  }
}

pages.push(...customPages);
pages.push({
  path: "/404",
  file: "404.html",
  title: "Страница не найдена — ИнфоТеКС Академия",
  description: "Возможно, ссылка устарела или в адресе опечатка.",
  noindex: true,
  custom: false,
});

for (const page of pages) {
  await checkPage(page);
}

/* ------------------------------------------------------------------ файлы */
if (!fileExists(path.join(DIST, "admin", "index.html"))) errors.push("Нет admin/index.html");
if (!fileExists(path.join(DIST, "favicon.svg"))) warnings.push("Нет favicon.svg");

const sitemapFile = path.join(DIST, "sitemap.xml");
if (!fileExists(sitemapFile)) {
  warnings.push("Нет sitemap.xml");
} else {
  const sitemap = await fsp.readFile(sitemapFile, "utf8");
  for (const page of customPages) {
    if (page.noindex) continue;
    const loc = xmlEscape(routeUrl(page.path));
    if (!sitemap.includes(loc)) errors.push(`sitemap.xml: нет страницы CMS ${loc}`);
  }
}
if (!fileExists(path.join(DIST, "robots.txt"))) warnings.push("Нет robots.txt");

const adminHtml = fileExists(path.join(DIST, "admin", "index.html"))
  ? await fsp.readFile(path.join(DIST, "admin", "index.html"), "utf8")
  : "";
if (adminHtml && !/noindex/.test(adminHtml)) errors.push("admin: нет noindex");
if (adminHtml && !/admin-root/.test(adminHtml)) errors.push("admin: нет точки монтирования");

/* -------------------------------------------------- обход дерева сборки */
async function walkFiles(dir) {
  const files = [];
  let entries;
  try {
    entries = await fsp.readdir(dir, { withFileTypes: true });
  } catch {
    return files;
  }
  for (const entry of entries) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) files.push(...(await walkFiles(full)));
    else if (entry.isFile()) files.push(full);
  }
  return files;
}

function inlineScriptHashes(html) {
  const hashes = [];
  for (const match of html.matchAll(/<script\b([^>]*)>([\s\S]*?)<\/script\s*>/gi)) {
    if (/\bsrc\s*=/i.test(match[1] || "")) continue;
    const body = match[2] || "";
    if (!body.trim()) continue;
    hashes.push(`sha256-${crypto.createHash("sha256").update(body, "utf8").digest("base64")}`);
  }
  return hashes;
}

/* ---------------------------------------------------------- CSP-манифест
   build.mjs собирает build-react/csp.json из всех inline-скриптов. Сервер
   добавляет эти хеши в script-src: если манифест не покрывает inline-скрипт,
   страница потеряет boot-логику или JSON-LD под строгой CSP. */
const cspFile = path.join(DIST, "csp.json");
let cspHashes = new Set();
if (!fileExists(cspFile)) {
  errors.push("Нет csp.json (манифест CSP-хешей inline-скриптов)");
} else {
  try {
    const manifest = JSON.parse(await fsp.readFile(cspFile, "utf8"));
    const list = Array.isArray(manifest.scriptHashes) ? manifest.scriptHashes : null;
    if (!list) {
      errors.push("csp.json: нет массива scriptHashes");
    } else {
      for (const entry of list) {
        if (typeof entry !== "string" || !/^sha256-[A-Za-z0-9+/]+=*$/.test(entry)) {
          errors.push(`csp.json: некорректный хеш «${String(entry).slice(0, 24)}»`);
          continue;
        }
        cspHashes.add(entry);
      }
      if (!cspHashes.size) errors.push("csp.json: пустой scriptHashes");
      ok.push(`csp.json: ${cspHashes.size} хешей inline-скриптов`);
    }
  } catch (error) {
    errors.push(`csp.json не читается: ${error.message}`);
  }
}

/* ------------------------------------------------------------------ файлы */
const allFiles = await walkFiles(DIST);
const relativeFiles = allFiles.map((file) => path.relative(DIST, file).replace(/\\/g, "/"));

/* Исходники, карты и dev-артефакты не должны попадать в готовую сборку. */
if (fs.existsSync(path.join(DIST, "src"))) errors.push("В сборке есть каталог src/ (исходники)");
if (fs.existsSync(path.join(DIST, "auth-module"))) {
  errors.push("В сборке есть устаревший каталог auth-module/");
}
const mapFiles = relativeFiles.filter((file) => file.toLowerCase().endsWith(".map"));
if (mapFiles.length) {
  errors.push(`В сборке есть sourcemap-файлы (.map): ${mapFiles.slice(0, 5).join(", ")}`);
}
const sensitiveFiles = relativeFiles.filter((file) =>
  /(^|\/)(\.env|\.env\..*|.*\.enc|users\.enc|.*\.key|.*\.pem)$/i.test(file)
);
if (sensitiveFiles.length) {
  errors.push(`В сборке есть служебные файлы с секретами: ${sensitiveFiles.slice(0, 5).join(", ")}`);
}

/* Строки старого локального/демонстрационного режима не должны утекать в
   готовый клиент: пароль админки жил в JS, подсказки — в интерфейсе.
   Второй фактор — приложение-аутентификатор, поэтому ищем конкретные старые
   формулировки про локальные коды и демо-режим. */
const DEV_STRINGS = [
  "DEFAULT_PASSWORD_HASH",
  "пароль по умолчанию",
  "контент хранится в",
  "демонстрационный прототип",
  "демо-версия",
  "npm start",
];
const textFiles = allFiles.filter((file) => /\.(html|js|mjs|css)$/i.test(file));
const devHits = [];
for (const file of textFiles) {
  let text;
  try {
    text = await fsp.readFile(file, "utf8");
  } catch {
    continue;
  }
  const lower = text.toLowerCase();
  for (const needle of DEV_STRINGS) {
    if (lower.includes(needle.toLowerCase())) {
      devHits.push(`${path.relative(DIST, file)}: «${needle}»`);
    }
  }
}
if (devHits.length) {
  errors.push(`В сборке остались dev-строки: ${devHits.slice(0, 6).join("; ")}`);
}

/* Inline-скрипты каждой страницы должны покрываться csp.json. */
const htmlFiles = allFiles.filter((file) => file.toLowerCase().endsWith(".html"));
const coveredInline = new Set();
for (const file of htmlFiles) {
  let html;
  try {
    html = await fsp.readFile(file, "utf8");
  } catch {
    continue;
  }
  for (const hash of inlineScriptHashes(html)) {
    coveredInline.add(hash);
    if (cspHashes.size && !cspHashes.has(hash)) {
      errors.push(`${path.relative(DIST, file)}: inline-скрипт без хеша в csp.json`);
    }
  }
}
for (const hash of cspHashes) {
  if (!coveredInline.has(hash)) warnings.push(`csp.json: хеш ${hash.slice(0, 20)}… не встречается в HTML`);
}

/* --------------------------------------------- страницы-редиректы (.html) */
const redirectStubs = ROUTES.filter((route) => route.file && route.file !== "index.html");
for (const route of redirectStubs) {
  const file = path.join(DIST, route.file);
  if (!fileExists(file)) {
    errors.push(`Нет страницы-редиректа: ${route.file}`);
    continue;
  }
  const html = await fsp.readFile(file, "utf8");
  if (!/<meta http-equiv="refresh"\s+content="0; url=\//.test(html)) {
    errors.push(`${route.file}: нет корректного meta refresh на абсолютный путь`);
  }
  if (/<script\b/i.test(html)) {
    errors.push(`${route.file}: inline-JS в странице-редиректе (достаточно meta refresh)`);
  }
  if (/(?:href|url)=["']?\/\//.test(html)) {
    errors.push(`${route.file}: протокол-относительный адрес «//…» в редиректе`);
  }
}

/* ------------------------------------------------------------- robots/sitemap */
const robotsFile = path.join(DIST, "robots.txt");
if (fileExists(robotsFile)) {
  const robots = await fsp.readFile(robotsFile, "utf8");
  for (const rule of ["Disallow: /admin/", "Disallow: /auth/", "Disallow: /api/"]) {
    if (!robots.includes(rule)) errors.push(`robots.txt: нет правила «${rule}»`);
  }
  if (!robots.includes(`Sitemap: ${routeUrl("/")}sitemap.xml`)) {
    errors.push("robots.txt: Sitemap не соответствует SITE_URL");
  }
}
if (fileExists(sitemapFile)) {
  const sitemap = await fsp.readFile(sitemapFile, "utf8");
  if (!sitemap.includes(`<loc>${xmlEscape(routeUrl("/"))}</loc>`)) {
    errors.push("sitemap.xml: нет главной страницы от SITE_URL");
  }
}

/* ------------------------------------------------------------------ отчёт */
console.log(`Проверено страниц: ${checkedPages.length} (статических: ${ROUTES.length}, CMS: ${customPages.length}, 404: 1)`);
checkedPages.forEach((entry) => console.log("  ✓ " + entry));
ok
  .filter((entry) => !checkedPages.includes(entry))
  .forEach((entry) => console.log("  ✓ " + entry));
if (warnings.length) {
  console.log("\nПредупреждения:");
  warnings.forEach((warning) => console.log("  ! " + warning));
}
if (errors.length) {
  console.error("\nОшибки:");
  errors.forEach((error) => console.error("  ✗ " + error));
  process.exit(1);
}
console.log("\nСборка в порядке: " + DIST);
