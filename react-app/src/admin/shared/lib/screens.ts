// @ts-nocheck
/* Реестр экранов админ-панели (CMS v2).
   Экраны больше не привязаны к группам карточек: страницы и коллекции
   строятся по самому контенту, поэтому здесь только реестр разделов. */

export const SCREENS = {
  overview: {
    label: "Обзор",
    subtitle: "Состояние контента, проверка и быстрые действия",
    icon: "grid",
  },
  news: {
    label: "Новости",
    subtitle: "Лента на главной и на странице новостей",
    icon: "news",
  },
  pages: {
    label: "Страницы",
    subtitle: "Страницы сайта, SEO-поля и блоки контента",
    icon: "layout",
  },
  collections: {
    label: "Коллекции",
    subtitle: "Наборы карточек, которые выводятся на страницах сайта",
    icon: "cards",
  },
  features: {
    label: "Функции",
    subtitle: "Модули сайта: включение, тексты и коллекции",
    icon: "star",
  },
  settings: {
    label: "Настройки",
    subtitle: "Пароль администратора, резервные копии и импорт",
    icon: "settings",
  },
};

export const NAV_ORDER = ["overview", "news", "pages", "collections", "features", "settings"];

/* Иконки строк списка коллекций по шаблону. */
export const TEMPLATE_ICONS = {
  news: "news",
  format: "cards",
  direction: "compass",
  iconCard: "cards",
  numCard: "steps",
  stat: "chart",
  step: "steps",
  faq: "help",
  course: "book",
};
