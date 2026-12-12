#!/usr/bin/env node
/**
 * Проверка готовой React-сборки: страницы, ассеты, контент и админка.
 *   npm run check
 */
import fs from "node:fs";
import fsp from "node:fs/promises";
import path from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const DIST = path.resolve(process.env.REACT_OUT_DIR || path.join(ROOT, "..", "build-react"));

const { default: schema } = await import(
  pathToFileURL(path.join(ROOT, "src", "entities", "content", "model", "cms-schema.js")).href
);
const { ROUTES } = await import(
  pathToFileURL(path.join(ROOT, "src", "shared", "config", "routes-meta.js")).href
);

const errors = [];
const warnings = [];
const ok = [];

function fileExists(file) {
  try {
    return fs.statSync(file).isFile();
  } catch {
    return false;
  }
}

async function checkPage(route) {
  const file =
    route.path === "/"
      ? path.join(DIST, "index.html")
      : path.join(DIST, route.path.replace(/^\//, ""), "index.html");

  if (!fileExists(file)) {
    errors.push(`Нет страницы: ${path.relative(DIST, file)}`);
    return;
  }

  const html = await fsp.readFile(file, "utf8");
  if (!/<div id="root">[\s\S]+<\/div>/.test(html)) {
    errors.push(`${route.path}: пустой #root (SSG не сработал)`);
  }
  if (!html.includes(route.title)) {
    errors.push(`${route.path}: в <title> нет ожидаемого заголовка`);
  }
  if (html.includes("__PAGE_")) {
    errors.push(`${route.path}: остались незаполненные placeholder'ы`);
  }
  if (route.noindex && !/name="robots" content="noindex/.test(html)) {
    errors.push(`${route.path}: ожидается noindex`);
  }

  const assets = [...html.matchAll(/(?:src|href)="(\/assets\/[^"]+)"/g)].map((match) => match[1]);
  for (const asset of assets) {
    if (!fileExists(path.join(DIST, asset))) {
      errors.push(`${route.path}: не найден ассет ${asset}`);
    }
  }

  ok.push(route.path);
}

if (!fs.existsSync(DIST)) {
  console.error(`Сборка не найдена: ${DIST}\nСначала выполните: npm run build`);
  process.exit(1);
}

for (const route of ROUTES) {
  await checkPage(route);
}

if (!fileExists(path.join(DIST, "404.html"))) errors.push("Нет 404.html");
if (!fileExists(path.join(DIST, "admin", "index.html"))) errors.push("Нет admin/index.html");
if (!fileExists(path.join(DIST, "content.json"))) errors.push("Нет content.json");
if (!fileExists(path.join(DIST, "favicon.svg"))) warnings.push("Нет favicon.svg");
if (!fileExists(path.join(DIST, "sitemap.xml"))) warnings.push("Нет sitemap.xml");
if (!fileExists(path.join(DIST, "robots.txt"))) warnings.push("Нет robots.txt");

try {
  const content = JSON.parse(await fsp.readFile(path.join(DIST, "content.json"), "utf8"));
  const report = schema.validateContent(content);
  if (!report.ok) {
    report.errors.slice(0, 10).forEach((error) => errors.push(`content.json: ${error.path} — ${error.message}`));
  } else {
    ok.push(`content.json (${report.stats.totalItems} элементов)`);
  }
} catch (error) {
  errors.push(`content.json не читается: ${error.message}`);
}

const adminHtml = fileExists(path.join(DIST, "admin", "index.html"))
  ? await fsp.readFile(path.join(DIST, "admin", "index.html"), "utf8")
  : "";
if (adminHtml && !/noindex/.test(adminHtml)) errors.push("admin: нет noindex");
if (adminHtml && !/admin-root/.test(adminHtml)) errors.push("admin: нет точки монтирования");

console.log(`Проверено страниц: ${ok.length}`);
ok.forEach((entry) => console.log("  ✓ " + entry));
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
