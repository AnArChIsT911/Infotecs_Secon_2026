/* ============================================================================
   Test build — minimal progressive enhancement
   Only what the pages actually need: mobile menu and the news filter.
   No reveal animations, no scroll effects.
   ========================================================================== */
(function () {
  "use strict";

  /* --------------------------------------------------------- mobile menu */
  var burger = document.getElementById("burger");
  var nav = document.getElementById("primaryNav");

  if (burger && nav) {
    var backdrop = document.createElement("div");
    backdrop.className = "nav-backdrop";
    backdrop.hidden = true;
    document.body.appendChild(backdrop);

    var lastFocused = null;

    var open = function () {
      lastFocused = document.activeElement;
      nav.classList.add("is-open");
      burger.setAttribute("aria-expanded", "true");
      burger.setAttribute("aria-label", "Закрыть меню");
      backdrop.hidden = false;
      requestAnimationFrame(function () {
        backdrop.classList.add("is-open");
      });
      document.body.classList.add("is-locked");
      var first = nav.querySelector("a, button");
      if (first) first.focus({ preventScroll: true });
    };

    var close = function (restoreFocus) {
      nav.classList.remove("is-open");
      burger.setAttribute("aria-expanded", "false");
      burger.setAttribute("aria-label", "Открыть меню");
      backdrop.classList.remove("is-open");
      document.body.classList.remove("is-locked");
      window.setTimeout(function () {
        backdrop.hidden = true;
      }, 200);
      if (restoreFocus !== false && lastFocused) {
        lastFocused.focus({ preventScroll: true });
      }
    };

    burger.addEventListener("click", function () {
      if (burger.getAttribute("aria-expanded") === "true") close();
      else open();
    });

    backdrop.addEventListener("click", function () {
      close();
    });

    nav.addEventListener("click", function (event) {
      if (event.target.closest("a") && window.innerWidth <= 980) close(false);
    });

    document.addEventListener("keydown", function (event) {
      if (event.key === "Escape" && nav.classList.contains("is-open")) close();
    });

    window.addEventListener("resize", function () {
      if (window.innerWidth > 980 && nav.classList.contains("is-open")) close(false);
    });
  }

  /* -------------------------------------------------------- news filter */
  var filter = document.querySelector("[data-news-filter]");

  if (filter) {
    var items = Array.prototype.slice.call(document.querySelectorAll("[data-news-item]"));
    var empty = document.querySelector("[data-news-empty]");
    var live = document.getElementById("newsLive");

    filter.addEventListener("click", function (event) {
      var btn = event.target.closest("[data-filter]");
      if (!btn) return;

      var value = btn.getAttribute("data-filter");

      filter.querySelectorAll("[data-filter]").forEach(function (button) {
        button.setAttribute("aria-pressed", String(button === btn));
      });

      var visible = 0;
      items.forEach(function (item) {
        var tags = (item.getAttribute("data-dept") || "").split(" ");
        var match = value === "all" || tags.indexOf(value) !== -1;
        item.hidden = !match;
        if (match) visible += 1;
      });

      if (empty) empty.hidden = visible !== 0;
      if (live) {
        live.textContent = visible === 0 ? "Новостей в этой категории нет" : "Показано новостей: " + visible;
      }
    });
  }
})();
