import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import fs from "node:fs";
import { fileURLToPath } from "node:url";
import path from "node:path";

const ROOT = path.dirname(fileURLToPath(import.meta.url));
const OUT_DIR = process.env.REACT_OUT_DIR || path.resolve(ROOT, "..", "build-react");
const BASE = process.env.PUBLIC_BASE || "/";
const SSR = process.env.BUILD_TARGET === "ssr";

/** В dev-режиме content.json лежит в корне react-app/, а не в public/. */
function contentJsonPlugin() {
  return {
    name: "infotecs-content-json",
    configureServer(server) {
      server.middlewares.use("/content.json", (req, res, next) => {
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
        .replaceAll("__PAGE_CANONICAL__", "https://anarchist911.github.io/Infotecs_Secon_2026/");
    },
  };
}

export default defineConfig({
  root: ROOT,
  base: BASE,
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
    sourcemap: false,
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
  },
});
