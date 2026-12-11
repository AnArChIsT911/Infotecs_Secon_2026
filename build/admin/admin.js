/* ============================================================================
   InfoteCS Academy — admin module logic
   Отдельный модуль в admin/. Привязка к проекту — в admin/config.js.
   Читает и сохраняет content.json проекта через локальный API либо
   экспортирует файл, если сервер не запущен.
   ========================================================================== */
(function () {
  "use strict";

  var S = window.CMS_SCHEMA;
  var T = window.CMS_TEMPLATES;
  var CONFIG = window.ADMIN_CONFIG || {};

  if (!S || !T) {
    document.body.innerHTML =
      '<p style="padding:32px;font-family:sans-serif">Не удалось загрузить общие модули CMS. Проверьте, что админка открыта с локального сервера вместе с проектом.</p>';
    return;
  }

  var DEFAULT_PASSWORD_HASH = "8c6976e5b5410415bde908bd4dee15dfb167a9c873fc4bb8a81f6f2ab448a918"; /* admin */
  var AUTH_KEY = "cms:auth:v1";
  var SESSION_KEY = "cms:session:v1";
  var DRAFT_KEY = "cms:draft:v1";
  var SITE_ROOT = CONFIG.siteRoot || "../";
  var API_BASE = String(CONFIG.apiBase || "/api").replace(/\/+$/, "");
  var CONTENT_URL = CONFIG.contentUrl || "../assets/data/content.json";
  var DOCS_URL = CONFIG.docsUrl || "../ADMIN.md";

  var SCREENS = {
    overview: { label: "Обзор", subtitle: "Состояние контента, проверка и быстрые действия", icon: "grid" },
    news: { label: "Новости", subtitle: "Лента на главной и странице новостей", icon: "news" },
    cards: { label: "Карточки", subtitle: "Карточки форматов, аудиторий и условий", icon: "cards" },
    directions: { label: "Направления", subtitle: "Направления исследований для грантов", icon: "compass" },
    stats: { label: "Статистика", subtitle: "Цифры на главной странице", icon: "chart" },
    steps: { label: "Шаги", subtitle: "Этапы подачи заявки и акселератора", icon: "steps" },
    faq: { label: "FAQ", subtitle: "Частые вопросы на странице акселератора", icon: "help" },
    sections: { label: "Разделы", subtitle: "Дополнительные секции на страницах сайта", icon: "layout" },
    settings: { label: "Настройки", subtitle: "Сервер, пароль, резервные копии и импорт", icon: "settings" }
  };

  var ADM_ICONS = {
    grid: '<rect x="3.5" y="3.5" width="7" height="7" rx="1.6"/><rect x="13.5" y="3.5" width="7" height="7" rx="1.6"/><rect x="3.5" y="13.5" width="7" height="7" rx="1.6"/><rect x="13.5" y="13.5" width="7" height="7" rx="1.6"/>',
    news: '<rect x="3" y="4.5" width="18" height="15" rx="2.5"/><path d="M7 9h10M7 12.5h10M7 16h6"/>',
    cards: '<rect x="3" y="5" width="18" height="5" rx="1.8"/><rect x="3" y="12" width="18" height="7" rx="1.8"/>',
    compass: '<circle cx="12" cy="12" r="8.5"/><path d="m15.5 8.5-2 5-5 2 2-5 5-2Z"/>',
    chart: '<path d="M4 20V10M10 20V4M16 20v-7M22 20H2"/>',
    steps: '<path d="M4 19h5v-5h5V9h5V4"/><circle cx="4" cy="19" r="1.4"/><circle cx="9" cy="14" r="1.4"/><circle cx="14" cy="9" r="1.4"/><circle cx="19" cy="4" r="1.4"/>',
    help: '<circle cx="12" cy="12" r="8.5"/><path d="M9.8 9.3a2.4 2.4 0 0 1 4.7.8c0 1.6-2.3 2-2.3 3.5"/><path d="M12 17.2h.01"/>',
    layout: '<rect x="3.5" y="4" width="17" height="16" rx="2.4"/><path d="M3.5 9.5h17M9.5 9.5V20"/>',
    settings: '<circle cx="12" cy="12" r="3"/><path d="M12 3.5v2M12 18.5v2M4.8 7.5l1.7 1M17.5 15.5l1.7 1M4.8 16.5l1.7-1M17.5 8.5l1.7-1"/>',
    plus: '<path d="M12 5v14M5 12h14"/>',
    search: '<circle cx="11" cy="11" r="6.5"/><path d="m16 16 4.5 4.5"/>',
    edit: '<path d="M4 20h4l11-11a2.6 2.6 0 0 0-3.7-3.7L4 16.3V20Z"/><path d="m13.5 6 4.5 4.5"/>',
    copy: '<rect x="8.5" y="8.5" width="11" height="11" rx="2"/><path d="M15.5 5.5v-1a2 2 0 0 0-2-2h-8a2 2 0 0 0-2 2v8a2 2 0 0 0 2 2h1"/>',
    trash: '<path d="M4 7h16M9.5 7V4.5h5V7M6.5 7l1 13h9l1-13"/><path d="M10 11v5M14 11v5"/>',
    eye: '<path d="M2.5 12S6 5.5 12 5.5 21.5 12 21.5 12 18 18.5 12 18.5 2.5 12 2.5 12Z"/><circle cx="12" cy="12" r="3"/>',
    eyeOff: '<path d="M4 4l16 16"/><path d="M9.5 5.9A10.6 10.6 0 0 1 12 5.5c6 0 9.5 6.5 9.5 6.5a17 17 0 0 1-3 3.8M6.2 8.1A17.5 17.5 0 0 0 2.5 12S6 18.5 12 18.5c1 0 1.9-.2 2.7-.5"/><path d="M9.9 9.9a3 3 0 0 0 4.2 4.2"/>',
    up: '<path d="M12 19V5M6 11l6-6 6 6"/>',
    down: '<path d="M12 5v14M6 13l6 6 6-6"/>',
    external: '<path d="M14 4h6v6M20 4l-9 9M11 5H6a2 2 0 0 0-2 2v11a2 2 0 0 0 2 2h11a2 2 0 0 0 2-2v-5"/>',
    image: '<rect x="3" y="4.5" width="18" height="15" rx="2.4"/><circle cx="8.5" cy="9.5" r="1.6"/><path d="m4 17 5-5 4 4 2.5-2.5L20 17"/>',
    check: '<path d="M5 12.5 10 17l9-10"/>',
    warn: '<path d="M12 3.5 22 20H2L12 3.5Z"/><path d="M12 9v5M12 17.2h.01"/>',
    download: '<path d="M12 4v11M7 10l5 5 5-5"/><path d="M4 19.5h16"/>',
    upload: '<path d="M12 16V5M7 10l5-5 5 5"/><path d="M4 19.5h16"/>',
    folder: '<path d="M3 6.5A2.5 2.5 0 0 1 5.5 4h4l2 2.5h7A2.5 2.5 0 0 1 21 9v9a2.5 2.5 0 0 1-2.5 2.5h-13A2.5 2.5 0 0 1 3 18V6.5Z"/>',
    key: '<circle cx="8" cy="15" r="3.5"/><path d="m10.5 12.5 7-7M14.5 8.5l2 2M17 6l2 2"/>',
    refresh: '<path d="M4 12a8 8 0 0 1 13.5-5.8L20 8.5M20 4v4.5h-4.5"/><path d="M20 12a8 8 0 0 1-13.5 5.8L4 15.5M4 20v-4.5h4.5"/>',
    arrow: '<path d="M5 12h14M13 6l6 6-6 6"/>',
    shield: '<path d="m12 3 7 3v6c0 4.4-3 7.9-7 9-4-1.1-7-4.6-7-9V6l7-3Z"/><path d="m9 12 2 2 4-4"/>',
    star: '<path d="m12 3.5 2.6 5.4 5.9.8-4.3 4.1 1 5.9-5.2-2.8-5.2 2.8 1-5.9L3.5 9.7l5.9-.8L12 3.5Z"/>'
  };

  var state = {
    content: null,
    baselineJson: "",
    screen: "overview",
    tabs: { cards: "formats", steps: "grantSteps" },
    query: "",
    server: { online: false, info: null },
    editor: null,
    dirty: false,
    draftTimer: null,
    previewTimer: null,
    sectionPage: "index.html",
    busy: false
  };

  var dom = {};

  /* ---------------------------------------------------------------- utils */
  function $(selector, root) {
    return (root || document).querySelector(selector);
  }

  function $$(selector, root) {
    return Array.prototype.slice.call((root || document).querySelectorAll(selector));
  }

  function esc(value) {
    return T.escapeHtml(value);
  }

  function clone(value) {
    return S.clone(value);
  }

  function icon(name, className) {
    var path = ADM_ICONS[name] || ADM_ICONS.star;
    return (
      '<svg class="' + (className || "") + '" viewBox="0 0 24 24" fill="none" stroke="currentColor" ' +
      'stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false">' +
      path +
      "</svg>"
    );
  }

  function truncate(value, max) {
    var text = String(value || "");
    return text.length > max ? text.slice(0, max - 1).trim() + "…" : text;
  }

  function pageLabel(id) {
    var label = id;
    S.PAGES.forEach(function (page) {
      if (page.id === id) label = page.label;
    });
    return label;
  }

  function pagesLabel(pages) {
    return (Array.isArray(pages) ? pages : []).map(pageLabel).join(", ");
  }

  /* Ссылка на страницу сайта из модуля admin/: siteRoot задан в config.js. */
  function siteHref(page) {
    return SITE_ROOT + page;
  }

  function formatDateTime(iso) {
    if (!iso) return "—";
    var date = new Date(iso);
    if (isNaN(date.getTime())) return String(iso);
    try {
      return date.toLocaleString("ru-RU", {
        day: "2-digit",
        month: "long",
        year: "numeric",
        hour: "2-digit",
        minute: "2-digit"
      });
    } catch (error) {
      return date.toISOString();
    }
  }

  function countLabel(number, forms) {
    return number + " " + T.plural(number, forms[0], forms[1], forms[2]);
  }

  function templateOf(groupId) {
    if (groupId === "news") return "news";
    var group = state.content.groups[groupId];
    return group ? group.template : "iconCard";
  }

  function itemsOf(groupId) {
    if (groupId === "news") return state.content.news;
    var group = state.content.groups[groupId];
    return group ? group.items : [];
  }

  function groupMeta(groupId) {
    if (groupId === "news") {
      return {
        id: "news",
        title: "Новости",
        description: "Лента на главной странице (3 последние) и полный список на странице новостей.",
        pages: ["index.html", "news.html"],
        template: "news"
      };
    }
    return state.content.groups[groupId];
  }

  function findItem(groupId, id) {
    return itemsOf(groupId).filter(function (item) {
      return item.id === id;
    })[0];
  }

  var CARD_GROUPS = ["formats", "aboutWhat", "accelConditions", "accelGains", "accelApply"];

  function cardsCount() {
    return CARD_GROUPS.reduce(function (sum, groupId) {
      var group = state.content.groups[groupId];
      return sum + (group && Array.isArray(group.items) ? group.items.length : 0);
    }, 0);
  }

  /* ----------------------------------------------------------------- auth */
  function sha256(text) {
    if (!window.crypto || !window.crypto.subtle) {
      return Promise.reject(new Error("Браузер не поддерживает Web Crypto. Откройте админку по http://localhost."));
    }
    var data = new TextEncoder().encode(text);
    return window.crypto.subtle.digest("SHA-256", data).then(function (buffer) {
      return Array.prototype.map
        .call(new Uint8Array(buffer), function (byte) {
          return byte.toString(16).padStart(2, "0");
        })
        .join("");
    });
  }

  function authRecord() {
    try {
      return JSON.parse(localStorage.getItem(AUTH_KEY) || "null");
    } catch (error) {
      return null;
    }
  }

  function sessionActive() {
    try {
      return sessionStorage.getItem(SESSION_KEY) === "1";
    } catch (error) {
      return false;
    }
  }

  function setSession(value) {
    try {
      if (value) sessionStorage.setItem(SESSION_KEY, "1");
      else sessionStorage.removeItem(SESSION_KEY);
    } catch (error) {
      /* storage disabled — session simply won't persist */
    }
  }

  function verifyPassword(password) {
    var record = authRecord();
    var expected = record && record.hash ? record.hash : DEFAULT_PASSWORD_HASH;
    return sha256(password).then(function (hash) {
      return hash === expected;
    });
  }

  function showAuth() {
    dom.auth.hidden = false;
    dom.app.hidden = true;
    dom.authHint.hidden = Boolean(authRecord());
    window.setTimeout(function () {
      var input = $("input[name='password']", dom.auth);
      if (input) input.focus();
    }, 50);
  }

  function showApp() {
    dom.auth.hidden = true;
    dom.app.hidden = false;
  }

  function loginError(message) {
    dom.loginError.textContent = message || "";
  }

  /* ------------------------------------------------------------------ api */
  function apiJson(path, options) {
    return window
      .fetch(path, Object.assign({ cache: "no-store" }, options || {}))
      .then(function (response) {
        return response
          .json()
          .catch(function () {
            return {};
          })
          .then(function (data) {
            if (!response.ok) {
              throw new Error(data.error || "HTTP " + response.status);
            }
            return data;
          });
      });
  }

  function detectServer() {
    return apiJson(API_BASE + "/health")
      .then(function (health) {
        state.server.online = Boolean(health && health.ok);
        state.server.info = health;
      })
      .catch(function () {
        state.server.online = false;
        state.server.info = null;
      })
      .then(function () {
        updateServerPill();
      });
  }

  function updateServerPill() {
    if (!dom.serverPill) return;
    dom.serverPill.classList.toggle("is-online", state.server.online);
    dom.serverPill.classList.toggle("is-offline", !state.server.online);
    dom.serverText.textContent = state.server.online
      ? "Локальный сервер подключён"
      : "Статический режим: сохранение в файл";
  }

  function normalizeContent(content) {
    if (!content || typeof content !== "object") throw new Error("Пустой контент");
    content.news = Array.isArray(content.news) ? content.news : [];
    content.newsCategories = Array.isArray(content.newsCategories) ? content.newsCategories : [];
    content.groups = content.groups && typeof content.groups === "object" ? content.groups : {};
    content.customSections = Array.isArray(content.customSections) ? content.customSections : [];
    return content;
  }

  function loadContent() {
    return apiJson(API_BASE + "/content")
      .then(function (content) {
        if (!content || !content.groups || !Array.isArray(content.news)) {
          throw new Error("API вернул не контент");
        }
        state.server.online = true;
        return normalizeContent(content);
      })
      .catch(function () {
        return window
          .fetch(CONTENT_URL + "?t=" + Date.now(), { cache: "no-store" })
          .then(function (response) {
            if (!response.ok) throw new Error("HTTP " + response.status);
            return response.json();
          })
          .then(normalizeContent);
      })
      .then(function (content) {
        state.content = content;
        state.baselineJson = JSON.stringify(content);
        updateDirty(false);
      });
  }

  /* ---------------------------------------------------------------- draft */
  function saveDraft() {
    if (!state.content) return;
    try {
      localStorage.setItem(
        DRAFT_KEY,
        JSON.stringify({ savedAt: new Date().toISOString(), content: state.content })
      );
    } catch (error) {
      /* quota / disabled storage — ignore, the export still works */
    }
  }

  function scheduleDraft() {
    window.clearTimeout(state.draftTimer);
    state.draftTimer = window.setTimeout(saveDraft, 500);
  }

  function clearDraft() {
    try {
      localStorage.removeItem(DRAFT_KEY);
    } catch (error) {
      /* ignore */
    }
  }

  function readDraft() {
    try {
      var raw = localStorage.getItem(DRAFT_KEY);
      if (!raw) return null;
      var draft = JSON.parse(raw);
      if (!draft || !draft.content) return null;
      return draft;
    } catch (error) {
      return null;
    }
  }

  function updateDirty(shouldRender) {
    var dirty = false;
    if (state.content) {
      dirty = JSON.stringify(state.content) !== state.baselineJson;
    }
    state.dirty = dirty;
    if (dom.dirty) dom.dirty.hidden = !dirty;
    updatePublishState();
    if (shouldRender !== false) {
      window.clearTimeout(state.draftTimer);
      if (dirty) scheduleDraft();
    }
  }

  function updatePublishState() {
    if (!dom.publish) return;
    dom.publish.disabled = state.busy || !state.dirty;
    dom.publish.title = state.dirty ? "" : "Нет неопубликованных изменений";
  }

  function markChanged() {
    updateDirty();
    saveDraft();
  }

  /* ---------------------------------------------------------------- toast */
  function toast(options) {
    var opts = options || {};
    var node = document.createElement("div");
    node.className = "toast toast--" + (opts.type || "ok");
    node.setAttribute("role", opts.type === "error" ? "alert" : "status");

    var body = document.createElement("div");
    body.className = "toast__body";

    var title = document.createElement("p");
    title.className = "toast__title";
    title.textContent = opts.title || "";
    body.appendChild(title);

    if (opts.text) {
      var text = document.createElement("p");
      text.className = "toast__text";
      text.textContent = opts.text;
      body.appendChild(text);
    }

    node.appendChild(body);

    if (opts.actionLabel && typeof opts.onAction === "function") {
      var action = document.createElement("button");
      action.type = "button";
      action.className = "toast__action";
      action.textContent = opts.actionLabel;
      action.addEventListener("click", function () {
        remove();
        opts.onAction();
      });
      node.appendChild(action);
    }

    dom.toasts.appendChild(node);

    var timer = window.setTimeout(remove, opts.duration || 5200);

    function remove() {
      window.clearTimeout(timer);
      if (node.parentNode) node.parentNode.removeChild(node);
    }

    return { remove: remove };
  }

  function toastErrors(errors) {
    var first = errors.slice(0, 3).map(function (error) {
      return error.message;
    });
    if (errors.length > 3) first.push("и ещё " + (errors.length - 3) + "…");
    toast({
      type: "error",
      title: "Не хватает данных",
      text: first.join(" "),
      duration: 8000
    });
  }

  /* -------------------------------------------------------------- confirm */
  function confirmDialog(options) {
    var opts = options || {};
    return new Promise(function (resolve) {
      dom.confirmTitle.textContent = opts.title || "Подтвердите действие";
      dom.confirmText.textContent = opts.text || "";
      dom.confirmOk.textContent = opts.okLabel || "Удалить";
      dom.confirmOk.className = "btn " + (opts.tone === "brand" ? "btn--brand" : "btn--danger");

      var settled = false;
      function finish(value) {
        if (settled) return;
        settled = true;
        dom.confirmDialog.removeEventListener("close", onClose);
        resolve(value);
      }

      function onClose() {
        finish(dom.confirmDialog.returnValue === "ok");
      }

      dom.confirmDialog.addEventListener("close", onClose);
      dom.confirmDialog.returnValue = "";
      dom.confirmDialog.showModal();

      var cancel = $("[data-confirm-cancel]", dom.confirmDialog);
      if (cancel) {
        cancel.onclick = function (event) {
          event.preventDefault();
          finish(false);
          dom.confirmDialog.close("cancel");
        };
      }
    });
  }

  /* --------------------------------------------------------------- icons */
  function thumbFor(template, item, index) {
    if (template === "news") {
      if (item.image) {
        return '<img src="' + esc(item.image) + '" alt="" loading="lazy">';
      }
      return icon("news");
    }
    if (template === "direction" || template === "iconCard") {
      return T.iconMarkup(item.icon) ? T.iconMarkup(item.icon) : icon("cards");
    }
    if (template === "stat") return '<span class="row__value">' + esc(item.value) + "</span>";
    if (template === "step") return '<span class="row__step">' + String(index + 1).padStart(2, "0") + "</span>";
    if (template === "faq") return icon("help");
    return '<span class="row__step">' + String(index + 1).padStart(2, "0") + "</span>";
  }

  function metaFor(template, item, group) {
    var parts = [];
    if (template === "news") {
      parts.push(T.formatDate(item.date));
      parts.push('<span class="badge badge--brand">' + esc(T.categoryLabel(state.content, item.category)) + "</span>");
      if (item.source) parts.push(esc(item.source));
    } else if (template === "direction") {
      var topics = (item.topics || []).length;
      parts.push(countLabel(topics, ["тема", "темы", "тем"]));
      parts.push(esc(pagesLabel(group.pages)));
    } else if (template === "stat") {
      parts.push(esc(item.label));
    } else if (template === "step") {
      parts.push("Шаг этапа");
    } else if (template === "faq") {
      parts.push(esc(truncate(item.answer, 90)));
    } else if (template === "format") {
      parts.push(esc(item.chip));
      if (item.linkLabel) parts.push(esc(item.linkLabel));
    } else {
      if (group && group.pages) parts.push(esc(pagesLabel(group.pages)));
      if (item.linkLabel) parts.push(esc(item.linkLabel));
    }
    return parts.join(' <span aria-hidden="true">·</span> ');
  }

  function rowActions(groupId, item, index, total) {
    var id = esc(item.id);
    return (
      '<button class="icon-btn" type="button" data-action="move-item" data-group="' + esc(groupId) +
      '" data-id="' + id + '" data-dir="-1" aria-label="Выше" title="Выше"' + (index === 0 ? " disabled" : "") + ">" +
      icon("up") + "</button>" +
      '<button class="icon-btn" type="button" data-action="move-item" data-group="' + esc(groupId) +
      '" data-id="' + id + '" data-dir="1" aria-label="Ниже" title="Ниже"' + (index === total - 1 ? " disabled" : "") + ">" +
      icon("down") + "</button>" +
      '<button class="icon-btn" type="button" data-action="toggle-item" data-group="' + esc(groupId) +
      '" data-id="' + id + '" aria-label="' + (item.visible === false ? "Показать" : "Скрыть") +
      '" title="' + (item.visible === false ? "Показать на сайте" : "Скрыть с сайта") + '">' +
      icon(item.visible === false ? "eyeOff" : "eye") + "</button>" +
      '<button class="icon-btn" type="button" data-action="edit-item" data-group="' + esc(groupId) +
      '" data-id="' + id + '" aria-label="Редактировать" title="Редактировать">' + icon("edit") + "</button>" +
      '<button class="icon-btn" type="button" data-action="duplicate-item" data-group="' + esc(groupId) +
      '" data-id="' + id + '" aria-label="Дублировать" title="Дублировать">' + icon("copy") + "</button>" +
      '<button class="icon-btn icon-btn--danger" type="button" data-action="delete-item" data-group="' + esc(groupId) +
      '" data-id="' + id + '" aria-label="Удалить" title="Удалить">' + icon("trash") + "</button>"
    );
  }

  function rowHtml(groupId, item, index, total) {
    var template = templateOf(groupId);
    var group = groupMeta(groupId);
    var title = S.itemTitle(template, item);
    var hidden = item.visible === false;
    return (
      '<div class="row' + (hidden ? " is-hidden-item" : "") + '" data-row="' + esc(item.id) + '">' +
      '<div class="row__thumb">' + thumbFor(template, item, index) + "</div>" +
      '<div class="row__main">' +
      '<div class="row__title"><span class="row__title-text">' + esc(title) + "</span>" +
      (hidden ? '<span class="badge badge--muted">скрыто</span>' : "") +
      "</div>" +
      '<div class="row__meta">' + metaFor(template, item, group) + "</div>" +
      "</div>" +
      '<div class="row__actions">' + rowActions(groupId, item, index, total) + "</div>" +
      "</div>"
    );
  }

  function filteredItems(groupId) {
    var query = state.query.trim().toLowerCase();
    var items = itemsOf(groupId);
    if (!query) return items;
    return items.filter(function (item) {
      return JSON.stringify(item).toLowerCase().indexOf(query) !== -1;
    });
  }

  function listHtml(groupId) {
    var items = filteredItems(groupId);
    var total = itemsOf(groupId).length;
    if (!total) {
      return (
        '<div class="empty"><h3>Пока пусто</h3><p>Добавьте первую запись — она появится на сайте после публикации.</p>' +
        '<button class="btn btn--brand" type="button" data-action="add-item" data-group="' + esc(groupId) + '">' +
        icon("plus") + " Добавить</button></div>"
      );
    }
    if (!items.length) {
      return '<div class="empty"><h3>Ничего не найдено</h3><p>Попробуйте другой запрос.</p></div>';
    }
    return items
      .map(function (item) {
        return rowHtml(groupId, item, itemsOf(groupId).indexOf(item), total);
      })
      .join("");
  }

  function refreshList(groupId) {
    var host = $('[data-list="' + groupId + '"]', dom.screen);
    if (!host) return;
    host.innerHTML = listHtml(groupId);
    var counter = $("[data-count]", dom.screen);
    if (counter) {
      var shown = filteredItems(groupId).length;
      counter.textContent =
        "Показано: " + shown + " из " + itemsOf(groupId).length;
    }
  }

  /* --------------------------------------------------------------- screens */
  function renderNav() {
    if (!state.content) return;
    var counts = {
      news: state.content.news.length,
      cards: cardsCount(),
      sections: state.content.customSections.length
    };
    dom.nav.innerHTML = Object.keys(SCREENS)
      .map(function (id) {
        var screen = SCREENS[id];
        var count = counts[id];
        return (
          '<button class="nav-item" type="button" data-screen="' + id + '"' +
          (state.screen === id ? ' aria-current="page"' : "") + ">" +
          icon(screen.icon) +
          "<span>" + esc(screen.label) + "</span>" +
          (typeof count === "number" ? '<span class="nav-item__count">' + count + "</span>" : "") +
          "</button>"
        );
      })
      .join("");
  }

  function setScreen(id) {
    if (!SCREENS[id]) return;
    state.screen = id;
    state.query = "";
    renderNav();
    renderScreen();
    closeMobileNav();
    if (dom.screenTitle) {
      document.title = SCREENS[id].label + " — Админ-панель";
    }
  }

  function renderScreen() {
    if (!state.content) return;
    if (!SCREENS[state.screen]) state.screen = "overview";
    var screen = SCREENS[state.screen];
    dom.screenTitle.textContent = screen.label;
    dom.screenSubtitle.textContent = screen.subtitle;

    var html = "";
    if (state.screen === "overview") html = screenOverview();
    else if (state.screen === "news") html = screenCollection("news");
    else if (state.screen === "cards") html = screenGroups(["formats", "aboutWhat", "accelConditions", "accelGains", "accelApply"]);
    else if (state.screen === "directions") html = screenCollection("directions");
    else if (state.screen === "stats") html = screenCollection("stats");
    else if (state.screen === "steps") html = screenGroups(["grantSteps", "accelSteps"]);
    else if (state.screen === "faq") html = screenCollection("faq");
    else if (state.screen === "sections") html = screenSections();
    else if (state.screen === "settings") html = screenSettings();

    dom.screen.innerHTML = html;

    if (state.screen === "settings") loadBackups();
  }

  function addButtonHtml(groupId) {
    var template = S.TEMPLATES[templateOf(groupId)];
    var accusative = {
      news: "новость",
      format: "формат",
      direction: "направление",
      iconCard: "карточку",
      numCard: "карточку",
      stat: "показатель",
      step: "шаг",
      faq: "вопрос"
    };
    return (
      '<button class="btn btn--brand" type="button" data-action="add-item" data-group="' + esc(groupId) + '">' +
      icon("plus") + " Добавить " + esc(accusative[template.id] || template.label.toLowerCase()) + "</button>"
    );
  }

  function toolbarHtml(groupId) {
    return (
      '<div class="toolbar">' +
      '<div class="search">' + icon("search") +
      '<input class="input" type="search" placeholder="Поиск..." data-search="' + esc(groupId) +
      '" value="' + esc(state.query) + '" aria-label="Поиск по записям">' +
      "</div>" +
      '<span class="toolbar__count" data-count>Показано: ' + filteredItems(groupId).length +
      " из " + itemsOf(groupId).length + "</span>" +
      "</div>"
    );
  }

  function screenCollection(groupId) {
    var meta = groupMeta(groupId);
    var template = S.TEMPLATES[templateOf(groupId)];
    var sitePage = siteHref(groupId === "news" ? "news.html" : (meta.pages || ["index.html"])[0]);
    return (
      '<div class="screen-head"><div class="screen-head__text">' +
      "<h2>" + esc(meta.title) + "</h2>" +
      "<p>" + esc(meta.description || "") + "</p>" +
      "</div>" +
      '<div class="screen-head__actions">' +
      '<a class="btn btn--ghost" href="' + esc(sitePage) + '" target="_blank" rel="noopener">' +
      icon("external") + " Посмотреть на сайте</a>" +
      addButtonHtml(groupId) +
      "</div></div>" +
      (groupId === "news" ? categoriesPanel() : "") +
      toolbarHtml(groupId) +
      '<div class="list" data-list="' + esc(groupId) + '">' + listHtml(groupId) + "</div>" +
      (groupId === "news"
        ? '<p class="panel__note">На главной показываются первые три новости из списка. Порядок меняется стрелками у каждой записи.</p>'
        : "") +
      '<p class="panel__note">Тип записи: ' + esc(template.label.toLowerCase()) + "</p>"
    );
  }

  function categoriesPanel() {
    return (
      '<div class="panel">' +
      '<div class="panel__head"><span class="panel__title">Категории новостей</span>' +
      '<span class="badge">' + state.content.newsCategories.length + "</span></div>" +
      '<div class="category-list">' +
      state.content.newsCategories
        .map(function (category) {
          var used = state.content.news.some(function (item) {
            return item.category === category.id;
          });
          return (
            '<div class="category-row">' +
            '<input class="input input--compact" type="text" value="' + esc(category.label) +
            '" data-category-label="' + esc(category.id) + '" aria-label="Название категории">' +
            '<button class="icon-btn icon-btn--danger" type="button" data-action="delete-category" data-id="' +
            esc(category.id) + '" title="Удалить категорию" aria-label="Удалить категорию"' +
            (used ? " disabled" : "") + ">" + icon("trash") + "</button>" +
            "</div>"
          );
        })
        .join("") +
      "</div>" +
      '<form class="category-add" data-form="category">' +
      '<input class="input input--compact" type="text" name="label" placeholder="Новая категория" maxlength="40" required>' +
      '<button class="btn btn--ghost btn--sm" type="submit">' + icon("plus") + " Добавить</button>" +
      "</form>" +
      "</div>"
    );
  }

  function screenGroups(groupIds) {
    var active = groupIds.indexOf(state.tabs[state.screen]) !== -1 ? state.tabs[state.screen] : groupIds[0];
    var tabs = groupIds
      .map(function (groupId) {
        var meta = groupMeta(groupId);
        return (
          '<button class="tabs__btn" type="button" role="tab" aria-selected="' + String(groupId === active) +
          '" data-tab="' + esc(groupId) + '">' + esc(meta.title) + "</button>"
        );
      })
      .join("");

    var meta = groupMeta(active);
    var body =
      '<div class="screen-head"><div class="screen-head__text">' +
      "<h2>" + esc(meta.title) + "</h2>" +
      "<p>" + esc(meta.description || "") + "</p>" +
      "</div>" +
      '<div class="screen-head__actions">' +
      '<a class="btn btn--ghost" href="' + esc(siteHref((meta.pages || ["index.html"])[0])) + '" target="_blank" rel="noopener">' +
      icon("external") + " На сайте</a>" +
      addButtonHtml(active) +
      "</div></div>" +
      toolbarHtml(active) +
      '<div class="list" data-list="' + esc(active) + '">' + listHtml(active) + "</div>" +
      '<p class="panel__note">Страницы: ' + esc(pagesLabel(meta.pages)) + "</p>";

    return '<div class="tabs" role="tablist">' + tabs + "</div>" + body;
  }

  function screenOverview() {
    var report = S.validateContent(state.content);
    var metrics = [
      { value: state.content.news.length, label: "новостей", target: "news" },
      { value: cardsCount(), label: "карточек", target: "cards" },
      { value: state.content.customSections.length, label: "доп. разделов", target: "sections" },
      { value: report.errors.length, label: "ошибок в контенте", target: "overview" }
    ];

    var recent = state.content.news.slice(0, 3);
    var issues = report.errors
      .concat(report.warnings)
      .slice(0, 5)
      .map(function (error) {
        return '<div class="health-item health-item--bad">' + esc(error.message) + "</div>";
      })
      .join("");

    return (
      '<div class="screen-head"><div class="screen-head__text">' +
      "<h2>Контент сайта</h2>" +
      "<p>Редактируйте новости, карточки и разделы. Изменения сначала попадают в черновик, затем публикуются в <code>assets/data/content.json</code>.</p>" +
      "</div>" +
      '<div class="screen-head__actions">' +
      '<a class="btn btn--ghost" href="' + esc(siteHref("index.html")) + '" target="_blank" rel="noopener">' + icon("external") + " Открыть сайт</a>" +
      '<button class="btn btn--brand" type="button" data-action="add-item" data-group="news">' + icon("plus") + " Новость</button>" +
      "</div></div>" +

      '<div class="overview-grid">' +
      metrics
        .map(function (metric) {
          return (
            '<button class="metric" type="button" data-screen-go="' + metric.target + '">' +
            '<span class="metric__value">' + metric.value + "</span>" +
            '<span class="metric__label">' + esc(metric.label) + "</span></button>"
          );
        })
        .join("") +
      "</div>" +

      '<div class="panel"><div class="panel__head"><span class="panel__title">Состояние</span>' +
      '<span class="badge ' + (state.dirty ? "badge--accent" : "badge--brand") + '">' +
      (state.dirty ? "Есть неопубликованные изменения" : "Всё опубликовано") + "</span></div>" +
      '<div class="status-line"><span class="dot ' + (state.server.online ? "dot--ok" : "dot--warn") + '"></span>' +
      (state.server.online
        ? "Локальный сервер подключён — публикация пишет файл и делает резервную копию."
        : "Сервер не запущен — публикация скачает content.json, его нужно положить в assets/data/.") +
      "</div>" +
      '<dl class="kv">' +
      "<dt>Файл контента</dt><dd>assets/data/content.json</dd>" +
      "<dt>Обновлён</dt><dd>" + esc(formatDateTime(state.content.updatedAt)) + "</dd>" +
      "<dt>Версия схемы</dt><dd>" + esc(state.content.version) + "</dd>" +
      "<dt>Элементов всего</dt><dd>" + report.stats.totalItems + "</dd>" +
      "</dl></div>" +

      '<div class="panel"><div class="panel__head"><span class="panel__title">Проверка контента</span>' +
      '<button class="btn btn--ghost btn--sm" type="button" data-action="validate">' + icon("refresh") + " Проверить снова</button></div>" +
      (report.ok && !report.warnings.length
        ? '<div class="status-line"><span class="dot dot--ok"></span>Ошибок нет — можно публиковать.</div>'
        : '<div class="health-list">' + (issues || '<div class="health-item">Предупреждений нет.</div>') + "</div>") +
      "</div>" +

      '<div class="panel"><div class="panel__head"><span class="panel__title">Последние новости</span>' +
      '<button class="btn btn--ghost btn--sm" type="button" data-screen-go="news">Все новости</button></div>' +
      '<div class="list">' +
      recent
        .map(function (item) {
          return (
            '<div class="row"><div class="row__thumb">' + thumbFor("news", item, 0) + "</div>" +
            '<div class="row__main"><div class="row__title"><span class="row__title-text">' + esc(item.title) +
            '</span></div><div class="row__meta">' + T.formatDate(item.date) + "</div></div>" +
            '<div class="row__actions"><button class="icon-btn" type="button" data-action="edit-item" data-group="news" data-id="' +
            esc(item.id) + '" aria-label="Редактировать">' + icon("edit") + "</button></div></div>"
          );
        })
        .join("") +
      "</div></div>"
    );
  }

  function screenSections() {
    var sections = state.content.customSections;
    var list = sections.length
      ? sections
          .map(function (block, index) {
            var type = S.CUSTOM_TYPES[block.type] || { label: block.type };
            return (
              '<div class="row' + (block.visible === false ? " is-hidden-item" : "") + '">' +
              '<div class="row__thumb">' + icon("layout") + "</div>" +
              '<div class="row__main"><div class="row__title"><span class="row__title-text">' + esc(block.title) +
              "</span>" + (block.visible === false ? '<span class="badge badge--muted">скрыт</span>' : "") + "</div>" +
              '<div class="row__meta">' + esc(pageLabel(block.page)) + '<span aria-hidden="true">·</span>' +
              esc(type.label) + '<span aria-hidden="true">·</span>' +
              countLabel((block.items || []).length, ["элемент", "элемента", "элементов"]) + "</div></div>" +
              '<div class="row__actions">' +
              '<button class="icon-btn" type="button" data-action="move-section" data-id="' + esc(block.id) +
              '" data-dir="-1" aria-label="Выше"' + (index === 0 ? " disabled" : "") + ">" + icon("up") + "</button>" +
              '<button class="icon-btn" type="button" data-action="move-section" data-id="' + esc(block.id) +
              '" data-dir="1" aria-label="Ниже"' + (index === sections.length - 1 ? " disabled" : "") + ">" + icon("down") + "</button>" +
              '<button class="icon-btn" type="button" data-action="toggle-section" data-id="' + esc(block.id) +
              '" aria-label="Показать или скрыть">' + icon(block.visible === false ? "eyeOff" : "eye") + "</button>" +
              '<button class="icon-btn" type="button" data-action="edit-section" data-id="' + esc(block.id) +
              '" aria-label="Редактировать">' + icon("edit") + "</button>" +
              '<button class="icon-btn icon-btn--danger" type="button" data-action="delete-section" data-id="' + esc(block.id) +
              '" aria-label="Удалить">' + icon("trash") + "</button>" +
              "</div></div>"
            );
          })
          .join("")
      : '<div class="empty"><h3>Дополнительных разделов нет</h3><p>Раздел — это новая секция на одной из страниц: карточки, чек-лист, текст, цифры или FAQ.</p>' +
        '<button class="btn btn--brand" type="button" data-action="add-section">' + icon("plus") + " Создать раздел</button></div>";

    return (
      '<div class="screen-head"><div class="screen-head__text"><h2>Дополнительные разделы</h2>' +
      "<p>Добавляйте новые секции в конец выбранной страницы — вёрстка и стили сайта применяются автоматически. Блоки выводятся после основного содержимого.</p></div>" +
      '<div class="screen-head__actions"><button class="btn btn--brand" type="button" data-action="add-section">' +
      icon("plus") + " Создать раздел</button></div></div>" +
      '<div class="list" data-list="sections">' + list + "</div>"
    );
  }

  function screenSettings() {
    return (
      '<div class="panel"><div class="panel__head"><span class="panel__title">Локальный сервер</span>' +
      '<button class="btn btn--ghost btn--sm" type="button" data-action="refresh-server">' + icon("refresh") + " Проверить</button></div>" +
      '<div class="status-line"><span class="dot ' + (state.server.online ? "dot--ok" : "dot--warn") + '"></span>' +
      (state.server.online
        ? "Подключён: публикация сразу пишет assets/data/content.json и создаёт резервную копию."
        : "Не найден. Запустите <code>npm start</code> и откройте <code>http://localhost:8080/admin/</code>.") +
      "</div>" +
      '<dl class="kv"><dt>API</dt><dd>GET /api/content · PUT /api/content · GET /api/backups</dd>' +
      "<dt>Файл</dt><dd>assets/data/content.json</dd>" +
      "<dt>Резервные копии</dt><dd>assets/data/backups/</dd>" +
      "<dt>Инструкция</dt><dd><a href=\"" + esc(DOCS_URL) + "\" target=\"_blank\" rel=\"noopener\">ADMIN.md</a></dd></dl></div>" +

      '<div class="panel"><div class="panel__head"><span class="panel__title">Контент</span></div>' +
      '<div class="screen-head__actions">' +
      '<button class="btn btn--ghost btn--sm" type="button" data-action="download">' + icon("download") + " Скачать JSON</button>" +
      '<button class="btn btn--ghost btn--sm" type="button" data-action="import">' + icon("upload") + " Импортировать</button>" +
      '<button class="btn btn--ghost btn--sm" type="button" data-action="reload">' + icon("refresh") + " Перечитать с диска</button>" +
      '<button class="btn btn--ghost btn--sm" type="button" data-action="validate">' + icon("check") + " Проверить</button>" +
      "</div>" +
      '<p class="panel__note">Импорт заменяет весь контент. Перед заменой добавьте файл в резервную копию или скачайте текущую версию.</p></div>' +

      '<div class="panel"><div class="panel__head"><span class="panel__title">Резервные копии</span>' +
      '<button class="btn btn--ghost btn--sm" type="button" data-action="refresh-backups">' + icon("refresh") + " Обновить</button></div>" +
      '<div data-backups><p class="panel__note">Загрузка…</p></div></div>' +

      '<div class="panel"><div class="panel__head"><span class="panel__title">Пароль администратора</span></div>' +
      '<form class="password-form" data-form="password">' +
      '<label class="field"><span class="field__label">Текущий пароль</span>' +
      '<input class="input" type="password" name="current" autocomplete="current-password" required></label>' +
      '<label class="field"><span class="field__label">Новый пароль</span>' +
      '<input class="input" type="password" name="next" autocomplete="new-password" minlength="4" required></label>' +
      '<label class="field"><span class="field__label">Повторите новый пароль</span>' +
      '<input class="input" type="password" name="repeat" autocomplete="new-password" minlength="4" required></label>' +
      '<p class="panel__note" data-password-status></p>' +
      '<div><button class="btn btn--brand btn--sm" type="submit">Сменить пароль</button></div>' +
      "</form>" +
      '<p class="panel__note">Пароль хранится как SHA-256 в localStorage этого браузера. Это защита от случайных правок на локальной машине, а не полноценная аутентификация: не выкладывайте админку в открытый доступ.</p></div>' +

      '<div class="panel"><div class="panel__head"><span class="panel__title">Локальные данные</span></div>' +
      '<div class="screen-head__actions">' +
      '<button class="btn btn--ghost btn--sm" type="button" data-action="reset-draft">Удалить черновик</button>' +
      '<button class="btn btn--danger btn--sm" type="button" data-action="reset-password">Сбросить пароль к «admin»</button>' +
      "</div>" +
      '<p class="panel__note">Сброс пароля действует только в этом браузере. Если вы забыли пароль — это единственный способ вернуть доступ.</p></div>'
    );
  }

  /* ---------------------------------------------------------------- editor */
  function fieldControl(field, value) {
    var id = "f-" + field.key;
    var attrs =
      ' id="' + id + '" data-control="' + field.key + '" ' +
      (field.required ? "required " : "") +
      'aria-label="' + esc(field.label) + '"';

    if (field.type === "textarea") {
      return '<textarea class="textarea"' + attrs + ">" + esc(value) + "</textarea>";
    }
    if (field.type === "boolean") {
      return (
        '<label class="check"><input type="checkbox"' + attrs +
        (value ? " checked" : "") + "> " + esc(field.label) + "</label>"
      );
    }
    if (field.type === "select") {
      var options = field.options || [];
      if (field.optionsFrom === "newsCategories") {
        options = state.content.newsCategories.map(function (category) {
          return { value: category.id, label: category.label };
        });
      }
      return (
        '<select class="select"' + attrs + ">" +
        options
          .map(function (option) {
            return (
              '<option value="' + esc(option.value) + '"' +
              (String(option.value) === String(value) ? " selected" : "") + ">" +
              esc(option.label) + "</option>"
            );
          })
          .join("") +
        "</select>"
      );
    }
    if (field.type === "icon") {
      return (
        '<select class="select"' + attrs + ">" +
        (field.allowEmpty ? '<option value="">Без иконки</option>' : "") +
        S.ICONS.map(function (iconOption) {
          return (
            '<option value="' + esc(iconOption.id) + '"' +
            (iconOption.id === value ? " selected" : "") + ">" + esc(iconOption.label) + "</option>"
          );
        }).join("") +
        "</select>"
      );
    }
    if (field.type === "list") {
      var rows = (Array.isArray(value) ? value : [])
        .map(function (entry) {
          return listRowHtml(field.key, entry);
        })
        .join("");
      return (
        '<div class="list-editor" data-list-rows="' + esc(field.key) + '">' + rows + "</div>" +
        '<div><button class="btn btn--ghost btn--sm" type="button" data-action="list-add" data-field="' +
        esc(field.key) + '">' + icon("plus") + " Добавить</button></div>"
      );
    }
    if (field.type === "image") {
      return (
        '<div class="image-field">' +
        '<input class="input" type="text" placeholder="https://… или загрузите файл"' + attrs + ' value="' + esc(value) + '">' +
        '<div class="image-field__preview" data-image-preview="' + esc(field.key) + '">' +
        (value ? '<img src="' + esc(value) + '" alt="">' : "Обложка не выбрана") +
        "</div>" +
        '<div class="image-field__actions">' +
        '<button class="btn btn--ghost btn--sm" type="button" data-action="image-upload" data-field="' + esc(field.key) + '">' +
        icon("upload") + " Загрузить файл</button>" +
        '<button class="btn btn--ghost btn--sm" type="button" data-action="image-clear" data-field="' + esc(field.key) + '">Убрать</button>' +
        "</div></div>"
      );
    }
    var type = field.type === "date" ? "date" : "text";
    return '<input class="input" type="' + type + '"' + attrs + ' value="' + esc(value) + '">';
  }

  function listRowHtml(fieldKey, value) {
    return (
      '<div class="list-editor__row">' +
      '<input class="input" type="text" data-list-input value="' + esc(value || "") + '" aria-label="Элемент списка">' +
      '<button class="list-editor__remove" type="button" data-action="list-remove" aria-label="Удалить пункт">' +
      icon("trash") + "</button></div>"
    );
  }

  function fieldHtml(field) {
    var value = state.editor.item[field.key];
    if (value === undefined) {
      value = field.type === "boolean" ? false : field.type === "list" ? [] : "";
    }
    var wide = ["textarea", "list", "image", "url"].indexOf(field.type) !== -1 || field.key === "title";
    var control = fieldControl(field, value);
    var labelTag = field.type === "list" ? "span" : "label";
    var labelAttrs = labelTag === "label" ? ' for="f-' + esc(field.key) + '"' : "";
    return (
      '<div class="field' + (wide ? " field--wide" : "") + '" data-field="' + esc(field.key) + '">' +
      (field.type !== "boolean"
        ? "<" + labelTag + ' class="field__label"' + labelAttrs + ">" + esc(field.label) +
          (field.required ? " *" : "") + "</" + labelTag + ">"
        : "") +
      control +
      (field.hint ? '<p class="field__hint">' + esc(field.hint) + "</p>" : "") +
      '<p class="field__error" id="err-' + esc(field.key) + '" data-error></p>' +
      "</div>"
    );
  }

  function openItemEditor(groupId, id) {
    var template = templateOf(groupId);
    var source = id ? findItem(groupId, id) : null;
    if (id && !source) return;
    var item = id ? clone(source) : S.createItem(template, state.content);

    state.editor = {
      kind: "item",
      groupId: groupId,
      template: template,
      item: item,
      originalId: id || null,
      mode: id ? "edit" : "new",
      dirty: false
    };

    var templateMeta = S.TEMPLATES[template];
    dom.editorKicker.textContent = templateMeta.label;
    dom.editorTitle.textContent = id ? "Редактирование" : "Новая запись";
    dom.editorStatus.textContent = "";
    dom.fields.innerHTML = '<div class="form-grid">' + templateMeta.fields.map(fieldHtml).join("") + "</div>";
    refreshPreview(true);
    openEditorDialog();
  }

  function openEditorDialog() {
    if (typeof dom.editor.showModal === "function") {
      dom.editor.showModal();
    } else {
      dom.editor.setAttribute("open", "");
    }
    window.setTimeout(function () {
      var first = $("[data-control]", dom.fields);
      if (first) first.focus({ preventScroll: true });
    }, 60);
  }

  function closeEditor() {
    state.editor = null;
    if (dom.editor.open) dom.editor.close();
    dom.fields.innerHTML = "";
    dom.editorPreview.srcdoc = "";
  }

  function attemptCloseEditor() {
    if (!state.editor) return;
    if (!state.editor.dirty) {
      closeEditor();
      return;
    }
    confirmDialog({
      title: "Закрыть без сохранения?",
      text: "Внесённые изменения не попадут в черновик.",
      okLabel: "Закрыть",
      tone: "danger"
    }).then(function (ok) {
      if (ok) closeEditor();
    });
  }

  function readItemForm() {
    var item = clone(state.editor.item);
    var template = S.TEMPLATES[state.editor.template];
    template.fields.forEach(function (field) {
      var control = $('[data-control="' + field.key + '"]', dom.fields);
      if (!control) return;
      if (field.type === "boolean") {
        item[field.key] = control.checked;
      } else if (field.type === "list") {
        var rows = $$("[data-list-input]", $('[data-list-rows="' + field.key + '"]', dom.fields));
        item[field.key] = rows.map(function (row) {
          return row.value.trim();
        });
      } else {
        item[field.key] = control.value.trim();
      }
    });
    return item;
  }

  function clearFieldErrors() {
    $$(".field.has-error", dom.fields).forEach(function (field) {
      field.classList.remove("has-error");
      $$("[data-control]", field).forEach(function (control) {
        control.removeAttribute("aria-invalid");
        control.removeAttribute("aria-describedby");
      });
    });
    $$("[data-error]", dom.fields).forEach(function (node) {
      node.textContent = "";
    });
    dom.editorStatus.textContent = "";
  }

  function showFieldErrors(errors) {
    clearFieldErrors();
    var firstControl = null;
    errors.forEach(function (error) {
      var field = $('[data-field="' + error.field + '"]', dom.fields);
      if (!field) return;
      field.classList.add("has-error");
      var slot = $("[data-error]", field);
      if (slot) slot.textContent = error.message;
      $$("[data-control]", field).forEach(function (control) {
        control.setAttribute("aria-invalid", "true");
        control.setAttribute("aria-describedby", "err-" + error.field);
      });
      if (!firstControl) firstControl = $("[data-control]", field);
    });
    dom.editorStatus.textContent = errors.length
      ? "Исправьте " + errors.length + " " + T.plural(errors.length, ["поле", "поля", "полей"]) + "."
      : "";
    if (firstControl) firstControl.focus({ preventScroll: false });
    else toastErrors(errors);
  }

  function saveItemEditor() {
    var item = readItemForm();
    var errors = S.validateItem(state.editor.template, item, state.content);
    if (errors.length) {
      showFieldErrors(errors);
      return;
    }

    var list = itemsOf(state.editor.groupId);
    if (state.editor.mode === "edit") {
      var index = list.findIndex(function (entry) {
        return entry.id === state.editor.originalId;
      });
      if (index === -1) list.push(item);
      else list[index] = item;
    } else if (state.editor.groupId === "news") {
      /* Свежая новость должна сразу попасть в ленту и в топ-3 на главной. */
      list.unshift(item);
    } else {
      list.push(item);
    }

    closeEditor();
    markChanged();
    renderNav();
    renderScreen();
    toast({
      type: "ok",
      title: "Сохранено в черновик",
      text: "Нажмите «Опубликовать», чтобы обновить сайт.",
      actionLabel: state.server.online ? "Опубликовать" : "",
      onAction: publish
    });
  }

  function refreshPreview(force) {
    if (!state.editor) return;
    window.clearTimeout(state.previewTimer);
    var run = function () {
      if (!state.editor) return;
      var html;
      if (state.editor.kind === "section") {
        var block = readSectionForm();
        html = T.renderCustomSection(Object.assign({}, block, { visible: true }));
      } else {
        var item = readItemForm();
        html = T.renderItem(state.editor.template, item, 0, {
          content: state.content,
          group: groupMeta(state.editor.groupId)
        });
      }
      if (state.editor.template === "faq" || (state.editor.kind === "section" && state.editor.block.type === "faq")) {
        html = html.replace(/<details /g, "<details open ");
      }
      dom.editorPreview.srcdoc = previewDocument(html);
    };
    if (force) run();
    else state.previewTimer = window.setTimeout(run, 140);
  }

  function previewDocument(body) {
    return (
      '<!DOCTYPE html><html lang="ru" class="js"><head><meta charset="utf-8">' +
      '<meta name="viewport" content="width=device-width, initial-scale=1">' +
      '<link rel="stylesheet" href="' + SITE_ROOT + 'assets/css/tokens.css">' +
      '<link rel="stylesheet" href="' + SITE_ROOT + 'assets/css/base.css">' +
      '<link rel="stylesheet" href="' + SITE_ROOT + 'assets/css/components.css">' +
      '<link rel="stylesheet" href="' + SITE_ROOT + 'assets/css/pages.css">' +
      "<style>body{margin:0;padding:16px;background:#fff}.section{padding:0}.container{max-width:none;padding:0}" +
      ".reveal{opacity:1!important;transform:none!important;transition:none!important}" +
      ".card,.news-card,.direction{box-shadow:none}.grid{gap:12px}</style></head><body>" +
      body +
      "</body></html>"
    );
  }

  /* ---------------------------------------------------------- sections UI */
  function openSectionEditor(id) {
    var block;
    if (id) {
      var existing = state.content.customSections.filter(function (section) {
        return section.id === id;
      })[0];
      if (!existing) return;
      block = clone(existing);
    } else {
      block = S.createCustomSection(state.sectionPage);
    }
    if (!block) return;

    if (!S.CUSTOM_TYPES[block.type]) {
      block.type = "cards";
      block.items = [S.createCustomItem("cards")];
    }
    state.sectionPage = block.page;

    state.editor = {
      kind: "section",
      block: block,
      originalId: id || null,
      mode: id ? "edit" : "new",
      dirty: false
    };

    dom.editorKicker.textContent = "Дополнительный раздел";
    dom.editorTitle.textContent = id ? "Редактирование раздела" : "Новый раздел";
    dom.editorStatus.textContent = "";
    renderSectionFields();
    refreshPreview(true);
    openEditorDialog();
  }

  function sectionTypeOptions(selected) {
    return Object.keys(S.CUSTOM_TYPES)
      .map(function (typeId) {
        var type = S.CUSTOM_TYPES[typeId];
        return (
          '<option value="' + typeId + '"' + (typeId === selected ? " selected" : "") + ">" +
          esc(type.label) + "</option>"
        );
      })
      .join("");
  }

  function renderSectionFields() {
    var block = state.editor.block;
    var type = S.CUSTOM_TYPES[block.type];
    dom.fields.innerHTML =
      '<div class="form-grid">' +
      '<div class="field"><label class="field__label" for="section-page">Страница</label>' +
      '<select class="select" id="section-page" data-section-field="page">' +
      S.PAGES.map(function (page) {
        return '<option value="' + page.id + '"' + (page.id === block.page ? " selected" : "") + ">" +
          esc(page.label) + "</option>";
      }).join("") +
      "</select></div>" +
      '<div class="field"><label class="field__label" for="section-type">Тип раздела</label>' +
      '<select class="select" id="section-type" data-section-type>' + sectionTypeOptions(block.type) + "</select></div>" +
      (type.supportsTheme
        ? '<div class="field"><label class="field__label" for="section-theme">Фон</label>' +
          '<select class="select" id="section-theme" data-section-field="theme">' +
          S.THEMES.map(function (theme) {
            return '<option value="' + theme.value + '"' + (theme.value === block.theme ? " selected" : "") + ">" +
              esc(theme.label) + "</option>";
          }).join("") +
          "</select></div>"
        : "") +
      '<div class="field field--wide"><label class="field__label" for="section-title">Заголовок</label>' +
      '<input class="input" id="section-title" type="text" data-section-field="title" value="' +
      esc(block.title) + '"></div>' +
      '<div class="field field--wide"><label class="field__label" for="section-lead">Подзаголовок</label>' +
      '<textarea class="textarea" id="section-lead" data-section-field="lead" rows="2">' +
      esc(block.lead) + "</textarea></div>" +
      "</div>" +
      '<div class="panel"><div class="panel__head"><span class="panel__title">' +
      esc(type.itemLabel) + " · элементы</span>" +
      '<button class="btn btn--ghost btn--sm" type="button" data-action="section-item-add">' +
      icon("plus") + " Добавить</button></div>" +
      '<div class="section-items" data-section-items>' +
      (block.items || []).map(sectionItemHtml).join("") +
      "</div></div>" +
      '<p class="panel__note">' + esc(type.description) + "</p>";
  }

  function sectionItemHtml(item, index) {
    var type = S.CUSTOM_TYPES[state.editor.block.type];
    var remove =
      '<button class="icon-btn icon-btn--danger" type="button" data-action="section-item-remove" aria-label="Удалить элемент">' +
      icon("trash") + "</button>";

    if (type.itemsKind === "cards") {
      return (
        '<div class="section-item" data-section-item>' +
        '<div class="panel__head"><span class="badge">Карточка ' + (index + 1) + "</span>" + remove + "</div>" +
        '<div class="form-grid">' +
        '<div class="field field--wide"><label class="field__label">Заголовок</label>' +
        '<input class="input" type="text" data-item-field="title" value="' + esc(item.title) + '"></div>' +
        '<div class="field field--wide"><label class="field__label">Текст</label>' +
        '<textarea class="textarea" data-item-field="text" rows="2">' + esc(item.text) + "</textarea></div>" +
        '<div class="field"><label class="field__label">Иконка</label>' +
        '<select class="select" data-item-field="icon"><option value="">Без иконки</option>' +
        S.ICONS.map(function (iconOption) {
          return '<option value="' + iconOption.id + '"' + (iconOption.id === item.icon ? " selected" : "") + ">" +
            esc(iconOption.label) + "</option>";
        }).join("") + "</select></div>" +
        '<div class="field"><label class="field__label">Текст ссылки</label>' +
        '<input class="input" type="text" data-item-field="linkLabel" value="' + esc(item.linkLabel || "") + '"></div>' +
        '<div class="field field--wide"><label class="field__label">Адрес ссылки</label>' +
        '<input class="input" type="url" data-item-field="linkHref" value="' + esc(item.linkHref || "") + '"></div>' +
        "</div></div>"
      );
    }

    if (type.itemsKind === "faq") {
      return (
        '<div class="section-item" data-section-item>' +
        '<div class="panel__head"><span class="badge">Вопрос ' + (index + 1) + "</span>" + remove + "</div>" +
        '<div class="field field--wide"><label class="field__label">Вопрос</label>' +
        '<input class="input" type="text" data-item-field="question" value="' + esc(item.question) + '"></div>' +
        '<div class="field field--wide"><label class="field__label">Ответ</label>' +
        '<textarea class="textarea" data-item-field="answer" rows="3">' + esc(item.answer || "") + "</textarea></div>" +
        "</div>"
      );
    }

    if (type.itemsKind === "stats") {
      return (
        '<div class="section-item" data-section-item>' +
        '<div class="panel__head"><span class="badge">Показатель ' + (index + 1) + "</span>" + remove + "</div>" +
        '<div class="form-grid">' +
        '<div class="field"><label class="field__label">Значение</label>' +
        '<input class="input" type="text" data-item-field="value" value="' + esc(item.value) + '"></div>' +
        '<div class="field"><label class="field__label">Подпись</label>' +
        '<input class="input" type="text" data-item-field="label" value="' + esc(item.label) + '"></div>' +
        "</div></div>"
      );
    }

    return (
      '<div class="section-item section-item--line" data-section-item>' +
      '<input class="input" type="text" data-item-field="text" value="' + esc(item.text) + '" aria-label="Текст">' +
      remove +
      "</div>"
    );
  }

  function readSectionForm() {
    var block = clone(state.editor.block);
    var page = $("[data-section-field='page']", dom.fields);
    var title = $("[data-section-field='title']", dom.fields);
    var lead = $("[data-section-field='lead']", dom.fields);
    var theme = $("[data-section-field='theme']", dom.fields);

    if (page) block.page = page.value;
    if (title) block.title = title.value.trim();
    if (lead) block.lead = lead.value.trim();
    if (theme) block.theme = theme.value;
    else block.theme = "light";

    var type = S.CUSTOM_TYPES[block.type];
    var items = [];
    $$("[data-section-item]", dom.fields).forEach(function (row) {
      var entry = { id: S.uid("item") };
      $$("[data-item-field]", row).forEach(function (control) {
        entry[control.getAttribute("data-item-field")] = control.value.trim();
      });
      if (type.itemsKind === "cards") {
        entry.icon = entry.icon || "";
        entry.linkLabel = entry.linkLabel || "";
        entry.linkHref = entry.linkHref || "";
      }
      items.push(entry);
    });
    block.items = items;
    return block;
  }

  function sectionErrors(block) {
    var errors = [];
    if (!block.title) errors.push({ field: "title", message: "Укажите заголовок раздела." });
    if (!block.items.length) errors.push({ field: "items", message: "Добавьте хотя бы один элемент." });

    var type = S.CUSTOM_TYPES[block.type];
    block.items.forEach(function (item, index) {
      if (type.itemsKind === "cards" && !item.title) {
        errors.push({ field: "items", message: "Карточка " + (index + 1) + ": нет заголовка." });
      }
      if (type.itemsKind === "faq" && !item.question) {
        errors.push({ field: "items", message: "Вопрос " + (index + 1) + ": пустой текст." });
      }
      if (type.itemsKind === "stats" && !item.value) {
        errors.push({ field: "items", message: "Показатель " + (index + 1) + ": нет значения." });
      }
      if ((type.itemsKind === "lines" || type.itemsKind === "paragraphs") && !item.text) {
        errors.push({ field: "items", message: "Элемент " + (index + 1) + ": пустой текст." });
      }
      if (item.linkHref && !S.isSafeUrl(item.linkHref)) {
        errors.push({ field: "items", message: "Элемент " + (index + 1) + ": некорректная ссылка." });
      }
    });

    return errors;
  }

  function saveSectionEditor() {
    var block = readSectionForm();
    var errors = sectionErrors(block);

    if (!errors.length) {
      var temp = clone(state.content);
      var index = temp.customSections.findIndex(function (section) {
        return section.id === block.id;
      });
      if (index === -1) temp.customSections.push(block);
      else temp.customSections[index] = block;
      var report = S.validateContent(temp);
      report.errors
        .filter(function (error) {
          return error.path.indexOf("customSections") === 0;
        })
        .forEach(function (error) {
          errors.push({ field: "items", message: error.message });
        });
    }

    if (errors.length) {
      dom.editorStatus.textContent = errors.map(function (error) {
        return error.message;
      }).join(" ");
      return;
    }

    var list = state.content.customSections;
    var existing = list.findIndex(function (section) {
      return section.id === state.editor.originalId;
    });
    if (existing === -1) list.push(block);
    else list[existing] = block;
    state.sectionPage = block.page;

    closeEditor();
    markChanged();
    renderNav();
    renderScreen();
    toast({
      type: "ok",
      title: "Раздел сохранён в черновик",
      text: "Опубликуйте изменения, чтобы раздел появился на странице."
    });
  }

  /* ------------------------------------------------------------- actions */
  function addItem(groupId) {
    openItemEditor(groupId, null);
  }

  function editItem(groupId, id) {
    openItemEditor(groupId, id);
  }

  function duplicateItem(groupId, id) {
    var item = findItem(groupId, id);
    if (!item) return;
    var copy = clone(item);
    copy.id = S.uid(templateOf(groupId));
    if (copy.title) copy.title = truncate(copy.title, 160) + " (копия)";
    if (copy.question) copy.question = truncate(copy.question, 160) + " (копия)";
    if (copy.visible !== false) copy.visible = false;
    var list = itemsOf(groupId);
    list.splice(list.indexOf(item) + 1, 0, copy);
    markChanged();
    renderScreen();
    toast({ type: "ok", title: "Скопировано", text: "Копия скрыта с сайта — включите её, когда будете готовы." });
  }

  function deleteItem(groupId, id) {
    var list = itemsOf(groupId);
    var index = list.findIndex(function (item) {
      return item.id === id;
    });
    if (index === -1) return;
    var removed = list.splice(index, 1)[0];
    markChanged();
    renderScreen();
    toast({
      type: "ok",
      title: "Удалено",
      text: truncate(S.itemTitle(templateOf(groupId), removed), 80),
      actionLabel: "Отменить",
      duration: 7000,
      onAction: function () {
        list.splice(index, 0, removed);
        markChanged();
        renderScreen();
        toast({ type: "ok", title: "Восстановлено" });
      }
    });
  }

  function moveItem(groupId, id, direction) {
    var list = itemsOf(groupId);
    var index = list.findIndex(function (item) {
      return item.id === id;
    });
    if (index === -1) return;
    var next = index + direction;
    if (next < 0 || next >= list.length) return;
    list.splice(next, 0, list.splice(index, 1)[0]);
    markChanged();
    renderScreen();
  }

  function toggleItem(groupId, id) {
    var item = findItem(groupId, id);
    if (!item) return;
    item.visible = item.visible === false;
    markChanged();
    renderScreen();
    toast({
      type: "ok",
      title: item.visible === false ? "Скрыто с сайта" : "Показано на сайте",
      text: truncate(S.itemTitle(templateOf(groupId), item), 80)
    });
  }

  function moveSection(id, direction) {
    var list = state.content.customSections;
    var block = list.filter(function (section) {
      return section.id === id;
    })[0];
    if (!block) return;
    var siblings = list.filter(function (section) {
      return section.page === block.page;
    });
    var position = siblings.indexOf(block);
    var neighbour = siblings[position + direction];
    if (!neighbour) return;

    var from = list.indexOf(block);
    var to = list.indexOf(neighbour);
    list.splice(to, 0, list.splice(from, 1)[0]);
    markChanged();
    renderScreen();
  }

  function toggleSection(id) {
    var block = state.content.customSections.filter(function (section) {
      return section.id === id;
    })[0];
    if (!block) return;
    block.visible = block.visible === false;
    markChanged();
    renderScreen();
    toast({ type: "ok", title: block.visible === false ? "Раздел скрыт" : "Раздел показан" });
  }

  function deleteSection(id) {
    var list = state.content.customSections;
    var index = list.findIndex(function (section) {
      return section.id === id;
    });
    if (index === -1) return;
    var removed = list.splice(index, 1)[0];
    markChanged();
    renderScreen();
    toast({
      type: "ok",
      title: "Раздел удалён",
      text: truncate(removed.title, 60),
      actionLabel: "Отменить",
      duration: 7000,
      onAction: function () {
        list.splice(index, 0, removed);
        markChanged();
        renderScreen();
        toast({ type: "ok", title: "Восстановлено" });
      }
    });
  }

  /* ------------------------------------------------------------- publish */
  function publish() {
    if (!state.content || state.busy) return;
    var report = S.validateContent(state.content);
    if (!report.ok) {
      toastErrors(report.errors);
      setScreen("overview");
      return;
    }

    state.busy = true;
    dom.publish.disabled = true;
    state.content.updatedAt = new Date().toISOString();

    var finish = function () {
      state.busy = false;
      updatePublishState();
    };

    if (!state.server.online) {
      downloadContent();
      state.baselineJson = JSON.stringify(state.content);
      clearDraft();
      updateDirty(false);
      renderScreen();
      finish();
      toast({
        type: "warn",
        title: "Файл скачан",
        text: "Сервер не запущен, поэтому content.json сохранён в загрузки. Замените им assets/data/content.json.",
        duration: 9000
      });
      return;
    }

    apiJson(API_BASE + "/content", {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(state.content)
    })
      .then(function (result) {
        state.baselineJson = JSON.stringify(state.content);
        clearDraft();
        updateDirty(false);
        renderScreen();
        toast({
          type: "ok",
          title: "Опубликовано",
          text: result.backup
            ? "Резервная копия: " + result.backup + ". Обновите страницу сайта, чтобы увидеть изменения."
            : "Обновите страницу сайта, чтобы увидеть изменения."
        });
      })
      .catch(function (error) {
        toast({
          type: "error",
          title: "Не удалось сохранить на сервер",
          text: error.message + ". Изменения остались в черновике — попробуйте ещё раз.",
          duration: 8000
        });
      })
      .then(finish);
  }

  /* ---------------------------------------------------------- settings */
  function downloadContent() {
    var date = new Date();
    var name =
      "content-" +
      date.getFullYear() + "-" +
      String(date.getMonth() + 1).padStart(2, "0") + "-" +
      String(date.getDate()).padStart(2, "0") +
      ".json";
    var blob = new Blob([JSON.stringify(state.content, null, 2) + "\n"], {
      type: "application/json"
    });
    var url = URL.createObjectURL(blob);
    var link = document.createElement("a");
    link.href = url;
    link.download = name;
    document.body.appendChild(link);
    link.click();
    link.remove();
    window.setTimeout(function () {
      URL.revokeObjectURL(url);
    }, 2000);
  }

  function importContent(file) {
    var reader = new FileReader();
    reader.onload = function () {
      var content;
      try {
        content = normalizeContent(JSON.parse(String(reader.result)));
      } catch (error) {
        toast({ type: "error", title: "Это не JSON", text: "Файл не удалось прочитать." });
        return;
      }

      var report = S.validateContent(content);
      if (!report.ok) {
        toastErrors(report.errors);
        return;
      }

      confirmDialog({
        title: "Заменить весь контент?",
        text: "Текущие новости, карточки и разделы будут заменены содержимым файла. Это действие можно отменить только повторным импортом.",
        okLabel: "Импортировать",
        tone: "danger"
      }).then(function (ok) {
        if (!ok) return;
        state.content = content;
        markChanged();
        renderNav();
        renderScreen();
        toast({ type: "ok", title: "Контент импортирован", text: "Опубликуйте изменения, чтобы обновить сайт." });
      });
    };
    reader.onerror = function () {
      toast({ type: "error", title: "Не удалось прочитать файл" });
    };
    reader.readAsText(file, "utf-8");
  }

  function loadBackups() {
    var host = $("[data-backups]", dom.screen);
    if (!host) return;

    if (!state.server.online) {
      host.innerHTML = '<p class="panel__note">Резервные копии доступны при запущенном локальном сервере.</p>';
      return;
    }

    host.innerHTML = '<p class="panel__note">Загрузка…</p>';
    apiJson(API_BASE + "/backups")
      .then(function (result) {
        var backups = result.backups || [];
        if (!backups.length) {
          host.innerHTML = '<p class="panel__note">Пока нет ни одной копии — она появится после первой публикации.</p>';
          return;
        }
        host.innerHTML =
          '<div class="list">' +
          backups
            .map(function (backup) {
              return (
                '<div class="row"><div class="row__thumb">' + icon("folder") + "</div>" +
                '<div class="row__main"><div class="row__title"><span class="row__title-text">' +
                esc(backup.name) + "</span></div>" +
                '<div class="row__meta">' + esc(formatDateTime(backup.mtime)) +
                '<span aria-hidden="true">·</span>' + Math.round(backup.size / 1024) + " КБ</div></div>" +
                '<div class="row__actions"><button class="btn btn--ghost btn--sm" type="button" data-action="restore-backup" data-name="' +
                esc(backup.name) + '">Восстановить</button></div></div>'
              );
            })
            .join("") +
          "</div>";
      })
      .catch(function (error) {
        host.innerHTML = '<p class="panel__note">Не удалось получить список: ' + esc(error.message) + "</p>";
      });
  }

  function restoreBackup(name) {
    confirmDialog({
      title: "Восстановить копию?",
      text: "Текущий content.json будет сохранён в резервные копии, затем заменится файлом " + name + ".",
      okLabel: "Восстановить",
      tone: "danger"
    }).then(function (ok) {
      if (!ok) return;
      apiJson(API_BASE + "/restore", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name: name })
      })
        .then(function (result) {
          if (!result.content) throw new Error("Сервер не вернул контент");
          state.content = normalizeContent(result.content);
          state.baselineJson = JSON.stringify(state.content);
          clearDraft();
          updateDirty(false);
          renderNav();
          renderScreen();
          toast({ type: "ok", title: "Копия восстановлена", text: "Страницы сайта обновятся после перезагрузки." });
        })
        .catch(function (error) {
          toast({ type: "error", title: "Не удалось восстановить", text: error.message });
        });
    });
  }

  function changePassword(form) {
    var current = form.elements.current.value;
    var next = form.elements.next.value;
    var repeat = form.elements.repeat.value;
    var status = $("[data-password-status]", form);

    var fail = function (message) {
      status.textContent = message;
    };

    if (next.length < 4) return fail("Новый пароль должен быть не короче 4 символов.");
    if (next !== repeat) return fail("Пароли не совпадают.");

    verifyPassword(current)
      .then(function (ok) {
        if (!ok) throw new Error("Текущий пароль неверен.");
        return sha256(next);
      })
      .then(function (hash) {
        try {
          localStorage.setItem(AUTH_KEY, JSON.stringify({ hash: hash, changedAt: new Date().toISOString() }));
        } catch (error) {
          throw new Error("Не удалось сохранить пароль в localStorage.");
        }
        form.reset();
        status.textContent = "Пароль обновлён.";
        toast({ type: "ok", title: "Пароль изменён" });
      })
      .catch(function (error) {
        fail(error.message);
      });
  }

  /* ------------------------------------------------------------ mobile nav */
  function openMobileNav() {
    dom.app.classList.add("nav-open");
    dom.menuToggle.setAttribute("aria-expanded", "true");
    if (dom.scrim) dom.scrim.hidden = false;
  }

  function closeMobileNav() {
    dom.app.classList.remove("nav-open");
    if (dom.menuToggle) dom.menuToggle.setAttribute("aria-expanded", "false");
    if (dom.scrim) dom.scrim.hidden = true;
  }

  /* ------------------------------------------------------------- handlers */
  function handleAction(action, target) {
    var groupId = target.getAttribute("data-group");
    var id = target.getAttribute("data-id");

    switch (action) {
      case "add-item":
        addItem(groupId);
        break;
      case "edit-item":
        editItem(groupId, id);
        break;
      case "duplicate-item":
        duplicateItem(groupId, id);
        break;
      case "delete-item":
        deleteItem(groupId, id);
        break;
      case "move-item":
        moveItem(groupId, id, Number(target.getAttribute("data-dir")));
        break;
      case "toggle-item":
        toggleItem(groupId, id);
        break;
      case "add-section":
        openSectionEditor(null);
        break;
      case "edit-section":
        openSectionEditor(id);
        break;
      case "delete-section":
        deleteSection(id);
        break;
      case "move-section":
        moveSection(id, Number(target.getAttribute("data-dir")));
        break;
      case "toggle-section":
        toggleSection(id);
        break;
      case "delete-category":
        deleteCategory(id);
        break;
      case "publish":
        publish();
        break;
      case "download":
        downloadContent();
        break;
      case "import":
        dom.importInput.value = "";
        dom.importInput.click();
        break;
      case "reload":
        reloadContent();
        break;
      case "validate":
        runValidation();
        break;
      case "reset-draft":
        resetDraft();
        break;
      case "reset-password":
        resetPassword();
        break;
      case "refresh-server":
        detectServer().then(function () {
          renderScreen();
          toast({
            type: state.server.online ? "ok" : "warn",
            title: state.server.online ? "Сервер отвечает" : "Сервер не найден",
            text: state.server.online
              ? "Публикация сможет сохранять файл."
              : "Запустите npm start в папке проекта."
          });
        });
        break;
      case "refresh-backups":
        loadBackups();
        break;
      case "restore-backup":
        restoreBackup(target.getAttribute("data-name"));
        break;
      case "retry-load":
        startApp(true);
        break;
    }
  }

  function deleteCategory(id) {
    if (state.content.newsCategories.length <= 1) {
      toast({
        type: "error",
        title: "Нельзя удалить последнюю категорию",
        text: "У новостей должна быть хотя бы одна категория."
      });
      return;
    }
    var used = state.content.news.some(function (item) {
      return item.category === id;
    });
    if (used) {
      toast({
        type: "error",
        title: "Категория используется",
        text: "Сначала перенесите новости в другую категорию."
      });
      return;
    }
    state.content.newsCategories = state.content.newsCategories.filter(function (category) {
      return category.id !== id;
    });
    markChanged();
    renderScreen();
    toast({ type: "ok", title: "Категория удалена" });
  }

  function runValidation() {
    var report = S.validateContent(state.content);
    if (report.ok && !report.warnings.length) {
      toast({ type: "ok", title: "Контент в порядке", text: "Ошибок и предупреждений нет." });
    } else if (report.ok) {
      toast({
        type: "warn",
        title: "Есть предупреждения",
        text: report.warnings[0].message
      });
    } else {
      toastErrors(report.errors);
    }
    if (state.screen === "overview") renderScreen();
  }

  function resetDraft() {
    confirmDialog({
      title: "Удалить черновик?",
      text: "Неопубликованные изменения будут потеряны. Опубликованный контент останется.",
      okLabel: "Удалить",
      tone: "danger"
    }).then(function (ok) {
      if (!ok) return;
      clearDraft();
      state.content = JSON.parse(state.baselineJson);
      updateDirty(false);
      renderNav();
      renderScreen();
      toast({ type: "ok", title: "Черновик удалён" });
    });
  }

  function resetPassword() {
    confirmDialog({
      title: "Сбросить пароль?",
      text: "Пароль вернётся к стандартному «admin». Используйте, если забыли свой.",
      okLabel: "Сбросить",
      tone: "danger"
    }).then(function (ok) {
      if (!ok) return;
      try {
        localStorage.removeItem(AUTH_KEY);
      } catch (error) {
        /* ignore */
      }
      toast({ type: "ok", title: "Пароль сброшен", text: "Теперь действует «admin»." });
    });
  }

  function reloadContent() {
    confirmDialog({
      title: "Перечитать контент с диска?",
      text: "Неопубликованные изменения будут потеряны.",
      okLabel: "Перечитать",
      tone: "danger"
    }).then(function (ok) {
      if (!ok) return;
      clearDraft();
      loadContent()
        .then(function () {
          renderNav();
          renderScreen();
          toast({ type: "ok", title: "Контент перечитан" });
        })
        .catch(function (error) {
          toast({ type: "error", title: "Не удалось прочитать контент", text: error.message });
        });
    });
  }

  function bindEvents() {
    dom.loginForm.addEventListener("submit", function (event) {
      event.preventDefault();
      var password = dom.loginForm.elements.password.value;
      loginError("");
      var button = $("button[type='submit']", dom.loginForm);
      button.disabled = true;
      verifyPassword(password)
        .then(function (ok) {
          if (!ok) {
            loginError("Неверный пароль. Попробуйте ещё раз.");
            window.setTimeout(function () {
              button.disabled = false;
            }, 400);
            return;
          }
          setSession(true);
          showApp();
          startApp(false);
        })
        .catch(function (error) {
          loginError(error.message);
          button.disabled = false;
        });
    });

    dom.logout.addEventListener("click", function () {
      setSession(false);
      showAuth();
    });

    dom.publish.addEventListener("click", publish);

    dom.nav.addEventListener("click", function (event) {
      var button = event.target.closest("[data-screen]");
      if (button) setScreen(button.getAttribute("data-screen"));
    });

    dom.screen.addEventListener("click", function (event) {
      var go = event.target.closest("[data-screen-go]");
      if (go) {
        setScreen(go.getAttribute("data-screen-go"));
        return;
      }
      var tab = event.target.closest("[data-tab]");
      if (tab) {
        state.tabs[state.screen] = tab.getAttribute("data-tab");
        state.query = "";
        renderScreen();
        return;
      }
      var action = event.target.closest("[data-action]");
      if (action) {
        if (action.disabled) return;
        handleAction(action.getAttribute("data-action"), action);
      }
    });

    dom.screen.addEventListener("input", function (event) {
      var search = event.target.closest("[data-search]");
      if (search) {
        state.query = search.value;
        refreshList(search.getAttribute("data-search"));
        return;
      }
    });

    dom.screen.addEventListener("change", function (event) {
      var label = event.target.closest("[data-category-label]");
      if (label) {
        var category = state.content.newsCategories.filter(function (entry) {
          return entry.id === label.getAttribute("data-category-label");
        })[0];
        if (category) {
          var value = label.value.trim();
          if (!value) {
            label.value = category.label;
            return;
          }
          category.label = value;
          markChanged();
          renderScreen();
          toast({ type: "ok", title: "Категория переименована" });
        }
      }
    });

    dom.screen.addEventListener("submit", function (event) {
      var form = event.target;
      if (form.matches("[data-form='category']")) {
        event.preventDefault();
        var label = form.elements.label.value.trim();
        if (!label) return;
        state.content.newsCategories.push({
          id: "cat-" + Date.now().toString(36),
          label: label
        });
        markChanged();
        renderScreen();
        toast({ type: "ok", title: "Категория добавлена" });
      } else if (form.matches("[data-form='password']")) {
        event.preventDefault();
        changePassword(form);
      }
    });

    dom.editorForm.addEventListener("submit", function (event) {
      event.preventDefault();
      if (!state.editor) return;
      if (state.editor.kind === "section") saveSectionEditor();
      else saveItemEditor();
    });

    dom.editorForm.addEventListener("input", function (event) {
      if (!state.editor) return;
      state.editor.dirty = true;
      dom.editorStatus.textContent = "";
      var field = event.target.closest("[data-field]");
      if (field) {
        field.classList.remove("has-error");
        var slot = $("[data-error]", field);
        if (slot) slot.textContent = "";
      }
      refreshPreview();
    });

    dom.editorForm.addEventListener("change", function (event) {
      if (!state.editor) return;
      state.editor.dirty = true;

      if (event.target.matches("[data-section-type]")) {
        var nextType = event.target.value;
        state.editor.block.type = nextType;
        state.editor.block.items = [S.createCustomItem(nextType)];
        renderSectionFields();
        refreshPreview(true);
        return;
      }

      if (event.target.matches("[data-section-field='theme']") || event.target.matches("[data-section-field='page']")) {
        state.editor.block = readSectionForm();
      }

      refreshPreview();
    });

    dom.editorForm.addEventListener("click", function (event) {
      var action = event.target.closest("[data-action]");
      if (!action || !state.editor) return;

      if (action.getAttribute("data-action") === "list-add") {
        var key = action.getAttribute("data-field");
        var rows = $('[data-list-rows="' + key + '"]', dom.fields);
        if (rows) {
          rows.insertAdjacentHTML("beforeend", listRowHtml(key, ""));
          var last = rows.lastElementChild;
          if (last) $("input", last).focus();
        }
      } else if (action.getAttribute("data-action") === "list-remove") {
        var row = action.closest(".list-editor__row");
        if (row) row.remove();
      } else if (action.getAttribute("data-action") === "image-upload") {
        pickImage(action.getAttribute("data-field"));
      } else if (action.getAttribute("data-action") === "image-clear") {
        clearImage(action.getAttribute("data-field"));
      } else if (action.getAttribute("data-action") === "section-item-add") {
        var typeId = state.editor.block.type;
        state.editor.block = readSectionForm();
        state.editor.block.items.push(S.createCustomItem(typeId));
        renderSectionFields();
        refreshPreview(true);
      } else if (action.getAttribute("data-action") === "section-item-remove") {
        var itemRow = action.closest("[data-section-item]");
        if (itemRow) itemRow.remove();
        state.editor.block = readSectionForm();
        refreshPreview();
      }
    });

    $("[data-editor-close]", dom.editor).addEventListener("click", attemptCloseEditor);
    $("[data-editor-cancel]", dom.editor).addEventListener("click", attemptCloseEditor);

    dom.editor.addEventListener("cancel", function (event) {
      event.preventDefault();
      attemptCloseEditor();
    });

    dom.importInput.addEventListener("change", function () {
      if (dom.importInput.files && dom.importInput.files[0]) {
        importContent(dom.importInput.files[0]);
      }
    });

    dom.menuToggle.addEventListener("click", function () {
      if (dom.app.classList.contains("nav-open")) closeMobileNav();
      else openMobileNav();
    });

    if (dom.scrim) {
      dom.scrim.addEventListener("click", closeMobileNav);
    }

    document.addEventListener("keydown", function (event) {
      if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === "s") {
        event.preventDefault();
        if (!dom.app.hidden) publish();
      }
      if (event.key === "Escape" && dom.app.classList.contains("nav-open")) {
        closeMobileNav();
      }
    });
  }

  function pickImage(fieldKey) {
    var input = document.createElement("input");
    input.type = "file";
    input.accept = "image/png,image/jpeg,image/webp,image/gif,image/svg+xml";
    input.style.display = "none";
    document.body.appendChild(input);
    input.addEventListener("change", function () {
      var file = input.files && input.files[0];
      if (!file) {
        input.remove();
        return;
      }
      imageToDataUrl(file)
        .then(function (dataUrl) {
          var control = $('[data-control="' + fieldKey + '"]', dom.fields);
          if (control) {
            control.value = dataUrl;
            var preview = $('[data-image-preview="' + fieldKey + '"]', dom.fields);
            if (preview) preview.innerHTML = '<img src="' + esc(dataUrl) + '" alt="">';
            state.editor.dirty = true;
            refreshPreview();
          }
          if (dataUrl.length > 500000) {
            toast({
              type: "warn",
              title: "Тяжёлая обложка",
              text: "Файл больше ~370 КБ. Для локального сервера это нормально, для публикации лучше ссылка на картинку."
            });
          }
        })
        .catch(function (error) {
          toast({ type: "error", title: "Не удалось загрузить картинку", text: error.message });
        })
        .then(function () {
          input.remove();
        });
    });
    input.click();
  }

  function clearImage(fieldKey) {
    var control = $('[data-control="' + fieldKey + '"]', dom.fields);
    if (control) control.value = "";
    var preview = $('[data-image-preview="' + fieldKey + '"]', dom.fields);
    if (preview) preview.textContent = "Обложка не выбрана";
    state.editor.dirty = true;
    refreshPreview();
  }

  function imageToDataUrl(file) {
    return new Promise(function (resolve, reject) {
      if (file.size > 12 * 1024 * 1024) {
        reject(new Error("Файл больше 12 МБ."));
        return;
      }
      var reader = new FileReader();
      reader.onerror = function () {
        reject(new Error("Ошибка чтения файла."));
      };
      reader.onload = function () {
        var dataUrl = String(reader.result);
        if (file.type === "image/svg+xml" || file.size < 120 * 1024) {
          resolve(dataUrl);
          return;
        }
        var image = new Image();
        image.onerror = function () {
          reject(new Error("Браузер не смог прочитать изображение."));
        };
        image.onload = function () {
          var max = 1280;
          var ratio = Math.min(1, max / Math.max(image.width, image.height));
          var canvas = document.createElement("canvas");
          canvas.width = Math.round(image.width * ratio);
          canvas.height = Math.round(image.height * ratio);
          var context = canvas.getContext("2d");
          context.drawImage(image, 0, 0, canvas.width, canvas.height);
          resolve(canvas.toDataURL("image/jpeg", 0.82));
        };
        image.src = dataUrl;
      };
      reader.readAsDataURL(file);
    });
  }

  /* ---------------------------------------------------------------- boot */
  function cacheDom() {
    dom.auth = $("[data-auth]");
    dom.loginForm = $("[data-login-form]");
    dom.loginError = $("[data-login-error]");
    dom.authHint = $("[data-auth-hint]");
    dom.app = $("[data-app]");
    dom.nav = $("[data-nav]");
    dom.screen = $("[data-screen]");
    dom.screenTitle = $("[data-screen-title]");
    dom.screenSubtitle = $("[data-screen-subtitle]");
    dom.dirty = $("[data-dirty]");
    dom.publish = $("[data-publish]");
    dom.logout = $("[data-logout]");
    dom.menuToggle = $("[data-menu-toggle]");
    dom.serverPill = $("[data-server-pill]");
    dom.serverText = $("[data-server-text]");
    dom.editor = $("[data-editor]");
    dom.editorForm = $("[data-editor-form]");
    dom.editorKicker = $("[data-editor-kicker]");
    dom.editorTitle = $("[data-editor-title]");
    dom.fields = $("[data-editor-fields]");
    dom.editorPreview = $("[data-editor-preview]");
    dom.editorStatus = $("[data-editor-status]");
    dom.confirmDialog = $("[data-confirm]");
    dom.confirmTitle = $("[data-confirm-title]");
    dom.confirmText = $("[data-confirm-text]");
    dom.confirmOk = $("[data-confirm-ok]");
    dom.toasts = $("[data-toasts]");
    dom.importInput = $("[data-import-input]");
    dom.scrim = $(".scrim");

    if (!dom.scrim) {
      dom.scrim = document.createElement("div");
      dom.scrim.className = "scrim";
      dom.scrim.hidden = true;
      document.body.appendChild(dom.scrim);
    }
  }

  function startApp(retry) {
    state.content = null;
    state.screen = "overview";
    state.query = "";
    dom.screen.innerHTML = '<div class="loader"><span class="spinner" aria-hidden="true"></span><p>Загружаю контент…</p></div>';

    detectServer()
      .then(loadContent)
      .then(function () {
        renderNav();
        renderScreen();
        maybeRestoreDraft();
      })
      .catch(function (error) {
        dom.screenTitle.textContent = "Нет доступа к контенту";
        dom.screenSubtitle.textContent = "Проверьте локальный сервер";
        dom.screen.innerHTML =
          '<div class="empty"><h3>Не удалось загрузить content.json</h3>' +
          "<p>Запустите локальный сервер из папки проекта: <code>npm start</code>, затем откройте " +
          "<code>http://localhost:8080/admin/</code>.</p>" +
          '<p class="panel__note">' + esc(error.message) + "</p>" +
          '<button class="btn btn--brand" type="button" data-action="retry-load">Повторить</button></div>';
      });
  }

  function maybeRestoreDraft() {
    var draft = readDraft();
    if (!draft) return;
    if (JSON.stringify(draft.content) === state.baselineJson) {
      clearDraft();
      return;
    }
    confirmDialog({
      title: "Восстановить черновик?",
      text: "Найдены неопубликованные изменения от " + formatDateTime(draft.savedAt) + ".",
      okLabel: "Восстановить",
      tone: "brand"
    }).then(function (ok) {
      if (!ok) {
        clearDraft();
        updateDirty(false);
        return;
      }
      state.content = normalizeContent(draft.content);
      updateDirty();
      renderNav();
      renderScreen();
      toast({ type: "ok", title: "Черновик восстановлен", text: "Не забудьте опубликовать изменения." });
    });
  }

  function init() {
    cacheDom();
    bindEvents();
    updateServerPill();

    if (sessionActive()) {
      showApp();
      startApp(false);
    } else {
      showAuth();
    }
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", init);
  } else {
    init();
  }
})();
