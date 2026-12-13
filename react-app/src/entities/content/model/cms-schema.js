/* ============================================================================
   InfoteCS Academy — CMS content schema (v2)
   ----------------------------------------------------------------------------
   Одна схема для сайта, админки, серверной публикации и статической сборки.

   Что изменилось в v2:
     • коллекции карточек (groups) больше не привязаны к фиксированным экранам:
       админка строит список сама, шаблон и страницы задаются в контенте;
     • страницы сайта (pages) — тоже контент: у страницы есть блоки, которые
       создаются и переставляются прямо в админке; можно создавать новые
       страницы со своим адресом (slug);
     • блоки (blocks) заменили «дополнительные разделы» customSections и умеют
       выводить любую коллекцию или ленту новостей;
     • функции сайта (features) включаются и выключаются из админки;
     • редакционные тексты новых модулей (modules) хранятся в контенте.

   Совместимость: normalizeContent() принимает и v1, и v2 и приводит документ
   к v2. Все остальные функции работают уже с нормализованным контентом.
   ========================================================================== */
import featureConfig from "../../../../features.config.js";

function factory() {
  "use strict";

  var CONTENT_VERSION = 2;

  /* ------------------------------------------------------------------ pages */
  /* Встроенные страницы сайта: их вёрстка живёт в React-коде, а блоки из CMS
     добавляются в конец страницы. Новые страницы создаются в админке и
     рендерятся универсальным шаблоном. */
  var PAGES = [
    { id: "index.html", path: "/", label: "Главная", file: "index.html" },
    { id: "grants.html", path: "/grants", label: "Гранты", file: "grants.html" },
    { id: "accelerator.html", path: "/accelerator", label: "Акселератор", file: "accelerator.html" },
    { id: "news.html", path: "/news", label: "Новости", file: "news.html" },
    { id: "about.html", path: "/about", label: "Об академии", file: "about.html" },
    { id: "contacts.html", path: "/contacts", label: "Контакты", file: "contacts.html" },
    {
      id: "constructor",
      path: "/constructor",
      label: "Конструктор обучения",
      file: "constructor/index.html",
    },
    {
      id: "professions",
      path: "/professions",
      label: "Навигатор ролей",
      file: "professions/index.html",
    },
  ];

  var BUILT_IN_PAGE_BY_ID = {};
  var BUILT_IN_PAGE_BY_PATH = {};
  PAGES.forEach(function (page) {
    BUILT_IN_PAGE_BY_ID[page.id] = page;
    BUILT_IN_PAGE_BY_PATH[page.path] = page;
  });

  /* Адреса, которые нельзя занять новой CMS-странице. */
  var RESERVED_SLUGS = [
    "admin",
    "api",
    "assets",
    "auth",
    "content.json",
    "index.html",
    "404",
    "404.html",
    "grants",
    "accelerator",
    "news",
    "about",
    "contacts",
    "privacy",
    "constructor",
    "professions",
    "verify",
    "sitemap.xml",
    "robots.txt",
    "favicon.svg",
  ];

  /* ------------------------------------------------------------------ icons */
  var ICONS = [
    { id: "stack", label: "Слои — прикладные исследования" },
    { id: "shield", label: "Щит — защита информации" },
    { id: "atom", label: "Атом — фундаментальные исследования" },
    { id: "briefcase", label: "Портфель — стажировки и работа" },
    { id: "doc", label: "Документ — гранты и заявки" },
    { id: "rocket", label: "Ракета — акселератор" },
    { id: "graduation", label: "Выпускная шапочка — вузы" },
    { id: "people", label: "Команда — участники" },
    { id: "calendar", label: "Календарь — сроки" },
    { id: "flag", label: "Флаг — этап" },
    { id: "target", label: "Цель — направления" },
    { id: "code", label: "Код — технологии" },
    { id: "mail", label: "Письмо — контакты" },
    { id: "clock", label: "Часы — длительность" },
    { id: "book", label: "Книга — обучение" },
    { id: "chart", label: "График — результаты" },
  ];

  var ICON_IDS = ICONS.map(function (icon) {
    return icon.id;
  });

  /* -------------------------------------------------------------- templates */
  function f(key, label, type, options) {
    var field = { key: key, label: label, type: type };
    if (options) {
      Object.keys(options).forEach(function (name) {
        field[name] = options[name];
      });
    }
    return field;
  }

  var VISIBLE_FIELD = f("visible", "Показывать на сайте", "boolean", {
    default: true,
    hint: "Снимите галочку, чтобы скрыть запись, не удаляя её.",
  });

  var TEMPLATES = {
    news: {
      id: "news",
      label: "Новость",
      plural: "новостей",
      titleKey: "title",
      system: true,
      fields: [
        f("title", "Заголовок", "text", { required: true, max: 180 }),
        f("date", "Дата публикации", "date", { required: true }),
        f("category", "Категория", "select", {
          required: true,
          optionsFrom: "newsCategories",
        }),
        f("url", "Ссылка на материал", "url", {
          required: true,
          hint: "Полный адрес (https://…) или путь на этом сайте (news.html).",
        }),
        f("source", "Источник", "text", { max: 80, default: "ИнфоТеКС Академия" }),
        f("image", "Обложка", "image", {
          hint: "Необязательно. Вставьте адрес картинки или загрузите файл — он сохранится прямо в контенте.",
        }),
        f("imageAlt", "Описание обложки", "text", {
          max: 160,
          hint: "Для скринридеров. Если обложка декоративная — оставьте пустым.",
        }),
        VISIBLE_FIELD,
      ],
    },

    format: {
      id: "format",
      label: "Карточка формата",
      plural: "форматов",
      titleKey: "title",
      fields: [
        f("title", "Заголовок", "text", { required: true, max: 80 }),
        f("chip", "Плашка", "text", {
          required: true,
          max: 40,
          hint: "Например: «Для студентов» или «До 1 000 000 ₽».",
        }),
        f("chipVariant", "Цвет плашки", "select", {
          default: "brand",
          options: [
            { value: "brand", label: "Бирюзовый" },
            { value: "accent", label: "Терракотовый" },
          ],
        }),
        f("accent", "Акцентная карточка", "boolean", {
          default: false,
          hint: "Выделяет карточку цветной полосой.",
        }),
        f("text", "Описание", "textarea", { required: true, max: 400 }),
        f("bullets", "Пункты списка", "list", { itemLabel: "Пункт", min: 1, max: 8, itemMax: 140 }),
        f("linkLabel", "Текст ссылки", "text", { required: true, max: 60 }),
        f("linkHref", "Адрес ссылки", "url", { required: true }),
        f("linkExternal", "Открывать в новой вкладке", "boolean", { default: false }),
        VISIBLE_FIELD,
      ],
    },

    direction: {
      id: "direction",
      label: "Направление",
      plural: "направлений",
      titleKey: "title",
      fields: [
        f("title", "Название направления", "text", { required: true, max: 120 }),
        f("icon", "Иконка", "icon", { default: "stack" }),
        f("topics", "Темы", "list", {
          itemLabel: "Тема",
          min: 1,
          max: 20,
          itemMax: 180,
          hint: "Количество тем в карточке считается автоматически.",
        }),
        VISIBLE_FIELD,
      ],
    },

    iconCard: {
      id: "iconCard",
      label: "Карточка с иконкой",
      plural: "карточек",
      titleKey: "title",
      fields: [
        f("title", "Заголовок", "text", { required: true, max: 100 }),
        f("text", "Описание", "textarea", { required: true, max: 400 }),
        f("icon", "Иконка", "icon", { allowEmpty: true }),
        f("linkLabel", "Текст ссылки", "text", { max: 60 }),
        f("linkHref", "Адрес ссылки", "url", {}),
        f("linkExternal", "Открывать в новой вкладке", "boolean", { default: false }),
        VISIBLE_FIELD,
      ],
    },

    numCard: {
      id: "numCard",
      label: "Карточка с номером",
      plural: "карточек",
      titleKey: "title",
      fields: [
        f("title", "Заголовок", "text", { required: true, max: 100 }),
        f("text", "Описание", "textarea", { required: true, max: 400 }),
        f("linkLabel", "Текст ссылки", "text", { max: 60 }),
        f("linkHref", "Адрес ссылки", "url", {}),
        f("linkExternal", "Открывать в новой вкладке", "boolean", { default: false }),
        VISIBLE_FIELD,
      ],
    },

    stat: {
      id: "stat",
      label: "Показатель",
      plural: "показателей",
      titleKey: "value",
      fields: [
        f("value", "Значение", "text", {
          required: true,
          max: 24,
          hint: "Коротко: «2011», «до 6 месяцев», «1 000 000 ₽».",
        }),
        f("label", "Подпись", "text", { required: true, max: 80 }),
        VISIBLE_FIELD,
      ],
    },

    step: {
      id: "step",
      label: "Шаг",
      plural: "шагов",
      titleKey: "title",
      fields: [
        f("title", "Название шага", "text", { required: true, max: 80 }),
        f("text", "Описание", "textarea", { required: true, max: 400 }),
        VISIBLE_FIELD,
      ],
    },

    faq: {
      id: "faq",
      label: "Вопрос",
      plural: "вопросов",
      titleKey: "question",
      fields: [
        f("question", "Вопрос", "text", { required: true, max: 180 }),
        f("answer", "Ответ", "textarea", {
          required: true,
          max: 1200,
          hint: "Абзацы разделяйте пустой строкой.",
        }),
        VISIBLE_FIELD,
      ],
    },

    course: {
      id: "course",
      label: "Курс",
      plural: "курсов",
      titleKey: "title",
      fields: [
        f("tag", "Тип", "text", { max: 30, default: "Курс", hint: "Например: «Курс» или «Практикум»." }),
        f("title", "Название", "text", { required: true, max: 120 }),
        f("text", "Описание", "textarea", { required: true, max: 400 }),
        f("meta", "Подпись", "text", { max: 60, hint: "Например: «32 ак. часа · онлайн»." }),
        f("linkHref", "Адрес ссылки", "url", { required: true }),
        VISIBLE_FIELD,
      ],
    },
  };

  var TEMPLATE_IDS = Object.keys(TEMPLATES);

  /* Шаблоны, которые можно выбрать новой коллекции (новости — отдельная лента). */
  var COLLECTION_TEMPLATE_IDS = TEMPLATE_IDS.filter(function (id) {
    return id !== "news";
  });

  /* -------------------------------------------------------------- blocks */
  /* Блок — секция на странице. Первые пять типов — универсальные секции,
     дальше — «коллекция» (записи из content.groups) и «лента новостей». */
  var CUSTOM_TYPES = {
    cards: {
      id: "cards",
      label: "Сетка карточек",
      description: "Блок с карточками: иконка, заголовок, текст, необязательная ссылка.",
      supportsTheme: true,
      itemsKind: "cards",
      itemLabel: "Карточка",
      section: true,
    },
    checklist: {
      id: "checklist",
      label: "Чек-лист",
      description: "Заголовок слева, список пунктов с галочками справа.",
      supportsTheme: true,
      itemsKind: "lines",
      itemLabel: "Пункт",
      section: true,
    },
    text: {
      id: "text",
      label: "Текстовый блок",
      description: "Заголовок и абзацы текста в две колонки.",
      supportsTheme: true,
      itemsKind: "paragraphs",
      itemLabel: "Абзац",
      section: true,
    },
    stats: {
      id: "stats",
      label: "Блок цифр",
      description: "Ряд крупных показателей на тёмном фоне.",
      supportsTheme: false,
      itemsKind: "stats",
      itemLabel: "Показатель",
      section: true,
    },
    faq: {
      id: "faq",
      label: "Вопросы и ответы",
      description: "Аккордеон с вопросами и ответами.",
      supportsTheme: true,
      itemsKind: "faq",
      itemLabel: "Вопрос",
      section: true,
    },
    collection: {
      id: "collection",
      label: "Коллекция записей",
      description:
        "Выводит записи из выбранной коллекции: карточки, направления, шаги, цифры, FAQ или курсы.",
      supportsTheme: true,
      itemsKind: "collection",
      itemLabel: "Запись",
      section: false,
    },
    news: {
      id: "news",
      label: "Лента новостей",
      description: "Последние новости сайта. Количество записей настраивается.",
      supportsTheme: true,
      itemsKind: "news",
      itemLabel: "Новость",
      section: false,
    },
  };

  var BLOCK_TYPES = {};
  Object.keys(CUSTOM_TYPES).forEach(function (id) {
    BLOCK_TYPES[id] = CUSTOM_TYPES[id];
  });

  var BLOCK_TYPE_IDS = Object.keys(BLOCK_TYPES);

  var THEMES = [
    { value: "light", label: "Светлый фон" },
    { value: "soft", label: "Серый фон" },
    { value: "dark", label: "Тёмный фон" },
  ];

  var THEME_VALUES = THEMES.map(function (theme) {
    return theme.value;
  });

  /* ------------------------------------------------------------- features */
  /* Значение по умолчанию берётся из features.config.js: конфиг остаётся
     «значением из кода», а контент из админки (content.features) главнее. */
  function featureDefault(id) {
    try {
      var entry = featureConfig ? featureConfig[id] : null;
      if (entry && typeof entry === "object" && typeof entry.enabled === "boolean") {
        return entry.enabled;
      }
    } catch (error) {
      /* конфиг недоступен — функция включена */
    }
    return true;
  }

  var FEATURES = [
    {
      id: "cyberSandbox",
      label: "Кибер-песочница на главной",
      description: "Интерактивный практикум «60 секунд в роли инженера ИБ» и карточки курсов.",
      module: "sandbox",
      default: featureDefault("cyberSandbox"),
    },
    {
      id: "constructor",
      label: "Конструктор обучения",
      description: "Промо-блок на главной и вход на страницу /constructor.",
      module: "constructor",
      default: featureDefault("constructor"),
    },
    {
      id: "portfolio",
      label: "Цифровое портфолио",
      description: "Раздел «Моё цифровое портфолио» в личном кабинете.",
      module: "portfolio",
      default: featureDefault("portfolio"),
    },
    {
      id: "careerRadar",
      label: "Навигатор ролей",
      description:
        "Тизер на главной, страница /professions и карточка карьерного профиля в кабинете.",
      module: "career",
      default: featureDefault("careerRadar"),
    },
  ];

  /* --------------------------------------------------------------- modules */
  /* Редакционные тексты новых функций. Сложные данные (курсы, FAQ) живут в
     обычных коллекциях — админка редактирует их тем же интерфейсом. */
  var MODULES = {
    sandbox: {
      id: "sandbox",
      label: "Кибер-песочница",
      collection: { id: "sandboxCourses", label: "Программы на карточках" },
      fields: [
        f("eyebrow", "Надзаголовок", "text", { max: 60, default: "Практика" }),
        f("title", "Заголовок", "text", {
          required: true,
          max: 120,
          default: "60 секунд в роли инженера ИБ",
        }),
        f("lead", "Подзаголовок", "textarea", {
          max: 500,
          default:
            "Сравните открытый канал с криптотуннелем, найдите дыру в правилах межсетевого экрана и получите оценку навыков. Без установки и регистрации — прямо в браузере.",
        }),
      ],
    },
    constructor: {
      id: "constructor",
      label: "Конструктор обучения",
      collection: { id: "constructorFaq", label: "Вопросы и ответы конструктора" },
      fields: [
        f("eyebrow", "Надзаголовок", "text", { max: 60, default: "Конструктор обучения" }),
        f("title", "Заголовок промо-блока", "text", {
          required: true,
          max: 140,
          default: "Соберите программу под штат и регуляторов",
        }),
        f("lead", "Текст промо-блока", "textarea", {
          max: 600,
          default:
            "Отрасль, требования 152-ФЗ и 187-ФЗ, приказы ФСТЭК и ФСБ, роли и численность — и через две минуты готовы дорожная карта на год, смета и PDF-бриф для защиты бюджета.",
        }),
        f("chips", "Плашки", "list", {
          itemLabel: "Плашка",
          max: 8,
          itemMax: 40,
          default: ["152-ФЗ", "187-ФЗ", "ФСТЭК №17/21/235", "ФСБ №378/66"],
        }),
        f("ctaLabel", "Кнопка", "text", { max: 60, default: "Собрать план за 2 минуты" }),
        f("ctaHref", "Ссылка кнопки", "url", { default: "/constructor" }),
        f("ctaSecondLabel", "Вторая кнопка", "text", {
          max: 60,
          default: "Дорожная карта и смета",
        }),
        f("ctaSecondHref", "Ссылка второй кнопки", "url", { default: "/constructor#plan" }),
      ],
    },
    portfolio: {
      id: "portfolio",
      label: "Цифровое портфолио",
      collection: null,
      fields: [
        f("eyebrow", "Надзаголовок", "text", { max: 60, default: "Цифровое портфолио" }),
        f("title", "Заголовок", "text", {
          required: true,
          max: 120,
          default: "Моё цифровое портфолио",
        }),
        f("lead", "Подзаголовок", "textarea", { max: 500, default: "" }),
      ],
    },
  };

  var MODULE_IDS = Object.keys(MODULES);

  /* Коллекции, которые читают встроенные страницы сайта. Нужны для подсказок и
     предупреждений, но не обязательны для сохранения контента. */
  var SITE_GROUP_IDS = [
    "formats",
    "directions",
    "stats",
    "grantSteps",
    "accelConditions",
    "accelGains",
    "accelSteps",
    "accelApply",
    "faq",
    "aboutWhat",
    "aboutAudience",
    "sandboxCourses",
    "constructorFaq",
  ];

  /* ---------------------------------------------------------------- helpers */
  var URL_RE = /^(https?:\/\/|mailto:|tel:|\/|\.{0,2}\/|#)/i;
  var INTERNAL_RE = /^[a-z0-9][a-z0-9._-]*\.html(?:#[a-z0-9_-]+)?$/i;
  var SLUG_RE = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;

  var TRANSLIT = {
    а: "a", б: "b", в: "v", г: "g", д: "d", е: "e", ё: "e", ж: "zh", з: "z",
    и: "i", й: "y", к: "k", л: "l", м: "m", н: "n", о: "o", п: "p", р: "r",
    с: "s", т: "t", у: "u", ф: "f", х: "h", ц: "ts", ч: "ch", ш: "sh", щ: "sch",
    ъ: "", ы: "y", ь: "", э: "e", ю: "yu", я: "ya",
  };

  function isSafeUrl(value) {
    if (typeof value !== "string") return false;
    var url = value.trim();
    if (!url) return false;
    if (/^javascript:/i.test(url) || /^data:(?!image\/)/i.test(url)) return false;
    return URL_RE.test(url) || INTERNAL_RE.test(url);
  }

  function isImageUrl(value) {
    if (typeof value !== "string") return false;
    var url = value.trim();
    if (!url) return true;
    if (/^data:image\/(png|jpe?g|webp|gif|avif|svg\+xml);base64,/i.test(url)) return true;
    if (/^https?:\/\//i.test(url)) return true;
    if (/^assets\/[a-z0-9/_-]+\.(png|jpe?g|webp|gif|avif|svg)$/i.test(url)) return true;
    return false;
  }

  function isIsoDate(value) {
    if (typeof value !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
    var parts = value.split("-");
    var date = new Date(Date.UTC(+parts[0], +parts[1] - 1, +parts[2]));
    return (
      date.getUTCFullYear() === +parts[0] &&
      date.getUTCMonth() === +parts[1] - 1 &&
      date.getUTCDate() === +parts[2]
    );
  }

  function uid(prefix) {
    var cryptoObj = typeof globalThis !== "undefined" ? globalThis.crypto : null;
    var random;
    if (cryptoObj && typeof cryptoObj.randomUUID === "function") {
      random = cryptoObj.randomUUID().replace(/-/g, "").slice(0, 8);
    } else {
      random = Math.random().toString(36).slice(2, 10);
    }
    return String(prefix || "item") + "-" + Date.now().toString(36) + "-" + random;
  }

  function clone(value) {
    return JSON.parse(JSON.stringify(value));
  }

  function text(value) {
    return typeof value === "string" ? value : "";
  }

  function slugify(value) {
    var source = text(value).toLowerCase();
    var result = "";
    for (var index = 0; index < source.length; index += 1) {
      var character = source.charAt(index);
      if (TRANSLIT[character] !== undefined) result += TRANSLIT[character];
      else if (/[a-z0-9]/.test(character)) result += character;
      else result += " ";
    }
    return (
      result
        .replace(/\s+/g, "-")
        .replace(/-+/g, "-")
        .replace(/^-|-$/g, "")
        .slice(0, 60) || "page"
    );
  }

  function isValidSlug(value) {
    return typeof value === "string" && value.length > 0 && value.length <= 60 && SLUG_RE.test(value);
  }

  function isReservedSlug(value) {
    return RESERVED_SLUGS.indexOf(String(value || "").toLowerCase()) !== -1;
  }

  function defaultsFor(field) {
    if (Object.prototype.hasOwnProperty.call(field, "default")) {
      return clone(field.default);
    }
    if (field.type === "boolean") return false;
    if (field.type === "list") return [];
    if (field.type === "select" && field.options && field.options.length) {
      return field.options[0].value;
    }
    return "";
  }

  function templateLabel(templateId) {
    var template = TEMPLATES[templateId];
    return template ? template.label : templateId;
  }

  /* --------------------------------------------------------------- создание */
  function createItem(templateId, content) {
    var template = TEMPLATES[templateId] || TEMPLATES.iconCard;
    var item = { id: uid(templateId) };
    template.fields.forEach(function (field) {
      item[field.key] = defaultsFor(field);
    });
    if (templateId === "news") {
      var today = new Date();
      var month = String(today.getMonth() + 1).padStart(2, "0");
      var day = String(today.getDate()).padStart(2, "0");
      item.date = today.getFullYear() + "-" + month + "-" + day;
      item.source = "ИнфоТеКС Академия";
      item.image = "";
      item.imageAlt = "";
      item.visible = true;
      if (content && content.newsCategories && content.newsCategories.length) {
        item.category = content.newsCategories[0].id;
      }
    }
    if (templateId === "course") {
      item.tag = "Курс";
      item.meta = "";
      item.visible = true;
    }
    return item;
  }

  function createCustomItem(type) {
    if (type === "stats") {
      return { id: uid("stat"), value: "0", label: "Новый показатель" };
    }
    if (type === "faq") {
      return { id: uid("faq"), question: "Новый вопрос", answer: "" };
    }
    if (type === "checklist") {
      return { id: uid("line"), text: "Новый пункт" };
    }
    if (type === "text") {
      return { id: uid("p"), text: "Новый абзац" };
    }
    return {
      id: uid("card"),
      icon: "stack",
      title: "Новая карточка",
      text: "",
      linkLabel: "",
      linkHref: "",
      linkExternal: false,
    };
  }

  function createBlock(type, content, options) {
    var opts = options || {};
    var meta = BLOCK_TYPES[type] || BLOCK_TYPES.cards;
    var block = {
      id: uid("block"),
      type: meta.id,
      theme: "light",
      title: "",
      lead: "",
      visible: true,
      items: [],
    };

    if (meta.itemsKind === "collection") {
      var groups = content && content.groups ? content.groups : {};
      var firstId = Object.keys(groups)[0] || "";
      block.collectionId = opts.collectionId || firstId;
      block.title = opts.title || "";
      block.theme = opts.theme || "soft";
      return block;
    }
    if (meta.itemsKind === "news") {
      block.title = opts.title || "Новости Академии";
      block.limit = opts.limit || 3;
      block.theme = opts.theme || "light";
      return block;
    }

    block.title = opts.title || "Новый раздел";
    block.lead = opts.lead || "";
    block.theme = opts.theme || "light";
    block.items = [createCustomItem(meta.id)];
    return block;
  }

  function createCustomSection(page) {
    /* Совместимость с прежним API: «дополнительный раздел» = блок на странице. */
    var block = createBlock("cards");
    block.page = page || "index.html";
    return block;
  }

  function uniqueId(content, base) {
    var groups = content && content.groups ? content.groups : {};
    var candidate = base || "collection";
    var counter = 2;
    while (groups[candidate]) {
      candidate = (base || "collection") + "-" + counter;
      counter += 1;
    }
    return candidate;
  }

  function createCollection(content, templateId, options) {
    var opts = options || {};
    var template = TEMPLATES[templateId] && templateId !== "news" ? templateId : "iconCard";
    var id = opts.id || uniqueId(content, slugify(opts.title || template));
    return {
      id: id,
      title: opts.title || "Новая коллекция",
      description: opts.description || "",
      template: template,
      pages: Array.isArray(opts.pages) ? opts.pages.slice() : [],
      items: [],
      visible: true,
    };
  }

  function uniqueSlug(content, base) {
    var pages = content && Array.isArray(content.pages) ? content.pages : [];
    var used = {};
    pages.forEach(function (page) {
      if (page && page.path) used[String(page.path).replace(/^\//, "")] = true;
    });
    var slug = slugify(base);
    if (isReservedSlug(slug)) slug = slug + "-page";
    var candidate = slug;
    var counter = 2;
    while (used[candidate] || isReservedSlug(candidate)) {
      candidate = slug + "-" + counter;
      counter += 1;
    }
    return candidate;
  }

  function createPage(content, options) {
    var opts = options || {};
    var slug = uniqueSlug(content, opts.slug || opts.title || "page");
    return {
      id: uid("page"),
      builtIn: false,
      slug: slug,
      path: "/" + slug,
      title: opts.title || "Новая страница",
      description: opts.description || "",
      seoTitle: opts.seoTitle || "",
      seoDescription: opts.seoDescription || "",
      noindex: Boolean(opts.noindex),
      visible: true,
      blocks: [],
    };
  }

  /* ------------------------------------------------------------ нормализация */
  function normalizeEntry(item, templateId) {
    if (!item || typeof item !== "object" || Array.isArray(item)) return null;
    var entry = clone(item);
    if (typeof entry.id !== "string" || !entry.id) entry.id = uid(templateId || "item");
    return entry;
  }

  function normalizeBlock(raw) {
    var source = raw && typeof raw === "object" ? raw : {};
    var type = BLOCK_TYPES[source.type] ? source.type : "cards";
    var meta = BLOCK_TYPES[type];
    var block = {
      id: typeof source.id === "string" && source.id ? source.id : uid("block"),
      type: type,
      theme: THEME_VALUES.indexOf(source.theme) !== -1 ? source.theme : "light",
      title: text(source.title),
      lead: text(source.lead),
      visible: source.visible !== false,
      items: [],
    };

    if (meta.itemsKind === "collection") {
      block.collectionId = text(source.collectionId);
      if (source.layout && typeof source.layout === "object" && !Array.isArray(source.layout)) {
        block.layout = clone(source.layout);
      }
      return block;
    }

    if (meta.itemsKind === "news") {
      var limit = Number(source.limit);
      block.limit = isFinite(limit) ? Math.min(12, Math.max(1, Math.round(limit))) : 3;
      return block;
    }

    block.items = (Array.isArray(source.items) ? source.items : [])
      .filter(function (item) {
        return item && typeof item === "object" && !Array.isArray(item);
      })
      .map(function (item) {
        return normalizeEntry(item, type);
      });
    return block;
  }

  function normalizePage(raw) {
    var source = raw && typeof raw === "object" ? raw : {};
    var id = typeof source.id === "string" && source.id ? source.id : "";
    var builtInMeta =
      BUILT_IN_PAGE_BY_ID[id] ||
      BUILT_IN_PAGE_BY_PATH[source.path] ||
      (source.builtIn ? BUILT_IN_PAGE_BY_ID[id] : null);

    var page = {
      id: id || uid("page"),
      builtIn: Boolean(builtInMeta),
      title: text(source.title),
      description: text(source.description),
      seoTitle: text(source.seoTitle),
      seoDescription: text(source.seoDescription),
      noindex: Boolean(source.noindex),
      visible: source.visible !== false,
      blocks: Array.isArray(source.blocks)
        ? source.blocks.map(normalizeBlock)
        : [],
    };

    if (builtInMeta) {
      page.id = builtInMeta.id;
      page.path = builtInMeta.path;
      page.slug = "";
      page.file = builtInMeta.file;
      if (!page.title) page.title = builtInMeta.label;
      return page;
    }

    var slug =
      typeof source.slug === "string" && source.slug
        ? source.slug.replace(/^\/+|\/+$/g, "")
        : typeof source.path === "string"
          ? source.path.replace(/^\/+|\/+$/g, "")
          : slugify(page.title);
    page.builtIn = false;
    page.slug = slug;
    page.path = "/" + slug;
    if (!page.title) page.title = slug;
    return page;
  }

  function normalizeGroups(raw) {
    var groups = {};
    if (!raw || typeof raw !== "object" || Array.isArray(raw)) return groups;
    Object.keys(raw).forEach(function (key) {
      var source = raw[key];
      if (!source || typeof source !== "object" || Array.isArray(source)) return;
      var group = clone(source);
      var template = TEMPLATES[group.template] ? group.template : "iconCard";
      groups[key] = {
        id: key,
        title: text(group.title),
        description: text(group.description),
        template: template,
        pages: Array.isArray(group.pages) ? group.pages.map(String) : [],
        items: (Array.isArray(group.items) ? group.items : [])
          .filter(function (item) {
            return item && typeof item === "object" && !Array.isArray(item);
          })
          .map(function (item) {
            return normalizeEntry(item, template);
          }),
        visible: group.visible !== false,
      };
      /* Сохраняем необязательные настройки оформления, если они есть. */
      ["grid", "cardClass", "theme"].forEach(function (name) {
        if (typeof group[name] === "string" && group[name]) groups[key][name] = group[name];
      });
    });
    return groups;
  }

  function normalizeFeatures(raw) {
    var given = raw && typeof raw === "object" && !Array.isArray(raw) ? raw : {};
    var features = {};
    FEATURES.forEach(function (feature) {
      features[feature.id] =
        typeof given[feature.id] === "boolean" ? given[feature.id] : feature.default;
    });
    Object.keys(given).forEach(function (key) {
      if (!(key in features) && typeof given[key] === "boolean") features[key] = given[key];
    });
    return features;
  }

  function normalizeModules(raw) {
    var given = raw && typeof raw === "object" && !Array.isArray(raw) ? raw : {};
    var modules = {};
    MODULE_IDS.forEach(function (moduleId) {
      var definition = MODULES[moduleId];
      var source =
        given[moduleId] && typeof given[moduleId] === "object" ? given[moduleId] : {};
      var value = {};
      definition.fields.forEach(function (field) {
        var next = source[field.key];
        if (field.type === "list") {
          if (Array.isArray(next)) {
            value[field.key] = next.map(function (entry) {
              return String(entry);
            });
          } else {
            value[field.key] = clone(defaultsFor(field));
          }
        } else if (typeof next === "string") {
          value[field.key] = next;
        } else if (field.type === "boolean") {
          value[field.key] = typeof next === "boolean" ? next : defaultsFor(field);
        } else {
          value[field.key] = clone(defaultsFor(field));
        }
      });
      modules[moduleId] = value;
    });
    return modules;
  }

  function migrateCustomSections(content, pages) {
    var sections = Array.isArray(content.customSections) ? content.customSections : [];
    sections.forEach(function (source) {
      if (!source || typeof source !== "object") return;
      var target =
        pages.find(function (page) {
          return page.builtIn && page.id === source.page;
        }) ||
        pages.find(function (page) {
          return page.path === source.page;
        }) ||
        pages.find(function (page) {
          return page.builtIn;
        }) ||
        pages[0];
      if (!target) return;
      var block = normalizeBlock(source);
      if (!target.blocks.some(function (entry) {
        return entry.id === block.id;
      })) {
        target.blocks.push(block);
      }
    });
  }

  /**
   * Приводит контент любой версии к актуальной схеме v2.
   * Идемпотентна: normalize(normalize(x)) === normalize(x).
   */
  function normalizeContent(raw) {
    if (!raw || typeof raw !== "object" || Array.isArray(raw)) return raw;
    var content = clone(raw);

    content.version = CONTENT_VERSION;
    content.newsCategories = Array.isArray(content.newsCategories)
      ? content.newsCategories
          .filter(function (category) {
            return category && typeof category === "object" && category.id;
          })
          .map(function (category) {
            return { id: String(category.id), label: text(category.label) || String(category.id) };
          })
      : [];
    content.news = (Array.isArray(content.news) ? content.news : [])
      .filter(function (item) {
        return item && typeof item === "object" && !Array.isArray(item);
      })
      .map(function (item) {
        return normalizeEntry(item, "news");
      });

    content.groups = normalizeGroups(content.groups);
    content.features = normalizeFeatures(content.features);
    content.modules = normalizeModules(content.modules);

    var sourcePages = Array.isArray(content.pages) ? content.pages : [];
    var pages = [];
    var seenPaths = {};
    var seenIds = {};

    sourcePages.forEach(function (source) {
      if (!source || typeof source !== "object") return;
      var page = normalizePage(source);
      if (!page.builtIn) {
        var slug = page.slug || slugify(page.title);
        page.slug = slug;
        page.path = "/" + slug;
      }
      if (seenPaths[page.path]) {
        /* Дубли адресов не чиним молча: валидация сообщит об ошибке. */
        page.path = page.path + "-copy-" + uid("page").slice(-6);
      }
      seenPaths[page.path] = true;
      if (seenIds[page.id]) page.id = uid("page");
      seenIds[page.id] = true;
      pages.push(page);
    });

    /* Встроенные страницы есть всегда: на них ссылается вёрстка сайта. */
    PAGES.forEach(function (meta) {
      var existing = pages.find(function (page) {
        return page.builtIn && page.id === meta.id;
      });
      if (existing) {
        existing.path = meta.path;
        existing.file = meta.file;
        if (!existing.title) existing.title = meta.label;
        return;
      }
      pages.push({
        id: meta.id,
        builtIn: true,
        slug: "",
        path: meta.path,
        file: meta.file,
        title: meta.label,
        description: "",
        seoTitle: "",
        seoDescription: "",
        noindex: false,
        visible: true,
        blocks: [],
      });
    });

    /* Встроенные — в начале и в порядке PAGES, затем пользовательские. */
    var ordered = PAGES.map(function (meta) {
      return pages.find(function (page) {
        return page.builtIn && page.id === meta.id;
      });
    }).filter(Boolean);
    pages.forEach(function (page) {
      if (!page.builtIn) ordered.push(page);
    });

    if (Array.isArray(content.customSections) && content.customSections.length) {
      migrateCustomSections(content, ordered);
    }
    delete content.customSections;

    content.pages = ordered;
    return content;
  }

  /* ------------------------------------------------------------- validation */
  function itemTitle(templateId, item) {
    var template = TEMPLATES[templateId];
    if (!template) return item.title || item.question || item.value || item.id;
    return item[template.titleKey] || item.title || item.id || "Без названия";
  }

  function blockTitle(block) {
    if (!block) return "Блок";
    if (block.title) return block.title;
    var meta = BLOCK_TYPES[block.type];
    return meta ? meta.label : block.type || "Блок";
  }

  function valueLength(value) {
    if (typeof value === "string") return value.length;
    if (Array.isArray(value)) {
      return value.reduce(function (sum, entry) {
        return sum + (typeof entry === "string" ? entry.length : 0);
      }, 0);
    }
    return 0;
  }

  function validateItem(templateId, item, content) {
    var template = TEMPLATES[templateId];
    var errors = [];
    if (!template) {
      return [{ field: "", message: "Неизвестный тип карточки: " + templateId }];
    }
    if (!item || typeof item !== "object") {
      return [{ field: "", message: "Пустая запись." }];
    }

    template.fields.forEach(function (field) {
      var value = item[field.key];
      var missing =
        value === undefined ||
        value === null ||
        (typeof value === "string" && !value.trim()) ||
        (Array.isArray(value) && value.length === 0);

      if (field.required && missing) {
        errors.push({ field: field.key, message: "Заполните поле «" + field.label + "»." });
        return;
      }
      if (missing) return;

      if (field.max && typeof value === "string" && value.length > field.max) {
        errors.push({
          field: field.key,
          message: "«" + field.label + "»: максимум " + field.max + " символов.",
        });
      }

      if (field.type === "date" && !isIsoDate(value)) {
        errors.push({ field: field.key, message: "Укажите дату в формате ГГГГ-ММ-ДД." });
      }

      if (field.type === "url" && !isSafeUrl(value)) {
        errors.push({
          field: field.key,
          message:
            "Некорректная ссылка. Разрешены http(s)://, mailto:, tel:, #якорь или файл вида page.html.",
        });
      }

      if (field.type === "image" && !isImageUrl(value)) {
        errors.push({
          field: field.key,
          message: "Обложка должна быть http(s)-ссылкой, путём assets/… или загруженным изображением.",
        });
      }

      if (field.type === "select" && field.options) {
        var allowed = field.options.map(function (option) {
          return option.value;
        });
        if (allowed.indexOf(value) === -1) {
          errors.push({ field: field.key, message: "Выберите значение из списка." });
        }
      }

      if (field.type === "list") {
        if (!Array.isArray(value)) {
          errors.push({ field: field.key, message: "Ожидается список." });
          return;
        }
        var min = field.min || 0;
        var max = field.max || 50;
        if (value.length < min) {
          errors.push({ field: field.key, message: "Добавьте хотя бы " + min + " пункт(а)." });
        }
        if (value.length > max) {
          errors.push({ field: field.key, message: "Максимум " + max + " пунктов." });
        }
        value.forEach(function (entry, index) {
          if (typeof entry !== "string" || !entry.trim()) {
            errors.push({ field: field.key, message: "Пункт " + (index + 1) + " пустой." });
          } else if (field.itemMax && entry.length > field.itemMax) {
            errors.push({
              field: field.key,
              message: "Пункт " + (index + 1) + ": максимум " + field.itemMax + " символов.",
            });
          }
        });
      }
    });

    if (templateId === "news" && content && Array.isArray(content.newsCategories)) {
      var ids = content.newsCategories.map(function (category) {
        return category.id;
      });
      if (item.category && ids.indexOf(item.category) === -1) {
        errors.push({ field: "category", message: "Такой категории больше нет — выберите другую." });
      }
    }

    if (item.linkLabel && !item.linkHref) {
      errors.push({ field: "linkHref", message: "Укажите адрес или очистите текст ссылки." });
    }

    return errors;
  }

  function validateGroup(group, content, errors, warnings, key) {
    var path = "groups." + key;
    if (!group || typeof group !== "object") {
      errors.push({ path: path, message: "Группа не найдена." });
      return;
    }
    if (!TEMPLATES[group.template] || group.template === "news") {
      errors.push({ path: path, message: "Неизвестный шаблон: " + group.template });
      return;
    }
    if (!Array.isArray(group.items)) {
      errors.push({ path: path, message: "Ожидается массив карточек." });
      return;
    }
    if (!group.title) {
      warnings.push({ path: path, message: "У коллекции нет названия — в админке будет виден только id." });
    }
    group.items.forEach(function (item, index) {
      if (!item || typeof item !== "object") {
        errors.push({ path: path + "[" + index + "]", message: "Пустая карточка." });
        return;
      }
      if (!item.id) {
        errors.push({ path: path + "[" + index + "]", message: "У карточки нет id." });
      }
      var itemErrors = validateItem(group.template, item, content);
      itemErrors.forEach(function (error) {
        errors.push({
          path: path + "[" + index + "]." + (error.field || "item"),
          message: itemTitle(group.template, item) + ": " + error.message,
        });
      });
    });
  }

  function validateBlockItem(item, meta, path, errors) {
    if (!item || typeof item !== "object") {
      errors.push({ path: path, message: "Пустой элемент." });
      return;
    }
    if (!item.id) errors.push({ path: path, message: "У элемента нет id." });
    if (meta.itemsKind === "cards") {
      if (!item.title || !String(item.title).trim()) {
        errors.push({ path: path, message: "У карточки нет заголовка." });
      }
      if (item.linkLabel && !item.linkHref) {
        errors.push({ path: path, message: "У карточки есть текст ссылки, но нет адреса." });
      }
      if (item.linkHref && !isSafeUrl(item.linkHref)) {
        errors.push({ path: path, message: "Некорректная ссылка в карточке." });
      }
    } else if (meta.itemsKind === "faq") {
      if (!item.question || !String(item.question).trim()) {
        errors.push({ path: path, message: "У вопроса нет текста." });
      }
    } else if (meta.itemsKind === "stats") {
      if (!item.value || !String(item.value).trim()) {
        errors.push({ path: path, message: "У показателя нет значения." });
      }
    } else if (!item.text || !String(item.text).trim()) {
      errors.push({ path: path, message: "Пустой текст." });
    }
  }

  function validateBlock(block, content, errors, warnings, path) {
    if (!block || typeof block !== "object") {
      errors.push({ path: path, message: "Пустой блок." });
      return;
    }
    if (!block.id) errors.push({ path: path, message: "У блока нет id." });
    var meta = BLOCK_TYPES[block.type];
    if (!meta) {
      errors.push({ path: path, message: "Неизвестный тип блока: " + block.type });
      return;
    }

    if (meta.itemsKind === "collection") {
      var collection = content.groups ? content.groups[block.collectionId] : null;
      if (!block.collectionId) {
        errors.push({ path: path, message: "Выберите коллекцию для блока." });
        return;
      }
      if (!collection) {
        errors.push({
          path: path,
          message: "Коллекция «" + block.collectionId + "» не найдена — выберите другую.",
        });
        return;
      }
      if (!collection.title) {
        warnings.push({ path: path, message: "У коллекции нет названия." });
      }
      return;
    }

    if (meta.itemsKind === "news") {
      return;
    }

    if (!block.title || !String(block.title).trim()) {
      errors.push({ path: path, message: "У блока нет заголовка." });
    }
    if (!Array.isArray(block.items) || !block.items.length) {
      errors.push({ path: path, message: "Добавьте хотя бы один элемент в блок." });
      return;
    }
    block.items.forEach(function (item, index) {
      validateBlockItem(item, meta, path + ".items[" + index + "]", errors);
    });
  }

  function validateModule(moduleId, value, errors) {
    var definition = MODULES[moduleId];
    if (!definition || !value || typeof value !== "object") return;
    definition.fields.forEach(function (field) {
      var entry = value[field.key];
      var missing =
        entry === undefined || entry === null || (typeof entry === "string" && !entry.trim());
      if (field.required && missing) {
        errors.push({
          path: "modules." + moduleId + "." + field.key,
          message: "Заполните поле «" + field.label + "».",
        });
        return;
      }
      if (missing) return;
      if (field.type === "list") {
        if (!Array.isArray(entry)) {
          errors.push({
            path: "modules." + moduleId + "." + field.key,
            message: "Ожидается список.",
          });
        }
        return;
      }
      if (typeof entry !== "string") {
        errors.push({
          path: "modules." + moduleId + "." + field.key,
          message: "Ожидается текст.",
        });
        return;
      }
      if (field.max && entry.length > field.max) {
        errors.push({
          path: "modules." + moduleId + "." + field.key,
          message: "Максимум " + field.max + " символов.",
        });
      }
      if (field.type === "url" && entry && !isSafeUrl(entry)) {
        errors.push({
          path: "modules." + moduleId + "." + field.key,
          message: "Некорректная ссылка.",
        });
      }
    });
  }

  function validateContent(input) {
    var errors = [];
    var warnings = [];
    var content = normalizeContent(input);

    if (!content || typeof content !== "object" || Array.isArray(content)) {
      return {
        ok: false,
        errors: [{ path: "", message: "Контент должен быть объектом JSON." }],
        warnings: warnings,
        stats: null,
      };
    }

    if (!input || input.version !== CONTENT_VERSION) {
      warnings.push({
        path: "version",
        message: "Ожидается версия схемы " + CONTENT_VERSION + " — контент будет обновлён при сохранении.",
      });
    }

    /* --- новости --- */
    if (!Array.isArray(content.newsCategories) || !content.newsCategories.length) {
      errors.push({ path: "newsCategories", message: "Добавьте хотя бы одну категорию новостей." });
    } else {
      var categoryIds = [];
      content.newsCategories.forEach(function (category, index) {
        if (!category || !category.id || !category.label) {
          errors.push({
            path: "newsCategories[" + index + "]",
            message: "У категории нужны id и название.",
          });
          return;
        }
        if (categoryIds.indexOf(category.id) !== -1) {
          errors.push({
            path: "newsCategories[" + index + "]",
            message: "Категория «" + category.id + "» повторяется.",
          });
        }
        categoryIds.push(category.id);
      });
    }

    content.news.forEach(function (item, index) {
      var itemErrors = validateItem("news", item, content);
      itemErrors.forEach(function (error) {
        errors.push({
          path: "news[" + index + "]." + (error.field || "item"),
          message: (item && item.title ? item.title : "Новость " + (index + 1)) + ": " + error.message,
        });
      });
    });

    /* --- коллекции --- */
    if (!content.groups || typeof content.groups !== "object") {
      errors.push({ path: "groups", message: "Ожидается объект коллекций." });
    } else {
      Object.keys(content.groups).forEach(function (key) {
        validateGroup(content.groups[key], content, errors, warnings, key);
      });
      SITE_GROUP_IDS.forEach(function (groupId) {
        if (!content.groups[groupId]) {
          warnings.push({
            path: "groups." + groupId,
            message:
              "Коллекция «" + groupId + "» используется встроенной страницей сайта — сейчас её нет, блок будет пустым.",
          });
        }
      });
    }

    /* --- страницы и блоки --- */
    if (!Array.isArray(content.pages) || !content.pages.length) {
      errors.push({ path: "pages", message: "Ожидается массив страниц." });
    } else {
      var paths = {};
      var slugs = {};
      content.pages.forEach(function (page, index) {
        var base = "pages[" + index + "]";
        if (!page.builtIn) {
          if (!page.title || !String(page.title).trim()) {
            errors.push({ path: base + ".title", message: "У страницы нет заголовка." });
          }
          if (!isValidSlug(page.slug)) {
            errors.push({
              path: base + ".slug",
              message: "Адрес страницы: латиница, цифры и дефис, до 60 символов.",
            });
          } else if (isReservedSlug(page.slug)) {
            errors.push({
              path: base + ".slug",
              message: "Адрес «" + page.slug + "» уже занят страницей сайта — выберите другой.",
            });
          }
          if (slugs[page.slug]) {
            errors.push({
              path: base + ".slug",
              message: "Адрес «" + page.slug + "» уже используется другой страницей.",
            });
          }
          slugs[page.slug] = true;
          if (page.seoTitle && page.seoTitle.length > 120) {
            warnings.push({ path: base + ".seoTitle", message: "SEO-заголовок длиннее 120 символов." });
          }
          if (page.seoDescription && page.seoDescription.length > 300) {
            warnings.push({
              path: base + ".seoDescription",
              message: "SEO-описание длиннее 300 символов.",
            });
          }
        }
        if (paths[page.path]) {
          errors.push({
            path: base + ".path",
            message: "Адрес «" + page.path + "» уже используется другой страницей.",
          });
        }
        paths[page.path] = true;

        if (!Array.isArray(page.blocks)) {
          errors.push({ path: base + ".blocks", message: "Ожидается массив блоков." });
          return;
        }
        page.blocks.forEach(function (block, blockIndex) {
          validateBlock(block, content, errors, warnings, base + ".blocks[" + blockIndex + "]");
        });
      });
    }

    /* --- функции и модули --- */
    var knownFeatures = {};
    FEATURES.forEach(function (feature) {
      knownFeatures[feature.id] = true;
      if (typeof content.features[feature.id] !== "boolean") {
        errors.push({ path: "features." + feature.id, message: "Ожидается true/false." });
      }
    });
    Object.keys(content.features || {}).forEach(function (key) {
      if (!knownFeatures[key]) {
        warnings.push({ path: "features." + key, message: "Неизвестная функция: " + key });
      }
    });

    MODULE_IDS.forEach(function (moduleId) {
      validateModule(moduleId, content.modules[moduleId], errors);
    });

    /* --- уникальность id --- */
    var seen = Object.create(null);
    var collect = function (list, where) {
      if (!Array.isArray(list)) return;
      list.forEach(function (item) {
        if (!item || !item.id) return;
        if (seen[item.id]) {
          errors.push({
            path: where,
            message: "id «" + item.id + "» уже используется (" + seen[item.id] + ").",
          });
        } else {
          seen[item.id] = where;
        }
      });
    };
    collect(content.news, "news");
    Object.keys(content.groups || {}).forEach(function (key) {
      collect(content.groups[key].items, "groups." + key);
    });
    collect(content.pages, "pages");
    content.pages.forEach(function (page) {
      collect(page.blocks, "pages." + page.id + ".blocks");
      page.blocks.forEach(function (block) {
        collect(block.items, "pages." + page.id + ".blocks." + block.id);
      });
    });

    /* --- статистика --- */
    var totalItems = content.news.length;
    Object.keys(content.groups || {}).forEach(function (key) {
      if (Array.isArray(content.groups[key].items)) totalItems += content.groups[key].items.length;
    });
    var blockCount = 0;
    content.pages.forEach(function (page) {
      blockCount += page.blocks.length;
      page.blocks.forEach(function (block) {
        if (Array.isArray(block.items)) totalItems += block.items.length;
      });
    });

    return {
      ok: errors.length === 0,
      errors: errors,
      warnings: warnings,
      stats: {
        totalItems: totalItems,
        news: content.news.length,
        groups: Object.keys(content.groups || {}).length,
        collections: Object.keys(content.groups || {}).length,
        pages: content.pages.length,
        customPages: content.pages.filter(function (page) {
          return !page.builtIn;
        }).length,
        blocks: blockCount,
        sections: blockCount,
      },
    };
  }

  return {
    CONTENT_VERSION: CONTENT_VERSION,
    PAGES: PAGES,
    RESERVED_SLUGS: RESERVED_SLUGS,
    ICONS: ICONS,
    ICON_IDS: ICON_IDS,
    TEMPLATES: TEMPLATES,
    TEMPLATE_IDS: TEMPLATE_IDS,
    COLLECTION_TEMPLATE_IDS: COLLECTION_TEMPLATE_IDS,
    CUSTOM_TYPES: CUSTOM_TYPES,
    BLOCK_TYPES: BLOCK_TYPES,
    BLOCK_TYPE_IDS: BLOCK_TYPE_IDS,
    THEMES: THEMES,
    FEATURES: FEATURES,
    MODULES: MODULES,
    MODULE_IDS: MODULE_IDS,
    SITE_GROUP_IDS: SITE_GROUP_IDS,
    isSafeUrl: isSafeUrl,
    isImageUrl: isImageUrl,
    isIsoDate: isIsoDate,
    isValidSlug: isValidSlug,
    isReservedSlug: isReservedSlug,
    slugify: slugify,
    uid: uid,
    clone: clone,
    normalizeContent: normalizeContent,
    createItem: createItem,
    createCustomItem: createCustomItem,
    createBlock: createBlock,
    createCollection: createCollection,
    createPage: createPage,
    createCustomSection: createCustomSection,
    itemTitle: itemTitle,
    blockTitle: blockTitle,
    templateLabel: templateLabel,
    validateItem: validateItem,
    validateContent: validateContent,
  };
}

const CMS_SCHEMA = factory();

export default CMS_SCHEMA;
