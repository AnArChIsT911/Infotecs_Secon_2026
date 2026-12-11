# ИнфоТеКС Академия — React-версия

Полная переписка сайта «ИнфоТеКС Академия» на React. Исходная версия на чистом HTML
осталась в `build/` нетронутой, а React-приложение живёт в `react-app/` и собирается в
отдельную папку `build-react/`.

## Что внутри

- **Сайт**: 7 публичных страниц + страница 404, SSG-пререндер в HTML, гидратация React.
- **Личный кабинет**: вход, регистрация, восстановление пароля, кабинет с профилем.
- **Админ-панель**: CRUD новостей, карточек, направлений, статистики, шагов, FAQ и
  дополнительных разделов; живой предпросмотр, черновик, публикация через API,
  резервные копии, импорт/экспорт.
- **Сервер**: Node.js без зависимостей — статика, API контента и API авторизации.

## Стек

| Слой | Технологии |
|---|---|
| UI | React 18, React Router 6 |
| Сборка | Vite 5, статическая генерация (SSR + prerender) |
| Стили | CSS из исходного проекта (`src/styles/site`, `src/styles/auth.css`, `src/styles/admin`) |
| Сервер | Node.js 18+, `node:http`, без зависимостей |
| Хранение | `content.json`, зашифрованные аккаунты AES-256-GCM + scrypt |

## Быстрый старт

```bash
cd react-app
npm install
npm run build
npm start
```

- Сайт — <http://127.0.0.1:8080/>
- Админка — <http://127.0.0.1:8080/admin/> (пароль по умолчанию `admin`)
- Личный кабинет — <http://127.0.0.1:8080/auth/cabinet>

Из корня репозитория те же команды короче:

```bash
npm run install:react
npm run build:react
npm run start:react
```

Режим разработки с HMR и проксированием API:

```bash
cd react-app
npm run dev   # http://localhost:5180, /api → http://127.0.0.1:8080
```

## Маршруты

| React-маршрут | Файл в сборке | Старый адрес |
|---|---|---|
| `/` | `index.html` | `index.html` |
| `/grants` | `grants/index.html` | `grants.html` |
| `/accelerator` | `accelerator/index.html` | `accelerator.html` |
| `/news` | `news/index.html` | `news.html` |
| `/about` | `about/index.html` | `about.html` |
| `/contacts` | `contacts/index.html` | `contacts.html` |
| `/privacy` | `privacy/index.html` | `privacy.html` |
| `/auth/login` | `auth/login/index.html` | `auth-module/login.html` |
| `/auth/register` | `auth/register/index.html` | `auth-module/register.html` |
| `/auth/recover` | `auth/recover/index.html` | `auth-module/recover.html` |
| `/auth/cabinet` | `auth/cabinet/index.html` | `auth-module/cabinet.html` |
| `/admin/` | `admin/index.html` | `admin/index.html` |

Старые `.html`-адреса обрабатывает сервер (`301` на новый маршрут); в браузере за это
отвечает клиентский редирект. Прямые ссылки на вложенные маршруты работают благодаря
пререндеру и серверной отдаче `*/index.html`.

## Структура

```
react-app/
├── index.html              HTML-шаблон сайта (плейсхолдеры для SSG)
├── admin/index.html        отдельная точка входа админки (MPA)
├── content.json            исходный контент: новости, карточки, разделы
├── vite.config.js
├── server.mjs              локальный сервер: статика + API
├── lib/                    API авторизации и шифрованное хранилище
├── scripts/
│   ├── build.mjs           клиентская сборка → SSR → HTML → SEO-файлы
│   └── validate-build.mjs  проверка готовой сборки
└── src/
    ├── main.jsx            гидратация / монтирование
    ├── entry-server.jsx    рендер маршрута для SSG
    ├── App.jsx             маршруты
    ├── pages/              страницы сайта
    ├── components/         Layout, SEO-мета, UI-карточки
    ├── auth/               экраны авторизации
    ├── admin/              админ-панель (отдельный бандл)
    ├── lib/                контент, ссылки, иконки, схема CMS
    └── styles/             токены, компоненты, темы, auth, admin
```

Результат сборки:

```
build-react/
├── index.html, grants/, accelerator/, news/, about/, contacts/, privacy/
├── auth/login/, auth/register/, auth/recover/, auth/cabinet/
├── admin/index.html
├── assets/                 JS/CSS с хешами
├── content.json            контент, который читает сайт и меняет админка
├── 404.html, robots.txt, sitemap.xml, .nojekyll
```

## Как устроен SSG

1. Vite собирает клиентские бандлы и два HTML-входа (`/` и `/admin/`).
2. Vite собирает SSR-бандл `src/entry-server.jsx`.
3. `scripts/build.mjs` рендерит каждый маршрут через `StaticRouter` и вставляет HTML в
   шаблон вместе с заголовком, описанием, canonical, Open Graph и JSON-LD.
4. В браузере `main.jsx` гидрирует готовую разметку; переходы дальше — клиентские.
5. `content.json` копируется в сборку. Страница при загрузке перечитывает его, поэтому
   правки из админки видны сразу после публикации, без пересборки. При следующей сборке
   контент берётся из `react-app/content.json`; сервер синхронизирует его при публикации.

## Контент и админка

Админка — отдельная React-точка входа (`/admin/`), поэтому её стили не пересекаются с
сайтом. Она работает с теми же API, что и исходная версия:

```text
GET  /api/health
GET  /api/content
PUT  /api/content
GET  /api/backups
POST /api/restore { name }
```

Возможности:

- вход по локальному паролю (по умолчанию `admin`, меняется в настройках; Web Crypto
  SHA-256, сессия в `sessionStorage`);
- экран «Обзор» со статистикой, проверкой контента и быстрыми действиями;
- списки с поиском, фильтром видимости, сортировкой, скрытием, дублированием, удалением;
- редактор с полями из `cms-schema.js`, валидацией, загрузкой обложек в data URL и живым
  предпросмотром карточки в стилях сайта;
- дополнительные разделы (карточки, чек-лист, текст, цифры, FAQ);
- публикация с проверкой схемы, резервные копии и откат, импорт/экспорт JSON;
- черновик в `localStorage`, защита от закрытия вкладки с несохранёнными изменениями.

## Авторизация

`POST /api/auth/register`, `POST /api/auth/login`, `GET /api/auth/me`,
`POST /api/auth/logout` — те же контракты, что в исходном проекте. Профиль шифруется
AES-256-GCM, пароль хранится как scrypt-хеш, сессия — HttpOnly-cookie со случайным
токеном. В браузере не остаётся ни профиля, ни пароля.

Хранилище аккаунтов — `storage/auth/users.enc` (в корне репозитория, вне сборки). Ключ —
`AUTH_MASTER_KEY` или `~/.infotecs-academy/auth-master.key`. Для продакшена задавайте
ключ из секрет-менеджера, выносите данные на отдельный диск и используйте HTTPS.

## Публикация

### GitHub Pages

Сборка публикуется из `build-react/`. Для репозитория с подпутём:

```bash
cd react-app
PUBLIC_BASE=/Infotecs_Secon_2026/ npm run build
```

В PowerShell та же команда:

```powershell
$env:PUBLIC_BASE = '/Infotecs_Secon_2026/'
npm run build
Remove-Item Env:PUBLIC_BASE
```

`base` подставляется в ссылки на ассеты, а `BrowserRouter` получает `basename`. Папка
`build-react/` кладётся в `gh-pages` (в ней уже есть `.nojekyll`). Старые `.html`-адреса в
статической сборке превращаются в маленькие страницы-редиректы на новые маршруты.

### Свой сервер

`npm start` поднимает статику и API на `127.0.0.1:8080`. Админка и регистрация требуют
этот сервер: статическая публикация без Node.js оставляет только чтение сайта.

## Проверка

```bash
cd react-app
npm run build
npm run check
```

`validate-build` проверяет наличие всех страниц, заполненные метаданные, ассеты,
`content.json` по схеме, `404.html`, админку и `noindex` там, где он нужен.

## Дизайн

Оформление собрано по референсам из папки `REFERENCES`: электрик-синие градиенты, бирюзовые
ленты и мозаика, стеклянные панели, крупные скругления 24–40 px, иконки в световых плитках,
квадратные кнопки и полосы преимуществ под hero. Слой `src/styles/reference.css` загружается после
базовой темы и перекрашивает существующие компоненты, не меняя разметку контента;
`src/components/ReferenceVisuals.jsx` добавляет декоративные ленты, композицию hero и строку
преимуществ. Админка получает ту же палитру через `src/admin/reference-admin.css`.

## Отличия от версии в `build/`

- HTML-страницы собираются из React-компонентов, а не пишутся руками; тексты и контент
  сохранены.
- Вместо глобальных скриптов и `data-*`-хуков — состояние React: меню, фильтр новостей,
  табы городов, аккордеоны, появление блоков.
- Контент остаётся внешним `content.json` — им управляет та же админка по тем же API.
- SEO не потеряно: каждая страница отдаётся готовым HTML с заголовком, описанием,
  canonical и JSON-LD, а не пустым `<div id="root">`.
- Исходная версия в `build/` и её сервер остаются рабочими: можно сравнивать и
  переключаться.
