/* ============================================================================
   InfoteCS Academy — progressive enhancement
   No dependencies. Every block guards for missing markup.
   ========================================================================== */
(function () {
  "use strict";

  var reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)");

  /* ------------------------------------------------------------ header */
  var header = document.querySelector(".site-header");
  var toTop = document.querySelector(".to-top");

  if (header || toTop) {
    var onScroll = function () {
      var y = window.scrollY || window.pageYOffset;
      if (header) header.classList.toggle("is-scrolled", y > 8);
      if (toTop) toTop.classList.toggle("is-visible", y > 640);
    };
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
  }

  /* --------------------------------------------------------- mobile nav */
  var burger = document.getElementById("burger");
  var nav = document.getElementById("primaryNav");

  if (burger && nav) {
    var backdrop = document.createElement("div");
    backdrop.className = "nav-backdrop";
    backdrop.setAttribute("hidden", "");
    document.body.appendChild(backdrop);

    var lastFocused = null;

    var openNav = function () {
      lastFocused = document.activeElement;
      nav.classList.add("is-open");
      burger.setAttribute("aria-expanded", "true");
      burger.setAttribute("aria-label", "Закрыть меню");
      backdrop.hidden = false;
      requestAnimationFrame(function () {
        backdrop.classList.add("is-open");
      });
      document.documentElement.classList.add("is-locked");
      document.body.classList.add("is-locked");
      var firstLink = nav.querySelector("a, button");
      if (firstLink) firstLink.focus({ preventScroll: true });
    };

    var closeNav = function (restoreFocus) {
      nav.classList.remove("is-open");
      burger.setAttribute("aria-expanded", "false");
      burger.setAttribute("aria-label", "Открыть меню");
      backdrop.classList.remove("is-open");
      document.documentElement.classList.remove("is-locked");
      document.body.classList.remove("is-locked");
      window.setTimeout(function () {
        backdrop.hidden = true;
      }, 260);
      if (restoreFocus !== false && lastFocused) {
        lastFocused.focus({ preventScroll: true });
      }
    };

    burger.addEventListener("click", function () {
      if (burger.getAttribute("aria-expanded") === "true") closeNav();
      else openNav();
    });

    backdrop.addEventListener("click", function () {
      closeNav();
    });

    nav.addEventListener("click", function (event) {
      if (event.target.closest("a") && window.innerWidth <= 1080) closeNav(false);
    });

    document.addEventListener("keydown", function (event) {
      if (event.key === "Escape" && nav.classList.contains("is-open")) {
        closeNav();
      }
    });

    window.addEventListener("resize", function () {
      if (window.innerWidth > 1080 && nav.classList.contains("is-open")) {
        closeNav(false);
      }
    });
  }

  /* -------------------------------------------------------- reveal blocks */
  var revealObserver = null;

  var revealAll = function (items) {
    items.forEach(function (el) {
      el.classList.add("is-visible");
      if (revealObserver) revealObserver.unobserve(el);
    });
  };

  var initReveal = function () {
    if (window.__revealGuard) {
      window.clearTimeout(window.__revealGuard);
      window.__revealGuard = null;
    }

    var revealItems = Array.prototype.filter.call(
      document.querySelectorAll(".reveal"),
      function (el) {
        return !el.classList.contains("is-visible");
      }
    );

    if (!revealItems.length) return;

    if (reduceMotion.matches || !("IntersectionObserver" in window)) {
      revealAll(revealItems);
      return;
    }

    if (!revealObserver) {
      revealObserver = new IntersectionObserver(
        function (entries) {
          entries.forEach(function (entry) {
            if (entry.isIntersecting) {
              entry.target.classList.add("is-visible");
              revealObserver.unobserve(entry.target);
            }
          });
        },
        { rootMargin: "0px 0px -8% 0px", threshold: 0.08 }
      );
    }

    revealItems.forEach(function (el) {
      revealObserver.observe(el);
    });
  };

  initReveal();

  /* ---------------------------------------------------- news filter */
  var filterBar = document.querySelector("[data-news-filter]");

  var applyNewsFilter = function (value) {
    var emptyState = document.querySelector("[data-news-empty]");
    var items = document.querySelectorAll("[data-news-item]");
    var visible = 0;

    Array.prototype.forEach.call(items, function (item) {
      var tags = (item.getAttribute("data-dept") || "").split(" ");
      var match = value === "all" || tags.indexOf(value) !== -1;
      item.hidden = !match;
      if (match) visible += 1;
    });

    if (emptyState) emptyState.hidden = visible !== 0;

    var live = document.getElementById("newsLive");
    if (live) {
      live.textContent =
        visible === 0
          ? "Новостей в этой категории нет"
          : "Показано новостей: " + visible;
    }
  };

  if (filterBar) {
    filterBar.addEventListener("click", function (event) {
      var btn = event.target.closest("[data-filter]");
      if (!btn) return;

      var value = btn.getAttribute("data-filter");

      filterBar.querySelectorAll("[data-filter]").forEach(function (button) {
        button.setAttribute("aria-pressed", String(button === btn));
      });

      applyNewsFilter(value);
    });
  }

  /* Re-run enhancements after the CMS re-renders lists from content.json */
  document.addEventListener("cms:rendered", function () {
    initReveal();

    if (filterBar) {
      var active = filterBar.querySelector('[data-filter][aria-pressed="true"]');
      var value = active ? active.getAttribute("data-filter") : "all";
      if (!filterBar.querySelector('[data-filter="' + value + '"]')) value = "all";
      applyNewsFilter(value);
    }
  });

  /* ----------------------------------------------------- city tabs */
  var tabsRoot = document.querySelector("[data-tabs]");

  if (tabsRoot) {
    var tabs = Array.prototype.slice.call(
      tabsRoot.querySelectorAll("[role='tab']")
    );

    var selectTab = function (tab, focus) {
      tabs.forEach(function (item) {
        var selected = item === tab;
        item.setAttribute("aria-selected", String(selected));
        item.setAttribute("tabindex", selected ? "0" : "-1");
        var panel = document.getElementById(item.getAttribute("aria-controls"));
        if (panel) panel.hidden = !selected;
      });
      if (focus) tab.focus();
    };

    tabs.forEach(function (tab, index) {
      tab.addEventListener("click", function () {
        selectTab(tab, false);
      });

      tab.addEventListener("keydown", function (event) {
        var next = null;
        if (event.key === "ArrowRight") next = tabs[(index + 1) % tabs.length];
        if (event.key === "ArrowLeft")
          next = tabs[(index - 1 + tabs.length) % tabs.length];
        if (event.key === "Home") next = tabs[0];
        if (event.key === "End") next = tabs[tabs.length - 1];
        if (next) {
          event.preventDefault();
          selectTab(next, true);
        }
      });
    });
  }

  /* ------------------------------------------------------- to top button */
  if (toTop) {
    toTop.addEventListener("click", function (event) {
      event.preventDefault();
      window.scrollTo({
        top: 0,
        behavior: reduceMotion.matches ? "auto" : "smooth"
      });
    });
  }

  /* ------------------------------------------------------------ current year */
  var yearNodes = document.querySelectorAll("[data-current-year]");
  var year = String(new Date().getFullYear());
  yearNodes.forEach(function (node) {
    node.textContent = year;
  });
})();
