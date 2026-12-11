/**
 * Метаданные маршрутов. Файл намеренно чистый JS: его используют и клиент,
 * и скрипт статической генерации (SSG), который выполняется в Node.
 */

export const SITE_URL = "https://anarchist911.github.io/Infotecs_Secon_2026";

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
    path: "/auth/login",
    file: "auth-module/login.html",
    title: "Вход в личный кабинет — ИнфоТеКС Академия",
    description:
      "Вход в личный кабинет участника ИнфоТеКС Академии: черновики заявок, статус рассмотрения и документы по проектам.",
    canonical: "auth-module/login.html",
    noindex: true,
  },
  {
    path: "/auth/register",
    file: "auth-module/register.html",
    title: "Регистрация участника — ИнфоТеКС Академия",
    description:
      "Создайте аккаунт участника ИнфоТеКС Академии: заявки на гранты и в акселератор, статус рассмотрения и документы в одном личном кабинете.",
    canonical: "auth-module/register.html",
    noindex: true,
  },
  {
    path: "/auth/recover",
    file: "auth-module/recover.html",
    title: "Восстановление пароля — ИнфоТеКС Академия",
    description:
      "Восстановите доступ к личному кабинету участника ИнфоТеКС Академии: пришлём ссылку для смены пароля на почту, указанную при регистрации.",
    canonical: "auth-module/recover.html",
    noindex: true,
  },
  {
    path: "/auth/cabinet",
    file: "auth-module/cabinet.html",
    title: "Личный кабинет — ИнфоТеКС Академия",
    description:
      "Личный кабинет участника ИнфоТеКС Академии: профиль, статус заявки и вход в аккаунт без повторной регистрации.",
    canonical: "auth-module/cabinet.html",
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

/** Старые адреса (.html) → маршруты React-приложения. */
export const LEGACY_PATHS = {
  "/index.html": "/",
  "/grants.html": "/grants",
  "/accelerator.html": "/accelerator",
  "/news.html": "/news",
  "/about.html": "/about",
  "/contacts.html": "/contacts",
  "/privacy.html": "/privacy",
  "/auth-module/login.html": "/auth/login",
  "/auth-module/register.html": "/auth/register",
  "/auth-module/recover.html": "/auth/recover",
  "/auth-module/cabinet.html": "/auth/cabinet",
};
