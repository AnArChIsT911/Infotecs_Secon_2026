import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import fs from "node:fs";
import { fileURLToPath } from "node:url";
import path from "node:path";
import { DEFAULT_SITE_URL } from "./src/shared/config/routes-meta.js";

const ROOT = path.dirname(fileURLToPath(import.meta.url));
const OUT_DIR = process.env.REACT_OUT_DIR || path.resolve(ROOT, "..", "build-react");
const BASE = process.env.PUBLIC_BASE || "/";
const SSR = process.env.BUILD_TARGET === "ssr";
/* Публичный адрес сайта нужен и клиентскому бандлу (canonical/og:url при
   клиентском роутинге). В браузере process.env нет, поэтому адрес подставляем
   на этапе сборки через define; без SITE_URL остаётся адрес по умолчанию. */
const SITE_URL =
  String(process.env.SITE_URL || "")
    .trim()
    .replace(/\/+$/, "") || DEFAULT_SITE_URL;

/** В dev-режиме content.json лежит в корне react-app/, а не в public/. */
function contentJsonPlugin() {
  return {
    name: "infotecs-content-json",
    configureServer(server) {
      server.middlewares.use("/content.json", (req, res, next) => {
        /* ?import / ?t — это модульный импорт Vite (JSON-плагин сам отдаст JS),
           а не запрос контента; отдаём дальше, иначе динамические импорты падают. */
        if (req.url && req.url.includes("?")) {
          next();
          return;
        }
        if (req.method !== "GET" && req.method !== "HEAD") {
          next();
          return;
        }
        fs.readFile(path.join(ROOT, "content.json"), (error, data) => {
          if (error) {
            next();
            return;
          }
          res.setHeader("Content-Type", "application/json; charset=utf-8");
          res.setHeader("Cache-Control", "no-store");
          res.end(req.method === "HEAD" ? undefined : data);
        });
      });
    },
  };
}

/** В dev-режиме подставляем осмысленные метаданные вместо SSG-плейсхолдеров. */
function devPlaceholdersPlugin() {
  return {
    name: "infotecs-dev-placeholders",
    apply: "serve",
    transformIndexHtml(html) {
      return html
        .replaceAll("__PAGE_TITLE__", "ИнфоТеКС Академия")
        .replaceAll(
          "__PAGE_DESCRIPTION__",
          "Программа поддержки молодых специалистов и инновационных разработок в области информационной безопасности."
        )
        .replaceAll("__PAGE_CANONICAL__", `${SITE_URL}/`);
    },
  };
}

export default defineConfig({
  root: ROOT,
  base: BASE,
  define: {
    __SITE_URL__: JSON.stringify(SITE_URL),
  },
  publicDir: SSR ? false : path.join(ROOT, "public"),
  plugins: [react(), contentJsonPlugin(), devPlaceholdersPlugin()],
  resolve: {
    alias: [
      { find: "@content", replacement: path.join(ROOT, "content.json") },
      { find: "@", replacement: path.join(ROOT, "src") },
    ],
  },
  build: {
    outDir: OUT_DIR,
    emptyOutDir: true,
    assetsDir: "assets",
    sourcemap: process.env.REACT_DEBUG ? true : false,
    ...(process.env.REACT_DEBUG ? { minify: false } : {}),
    ...(SSR
      ? {}
      : {
          rollupOptions: {
            input: {
              site: path.join(ROOT, "index.html"),
              admin: path.join(ROOT, "admin", "index.html"),
            },
            output: {
              entryFileNames: "assets/js/[name]-[hash].js",
              chunkFileNames: "assets/js/[name]-[hash].js",
              assetFileNames: "assets/[ext]/[name]-[hash][extname]",
            },
          },
        }),
  },
  server: {
    port: 5180,
    proxy: {
      "/api": "http://127.0.0.1:8080",
    },
    /* .tmp — профили Chrome и бэкапы QA: их блокировки не должны ронять watcher.
       .vite.config.*.tmpdir — временная копия конфига при перезапуске Vite.
       VITE_POLL=1 включает polling: надёжнее на OneDrive-папках, где файлы
       периодически блокируются синхронизацией. */
    watch: {
      ignored: ["**/.tmp/**", "**/.ssr/**", "**/.vite.config.*.tmpdir/**"],
      ...(process.env.VITE_POLL ? { usePolling: true, interval: 350 } : {}),
    },
  },
});
