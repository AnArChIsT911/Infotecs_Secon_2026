/* ============================================================================
   InfoteCS Academy — CMS content schema
   Shared by the site renderer, the admin panel and the local server.
   UMD: window.CMS_SCHEMA in the browser, module.exports in Node.
   ========================================================================== */
(function (root, factory) {
  if (typeof module === "object" && module.exports) {
    module.exports = factory();
  } else {
    root.CMS_SCHEMA = factory();
  }
})(typeof globalThis !== "undefined" ? globalThis : this, function () {
  "use strict";

  /* ------------------------------------------------------------------ pages */
  var PAGES = [
    { id: "index.html", label: "Главная", file: "index.html" },
    { id: "grants.html", label: "Гранты", file: "grants.html" },
    { id: "accelerator.html", label: "Акселератор", file: "accelerator.html" },
    { id: "news.html", label: "Новости", file: "news.html" },
    { id: "about.html", label: "Об академии", file: "about.html" },
    { id: "contacts.html", label: "Контакты", file: "contacts.html" }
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
    { id: "chart", label: "График — результаты" }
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
    hint: "Снимите галочку, чтобы скрыть запись, не удаляя её."
  });

  var TEMPLATES = {
    news: {
      id: "news",
      label: "Новость",
      plural: "новостей",
      titleKey: "title",
      fields: [
        f("title", "Заголовок", "text", { required: true, max: 180 }),
        f("date", "Дата публикации", "date", { required: true }),
        f("category", "Категория", "select", {
          required: true,
          optionsFrom: "newsCategories"
        }),
        f("url", "Ссылка на материал", "url", {
          required: true,
          hint: "Полный адрес (https://…) или путь на этом сайте (news.html)."
        }),
        f("source", "Источник", "text", { max: 80, default: "ИнфоТеКС Академия" }),
        f("image", "Обложка", "image", {
          hint: "Необязательно. Вставьте адрес картинки или загрузите файл — он сохранится прямо в контенте."
        }),
        f("imageAlt", "Описание обложки", "text", {
          max: 160,
          hint: "Для скринридеров. Если обложка декоративная — оставьте пустым."
        }),
        VISIBLE_FIELD
      ]
    },

    format: {
      id: "format",
      label: "Карточка формата",
      plural: "форматов",
      titleKey: "title",
      fields: [
        f("title", "Заголовок", "text", { required: true, max: 80 }),
        f("chip", "Плашка", "text", { required: true, max: 40, hint: "Например: «Для студентов» или «До 1 000 000 ₽»." }),
        f("chipVariant", "Цвет плашки", "select", {
          default: "brand",
          options: [
            { value: "brand", label: "Бирюзовый" },
            { value: "accent", label: "Терракотовый" }
          ]
        }),
        f("accent", "Акцентная карточка", "boolean", { default: false, hint: "Выделяет карточку цветной полосой." }),
        f("text", "Описание", "textarea", { required: true, max: 400 }),
        f("bullets", "Пункты списка", "list", { itemLabel: "Пункт", min: 1, max: 8, itemMax: 140 }),
        f("linkLabel", "Текст ссылки", "text", { required: true, max: 60 }),
        f("linkHref", "Адрес ссылки", "url", { required: true }),
        f("linkExternal", "Открывать в новой вкладке", "boolean", { default: false }),
        VISIBLE_FIELD
      ]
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
          hint: "Количество тем в карточке считается автоматически."
        }),
        VISIBLE_FIELD
      ]
    },

    iconCard: {
      id: "iconCard",
      label: "Карточка",
      plural: "карточек",
      titleKey: "title",
      fields: [
        f("title", "Заголовок", "text", { required: true, max: 100 }),
        f("text", "Описание", "textarea", { required: true, max: 400 }),
        f("icon", "Иконка", "icon", { allowEmpty: true }),
        f("linkLabel", "Текст ссылки", "text", { max: 60 }),
        f("linkHref", "Адрес ссылки", "url", {}),
        f("linkExternal", "Открывать в новой вкладке", "boolean", { default: false }),
        VISIBLE_FIELD
      ]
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
        VISIBLE_FIELD
      ]
    },

    stat: {
      id: "stat",
      label: "Показатель",
      plural: "показателей",
      titleKey: "value",
      fields: [
        f("value", "Значение", "text", { required: true, max: 24, hint: "Коротко: «2011», «до 6 месяцев», «1 000 000 ₽»." }),
        f("label", "Подпись", "text", { required: true, max: 80 }),
        VISIBLE_FIELD
      ]
    },

    step: {
      id: "step",
      label: "Шаг",
      plural: "шагов",
      titleKey: "title",
      fields: [
        f("title", "Название шага", "text", { required: true, max: 80 }),
        f("text", "Описание", "textarea", { required: true, max: 400 }),
        VISIBLE_FIELD
      ]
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
          hint: "Абзацы разделяйте пустой строкой."
        }),
        VISIBLE_FIELD
      ]
    }
  };

  /* --------------------------------------------------------- custom blocks */
  var CUSTOM_TYPES = {
    cards: {
      id: "cards",
      label: "Сетка карточек",
      description: "Новый блок с карточками: иконка, заголовок, текст, необязательная ссылка.",
      supportsTheme: true,
      itemsKind: "cards",
      itemLabel: "Карточка"
    },
    checklist: {
      id: "checklist",
      label: "Чек-лист",
      description: "Заголовок слева, список пунктов с галочками справа.",
      supportsTheme: true,
      itemsKind: "lines",
      itemLabel: "Пункт"
    },
    text: {
      id: "text",
      label: "Текстовый блок",
      description: "Заголовок и абзацы текста в две колонки.",
      supportsTheme: true,
      itemsKind: "paragraphs",
      itemLabel: "Абзац"
    },
    stats: {
      id: "stats",
      label: "Блок цифр",
      description: "Ряд крупных показателей на тёмном фоне.",
      supportsTheme: false,
      itemsKind: "stats",
      itemLabel: "Показатель"
    },
    faq: {
      id: "faq",
      label: "Вопросы и ответы",
      description: "Аккордеон с вопросами и ответами.",
      supportsTheme: true,
      itemsKind: "faq",
      itemLabel: "Вопрос"
    }
  };

  var THEMES = [
    { value: "light", label: "Светлый фон" },
    { value: "soft", label: "Серый фон" },
    { value: "dark", label: "Тёмный фон" }
  ];

  var REQUIRED_GROUPS = [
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
    "aboutAudience"
  ];

  /* ---------------------------------------------------------------- helpers */
  var URL_RE = /^(https?:\/\/|mailto:|tel:|\/|\.{0,2}\/|#)/i;
  var INTERNAL_RE = /^[a-z0-9][a-z0-9._-]*\.html(?:#[a-z0-9_-]+)?$/i;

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

  function createItem(templateId, content) {
    var template = TEMPLATES[templateId];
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
    return item;
  }

  function createCustomSection(page) {
    var block = {
      id: uid("section"),
      page: page || "index.html",
      type: "cards",
      theme: "light",
      title: "Новый раздел",
      lead: "",
      paragraphs: "",
      items: [],
      visible: true
    };
    var item = createCustomItem("cards");
    block.items.push(item);
    return block;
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
      linkExternal: false
    };
  }

  /* ------------------------------------------------------------- validation */
  function itemTitle(templateId, item) {
    var template = TEMPLATES[templateId];
    if (!template) return item.title || item.question || item.value || item.id;
    return item[template.titleKey] || item.title || item.id || "Без названия";
  }

  function valueLength(value) {
    if (typeof value === "string") return value.length;
    if (Array.isArray(value)) return value.reduce(function (sum, entry) {
      return sum + (typeof entry === "string" ? entry.length : 0);
    }, 0);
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
          message: "«" + field.label + "»: максимум " + field.max + " символов."
        });
      }

      if (field.type === "date" && !isIsoDate(value)) {
        errors.push({ field: field.key, message: "Укажите дату в формате ГГГГ-ММ-ДД." });
      }

      if (field.type === "url" && !isSafeUrl(value)) {
        errors.push({
          field: field.key,
          message: "Некорректная ссылка. Разрешены http(s)://, mailto:, tel:, #якорь или файл вида page.html."
        });
      }

      if (field.type === "image" && !isImageUrl(value)) {
        errors.push({
          field: field.key,
          message: "Обложка должна быть http(s)-ссылкой, путём assets/… или загруженным изображением."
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
              message: "Пункт " + (index + 1) + ": максимум " + field.itemMax + " символов."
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

  function validateGroup(group, content, errors, warnings) {
    var path = "groups." + group.id;
    if (!group || typeof group !== "object") {
      errors.push({ path: path, message: "Группа не найдена." });
      return;
    }
    if (!TEMPLATES[group.template]) {
      errors.push({ path: path, message: "Неизвестный шаблон: " + group.template });
      return;
    }
    if (!Array.isArray(group.items)) {
      errors.push({ path: path, message: "Ожидается массив карточек." });
      return;
    }
    if (!Array.isArray(group.pages) || !group.pages.length) {
      warnings.push({ path: path, message: "Не указаны страницы, где выводится группа." });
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
          message: itemTitle(group.template, item) + ": " + error.message
        });
      });
    });
  }

  function validateCustom(block, content, errors) {
    var path = "customSections[" + (block && block.id ? block.id : "?") + "]";
    if (!block || typeof block !== "object") {
      errors.push({ path: path, message: "Пустой раздел." });
      return;
    }
    if (!block.id) errors.push({ path: path, message: "У раздела нет id." });
    var pages = PAGES.map(function (page) {
      return page.id;
    });
    if (pages.indexOf(block.page) === -1) {
      errors.push({ path: path, message: "Раздел привязан к неизвестной странице: " + block.page });
    }
    var type = CUSTOM_TYPES[block.type];
    if (!type) {
      errors.push({ path: path, message: "Неизвестный тип раздела: " + block.type });
      return;
    }
    if (!block.title || !String(block.title).trim()) {
      errors.push({ path: path, message: "У раздела нет заголовка." });
    }
    if (!Array.isArray(block.items) || !block.items.length) {
      errors.push({ path: path, message: "Добавьте хотя бы один элемент в раздел." });
      return;
    }
    block.items.forEach(function (item, index) {
      var where = path + ".items[" + index + "]";
      if (type.itemsKind === "cards") {
        if (!item.title || !String(item.title).trim()) {
          errors.push({ path: where, message: "У карточки нет заголовка." });
        }
        if (item.linkLabel && !item.linkHref) {
          errors.push({ path: where, message: "У карточки есть текст ссылки, но нет адреса." });
        }
        if (item.linkHref && !isSafeUrl(item.linkHref)) {
          errors.push({ path: where, message: "Некорректная ссылка в карточке." });
        }
      } else if (type.itemsKind === "faq") {
        if (!item.question || !String(item.question).trim()) {
          errors.push({ path: where, message: "У вопроса нет текста." });
        }
      } else if (type.itemsKind === "stats") {
        if (!item.value || !String(item.value).trim()) {
          errors.push({ path: where, message: "У показателя нет значения." });
        }
      } else if (!item.text || !String(item.text).trim()) {
        errors.push({ path: where, message: "Пустой текст." });
      }
    });
  }

  function validateContent(content) {
    var errors = [];
    var warnings = [];

    if (!content || typeof content !== "object" || Array.isArray(content)) {
      return {
        ok: false,
        errors: [{ path: "", message: "Контент должен быть объектом JSON." }],
        warnings: warnings,
        stats: null
      };
    }

    if (content.version !== 1) {
      warnings.push({ path: "version", message: "Ожидается версия схемы 1." });
    }

    if (!Array.isArray(content.newsCategories) || !content.newsCategories.length) {
      errors.push({ path: "newsCategories", message: "Добавьте хотя бы одну категорию новостей." });
    } else {
      var categoryIds = [];
      content.newsCategories.forEach(function (category, index) {
        if (!category || !category.id || !category.label) {
          errors.push({
            path: "newsCategories[" + index + "]",
            message: "У категории нужны id и название."
          });
          return;
        }
        if (categoryIds.indexOf(category.id) !== -1) {
          errors.push({ path: "newsCategories[" + index + "]", message: "Категория «" + category.id + "» повторяется." });
        }
        categoryIds.push(category.id);
      });
    }

    if (!Array.isArray(content.news)) {
      errors.push({ path: "news", message: "Ожидается массив новостей." });
    } else {
      if (content.news.length > 500) {
        warnings.push({ path: "news", message: "Очень много новостей — проверьте, не дублируются ли они." });
      }
      content.news.forEach(function (item, index) {
        var itemErrors = validateItem("news", item, content);
        itemErrors.forEach(function (error) {
          errors.push({
            path: "news[" + index + "]." + (error.field || "item"),
            message: (item && item.title ? item.title : "Новость " + (index + 1)) + ": " + error.message
          });
        });
      });
    }

    if (!content.groups || typeof content.groups !== "object") {
      errors.push({ path: "groups", message: "Ожидается объект групп карточек." });
    } else {
      REQUIRED_GROUPS.forEach(function (groupId) {
        if (!content.groups[groupId]) {
          errors.push({
            path: "groups." + groupId,
            message: "Обязательная группа «" + groupId + "» отсутствует в контенте."
          });
        }
      });
      Object.keys(content.groups).forEach(function (key) {
        var group = content.groups[key];
        if (group.id !== key) {
          warnings.push({ path: "groups." + key, message: "id группы не совпадает с ключом." });
        }
        validateGroup(group, content, errors, warnings);
      });
    }

    if (content.customSections !== undefined) {
      if (!Array.isArray(content.customSections)) {
        errors.push({ path: "customSections", message: "Ожидается массив разделов." });
      } else {
        content.customSections.forEach(function (block) {
          validateCustom(block, content, errors);
        });
      }
    }

    /* id uniqueness across the whole document */
    var seen = Object.create(null);
    var collect = function (list, where) {
      if (!Array.isArray(list)) return;
      list.forEach(function (item) {
        if (!item || !item.id) return;
        if (seen[item.id]) {
          errors.push({
            path: where,
            message: "id «" + item.id + "» уже используется (" + seen[item.id] + ")."
          });
        } else {
          seen[item.id] = where;
        }
      });
    };
    collect(content.news, "news");
    if (content.groups) {
      Object.keys(content.groups).forEach(function (key) {
        collect(content.groups[key].items, "groups." + key);
      });
    }
    if (Array.isArray(content.customSections)) {
      collect(content.customSections, "customSections");
      content.customSections.forEach(function (block) {
        collect(block.items, "customSections." + block.id);
      });
    }

    /* soft quality checks */
    var totalItems = 0;
    if (Array.isArray(content.news)) totalItems += content.news.length;
    if (content.groups) {
      Object.keys(content.groups).forEach(function (key) {
        if (Array.isArray(content.groups[key].items)) {
          totalItems += content.groups[key].items.length;
        }
      });
    }
    if (Array.isArray(content.customSections)) {
      content.customSections.forEach(function (block) {
        if (Array.isArray(block.items)) totalItems += block.items.length;
      });
    }

    return {
      ok: errors.length === 0,
      errors: errors,
      warnings: warnings,
      stats: {
        totalItems: totalItems,
        news: Array.isArray(content.news) ? content.news.length : 0,
        groups: content.groups ? Object.keys(content.groups).length : 0,
        sections: Array.isArray(content.customSections) ? content.customSections.length : 0
      }
    };
  }

  return {
    PAGES: PAGES,
    ICONS: ICONS,
    ICON_IDS: ICON_IDS,
    TEMPLATES: TEMPLATES,
    CUSTOM_TYPES: CUSTOM_TYPES,
    THEMES: THEMES,
    isSafeUrl: isSafeUrl,
    isImageUrl: isImageUrl,
    isIsoDate: isIsoDate,
    uid: uid,
    clone: clone,
    createItem: createItem,
    createCustomSection: createCustomSection,
    createCustomItem: createCustomItem,
    itemTitle: itemTitle,
    validateItem: validateItem,
    validateContent: validateContent
  };
});
