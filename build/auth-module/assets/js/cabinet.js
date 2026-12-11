/* ============================================================================
   Cabinet — renders the signed-in profile and guards the page.

   Сессия живёт в HttpOnly-cookie на сервере: в браузере нет ни профиля, ни
   пароля. Страница спрашивает /api/auth/me и показывает данные только после
   ответа сервера; выход — POST /api/auth/logout.
   ========================================================================== */
(function () {
  "use strict";

  var cabinet = document.querySelector("[data-cabinet]");
  var gate = document.querySelector("[data-gate]");
  var gateNote = document.querySelector("[data-gate-note]");

  var STATUS_LABELS = {
    student: "Студент",
    postgraduate: "Аспирант",
    staff: "Сотрудник вуза",
    company: "Сотрудник компании",
    other: "Другое"
  };

  var fill = function (selector, value, fallback) {
    document.querySelectorAll(selector).forEach(function (node) {
      node.textContent = value || fallback || "—";
    });
  };

  var showGate = function (message) {
    if (cabinet) cabinet.hidden = true;
    if (gate) gate.hidden = false;
    if (gateNote && message) {
      gateNote.textContent = message;
      gateNote.hidden = false;
    }
  };

  var logout = function () {
    window
      .fetch("/api/auth/logout", {
        method: "POST",
        credentials: "same-origin",
        cache: "no-store",
        headers: { Accept: "application/json" }
      })
      .catch(function () {
        /* cookie всё равно очистится на следующем ответе сервера */
      })
      .then(function () {
        window.location.href = "login.html";
      });
  };

  var render = function (user) {
    if (cabinet) cabinet.hidden = false;
    if (gate) gate.hidden = true;

    var firstName = user.firstName || "участник";
    var fullName = [user.firstName, user.lastName].filter(Boolean).join(" ");

    fill("[data-user-first]", firstName);
    fill("[data-user-name]", fullName);
    fill("[data-user-email]", user.email);
    fill("[data-user-phone]", user.phone);
    fill("[data-user-org]", user.organization);
    fill("[data-user-status]", STATUS_LABELS[user.status]);

    var created = user.createdAt ? new Date(user.createdAt) : null;
    var createdLabel = "";

    if (created && !isNaN(created.getTime())) {
      createdLabel = created.toLocaleDateString("ru-RU", {
        day: "numeric",
        month: "long",
        year: "numeric"
      });
    }

    fill("[data-user-created]", createdLabel);

    document.querySelectorAll("[data-logout]").forEach(function (button) {
      button.hidden = false;
      button.addEventListener("click", logout);
    });
  };

  if (typeof window.fetch !== "function") {
    showGate("Браузер не поддерживает запросы к серверу — откройте кабинет в современном браузере.");
    return;
  }

  window
    .fetch("/api/auth/me", {
      credentials: "same-origin",
      cache: "no-store",
      headers: { Accept: "application/json" }
    })
    .then(function (response) {
      if (response.status === 401) return null;
      if (!response.ok) throw new Error("HTTP " + response.status);
      return response.json();
    })
    .then(function (data) {
      if (data && data.user) {
        render(data.user);
        return;
      }
      showGate();
    })
    .catch(function () {
      showGate("Сервер кабинета недоступен. Запустите сайт командой npm start и обновите страницу.");
    });
})();
