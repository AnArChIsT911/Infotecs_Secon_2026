/**
 * Тесты схемы CMS v2: миграция, нормализация, фабрики, валидация.
 *   npm run test:cms
 */
import assert from "node:assert/strict";
import fsp from "node:fs/promises";
import path from "node:path";
import test from "node:test";
import { fileURLToPath, pathToFileURL } from "node:url";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..", "..");
const { default: schema } = await import(
  pathToFileURL(path.join(ROOT, "src", "entities", "content", "model", "cms-schema.js")).href
);

function v1Content() {
  return {
    version: 1,
    updatedAt: "2026-12-01T00:00:00.000Z",
    newsCategories: [{ id: "event", label: "Мероприятия" }],
    news: [
      {
        id: "news-1",
        date: "2026-11-26",
        category: "event",
        title: "Новость",
        url: "news.html",
        source: "ИнфоТеКС Академия",
        image: "",
        imageAlt: "",
        visible: true,
      },
    ],
    groups: {
      formats: {
        id: "formats",
        title: "Форматы",
        description: "Описание",
        pages: ["index.html"],
        template: "format",
        items: [
          {
            id: "format-1",
            title: "Стажировка",
            chip: "Для студентов",
            chipVariant: "brand",
            accent: false,
            text: "Текст",
            bullets: ["Пункт"],
            linkLabel: "Подать заявку",
            linkHref: "index.html",
            linkExternal: false,
            visible: true,
          },
        ],
      },
    },
    customSections: [
      {
        id: "section-1",
        page: "grants.html",
        type: "cards",
        theme: "light",
        title: "Дополнительно",
        lead: "",
        items: [
          {
            id: "card-1",
            icon: "stack",
            title: "Карточка",
            text: "Текст",
            linkLabel: "",
            linkHref: "",
            linkExternal: false,
          },
        ],
        visible: true,
      },
    ],
  };
}

test("v1 → v2: страницы, блоки и коллекции на месте", () => {
  const content = schema.normalizeContent(v1Content());
  assert.equal(content.version, 2);
  assert.equal(content.customSections, undefined);
  assert.ok(Array.isArray(content.pages));
  /* Все встроенные страницы присутствуют. */
  for (const meta of schema.PAGES) {
    const page = content.pages.find((entry) => entry.builtIn && entry.id === meta.id);
    assert.ok(page, `нет страницы ${meta.id}`);
    assert.equal(page.path, meta.path);
  }
  const grants = content.pages.find((page) => page.id === "grants.html");
  assert.equal(grants.blocks.length, 1);
  assert.equal(grants.blocks[0].type, "cards");
  assert.equal(content.groups.formats.items.length, 1);
  assert.equal(content.features.cyberSandbox, true);
  assert.ok(content.modules.sandbox.title);
});

test("normalizeContent идемпотентна", () => {
  const once = schema.normalizeContent(v1Content());
  const twice = schema.normalizeContent(once);
  assert.deepEqual(twice, once);
});

test("normalizeContent не мутирует исходный объект", () => {
  const raw = v1Content();
  const snapshot = JSON.stringify(raw);
  schema.normalizeContent(raw);
  assert.equal(JSON.stringify(raw), snapshot);
});

test("createPage: уникальный slug, занятые адреса обходятся", () => {
  const content = schema.normalizeContent(v1Content());
  const page = schema.createPage(content, { title: "Новая страница" });
  assert.equal(page.slug, "novaya-stranitsa");
  assert.equal(page.path, "/novaya-stranitsa");
  assert.equal(page.builtIn, false);
  content.pages.push(page);

  const reserved = schema.createPage(content, { slug: "grants", title: "Гранты 2" });
  assert.notEqual(reserved.slug, "grants");
  assert.equal(schema.isReservedSlug("grants"), true);
  assert.equal(schema.isValidSlug("my-page"), true);
  assert.equal(schema.isValidSlug("Плохой адрес"), false);
});

test("createBlock: типы, коллекция, новости", () => {
  const content = schema.normalizeContent(v1Content());
  const cards = schema.createBlock("cards", content);
  assert.equal(cards.type, "cards");
  assert.equal(cards.items.length, 1);
  assert.equal(cards.visible, true);

  const collection = schema.createBlock("collection", content);
  assert.equal(collection.type, "collection");
  assert.equal(collection.collectionId, "formats");

  const news = schema.createBlock("news", content);
  assert.equal(news.limit, 3);
  assert.equal(news.items.length, 0);
});

test("createCollection: id уникален и шаблон валиден", () => {
  const content = schema.normalizeContent(v1Content());
  const first = schema.createCollection(content, "step", { title: "Шаги" });
  assert.equal(first.template, "step");
  assert.equal(content.groups[first.id], undefined);
  content.groups[first.id] = first;
  const second = schema.createCollection(content, "step", { title: "Шаги" });
  assert.notEqual(first.id, second.id);
});

test("валидация: корректный контент проходит", () => {
  const content = schema.normalizeContent(v1Content());
  const report = schema.validateContent(content);
  assert.equal(report.ok, true, JSON.stringify(report.errors));
  assert.ok(report.stats.pages >= schema.PAGES.length);
  assert.ok(report.stats.blocks >= 1);
});

test("валидация: пустой блок и битая коллекция — ошибки", () => {
  const content = schema.normalizeContent(v1Content());
  const page = content.pages.find((entry) => entry.id === "index.html");
  page.blocks.push({
    id: "block-empty",
    type: "cards",
    theme: "light",
    title: "",
    lead: "",
    visible: true,
    items: [],
  });
  page.blocks.push({
    id: "block-collection",
    type: "collection",
    theme: "light",
    title: "Коллекция",
    lead: "",
    visible: true,
    collectionId: "missing",
    items: [],
  });
  const report = schema.validateContent(content);
  assert.equal(report.ok, false);
  assert.ok(report.errors.some((error) => /заголовка/.test(error.message)));
  assert.ok(report.errors.some((error) => /Коллекция «missing»/.test(error.message)));
});

test("валидация: дубли адресов страниц ловятся", () => {
  const content = schema.normalizeContent(v1Content());
  const a = schema.createPage(content, { title: "Первая" });
  content.pages.push(a);
  content.pages.push({ ...a, id: "page-copy" });
  const report = schema.validateContent(content);
  assert.equal(report.ok, false);
  assert.ok(report.errors.some((error) => /уже используется/.test(error.message)));
});

test("валидация: неизвестная функция даёт предупреждение, не ошибку", () => {
  const content = schema.normalizeContent(v1Content());
  content.features.customFlag = true;
  const report = schema.validateContent(content);
  assert.equal(report.ok, true);
  assert.ok(report.warnings.some((warning) => /Неизвестная функция/.test(warning.message)));
});

test("рабочий content.json проходит миграцию и валидацию", async () => {
  const raw = JSON.parse(await fsp.readFile(path.join(ROOT, "content.json"), "utf8"));
  const content = schema.normalizeContent(raw);
  const report = schema.validateContent(content);
  assert.equal(report.ok, true, JSON.stringify(report.errors.slice(0, 5)));
  assert.equal(content.version, 2);
  assert.ok(content.groups.sandboxCourses);
  assert.ok(content.groups.constructorFaq);
});

test("идентификаторы уникальны по всему документу", () => {
  const content = schema.normalizeContent(v1Content());
  const page = content.pages.find((entry) => entry.id === "index.html");
  page.blocks.push({
    id: "news-1",
    type: "news",
    theme: "light",
    title: "Новости",
    lead: "",
    visible: true,
    items: [],
    limit: 3,
  });
  const report = schema.validateContent(content);
  assert.ok(report.errors.some((error) => /уже используется/.test(error.message)));
});
