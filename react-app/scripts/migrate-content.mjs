#!/usr/bin/env node
/**
 * Миграция контента к схеме CMS v2.
 *
 *   node scripts/migrate-content.mjs            — обновить content.json
 *   node scripts/migrate-content.mjs --check    — только показать отчёт
 *
 * Скрипт идемпотентен: нормализует документ, добавляет коллекции новых модулей
 * (курсы песочницы и FAQ конструктора), если их ещё нет, и печатает отчёт
 * валидации.
 */
import fsp from "node:fs/promises";
import path from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const FILE = path.join(ROOT, "content.json");
const CHECK = process.argv.includes("--check");

const { default: schema } = await import(
  pathToFileURL(path.join(ROOT, "src", "entities", "content", "model", "cms-schema.js")).href
);
const { COURSES } = await import(
  pathToFileURL(path.join(ROOT, "src", "modules", "cyber-sandbox", "data.js")).href
);

const CONSTRUCTOR_FAQ = [
  {
    question: "Как формируется дорожная карта?",
    answer:
      "Конструктор сопоставляет выбранные регуляторы с ролями и подбирает программы Академии, которые закрывают требования. Каждая программа получает квартал, число мест и стоимость — получается план на 12 месяцев из четырёх этапов.",
  },
  {
    question: "Насколько точен предварительный расчёт?",
    answer:
      "Цены и часы — витринные ориентиры Академии на 2026 год. Итоговая смета фиксируется в договоре после согласования состава групп, формата и дат. Скидка за объём уже учтена в расчёте.",
  },
  {
    question: "Можно ли оплатить обучение по кварталам?",
    answer:
      "Да. Бюджет делится на четыре платежа по 25% — по одному на каждый квартал. Это удобно, если бюджет закладывается на год и требует защиты перед финансовым блоком.",
  },
  {
    question: "Что делать, если сотрудников больше, чем в примере?",
    answer:
      "Измените численность на шаге «Команда»: смета пересчитается мгновенно. При штате от 25 человек действует скидка 3%, от 50 — 7%, от 100 — 12%. Дополнительные роли добавляются в один клик.",
  },
  {
    question: "Куда попадает заявка и что будет с данными?",
    answer:
      "Заявка уходит в REST API Академии вместе с конфигурацией и идентификатором брифа. Персональные данные обрабатываются по 152-ФЗ и не публикуются. PDF-бриф можно скачать сразу, не отправляя заявку.",
  },
];

function sandboxCoursesGroup() {
  return {
    id: "sandboxCourses",
    title: "Программы на карточках",
    description: "Две карточки курсов под практикумом «60 секунд в роли инженера ИБ» на главной.",
    pages: ["index.html"],
    template: "course",
    items: COURSES.map((course) => ({
      id: `course-${course.id}`,
      tag: course.tag,
      title: course.title,
      text: course.text,
      meta: course.meta,
      linkHref: course.href,
      visible: true,
    })),
    visible: true,
  };
}

function constructorFaqGroup() {
  return {
    id: "constructorFaq",
    title: "Вопросы и ответы конструктора",
    description: "Аккордеон внизу страницы «Конструктор обучения».",
    pages: ["constructor"],
    template: "faq",
    items: CONSTRUCTOR_FAQ.map((item, index) => ({
      id: `constructor-faq-${index + 1}`,
      question: item.question,
      answer: item.answer,
      visible: true,
    })),
    visible: true,
  };
}

const raw = JSON.parse(await fsp.readFile(FILE, "utf8"));
const content = schema.normalizeContent(raw);

/* Коллекции новых модулей: добавляем один раз, дальше правит админка. */
if (!content.groups.sandboxCourses) content.groups.sandboxCourses = sandboxCoursesGroup();
if (!content.groups.constructorFaq) content.groups.constructorFaq = constructorFaqGroup();

const report = schema.validateContent(content);
const payload = JSON.stringify(content, null, 2) + "\n";

console.log(`Версия: ${raw.version || "?"} → ${content.version}`);
console.log(`Страниц: ${content.pages.length} (новых: ${report.stats.customPages})`);
console.log(`Коллекций: ${report.stats.collections}, блоков: ${report.stats.blocks}`);
console.log(`Элементов всего: ${report.stats.totalItems}`);
if (report.warnings.length) {
  console.log(`\nПредупреждения (${report.warnings.length}):`);
  report.warnings.slice(0, 20).forEach((warning) => console.log(`  ! ${warning.path}: ${warning.message}`));
}
if (!report.ok) {
  console.error(`\nОшибки (${report.errors.length}):`);
  report.errors.slice(0, 30).forEach((error) => console.error(`  ✗ ${error.path}: ${error.message}`));
  process.exit(1);
}

if (CHECK) {
  console.log("\nРежим --check: файл не изменён.");
} else {
  await fsp.writeFile(FILE, payload, "utf8");
  console.log(`\n✓ Записан ${path.relative(process.cwd(), FILE)}`);
}
