// @ts-nocheck
/* Реестр экранов и групп карточек. */

export const SCREENS = {
  overview: {
    label: "Обзор",
    subtitle: "Состояние контента, проверка и быстрые действия",
    icon: "grid",
  },
  news: {
    label: "Новости",
    subtitle: "Лента на главной и странице новостей",
    icon: "news",
  },
  cards: {
    label: "Карточки",
    subtitle: "Карточки форматов, аудиторий и условий",
    icon: "cards",
  },
  directions: {
    label: "Направления",
    subtitle: "Направления исследований для грантов",
    icon: "compass",
  },
  stats: {
    label: "Статистика",
    subtitle: "Цифры на главной странице",
    icon: "chart",
  },
  steps: {
    label: "Шаги",
    subtitle: "Этапы подачи заявки и акселератора",
    icon: "steps",
  },
  faq: {
    label: "FAQ",
    subtitle: "Частые вопросы на странице акселератора",
    icon: "help",
  },
  sections: {
    label: "Разделы",
    subtitle: "Дополнительные секции на страницах сайта",
    icon: "layout",
  },
  settings: {
    label: "Настройки",
    subtitle: "Сервер, пароль, резервные копии и импорт",
    icon: "settings",
  },
};

export const NAV_ORDER = [
  "overview",
  "news",
  "cards",
  "directions",
  "stats",
  "steps",
  "faq",
  "sections",
  "settings",
];

export const CARD_GROUPS = [
  "formats",
  "aboutAudience",
  "aboutWhat",
  "accelConditions",
  "accelGains",
  "accelApply",
];

export const STEP_GROUPS = ["grantSteps", "accelSteps"];

/* Винительный падеж для кнопки «Добавить …». */
export const ADD_LABELS = {
  news: "новость",
  format: "формат",
  direction: "направление",
  iconCard: "карточку",
  numCard: "карточку",
  stat: "показатель",
  step: "шаг",
  faq: "вопрос",
};

/* Короткое название группы для вкладок, если в контенте нет заголовка. */
export const GROUP_FALLBACK_TITLES = {
  formats: "Форматы участия",
  aboutAudience: "Аудитории",
  aboutWhat: "Работа Академии",
  accelConditions: "Условия акселератора",
  accelGains: "Бонусы акселератора",
  accelApply: "Заявка акселератора",
  directions: "Направления исследований",
  stats: "Академия в цифрах",
  grantSteps: "Шаги подачи заявки",
  accelSteps: "Этапы акселератора",
  faq: "Частые вопросы",
};
