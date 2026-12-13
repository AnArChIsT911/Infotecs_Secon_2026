#!/usr/bin/env node
/* ============================================================================
   ИнфоТеКС Академия — загрузка локального .env и рабочего каталога.

   Модуль подключается ПЕРВЫМ в server.mjs, поэтому все остальные серверные
   модули видят переменные окружения уже загруженными. Это удобно локально и
   безопасно на сервере:

   - файл ищется в корне репозитория (.env) и в react-app/.env; отсутствие —
     норма, а не ошибка;
   - уже заданные переменные окружения НЕ перезаписываются: systemd/Docker
     всегда приоритетнее файла;
   - секреты не логируются, значения не печатаются;
   - process.chdir() переводит рабочий каталог в корень репозитория, чтобы
     относительные пути из .env (storage/, react-app/.data/) одинаково
     разрешались и из корня, и из react-app/.

   Запуск из другого каталога (`node react-app/server.mjs`) тоже работает.
   ========================================================================== */

import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const HERE = path.dirname(fileURLToPath(import.meta.url));
const REPO_ROOT = path.resolve(HERE, "..", "..");

/** Разбирает текст .env в объект. Поддерживает комментарии, export, кавычки. */
export function parseEnvFile(text) {
  const result = {};
  for (const rawLine of String(text || "").split(/\r?\n/)) {
    let line = rawLine.trim();
    if (!line || line.startsWith("#")) continue;
    if (/^export\s+/i.test(line)) line = line.replace(/^export\s+/i, "");

    const match = /^([A-Za-z_][A-Za-z0-9_]*)\s*=\s*(.*)$/.exec(line);
    if (!match) continue;

    const name = match[1];
    let value = match[2];
    if (
      (value.startsWith('"') && value.endsWith('"')) ||
      (value.startsWith("'") && value.endsWith("'"))
    ) {
      value = value.slice(1, -1);
    }
    value = value.replace(/\\n/g, "\n");
    result[name] = value;
  }
  return result;
}

function loadFile(file) {
  let text;
  try {
    text = fs.readFileSync(file, "utf8");
  } catch {
    return false;
  }
  const values = parseEnvFile(text);
  for (const [name, value] of Object.entries(values)) {
    /* Приоритет у уже заданного окружения (systemd, Docker, CI, тесты). */
    if (process.env[name] === undefined) process.env[name] = value;
  }
  return true;
}

/* Порядок важен: корневой .env читаем первым, react-app/.env может дополнить. */
const loadedRoot = loadFile(path.join(REPO_ROOT, ".env"));
const loadedApp = loadFile(path.join(HERE, "..", ".env"));

/* Единая точка отсчёта относительных путей из .env. */
try {
  process.chdir(REPO_ROOT);
} catch {
  /* смена каталога не критична: пути по умолчанию абсолютные */
}

export const ENV_INFO = {
  repoRoot: REPO_ROOT,
  rootFile: loadedRoot ? path.join(REPO_ROOT, ".env") : "",
  appFile: loadedApp ? path.join(HERE, "..", ".env") : "",
};
