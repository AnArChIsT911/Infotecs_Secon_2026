# ИнфоТеКС Академия — React-приложение

Единое React + TypeScript приложение сайта «ИнфоТеКС Академия»: публичная часть,
личный кабинет, отдельная админ-панель, цифровое портфолио, кибер-песочница и
конструктор обучения. Это единственная версия фронтенда в проекте — классических и
тестовых сборок рядом нет.

Исходники — `react-app/`, готовая сборка — `../build-react/`, сервер и API —
[`server.mjs`](server.mjs).

## Что внутри

- **Сайт**: 8 публичных страниц + страница 404, SSG-пререндер в HTML, гидратация React.
- **Личный кабинет**: вход, регистрация, восстановление пароля, кабинет с профилем и
  разделом «Моё цифровое портфолио».
- **Цифровое портфолио**: практикум, криптографически подписанный сертификат (Ed25519),
  публичная страница проверки `/verify/<publicId>` — отдельный модуль, см.
  [`portfolio/README.md`](portfolio/README.md).
- **Кибер-песочница**: интерактивный практикум «60 секунд в роли инженера ИБ» на главной —
  сравнение открытого канала с криптотуннелем, мини-CTF из трёх задач и оценка навыков.
  Модуль `src/modules/cyber-sandbox/`, тесты — в `tests/cyber-sandbox/`, включается
  флагом в `features.config.js`; см. [`src/modules/cyber-sandbox/README.md`](src/modules/cyber-sandbox/README.md).
- **Конструктор обучения**: страница `/constructor` — отрасль, требования регуляторов,
  роли и численность → дорожная карта на год, смета, матрица соответствия и PDF-бриф.
  Домен — `src/entities/training-catalog/`, фичи — `src/features/training-constructor/`,
  виджеты плана — `src/widgets/training-plan/`, API — `lib/constructor-api.mjs`; описание
  в [`../docs/constructor.md`](../docs/constructor.md), тесты — в `tests/constructor/`.
- **Навигатор ролей**: страница `/professions` — карта пяти профессий, чек-ап из 12 ситуаций,
  живой радар навыков, результат с пробелами и маршрут из курсов, программ вузов и стажировок.
  Домен — `src/entities/career/`, фичи — `src/features/career-assessment/`, радар —
  `src/widgets/skills-radar/`; описание в [`../docs/career.md`](../docs/career.md), тесты —
  в `tests/career/`. Страница вынесена в отдельный чанк.
- **Админ-панель** — CMS v2: страницы и блоки, коллекции, функции-модули, новости,
  настройки; живой предпросмотр, черновик, публикация через API, резервные копии,
  импорт/экспорт. Модель — в [`../docs/cms.md`](../docs/cms.md).
- **Сервер**: Node.js без зависимостей — статика, API контента, авторизации, портфолио,
  заявок конструктора и сохранения радара в профиле.

## Стек

| Слой | Технологии |
|---|---|
| UI | React 18, TypeScript (.tsx), React Router 6 |
| Архитектура | Feature-Sliced Design: `app`, `pages`, `widgets`, `features`, `entities`, `shared` |
| Сборка | Vite 5, статическая генерация (SSR + prerender) |
| Стили | Tailwind CSS + дизайн-слой на CSS-переменных (`src/shared/styles`) |
| Сервер | Node.js 18+, `node:http`, без зависимостей |
| Хранение | `content.json`, зашифрованные аккаунты AES-256-GCM + scrypt |
| Криптография портфолио | Ed25519 (подпись) + SHA-256, канонический JSON, `node:crypto` |

## Быстрый старт

```bash
cd react-app
npm ci
npm run build
npm start
```

- Сайт — <http://127.0.0.1:8080/>
- Админка — <http://127.0.0.1:8080/admin/> (e-mail + пароль + код из
  приложения-аутентификатора; учётная запись администратора создаётся при первом
  запуске из `ADMIN_EMAIL`/`ADMIN_PASSWORD`, приложение подключается при первом входе)
- Личный кабинет — <http://127.0.0.1:8080/auth/cabinet>
- Проверка типов — `npm run typecheck`

Конфигурация — `.env` в корне репозитория (шаблон — `.env.example`). Второй фактор —
приложение-аутентификатор: внешние сервисы и SMTP не нужны, секрет показывается при
регистрации и первом входе администратора.

Из корня репозитория те же команды короче:

```bash
npm run install:react
npm run build
npm start
```

Режим разработки с HMR и проксированием API:

```bash
cd react-app
npm run dev   # http://localhost:5180, /api → http://127.0.0.1:8080
```

`npm run dev` — основной режим для правок дизайна: Vite пересобирает исходники на лету.
Перед чистой пересборкой: `npm run clean && npm run build`.

## Архитектура

Код организован по Feature-Sliced Design: `app` (точка входа и провайдеры), `pages`
(страницы), `widgets` (Layout, AuthLayout, hero, training-plan), `features` (auth,
training-constructor, lead-request), `entities` (content, training-catalog), `modules`
(портфолио и кибер-песочница) и `shared` (UI, lib, стили, конфиги). Админка — отдельное
приложение с такой же раскладкой внутри `src/admin/`.

Tailwind CSS подключён через PostCSS (`tailwind.config.js`, `postcss.config.cjs`) и
генерирует утилиты из всех `.tsx`-файлов. Каркас, 404 и новые общие элементы уже
используют Tailwind-классы; исторический дизайн-слой вынесен в `src/shared/styles` и
постепенно заменяется утилитами.

## Маршруты

| React-маршрут | Файл в сборке |
|---|---|
| `/` | `index.html` |
| `/grants` | `grants/index.html` |
| `/accelerator` | `accelerator/index.html` |
| `/news` | `news/index.html` |
| `/about` | `about/index.html` |
| `/contacts` | `contacts/index.html` |
| `/privacy` | `privacy/index.html` |
| `/constructor` | `constructor/index.html` |
| `/professions` | `professions/index.html` (отдельный чанк со стилями) |
| `/verify` | `verify/index.html` (данные подставляются по `/verify/<publicId>`) |
| `/auth/login` | `auth/login/index.html` |
| `/auth/register` | `auth/register/index.html` |
| `/auth/recover` | `auth/recover/index.html` |
| `/auth/cabinet` | `auth/cabinet/index.html` |
| `/admin/` | `admin/index.html` |

Старые `.html`-адреса обрабатывает сервер (`301` на новый маршрут); в браузере за это
отвечает клиентский редирект. Прямые ссылки на вложенные маршруты работают благодаря
пререндеру и серверной отдаче `*/index.html`.

## Структура

```
react-app/
├── index.html              HTML-шаблон сайта (плейсхолдеры для SSG)
├── admin/index.html        отдельная точка входа админки (MPA)
├── content.json            исходный контент: новости, карточки, разделы (схема v2)
├── vite.config.js
├── tsconfig.json
├── tailwind.config.js
├── postcss.config.cjs
├── server.mjs              локальный сервер: статика + API
├── features.config.js      флаги фич (песочница, конструктор, навигатор, портфолио)
├── lib/                    API авторизации, хранилище, заявки конструктора, радар
├── portfolio/              модуль цифрового портфолио (сервер: подпись, API, тесты)
├── tests/cyber-sandbox/    отдельный тест-модуль кибер-песочницы (node:test)
├── tests/constructor/      отдельный тест-модуль конструктора (node:test + TS-хуки)
├── tests/career/           отдельный тест-модуль навигатора ролей и радара
├── tests/ts-hooks.mjs      общий TS-загрузчик для node:test
├── tests/cms/              тесты схемы CMS v2: миграция, фабрики, валидация
├── scripts/
│   ├── build.mjs           клиентская сборка → SSR → HTML → SEO-файлы
│   ├── clean.mjs           удаление build-react/ и .ssr/
│   ├── migrate-content.mjs миграция content.json к актуальной схеме
│   └── validate-build.mjs  проверка готовой сборки (статические и CMS-страницы)
└── src/
    ├── app/                main.tsx, entry-server.tsx, App.tsx, Tailwind
    ├── modules/portfolio/  клиентский модуль: страница проверки и раздел кабинета
    ├── modules/cyber-sandbox/  кибер-песочница: движок, логика, данные, стили
    ├── entities/training-catalog/  домен конструктора: каталог и buildPlan
    ├── entities/career/    домен навигатора: роли, навыки, ситуации, оценка
    ├── features/training-constructor/  состояние, шаги и смета конструктора
    ├── features/career-assessment/  чек-ап, результат, каталог, хранилище
    ├── widgets/training-plan/  дорожная карта, смета, покрытие, PDF-бриф
    ├── widgets/skills-radar/   SVG-радар и кольцо готовности
    ├── pages/              страницы сайта (включая /professions), cms-страницы и auth-экраны
    ├── widgets/            Layout, AuthLayout, логотип, hero-визуал
    ├── features/           auth-формы и API
    ├── entities/content/   контент, схема CMS v2, PageBlocks и хелперы
    ├── shared/             UI, lib, ссылки, стили
    └── admin/              админ-приложение (app/pages/widgets/features/shared)
```

Результат сборки (`../build-react/`):

```
build-react/
├── index.html, grants/, accelerator/, news/, about/, contacts/, privacy/
├── <slug>/                 статические страницы, созданные в CMS
├── constructor/            конструктор обучения (SSG-оболочка + клиентский расчёт)
├── professions/            навигатор ролей (отдельный чанк JS и CSS)
├── verify/                 оболочка публичной проверки (данные — из API)
├── auth/login/, auth/register/, auth/recover/, auth/cabinet/
├── admin/index.html
├── assets/                 JS/CSS с хешами
├── content.json            контент, который читает сайт и меняет админка (схема v2)
├── cms-shell.html          оболочка для CMS-страниц, созданных после сборки
├── 404.html, robots.txt, sitemap.xml, .nojekyll
```

## Как устроен SSG

1. Vite собирает клиентские бандлы и два HTML-входа (`/` и `/admin/`).
2. Vite собирает SSR-бандл `src/app/entry-server.tsx`.
3. `scripts/build.mjs` рендерит каждый маршрут через `StaticRouter` и вставляет HTML в
   шаблон вместе с заголовком, описанием, canonical, Open Graph и JSON-LD.
4. В браузере `src/app/main.tsx` гидрирует готовую разметку; переходы дальше — клиентские.
5. `content.json` копируется в сборку. Страница при загрузке перечитывает его, поэтому
   правки из админки видны сразу после публикации, без пересборки. При следующей сборке
   контент берётся из `react-app/content.json`; сервер синхронизирует его при публикации.
6. Пользовательские страницы из CMS (`content.pages`, `builtIn: false`) тоже получают
   статический HTML: `build-react/<slug>/index.html` с title/description/canonical и
   попадают в sitemap (если не `noindex`). Для страниц, созданных уже после сборки, сервер
   отдаёт оболочку `cms-shell.html`: клиент рендерит её по `content.json` без
   hydration-конфликта. Пересборка нужна для SEO-версии и статического хостинга.

## Контент и админка

Админка — отдельная React-точка входа (`/admin/`), поэтому её стили не пересекаются с
сайтом. Она работает с теми же API, что и сайт; запись контента и резервные копии
доступны только с серверной админ-сессией:

```text
GET  /api/health
GET  /api/content
PUT  /api/content                  (только админ)
GET  /api/backups                  (только админ)
POST /api/restore { name }         (только админ)
POST /api/admin/login              email + пароль → OTP на e-mail админа
POST /api/admin/login/verify       код → cookie academy_admin
GET  /api/admin/me                 текущий админ
POST /api/admin/logout
POST /api/admin/password           смена пароля (требует текущий пароль)
```

Возможности:

- вход по почте и паролю с кодом из приложения-аутентификатора (TOTP; при первом
  входе — подключение приложения и резервные коды; сессия — HttpOnly-cookie
  `academy_admin`, `SameSite=Strict`);
- экран «Обзор» со статистикой (`report.stats`: страницы, коллекции, блоки, элементы),
  проверкой контента и быстрыми действиями;
- «Страницы»: список встроенных и созданных страниц, показ/скрытие, SEO-поля и блоки —
  добавление, редактирование, перестановка, скрытие, удаление; новые страницы получают
  адрес `/slug` и собираются из блоков;
- «Коллекции»: динамический список `content.groups`, создание коллекции с выбором шаблона
  (форматы, направления, цифры, шаги, FAQ, курсы), настройки и записи в общем редакторе;
- «Функции»: тумблеры модулей (`content.features`) и редакционные тексты
  (`content.modules`) кибер-песочницы, конструктора и портфолио;
- списки с поиском, фильтром видимости, сортировкой, скрытием, дублированием, удалением;
- редактор с полями из `cms-schema.js`, валидацией, загрузкой обложек в data URL и живым
  предпросмотром карточки/страницы в стилях сайта;
- публикация с проверкой схемы, резервные копии и откат, импорт/экспорт JSON;
- черновик в `localStorage`, защита от закрытия вкладки с несохранёнными изменениями.

Полное описание модели контента и сценариев — в [`../docs/cms.md`](../docs/cms.md). Схема —
v2: `normalizeContent()` принимает v1/v2 и приводит документ к v2, старые `customSections`
мигрируют в блоки страниц. Миграция файла: `npm run content:migrate`.

## Авторизация

Регистрация и вход двухшаговые (2FA только через приложение-аутентификатор):

```text
POST /api/auth/register/start   профиль → секрет TOTP
POST /api/auth/register/verify  первый код → аккаунт, резервные коды + сессия
POST /api/auth/login            почта + пароль → челлендж (verify или enroll)
POST /api/auth/login/verify     код приложения/резервный → сессия
POST /api/auth/recover/verify   почта + код + новый пароль (сессии сбрасываются)
POST /api/auth/totp/recovery    перевыпуск резервных кодов (пароль + код)
GET  /api/auth/me               профиль по сессии
POST /api/auth/logout
```

Профиль шифруется AES-256-GCM, пароль хранится как scrypt-хеш, сессия — HttpOnly-cookie
со случайным токеном. В браузере не остаётся ни профиля, ни пароля.

Хранилище аккаунтов — `storage/auth/users.enc` (в корне репозитория, вне сборки). Ключ —
`AUTH_MASTER_KEY` или `~/.infotecs-academy/auth-master.key`. Для продакшена задавайте
ключ из секрет-менеджера, выносите данные на отдельный диск и используйте HTTPS.

Секрет TOTP хранится только в зашифрованном профиле, резервные коды — SHA-256-хешами,
повторный шаг отклоняется. Подробности — в `.env.example`, `docs/DEPLOY.md` и
`SECURITY.md`.

## Цифровое портфолио выпускника

Отдельный модуль: сервер — `portfolio/`, интерфейс — `src/modules/portfolio/`.
Полное описание (формат подписи, API, ключи, ограничения) — в
[`portfolio/README.md`](portfolio/README.md).

Коротко:

- практикум из 6 лабораторных работ, ответы проверяет сервер;
- после зачёта выпускается сертификат: канонический JSON → SHA-256 → подпись Ed25519;
- публичная страница `/verify/<publicId>` открывается без входа и показывает документ,
  подтверждённые работы и результат проверки (7 шагов, включая отдельную проверку отзыва);
- в кабинете — раздел «Моё цифровое портфолио»: прогресс, публичная ссылка, копирование,
  выгрузка подписанного JSON;
- приватный ключ живёт только на сервере (`PORTFOLIO_SIGNING_KEY` или файл вне проекта).

Демонстрация полного цикла:

```bash
npm run portfolio:demo     # из react-app/ (или npm run portfolio:demo из корня)
npm start                  # открыть ссылку /verify/… из вывода
```

## Дизайн

Всё оформление сайта — CSS-слой `src/shared/styles/` и Tailwind-утилиты:
`src/shared/styles/site/tokens.css` (токены), `site/{base,components,pages,theme}.css`,
`reference.css` (слой референсов), `auth.css`, `brand.css`, `app.css`; стили механик —
`src/modules/*/*.css` и `src/pages/constructor/constructor.css`; админка —
`src/admin/app/styles/`. Порядок подключения — в `src/app/main.tsx`.

Карта стилей, быстрые сценарии правок (палитра, шрифт, радиусы, плотность), правила,
чтобы не сломать механики, и чек-лист перед фиксацией дизайна —
[`../docs/design.md`](../docs/design.md).

## Проверка

```bash
cd react-app
npm run typecheck
npm run build
npm run check
npm test
```

`validate-build` проверяет наличие всех страниц (включая `/verify`, `/constructor`,
`/professions` и пользовательские страницы CMS), заполненные метаданные, ассеты,
`content.json` по схеме v2, `404.html`, админку и `noindex` там, где он нужен. `test:cms`
проверяет миграцию v1→v2, идемпотентность нормализации, фабрики страниц/блоков/коллекций и
валидацию реального `content.json`. `test:sandbox` проверяет флаг, инварианты данных и расчёт
баллов кибер-песочницы. `test:constructor` проверяет домен, сериализацию состояния и REST API
заявок. `test:career` — домен радара и хранилище. `npm test` запускает все наборы (110 тестов).
