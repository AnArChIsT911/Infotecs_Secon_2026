#!/usr/bin/env node
/* Проверка контента и разметки перед публикацией: npm run check */

import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { createRequire } from "node:module";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const require = createRequire(import.meta.url);
const SCHEMA = require("../assets/js/cms-schema.js");

let failed = false;
let warnings = 0;

function ok(message) {
  console.log("  ✓ " + message);
}

function warn(message) {
  warnings += 1;
  console.log("  ! " + message);
}

function fail(message) {
  failed = true;
  console.log("  ✗ " + message);
}

/* -------------------------------------------------------------- контент */
console.log("\nКонтент");

const contentPath = path.join(ROOT, "assets", "data", "content.json");
let content;

try {
  content = JSON.parse(fs.readFileSync(contentPath, "utf8"));
  ok("content.json читается как JSON");
} catch (error) {
  fail("content.json не читается: " + error.message);
  process.exit(1);
}

const report = SCHEMA.validateContent(content);

console.log(
  `  · новостей: ${report.stats.news}, групп: ${report.stats.groups}, ` +
    `доп. разделов: ${report.stats.sections}, элементов: ${report.stats.totalItems}`
);

if (report.errors.length) {
  report.errors.forEach((error) => fail(error.message + (error.path ? " [" + error.path + "]" : "")));
} else {
  ok("схема контента валидна");
}

report.warnings.forEach((warning) => warn(warning.message + (warning.path ? " [" + warning.path + "]" : "")));

/* ------------------------------------------------------------- ссылки */
console.log("\nСсылки и изображения");

const links = new Set();
const images = new Set();

for (const item of content.news || []) {
  if (item.url) links.add(item.url);
  if (item.image) images.add(item.image);
}
for (const group of Object.values(content.groups || {})) {
  for (const item of group.items || []) {
    if (item.linkHref) links.add(item.linkHref);
  }
}
for (const block of content.customSections || []) {
  for (const item of block.items || []) {
    if (item.linkHref) links.add(item.linkHref);
    if (item.image) images.add(item.image);
  }
}

const pages = SCHEMA.PAGES.map((page) => page.id);

for (const link of links) {
  if (!/^[a-z0-9][\w.-]*\.html(?:#[\w-]+)?$/i.test(link)) continue;
  const file = link.split("#")[0];
  if (!pages.includes(file)) {
    fail("ссылка на несуществующую страницу: " + link);
  }
}

for (const image of images) {
  if (/^data:image\//i.test(image)) {
    if (image.length > 500_000) {
      warn("тяжёлая встроенная обложка (~" + Math.round(image.length / 1024) + " КБ) — для продакшена лучше ссылку");
    }
    continue;
  }
  if (/^https?:\/\//i.test(image)) continue;
  const file = path.join(ROOT, image);
  if (!fs.existsSync(file)) fail("файл обложки не найден: " + image);
}

if (![...links].some((link) => link.startsWith("javascript:"))) {
  ok("нет javascript:-ссылок");
}

if (!failed) ok(`${links.size} ссылок, ${images.size} обложек проверено`);

/* -------------------------------------------------------------- разметка */
console.log("\nРазметка страниц");

for (const page of SCHEMA.PAGES) {
  const file = path.join(ROOT, page.file);
  if (!fs.existsSync(file)) {
    fail("нет страницы " + page.file);
    continue;
  }
  const html = fs.readFileSync(file, "utf8");

  if (!html.includes("assets/js/content.js")) {
    fail(page.file + ": не подключён content.js — контент не будет обновляться");
  }

  const groups = [...html.matchAll(/data-cms-group="([^"]+)"/g)].map((match) => match[1]);
  for (const groupId of groups) {
    if (groupId === "news") continue;
    if (!content.groups || !content.groups[groupId]) {
      fail(page.file + ": группа «" + groupId + "» отсутствует в content.json");
    }
  }

  if (!html.includes("data-cms-custom")) {
    warn(page.file + ": нет контейнера для дополнительных разделов");
  }
}

if (!failed) ok("все страницы подключены к контент-слою");

/* ------------------------------------------------------------ админ-модуль */
console.log("\nМодуль админки");

const adminDir = path.join(ROOT, "admin");
const adminFiles = ["index.html", "admin.css", "admin.js", "config.js", "README.md"];

for (const file of adminFiles) {
  if (!fs.existsSync(path.join(adminDir, file))) {
    fail("admin/" + file + " не найден");
  }
}

if (fs.existsSync(path.join(adminDir, "index.html"))) {
  const adminHtml = fs.readFileSync(path.join(adminDir, "index.html"), "utf8");
  if (!adminHtml.includes("config.js")) fail("admin/index.html: не подключён config.js");
  if (!adminHtml.includes("admin.js")) fail("admin/index.html: не подключён admin.js");
  if (!adminHtml.includes("../assets/js/cms-schema.js")) {
    fail("admin/index.html: не подключена общая схема CMS");
  }

  const refs = [...adminHtml.matchAll(/(?:src|href)="([^"]+)"/g)]
    .map((match) => match[1])
    .filter((ref) => !/^(https?:|mailto:|tel:|#|data:)/i.test(ref));

  for (const ref of new Set(refs)) {
    const target = path.resolve(adminDir, ref.split(/[?#]/)[0]);
    if (!fs.existsSync(target)) fail("admin/index.html: битая ссылка " + ref);
  }
}

if (fs.existsSync(path.join(adminDir, "config.js"))) {
  const config = fs.readFileSync(path.join(adminDir, "config.js"), "utf8");
  for (const key of ["contentUrl", "docsUrl"]) {
    const match = new RegExp(key + ':\\s*"([^"]+)"').exec(config);
    if (!match) {
      fail("admin/config.js: не задан " + key);
      continue;
    }
    if (!fs.existsSync(path.resolve(adminDir, match[1]))) {
      fail("admin/config.js: " + key + " ведёт на несуществующий файл " + match[1]);
    }
  }
}

if (!fs.existsSync(path.join(ROOT, "admin.html"))) {
  ok("админка вынесена в admin/, старого admin.html нет");
}

/* ------------------------------------------------------ модуль авторизации */
console.log("\nМодуль авторизации");

const AUTH_PAGES = [
  { file: "auth-module/login.html", label: "Вход", script: "assets/js/auth.js" },
  { file: "auth-module/register.html", label: "Регистрация", script: "assets/js/auth.js" },
  { file: "auth-module/recover.html", label: "Восстановление пароля", script: "assets/js/auth.js" },
  { file: "auth-module/cabinet.html", label: "Личный кабинет", script: "assets/js/cabinet.js" }
];
const AUTH_ENTRY = "auth-module/cabinet.html";
const AUTH_ASSETS = [
  "auth-module/assets/css/auth.css",
  "auth-module/assets/js/auth.js",
  "auth-module/assets/js/cabinet.js"
];

for (const asset of AUTH_ASSETS) {
  if (!fs.existsSync(path.join(ROOT, asset))) fail("нет файла модуля: " + asset);
}

for (const page of AUTH_PAGES) {
  const file = path.join(ROOT, page.file);
  if (!fs.existsSync(file)) {
    fail("нет страницы модуля (" + page.label + "): " + page.file);
    continue;
  }
  const html = fs.readFileSync(file, "utf8");

  if (!html.includes('content="noindex, nofollow"')) {
    fail(page.file + ": страницы модуля не должны индексироваться (нужен noindex)");
  }
  if (!html.includes('href="assets/css/auth.css"')) {
    fail(page.file + ": не подключён assets/css/auth.css");
  }
  if (!html.includes('src="' + page.script + '"')) {
    fail(page.file + ": не подключён " + page.script);
  }
  if (!html.includes('href="../index.html"')) {
    fail(page.file + ": нет возврата на главную страницу");
  }
  if (/\.\.\/test\//.test(html)) {
    fail(page.file + ": осталась ссылка на промежуточный вариант test/");
  }
  if (/auth-store\.js/.test(html)) {
    fail(page.file + ": локальное хранилище аккаунтов (auth-store.js) в сайте не используется");
  }

  for (const match of html.matchAll(/(?:href|src)="([^"]+)"/g)) {
    const url = match[1];
    if (/^(?:https?:|mailto:|tel:|#|data:)/i.test(url)) continue;
    const target = path.resolve(path.dirname(file), url.split("#")[0]);
    if (!fs.existsSync(target)) fail(page.file + ": битая ссылка " + url);
  }
}

const registerHtml = fs.readFileSync(path.join(ROOT, "auth-module/register.html"), "utf8");

if (!/action="\/api\/auth\/register"/.test(registerHtml)) {
  fail("auth-module/register.html: форма не отправляет данные на POST /api/auth/register");
}
if (!/data-api="\/api\/auth\/register"/.test(registerHtml)) {
  fail("auth-module/register.html: скрипту не передан data-api — регистрация останется демо");
}
if (!/data-success-redirect="cabinet\.html"/.test(registerHtml)) {
  fail("auth-module/register.html: после регистрации нет перехода в личный кабинет");
}
if (/data-success-email/.test(registerHtml)) {
  fail("auth-module/register.html: введённая почта не должна подставляться обратно в разметку");
}

const loginHtml = fs.readFileSync(path.join(ROOT, "auth-module/login.html"), "utf8");

if (!/data-api="\/api\/auth\/login"/.test(loginHtml)) {
  fail("auth-module/login.html: скрипту не передан data-api для /api/auth/login");
}
if (!/data-success-redirect="cabinet\.html"/.test(loginHtml)) {
  fail("auth-module/login.html: после входа нет перехода в личный кабинет");
}

const cabinetHtml = fs.readFileSync(path.join(ROOT, "auth-module/cabinet.html"), "utf8");

if (!/data-cabinet/.test(cabinetHtml) || !/data-gate/.test(cabinetHtml)) {
  fail("auth-module/cabinet.html: нет разметки кабинета или экрана «не вошли»");
}

const authScript = fs.readFileSync(path.join(ROOT, "auth-module/assets/js/auth.js"), "utf8");
const cabinetScript = fs.readFileSync(path.join(ROOT, "auth-module/assets/js/cabinet.js"), "utf8");

if (!/\/api\/auth\/register/.test(authScript) || !/\/api\/auth\/login/.test(authScript)) {
  fail("auth-module/assets/js/auth.js: нет запросов к /api/auth/register и /api/auth/login");
}
if (!/\/api\/auth\/me/.test(authScript)) {
  fail("auth-module/assets/js/auth.js: нет проверки активной сессии (/api/auth/me)");
}
if (!/\/api\/auth\/me/.test(cabinetScript) || !/\/api\/auth\/logout/.test(cabinetScript)) {
  fail("auth-module/assets/js/cabinet.js: нет запросов к /api/auth/me и /api/auth/logout");
}
if (/localStorage|sessionStorage/.test(authScript + cabinetScript)) {
  fail("auth-module: профиль и сессия не должны храниться в localStorage/sessionStorage");
}

const MAIN_PAGES = [...SCHEMA.PAGES.map((page) => page.file), "404.html", "privacy.html"];

for (const pageFile of MAIN_PAGES) {
  const file = path.join(ROOT, pageFile);
  if (!fs.existsSync(file)) continue;
  const html = fs.readFileSync(file, "utf8");
  if (!html.includes('href="' + AUTH_ENTRY + '"')) {
    fail(pageFile + ": нет входа в личный кабинет (кнопка «Личный кабинет» → " + AUTH_ENTRY + ")");
  }
}

try {
  const sitemap = fs.readFileSync(path.join(ROOT, "sitemap.xml"), "utf8");
  if (/auth(-module)?\//.test(sitemap)) {
    fail("sitemap.xml: страницы авторизации не должны попадать в индекс");
  }
} catch (error) {
  warn("sitemap.xml не читается: " + error.message);
}

/* Никаких выходов на официальный сайт */
const OFFICIAL_RE = /(?:href|src)="https?:\/\/(?:[a-z0-9-]+\.)*infotecs\.ru(?:["/?#])/i;

function collectHtml(dir) {
  const files = [];
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    if (entry.name === "node_modules" || entry.name.startsWith(".")) continue;
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) files.push(...collectHtml(full));
    else if (entry.name.endsWith(".html")) files.push(full);
  }
  return files;
}

for (const file of collectHtml(ROOT)) {
  const html = fs.readFileSync(file, "utf8");
  if (OFFICIAL_RE.test(html)) {
    fail(path.relative(ROOT, file).replace(/\\/g, "/") + ": ссылка на официальный сайт infotecs.ru");
  }
}

const contentRaw = fs.readFileSync(path.join(ROOT, "assets/data/content.json"), "utf8");
if (/https?:\/\/(?:[a-z0-9-]+\.)*infotecs\.ru/i.test(contentRaw)) {
  fail("assets/data/content.json: остались ссылки на официальный сайт infotecs.ru");
}

if (!failed) {
  ok(`страницы авторизации (${AUTH_PAGES.length}) — auth-module, локальные ассеты, noindex`);
  ok("регистрация связана с POST /api/auth/register (форма + data-api + fetch)");
  ok(`вход в кабинет есть на ${MAIN_PAGES.length} страницах сайта`);
  ok("нет ссылок на официальный сайт infotecs.ru");
}

/* --------------------------------------------------------------- итог */
console.log("");
if (failed) {
  console.log("Проверка не пройдена.\n");
  process.exit(1);
}
console.log(warnings ? `Проверка пройдена, предупреждений: ${warnings}.\n` : "Проверка пройдена без замечаний.\n");
