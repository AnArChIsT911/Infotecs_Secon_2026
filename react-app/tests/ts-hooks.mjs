/**
 * TS-хуки для тест-модуля конструктора.
 *
 * Node умеет стирать типы, но не разрешает путь без расширения и алиас `@/`.
 * Домен конструктора — обычный TypeScript (`build-plan.ts` → `./catalog`),
 * поэтому тестам нужен маленький загрузчик: он подставляет `.ts`/`.tsx`,
 * разворачивает алиас `@/` и транспилирует файл через установленный TypeScript.
 *
 * Подключается флагом: `node --import ./tests/constructor/ts-hooks.mjs --test ...`.
 */

import fs from "node:fs";
import path from "node:path";
import { registerHooks } from "node:module";
import { fileURLToPath, pathToFileURL } from "node:url";
import ts from "typescript";

const HERE = path.dirname(fileURLToPath(import.meta.url));
const SRC = path.resolve(HERE, "..", "src");
const EXTENSIONS = [".ts", ".tsx", ".mts", ".js", ".mjs"];

function resolveFile(base) {
  /* ������������ ��� � ����������� (��������, routes-meta.js) � ���� ��� ����. */
  if (path.extname(base) && fs.existsSync(base)) return base;
  for (const extension of EXTENSIONS) {
    const candidate = base + extension;
    if (fs.existsSync(candidate)) return candidate;
  }
  for (const extension of EXTENSIONS) {
    const candidate = path.join(base, "index" + extension);
    if (fs.existsSync(candidate)) return candidate;
  }
  return null;
}

registerHooks({
  resolve(specifier, context, nextResolve) {
    let base = null;

    if (specifier.startsWith("@/")) {
      base = path.join(SRC, specifier.slice(2));
    } else if (specifier.startsWith(".") && context.parentURL?.startsWith("file:")) {
      base = path.resolve(path.dirname(fileURLToPath(context.parentURL)), specifier);
    } else if (specifier.startsWith("file:")) {
      base = fileURLToPath(specifier);
    }

    if (base) {
      const file = resolveFile(base);
      if (file) return { url: pathToFileURL(file).href, shortCircuit: true };
    }

    return nextResolve(specifier, context);
  },

  load(url, context, nextLoad) {
    if (url.endsWith(".ts") || url.endsWith(".tsx")) {
      const file = fileURLToPath(url);
      const source = fs.readFileSync(file, "utf8");
      const { outputText } = ts.transpileModule(source, {
        fileName: file,
        compilerOptions: {
          target: ts.ScriptTarget.ES2022,
          module: ts.ModuleKind.ESNext,
          moduleResolution: ts.ModuleResolutionKind.Bundler,
          jsx: ts.JsxEmit.ReactJSX,
          verbatimModuleSyntax: false,
          isolatedModules: true,
          esModuleInterop: true,
        },
      });
      return { format: "module", source: outputText, shortCircuit: true };
    }

    return nextLoad(url, context);
  },
});

