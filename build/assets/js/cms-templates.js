/* ============================================================================
   InfoteCS Academy — CMS templates
   Shared by the site renderer and the admin panel preview. UMD.
   Produces the same markup as the hand-written pages, so the static HTML
   keeps working as a no-JS fallback.
   ========================================================================== */
(function (root, factory) {
  if (typeof module === "object" && module.exports) {
    module.exports = factory();
  } else {
    root.CMS_TEMPLATES = factory();
  }
})(typeof globalThis !== "undefined" ? globalThis : this, function () {
  "use strict";

  var SVG_OPEN =
    '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" ' +
    'stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false">';
  var SVG_CLOSE = "</svg>";

  var PATHS = {
    stack:
      '<path d="m12 3 9 5-9 5-9-5 9-5Z"/><path d="m3 12.5 9 5 9-5"/><path d="m3 17 9 5 9-5"/>',
    shield:
      '<path d="m12 3 7 3v6c0 4.4-3 7.9-7 9-4-1.1-7-4.6-7-9V6l7-3Z"/><path d="m9 12 2 2 4-4"/>',
    atom:
      '<circle cx="12" cy="12" r="2.1"/><ellipse cx="12" cy="12" rx="9" ry="4" transform="rotate(30 12 12)"/>' +
      '<ellipse cx="12" cy="12" rx="9" ry="4" transform="rotate(-30 12 12)"/>',
    briefcase:
      '<rect x="3" y="7.5" width="18" height="12" rx="2.6"/><path d="M8.5 7.5V6.2a2 2 0 0 1 2-2h3a2 2 0 0 1 2 2v1.3"/>' +
      '<path d="M3 12.6h18"/>',
    doc:
      '<path d="M14 3H7a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V8l-5-5Z"/><path d="M14 3v5h5"/>' +
      '<path d="M9 13h6M9 17h4"/>',
    rocket:
      '<path d="M13.5 4.5c2.5-1.2 5-1 6 0s1.2 3.5 0 6c-1.6 3.3-4.6 6-8 7l-3-3c1-3.4 3.7-6.4 7-8Z"/>' +
      '<circle cx="15" cy="9" r="1.6"/><path d="M8.5 15.5 5 19M4 15l1.5 3.5L9 20"/>',
    graduation:
      '<path d="m12 4 9 4.5-9 4.5-9-4.5L12 4Z"/><path d="M7 11v4.6c0 1.7 2.2 3 5 3s5-1.3 5-3V11"/>',
    people:
      '<circle cx="9" cy="8" r="3.2"/><path d="M3 20c0-3.3 2.7-6 6-6s6 2.7 6 6"/>' +
      '<path d="M16 5.4a3.2 3.2 0 0 1 0 5.2"/><path d="M17.6 14.4c2.1.9 3.4 2.9 3.4 5.1"/>',
    calendar:
      '<rect x="3.5" y="5" width="17" height="16" rx="3"/><path d="M8 3v4M16 3v4M3.5 10h17"/>',
    flag: '<path d="M5 21V4"/><path d="M5 4h10l-2.2 3.4L15 11H5"/>',
    target:
      '<circle cx="12" cy="12" r="8.4"/><circle cx="12" cy="12" r="4.2"/><circle cx="12" cy="12" r="0.9"/>',
    code: '<path d="m9 8-4 4 4 4M15 8l4 4-4 4"/>',
    mail: '<rect x="3" y="5" width="18" height="14" rx="3"/><path d="m4 7.5 8 5.6 8-5.6"/>',
    clock: '<circle cx="12" cy="12" r="8.5"/><path d="M12 7.5V12l3 2"/>',
    book:
      '<path d="M4 5.5A2.5 2.5 0 0 1 6.5 3H20v15H6.5A2.5 2.5 0 0 0 4 20.5v-15Z"/>' +
      '<path d="M4 20.5A2.5 2.5 0 0 1 6.5 18H20"/>',
    chart: '<path d="M4 20V10M10 20V4M16 20v-7M22 20H2"/>',
    arrow: '<path d="M5 12h14M13 6l6 6-6 6"/>'
  };

  var ESCAPES = {
    "&": "&amp;",
    "<": "&lt;",
    ">": "&gt;",
    '"': "&quot;",
    "'": "&#39;"
  };

  function escapeHtml(value) {
    return String(value === undefined || value === null ? "" : value).replace(
      /[&<>"']/g,
      function (character) {
        return ESCAPES[character];
      }
    );
  }

  function safeUrl(value) {
    var url = String(value || "").trim();
    if (!url) return "#";
    if (/^javascript:/i.test(url) || /^data:(?!image\/)/i.test(url)) return "#";
    return url;
  }

  function isExternal(url) {
    return /^https?:\/\//i.test(String(url || ""));
  }

  function linkAttrs(item) {
    if (item.linkExternal || isExternal(item.linkHref)) {
      return ' target="_blank" rel="noopener"';
    }
    return "";
  }

  function formatDate(value) {
    var match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(value || ""));
    if (!match) return escapeHtml(value || "");
    return match[3] + "." + match[2] + "." + match[1];
  }

  function pad(index) {
    return String(index + 1).padStart(2, "0");
  }

  function plural(count, one, few, many) {
    var n = Math.abs(count) % 100;
    var n1 = n % 10;
    if (n > 10 && n < 20) return many;
    if (n1 > 1 && n1 < 5) return few;
    if (n1 === 1) return one;
    return many;
  }

  function iconMarkup(key) {
    if (!key || !PATHS[key]) return "";
    return SVG_OPEN + PATHS[key] + SVG_CLOSE;
  }

  function iconSpan(key) {
    var markup = iconMarkup(key);
    if (!markup) return "";
    return '<span class="card__icon">' + markup + "</span>";
  }

  function reveal(index) {
    var delay = index % 4;
    return ' reveal"' + (delay ? ' data-delay="' + delay + '"' : "");
  }

  function categoryLabel(content, id) {
    var label = id;
    if (content && Array.isArray(content.newsCategories)) {
      content.newsCategories.forEach(function (category) {
        if (category.id === id) label = category.label;
      });
    }
    return label;
  }

  /* --------------------------------------------------------------- cards */
  function renderFormat(item, index) {
    var chipClass = item.chipVariant === "accent" ? "chip chip--accent" : "chip chip--brand";
    var articleClass = "card card--hover format-card" + (item.accent ? " format-card--accent" : "");
    var bullets = (item.bullets || [])
      .map(function (bullet) {
        return "<li>" + escapeHtml(bullet) + "</li>";
      })
      .join("");

    return (
      '<article class="' + articleClass + reveal(index) + ">" +
      '<div class="format-card__meta"><span class="card__num">' + pad(index) + "</span>" +
      '<span class="' + chipClass + '">' + escapeHtml(item.chip) + "</span></div>" +
      '<h3 class="card__title format-card__title">' + escapeHtml(item.title) + "</h3>" +
      '<p class="format-card__text">' + escapeHtml(item.text) + "</p>" +
      (bullets ? '<ul class="format-card__list">' + bullets + "</ul>" : "") +
      '<div class="card__spacer"></div>' +
      (item.linkHref
        ? '<a class="link-arrow" href="' + escapeHtml(safeUrl(item.linkHref)) + '"' + linkAttrs(item) + ">" +
          escapeHtml(item.linkLabel || "Подробнее") + " " + iconMarkup("arrow") + "</a>"
        : "") +
      "</article>"
    );
  }

  function renderDirection(item, index) {
    var topics = (item.topics || [])
      .map(function (topic) {
        return "<li>" + escapeHtml(topic) + "</li>";
      })
      .join("");
    var count = (item.topics || []).length;

    return (
      '<article class="direction' + reveal(index) + ">" +
      '<div class="direction__top"><span class="direction__index">' + pad(index) + "</span>" +
      '<span class="direction__count">' + count + " " + plural(count, "тема", "темы", "тем") + "</span></div>" +
      iconSpan(item.icon) +
      '<h3 class="direction__title">' + escapeHtml(item.title) + "</h3>" +
      '<ul class="check-list">' + topics + "</ul>" +
      "</article>"
    );
  }

  function renderIconCard(item, index, group) {
    var cardClass = (group && group.cardClass) || "card card--hover";
    var link = "";
    if (item.linkLabel && item.linkHref) {
      link =
        '<a class="link-arrow" href="' + escapeHtml(safeUrl(item.linkHref)) + '"' + linkAttrs(item) + ">" +
        escapeHtml(item.linkLabel) + " " + iconMarkup("arrow") + "</a>";
    }
    return (
      '<article class="' + cardClass + reveal(index) + ">" +
      iconSpan(item.icon) +
      '<h3 class="card__title">' + escapeHtml(item.title) + "</h3>" +
      '<p class="card__text">' + escapeHtml(item.text) + "</p>" +
      (link ? '<div class="card__spacer"></div>' + link : "") +
      "</article>"
    );
  }

  function renderNumCard(item, index) {
    var href = safeUrl(item.linkHref);
    var linkIcon = "arrow";
    if (/^mailto:/i.test(href)) linkIcon = "mail";
    else if (/documents|anketa|policy/i.test(href)) linkIcon = "doc";
    var link = item.linkHref
      ? '<a class="link-arrow" href="' + escapeHtml(href) + '"' + linkAttrs(item) + ">" +
        iconMarkup(linkIcon) + " " + escapeHtml(item.linkLabel || "Подробнее") + "</a>"
      : "";
    return (
      '<div class="card' + reveal(index) + ">" +
      '<span class="card__num">' + pad(index) + "</span>" +
      '<h3 class="card__title">' + escapeHtml(item.title) + "</h3>" +
      '<p class="card__text">' + escapeHtml(item.text) + "</p>" +
      link +
      "</div>"
    );
  }

  function renderStat(item, index) {
    return (
      '<div class="stat' + reveal(index) + ">" +
      '<span class="stat__value">' + escapeHtml(item.value) + "</span>" +
      '<span class="stat__label">' + escapeHtml(item.label) + "</span>" +
      "</div>"
    );
  }

  function renderStep(item, index) {
    return (
      '<div class="step' + reveal(index) + ">" +
      '<h3 class="step__title">' + escapeHtml(item.title) + "</h3>" +
      '<p class="step__text">' + escapeHtml(item.text) + "</p>" +
      "</div>"
    );
  }

  function paragraphs(text, className) {
    return String(text || "")
      .split(/\n\s*\n/)
      .map(function (part) {
        return part.trim();
      })
      .filter(Boolean)
      .map(function (part) {
        return "<p" + (className ? ' class="' + className + '"' : "") + ">" + escapeHtml(part) + "</p>";
      })
      .join("");
  }

  function renderFaq(item, index) {
    return (
      '<details class="accordion__item' + reveal(index) + ">" +
      '<summary class="accordion__summary">' + escapeHtml(item.question) + "</summary>" +
      '<div class="accordion__body">' + paragraphs(item.answer) + "</div>" +
      "</details>"
    );
  }

  function renderNews(item, index, content) {
    var hasImage = Boolean(item.image);
    var coverClass = "news-card__cover" + (hasImage ? " news-card__cover--image" : "");
    var articleClass = "news-card" + (hasImage ? " news-card--image" : "");
    var image = hasImage
      ? '<img class="news-card__img" src="' + escapeHtml(safeUrl(item.image)) + '" alt="' +
        escapeHtml(item.imageAlt || "") + '" loading="lazy" decoding="async">'
      : "";
    var label = categoryLabel(content, item.category);
    var attrs = isExternal(item.url) ? ' target="_blank" rel="noopener"' : "";

    return (
      '<article class="' + articleClass + reveal(index) + '" data-news-item data-dept="' +
      escapeHtml(item.category || "other") + '">' +
      '<div class="' + coverClass + '">' + image +
      '<span class="news-card__date">' + formatDate(item.date) + "</span>" +
      '<span class="news-card__tag">' + escapeHtml(label) + "</span></div>" +
      '<div class="news-card__body">' +
      '<h3 class="news-card__title"><a href="' + escapeHtml(safeUrl(item.url)) + '"' + attrs + '">' +
      escapeHtml(item.title) + "</a></h3>" +
      '<div class="news-card__foot"><span>' + escapeHtml(label) + "</span>" +
      '<span aria-hidden="true">·</span><span>' + escapeHtml(item.source || "ИнфоТеКС Академия") + "</span></div>" +
      "</div></article>"
    );
  }

  function visibleItems(list) {
    return (Array.isArray(list) ? list : []).filter(function (item) {
      return item && item.visible !== false;
    });
  }

  function renderItem(template, item, index, options) {
    var opts = options || {};
    switch (template) {
      case "news":
        return renderNews(item, index || 0, opts.content);
      case "format":
        return renderFormat(item, index || 0);
      case "direction":
        return renderDirection(item, index || 0);
      case "iconCard":
        return renderIconCard(item, index || 0, opts.group);
      case "numCard":
        return renderNumCard(item, index || 0);
      case "stat":
        return renderStat(item, index || 0);
      case "step":
        return renderStep(item, index || 0);
      case "faq":
        return renderFaq(item, index || 0);
      default:
        return "";
    }
  }

  function renderGroup(group, content, options) {
    var opts = options || {};
    if (!group) return "";
    var list;
    if (group.template === "news") {
      list = visibleItems(content && content.news);
    } else {
      list = visibleItems(group.items);
    }
    if (opts.limit) list = list.slice(0, opts.limit);
    return list
      .map(function (item, index) {
        return renderItem(group.template, item, index, {
          content: content,
          group: group
        });
      })
      .join("");
  }

  function renderNewsFilters(content) {
    var used = [];
    visibleItems(content && content.news).forEach(function (item) {
      if (item.category && used.indexOf(item.category) === -1) used.push(item.category);
    });
    var categories = [];
    if (content && Array.isArray(content.newsCategories)) {
      content.newsCategories.forEach(function (category) {
        if (used.indexOf(category.id) !== -1) categories.push(category);
      });
    }
    if (!categories.length) {
      used.forEach(function (id) {
        categories.push({ id: id, label: id });
      });
    }
    return (
      '<button class="filter-bar__btn" type="button" data-filter="all" aria-pressed="true">Все</button>' +
      categories
        .map(function (category) {
          return (
            '<button class="filter-bar__btn" type="button" data-filter="' +
            escapeHtml(category.id) + '" aria-pressed="false">' + escapeHtml(category.label) + "</button>"
          );
        })
        .join("")
    );
  }

  /* ------------------------------------------------------- custom sections */
  function gridFor(count) {
    if (count <= 2) return "grid--2";
    if (count === 3) return "grid--3";
    return "grid--4";
  }

  function themeClass(block) {
    if (block.type === "stats") return " section--dark";
    if (block.theme === "soft") return " section--soft";
    if (block.theme === "dark") return " section--dark";
    return "";
  }

  function sectionHeading(block, eyebrow) {
    var id = "cms-section-" + String(block.id || "new").replace(/[^a-z0-9_-]/gi, "-");
    return (
      '<div class="section-head">' +
      '<p class="eyebrow">' + escapeHtml(eyebrow || "Дополнительно") + "</p>" +
      '<h2 id="' + escapeHtml(id) + '">' + escapeHtml(block.title || "Раздел") + "</h2>" +
      (block.lead ? '<p class="section-head__lead">' + escapeHtml(block.lead) + "</p>" : "") +
      "</div>"
    );
  }

  function sectionOpen(block, extraClass) {
    var id = "cms-section-" + String(block.id || "new").replace(/[^a-z0-9_-]/gi, "-");
    return (
      '<section class="section' + themeClass(block) + (extraClass || "") +
      '" aria-labelledby="' + escapeHtml(id) + '" data-cms-custom-section>' +
      '<div class="container' + (block.type === "faq" ? " container--narrow" : "") + '">'
    );
  }

  function customCard(item, index, dark) {
    var cardClass = dark ? "card card--dark" : "card card--hover";
    var link = "";
    if (item.linkLabel && item.linkHref) {
      link =
        '<div class="card__spacer"></div><a class="link-arrow" href="' +
        escapeHtml(safeUrl(item.linkHref)) + '"' + linkAttrs(item) + ">" +
        escapeHtml(item.linkLabel) + " " + iconMarkup("arrow") + "</a>";
    }
    return (
      '<article class="' + cardClass + reveal(index) + ">" +
      iconSpan(item.icon) +
      '<h3 class="card__title">' + escapeHtml(item.title) + "</h3>" +
      '<p class="card__text">' + escapeHtml(item.text) + "</p>" +
      link +
      "</article>"
    );
  }

  function renderCustomSection(block) {
    if (!block || block.visible === false) return "";
    var items = Array.isArray(block.items) ? block.items : [];
    var html = sectionOpen(block, "");
    var dark = block.theme === "dark";

    if (block.type === "cards") {
      html += sectionHeading(block);
      html += '<div class="grid ' + gridFor(items.length) + '">';
      html += items
        .map(function (item, index) {
          return customCard(item, index, dark);
        })
        .join("");
      html += "</div>";
    } else if (block.type === "checklist") {
      var id = "cms-section-" + String(block.id || "new").replace(/[^a-z0-9_-]/gi, "-");
      html += '<div class="split"><div class="stack reveal">';
      html += '<p class="eyebrow">Дополнительно</p>';
      html += '<h2 id="' + escapeHtml(id) + '">' + escapeHtml(block.title || "Раздел") + "</h2>";
      if (block.lead) html += '<p class="lead">' + escapeHtml(block.lead) + "</p>";
      html += "</div>";
      html += '<div class="card card--flat reveal">';
      html += '<ul class="check-list">';
      html += items
        .map(function (item) {
          return "<li>" + escapeHtml(item.text || "") + "</li>";
        })
        .join("");
      html += "</ul></div></div>";
    } else if (block.type === "text") {
      var textId = "cms-section-" + String(block.id || "new").replace(/[^a-z0-9_-]/gi, "-");
      var body = items.length
        ? items
            .map(function (item) {
              return escapeHtml(item.text || "");
            })
            .join("\n\n")
        : block.paragraphs || "";
      html += '<div class="split"><div class="stack reveal">';
      html += '<p class="eyebrow">Дополнительно</p>';
      html += '<h2 id="' + escapeHtml(textId) + '">' + escapeHtml(block.title || "Раздел") + "</h2>";
      if (block.lead) html += '<p class="lead">' + escapeHtml(block.lead) + "</p>";
      html += "</div>";
      html += '<div class="stack reveal">' + paragraphs(body) + "</div></div>";
    } else if (block.type === "stats") {
      html += sectionHeading(block, "Цифры");
      html += '<div class="stats">';
      html += items
        .map(function (item, index) {
          return renderStat({ value: item.value, label: item.label }, index);
        })
        .join("");
      html += "</div>";
    } else if (block.type === "faq") {
      html += sectionHeading(block, "Вопросы");
      html += '<div class="accordion">';
      html += items
        .map(function (item, index) {
          return renderFaq({ question: item.question, answer: item.answer }, index);
        })
        .join("");
      html += "</div>";
    }

    html += "</div></section>";
    return html;
  }

  return {
    ICONS: PATHS,
    escapeHtml: escapeHtml,
    safeUrl: safeUrl,
    isExternal: isExternal,
    formatDate: formatDate,
    plural: plural,
    iconMarkup: iconMarkup,
    iconSpan: iconSpan,
    categoryLabel: categoryLabel,
    renderItem: renderItem,
    renderGroup: renderGroup,
    renderNewsFilters: renderNewsFilters,
    renderCustomSection: renderCustomSection,
    renderStat: renderStat
  };
});
