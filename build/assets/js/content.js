/* ============================================================================
   InfoteCS Academy — content renderer
   Hydrates the static pages from assets/data/content.json.
   If the JSON cannot be loaded, the hand-written markup stays in place —
   the site remains readable without JavaScript and without the file.
   ========================================================================== */
(function () {
  "use strict";

  var templates = window.CMS_TEMPLATES;
  if (!templates) return;

  var DATA_URL = "assets/data/content.json";

  function currentPage() {
    var file = window.location.pathname.split("/").pop();
    return !file || file === "" ? "index.html" : file;
  }

  function pageOf(group) {
    return Array.isArray(group.pages) ? group.pages : [];
  }

  function readLimit(node) {
    var limit = parseInt(node.getAttribute("data-cms-limit"), 10);
    return limit > 0 ? limit : 0;
  }

  function log(message, detail) {
    if (window.console && console.info) console.info("[CMS] " + message, detail || "");
  }

  function renderGroups(content, page) {
    var nodes = document.querySelectorAll("[data-cms-group]");
    var rendered = [];

    Array.prototype.forEach.call(nodes, function (node) {
      var id = node.getAttribute("data-cms-group");
      var group =
        id === "news"
          ? {
              id: "news",
              template: "news",
              pages: ["index.html", "news.html"],
              items: content.news
            }
          : content.groups
            ? content.groups[id]
            : null;

      if (!group) {
        log("группа «" + id + "» не найдена в content.json — оставляю статичную разметку");
        return;
      }

      var html = templates.renderGroup(group, content, { limit: readLimit(node) });
      if (!html) {
        /* Данные есть, но всё скрыто или список пуст — убираем устаревшую статику. */
        node.innerHTML = "";
        rendered.push(id);
        return;
      }

      node.innerHTML = html;
      rendered.push(id);

      var pages = pageOf(group);
      if (pages.length && pages.indexOf(page) === -1) {
        log("группа «" + id + "» по данным привязана к " + pages.join(", ") + ", но выводится на " + page);
      }
    });

    return rendered;
  }

  function renderNewsFilters(content) {
    var bar = document.querySelector("[data-cms-news-filters]") || document.querySelector("[data-news-filter]");
    if (!bar) return false;
    bar.innerHTML = templates.renderNewsFilters(content);
    bar.setAttribute("data-cms-ready", "true");
    return true;
  }

  function renderCustomSections(content, page) {
    var host = document.querySelector("[data-cms-custom]");
    if (!host || !Array.isArray(content.customSections)) return 0;

    var blocks = content.customSections.filter(function (block) {
      return block && block.visible !== false && block.page === page;
    });

    var html = blocks
      .map(function (block) {
        return templates.renderCustomSection(block);
      })
      .join("");

    if (html) host.insertAdjacentHTML("beforeend", html);
    return blocks.length;
  }

  function dispatch(name, detail) {
    var event;
    try {
      event = new CustomEvent(name, { detail: detail });
    } catch (error) {
      event = document.createEvent("CustomEvent");
      event.initCustomEvent(name, false, false, detail);
    }
    document.dispatchEvent(event);
  }

  function apply(content, page) {
    var groups = renderGroups(content, page);
    renderNewsFilters(content);
    var sections = renderCustomSections(content, page);

    document.documentElement.classList.add("cms-loaded");
    dispatch("cms:rendered", {
      page: page,
      groups: groups,
      customSections: sections,
      content: content
    });
    log("контент применён", { page: page, groups: groups.length, sections: sections });
  }

  function load() {
    var page = currentPage();

    if (window.__CMS_PRELOADED__) {
      apply(window.__CMS_PRELOADED__, page);
      return;
    }

    if (!window.fetch || !/^https?:$/.test(window.location.protocol)) {
      log("страница открыта без HTTP-сервера — используется статичная разметка");
      dispatch("cms:fallback", { page: page });
      return;
    }

    window
      .fetch(DATA_URL, { cache: "no-store" })
      .then(function (response) {
        if (!response.ok) throw new Error("HTTP " + response.status);
        return response.json();
      })
      .then(function (content) {
        if (!content || !content.groups) throw new Error("Неожиданный формат content.json");
        window.CMS_CONTENT = content;
        apply(content, page);
      })
      .catch(function (error) {
        log("не удалось загрузить content.json, остаётся статичная версия: " + error.message);
        dispatch("cms:fallback", { page: page });
      });
  }

  window.CMS_SITE = {
    apply: apply,
    reload: load,
    page: currentPage
  };

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", load);
  } else {
    load();
  }
})();
