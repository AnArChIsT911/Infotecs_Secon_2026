# ============================================================================
#  ИнфоТеКС Академия — образ для выкладки на своём сервере (Node.js 22 Alpine).
#
#  Сборка образа собирает и статику, и сервер без runtime-зависимостей:
#      docker build -t infotecs-academy .
#      docker build --build-arg SITE_URL=https://academy.example.ru -t infotecs-academy .
#
#  SITE_URL и PUBLIC_BASE — build-time: от них зависят canonical, sitemap,
#  robots и JSON-LD, поэтому передавайте их при сборке (docker-compose.yml
#  берёт значения из .env автоматически).
# ============================================================================

# --- 1. Сборка: клиентские бандлы и SSG-страницы -----------------------------
FROM node:22-alpine AS builder
WORKDIR /app

# Зависимости ставим до копирования исходников — слой кешируется.
COPY package.json ./
COPY react-app/package.json react-app/package-lock.json ./react-app/
RUN npm --prefix react-app ci --no-audit --no-fund

COPY react-app ./react-app

# SITE_URL пустой => сборка возьмёт адрес GitHub Pages (локальное превью).
ARG SITE_URL=
ARG PUBLIC_BASE=/
ENV SITE_URL=${SITE_URL} \
    PUBLIC_BASE=${PUBLIC_BASE}
RUN npm run build

# --- 2. Runtime: сервер без зависимостей -------------------------------------
FROM node:22-alpine AS runtime

# Ключ шифрования по умолчанию — на постоянном томе /app/storage, чтобы он не
# терялся при пересоздании контейнера (можно переопределить в .env).
ENV NODE_ENV=production \
    PORT=8080 \
    HOST=0.0.0.0 \
    REACT_DIST=/app/build-react \
    AUTH_KEY_FILE=/app/storage/auth-master.key

WORKDIR /app

COPY package.json ./
# react-app/ копируется из контекста (node_modules/.tmp/.data отсекает
# .dockerignore); серверу нужны server.mjs, lib/, portfolio/ и src/ (схема CMS).
# Владелец — node: сервер обновляет react-app/content.json при публикации
# из админки.
COPY --chown=node:node react-app ./react-app
COPY --from=builder --chown=node:node /app/build-react ./build-react

# Каталоги для зашифрованных данных и резервных копий: только они пишутся здесь.
RUN mkdir -p /app/storage /app/react-app/.data \
    && chown -R node:node /app/storage /app/react-app/.data

USER node
EXPOSE 8080

# Публичный health-эндпоинт без утечек; node -e — без зависимостей и wget.
HEALTHCHECK --interval=30s --timeout=5s --start-period=20s --retries=3 \
    CMD node -e "fetch('http://127.0.0.1:'+(process.env.PORT||8080)+'/api/health').then(r=>process.exit(r.ok?0:1)).catch(()=>process.exit(1))"

CMD ["node", "react-app/server.mjs"]
