#!/usr/bin/env node
/**
 * Очистка артефактов сборки перед пересборкой.
 *
 *   npm run clean        # из корня
 *   npm run clean        # из react-app/
 *
 * Удаляет только сгенерированные файлы: build-react/, .ssr/ и временные
 * каталоги QA (профили Chrome, скриншоты) внутри react-app/.tmp/.
 * Исходники, content.json, node_modules и локальные данные (.data/, storage/)
 * не затрагиваются: без ключа шифрования их не восстановить.
 */
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const APP_ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const REPO_ROOT = path.resolve(APP_ROOT, "..");
const TARGETS = [path.join(REPO_ROOT, "build-react"), path.join(APP_ROOT, ".ssr")];

/* Временные каталоги QA (профили Chrome, скриншоты, логи прогонов). Лежат в
   react-app/.tmp/; сам .tmp не удаляем — там же могут быть чужие артефакты. */
const QA_ROOT = path.join(APP_ROOT, ".tmp");
const QA_PATTERN = /^(chrome-|shots-|shots$|smoke-|qa-|vite-.*\.tmpdir$)/;
function qaTargets() {
  let entries;
  try {
    entries = fs.readdirSync(QA_ROOT, { withFileTypes: true });
  } catch {
    return [];
  }
  return entries
    .filter((entry) => entry.isDirectory() && QA_PATTERN.test(entry.name))
    .map((entry) => path.join(QA_ROOT, entry.name));
}

for (const target of [...TARGETS, ...qaTargets()]) {
  const relative = path.relative(REPO_ROOT, target);
  if (relative.startsWith("..") || path.isAbsolute(relative)) {
    throw new Error(`Отказ: путь вне репозитория — ${target}`);
  }
  /* Страховка: никогда не удаляем данные и исходники, даже при ошибке шаблона. */
  const guarded = [path.join(REPO_ROOT, "storage"), path.join(APP_ROOT, ".data"), path.join(APP_ROOT, "content.json")];
  if (guarded.some((keep) => target === keep || target.startsWith(keep + path.sep))) {
    throw new Error(`Отказ: защищённый путь — ${target}`);
  }
  if (!fs.existsSync(target)) {
    console.log(`· нет: ${relative}`);
    continue;
  }
  fs.rmSync(target, { recursive: true, force: true });
  console.log(`✓ удалено: ${relative}`);
}

console.log("Готово. Пересобрать: npm run build");
