/* Проверки гигиены секретов: приватный ключ не должен оказаться ни в исходниках
   фронтенда, ни в готовом браузерном бандле. */

import test from "node:test";
import assert from "node:assert/strict";
import fsp from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";

const HERE = path.dirname(fileURLToPath(import.meta.url));
const REACT_APP = path.resolve(HERE, "..", "..");
const SRC = path.join(REACT_APP, "src");
const DIST = path.resolve(REACT_APP, "..", "build-react");

const SECRET_MARKERS = [
  "BEGIN PRIVATE KEY",
  "BEGIN RSA PRIVATE KEY",
  "BEGIN ENCRYPTED PRIVATE KEY",
  "BEGIN OPENSSH PRIVATE KEY",
];

async function exists(target) {
  try {
    await fsp.access(target);
    return true;
  } catch {
    return false;
  }
}

async function readTreeFiles(dir, extensions) {
  const entries = await fsp.readdir(dir, { recursive: true, withFileTypes: true });
  const files = [];

  for (const entry of entries) {
    if (!entry.isFile()) continue;
    const full = path.join(entry.parentPath || entry.path, entry.name);
    if (extensions && !extensions.some((ext) => full.toLowerCase().endsWith(ext))) continue;
    files.push(full);
  }

  return files;
}

test("в исходниках фронтенда нет приватного ключа", async () => {
  const files = await readTreeFiles(SRC, [".ts", ".tsx", ".js", ".jsx", ".json", ".css"]);
  assert.ok(files.length > 20, "исходники фронтенда должны быть найдены");

  for (const file of files) {
    const content = await fsp.readFile(file, "utf8");
    for (const marker of SECRET_MARKERS) {
      assert.ok(
        !content.includes(marker),
        `${path.relative(REACT_APP, file)} содержит приватный ключ (${marker})`
      );
    }
  }
});

test("фронтенд не импортирует серверный модуль портфеля", async () => {
  const files = await readTreeFiles(SRC, [".ts", ".tsx", ".js", ".jsx"]);

  for (const file of files) {
    const content = await fsp.readFile(file, "utf8");
    assert.ok(
      !/from\s+["'][^"']*portfolio\/(keys|store|certificate|service|api|canonical|cli)\.mjs["']/.test(
        content
      ),
      `${path.relative(REACT_APP, file)} импортирует серверный модуль`
    );
    assert.ok(
      !/require\(\s*["'][^"']*portfolio\/(keys|store|certificate|service|api|canonical|cli)\.mjs/.test(
        content
      ),
      `${path.relative(REACT_APP, file)} подключает серверный модуль`
    );
  }
});

test("в готовом бандле нет приватного ключа", async (t) => {
  if (!(await exists(DIST))) {
    t.skip("сборка build-react отсутствует — сначала npm run build");
    return;
  }

  const files = await readTreeFiles(DIST, [".js", ".mjs", ".html", ".css", ".json", ".txt"]);
  assert.ok(files.length > 0);

  for (const file of files) {
    const content = await fsp.readFile(file, "utf8");
    for (const marker of SECRET_MARKERS) {
      assert.ok(
        !content.includes(marker),
        `${path.relative(DIST, file)} содержит приватный ключ (${marker})`
      );
    }
  }
});

test("серверные файлы модуля не попали в публикуемую папку", async (t) => {
  if (!(await exists(DIST))) {
    t.skip("сборка build-react отсутствует");
    return;
  }

  const files = await readTreeFiles(DIST);
  const names = files.map((file) => path.basename(file).toLowerCase());

  assert.ok(!names.includes("keys.mjs"), "keys.mjs не должен публиковаться");
  assert.ok(!names.includes("store.mjs"), "store.mjs не должен публиковаться");
  assert.ok(!names.includes("certificate.mjs"), "certificate.mjs не должен публиковаться");
  assert.ok(
    !names.some((name) => name.includes("portfolio-signing-key")),
    "файл ключа подписи не должен публиковаться"
  );
});

test("ключ подписи и данные портфолио лежат вне публикуемой папки", async () => {
  /* Повторяем правило сервера: значения по умолчанию — вне build-react. */
  const { default: os } = await import("node:os");
  const defaultKeyFile = path.join(os.homedir(), ".infotecs-academy", "portfolio-signing-key.pem");
  const relative = path.relative(DIST, defaultKeyFile);

  assert.ok(relative.startsWith("..") || path.isAbsolute(relative));
  assert.ok(!defaultKeyFile.toLowerCase().includes("build-react"));
});
