/**
 * Метаданные маршрутов. Файл намеренно чистый JS: его используют и клиент,
 * и скрипт статической генерации (SSG), который выполняется в Node.
 */

/* Публичный адрес сайта: canonical, og:url, sitemap.xml, robots.txt и JSON-LD
   строятся от него. Задаётся переменной окружения SITE_URL на этапе сборки
   (см. docs/DEPLOY.md и .env.example); по умолчанию — текущий адрес GitHub Pages,
   чтобы локальные сборки и превью ничего не ломали. */
export const DEFAULT_SITE_URL = "https://anarchist911.github.io/Infotecs_Secon_2026";

function normalizeSiteUrl(value) {
  return String(value || "")
    .trim()
    .replace(/\/+$/, "");
}

/* __SITE_URL__ подставляет vite.config.js при сборке клиента: в браузере нет
   process.env, поэтому адрес «зашивается» на этапе сборки. В Node (SSG,
   validate-build, сервер) значение читается из окружения. */
function resolveSiteUrl() {
  if (typeof __SITE_URL__ !== "undefined") {
    const injected = normalizeSiteUrl(__SITE_URL__);
    if (injected) return injected;
  }
  try {
    if (typeof process !== "undefined" && process.env && process.env.SITE_URL) {
      const fromEnv = normalizeSiteUrl(process.env.SITE_URL);
      if (fromEnv) return fromEnv;
    }
  } catch {
    /* Браузер: переменных окружения нет — работаем со значением по умолчанию. */
  }
  return DEFAULT_SITE_URL;
}

export const SITE_URL = resolveSiteUrl();

export const ROUTES = [
  {
    path: "/",
    file: "index.html",
    title: "ИнфоТеКС Академия — стажировки, гранты и акселератор в области ИБ",
    description:
      "Программа поддержки молодых специалистов и инновационных разработок: оплачиваемые стажировки в АО «ИнфоТеКС», гранты до 1 000 000 ₽ и акселератор для команд вузов.",
    canonical: "index.html",
  },
  {
    path: "/grants",
    file: "grants.html",
    title: "Гранты ИнфоТеКС Академии — поддержка научных исследований в области ИБ",
    description:
      "Грантовая программа: до 1 000 000 ₽ на проект сроком до 6 месяцев, кураторы из числа экспертов компании, подача заявок в любое время.",
    canonical: "grants.html",
  },
  {
    path: "/accelerator",
    file: "accelerator.html",
    title: "Акселератор заявок на конкурс грантов — ИнфоТеКС Академия",
    description:
      "Программа для проектных команд вузов: вебинары по ИБ и ИТ, работа с менторами, конкурс заявок на финансирование.",
    canonical: "accelerator.html",
  },
  {
    path: "/professions",
    file: "professions.html",
    title: "Навигатор ролей и радар навыков — ИнфоТеКС Академия",
    description:
      "Интерактивная карта профессий в ИБ: инженер ViPNet, аналитик SOC, пентестер, специалист по защите КИИ и криптограф. Пройдите чек-ап, увидите радар навыков, пробелы и маршрут — курсы Академии, программы вузов и стажировки ИнфоТеКС.",
    canonical: "professions.html",
    ogImage: `${SITE_URL}/og-career.png`,
    jsonLd: {
      "@context": "https://schema.org",
      "@type": "ItemList",
      name: "Роли в информационной безопасности — ИнфоТеКС Академия",
      itemListElement: [
        ["Инженер ViPNet", "vipnet"],
        ["Аналитик SOC", "soc"],
        ["Пентестер", "pentest"],
        ["Специалист по защите КИИ", "kii"],
        ["Криптограф", "crypto"],
      ].map(([name, id], index) => ({
        "@type": "ListItem",
        position: index + 1,
        item: {
          "@type": "Occupation",
          name,
          occupationalCategory: "Информационная безопасность",
          url: `${SITE_URL}/professions/#role-${id}`,
        },
      })),
    },
  },
  {
    path: "/news",
    file: "news.html",
    title: "Новости ИнфоТеКС Академии",
    description:
      "Конференции, чемпионаты, научные проекты и партнёрства с вузами — новости программы «ИнфоТеКС Академия».",
    canonical: "news.html",
  },
  {
    path: "/about",
    file: "about.html",
    title: "Об ИнфоТеКС Академии — центр экспертизы в области человеческого капитала",
    description:
      "«ИнфоТеКС Академия» с 2011 года развивает компетенции сотрудников и сообщества ИБ: стажировки, гранты, акселератор и работа с вузами.",
    canonical: "about.html",
  },
  {
    path: "/contacts",
    file: "contacts.html",
    title: "Контакты ИнфоТеКС Академии — Москва, Санкт-Петербург, Томск, Пенза, Уфа",
    description:
      "Адреса офисов, телефоны единого контакт-центра и почты Академии: стажировки, гранты, акселератор, взаимодействие с вузами.",
    canonical: "contacts.html",
  },
  {
    path: "/privacy",
    file: "privacy.html",
    title: "Персональные данные — ИнфоТеКС Академия",
    description:
      "Как «ИнфоТеКС Академия» обрабатывает и защищает персональные данные участников.",
    canonical: "privacy.html",
  },
  {
    path: "/constructor",
    title: "Конструктор обучения — ИнфоТеКС Академия",
    description:
      "Соберите программу обучения под штат и требования 152-ФЗ, 187-ФЗ, приказов ФСТЭК и ФСБ: дорожная карта на 12 месяцев, предварительная смета, матрица соответствия и PDF-бриф для защиты бюджета.",
    canonical: "constructor/index.html",
  },
  {
    path: "/verify",
    title: "Проверка сертификата выпускника — ИнфоТеКС Академия",
    description:
      "Публичная проверка цифрового сертификата выпускника ИнфоТеКС Академии: подпись Ed25519, подтверждённые практические работы и актуальный статус документа.",
    canonical: "verify/index.html",
    noindex: true,
    /* Страница динамическая: /verify/<publicId>. Общий мета-слой не должен
       перетирать заголовок, который страница ставит по данным документа. */
    dynamic: true,
    matchPrefix: "/verify/",
  },
  {
    path: "/auth/login",
    title: "Вход в личный кабинет — ИнфоТеКС Академия",
    description:
      "Вход в личный кабинет участника ИнфоТеКС Академии: черновики заявок, статус рассмотрения и документы по проектам.",
    canonical: "auth/login/index.html",
    noindex: true,
  },
  {
    path: "/auth/register",
    title: "Регистрация участника — ИнфоТеКС Академия",
    description:
      "Создайте аккаунт участника ИнфоТеКС Академии: заявки на гранты и в акселератор, статус рассмотрения и документы в одном личном кабинете.",
    canonical: "auth/register/index.html",
    noindex: true,
  },
  {
    path: "/auth/recover",
    title: "Восстановление пароля — ИнфоТеКС Академия",
    description:
      "Восстановите доступ к личному кабинету участника ИнфоТеКС Академии: пришлём ссылку для смены пароля на почту, указанную при регистрации.",
    canonical: "auth/recover/index.html",
    noindex: true,
  },
  {
    path: "/auth/cabinet",
    title: "Личный кабинет — ИнфоТеКС Академия",
    description:
      "Личный кабинет участника ИнфоТеКС Академии: профиль, статус заявки и вход в аккаунт без повторной регистрации.",
    canonical: "auth/cabinet/index.html",
    noindex: true,
  },
];

export const ROUTE_BY_PATH = Object.fromEntries(ROUTES.map((route) => [route.path, route]));

/** Абсолютный URL страницы: у вложенных маршрутов — со слэшем в конце. */
export function routeUrl(pathname) {
  return `${SITE_URL}${pathname === "/" ? "/" : pathname.replace(/\/$/, "") + "/"}`;
}

/** Маршруты, которые имеет смысл статически отрендерить в HTML. */
export const PRERENDER_ROUTES = ROUTES;

/** Старые адреса (.html) → маршруты React-приложения.
 *  Прототип отключён: иначе ключи вроде "constructor" находятся в Object.prototype
 *  и превращаются в ссылки "/function Object() { [native code] }". */
export const LEGACY_PATHS = Object.assign(Object.create(null), {
  "/index.html": "/",
  "/grants.html": "/grants",
  "/accelerator.html": "/accelerator",
  "/professions.html": "/professions",
  "/news.html": "/news",
  "/about.html": "/about",
  "/contacts.html": "/contacts",
  "/privacy.html": "/privacy",
  "/auth-module/login.html": "/auth/login",
  "/auth-module/register.html": "/auth/register",
  "/auth-module/recover.html": "/auth/recover",
  "/auth-module/cabinet.html": "/auth/cabinet",
});
