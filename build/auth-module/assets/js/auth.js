/* ============================================================================
   Auth screens — progressive enhancement.

   - password visibility toggles;
   - password strength meter;
   - inline field validation with Russian messages;
   - registration: POST /api/auth/register (сервер шифрует профиль);
   - login: POST /api/auth/login (сервер проверяет scrypt-хеш и ставит
     HttpOnly-cookie сессии);
   - после успеха — панель и переход в личный кабинет (cabinet.html);
   - вход и регистрация проверяют /api/auth/me: если сессия уже есть,
     сразу открывают кабинет.
   Every block guards for missing markup, so the file is safe on all screens
   (login, register, recover).
   ========================================================================== */
(function () {
  "use strict";

  var reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)");

  var valueOf = function (el) {
    return (el.value || "").trim();
  };

  var EMAIL_RE = /^[^\s@]+@[^\s@]+\.[A-Za-zА-Яа-яЁё]{2,}$/;
  var NAME_RE = /^[А-Яа-яЁёA-Za-z][А-Яа-яЁёA-Za-z\s-]{1,}$/;
  var PHONE_RE = /^\+?[0-9\s()-]{10,18}$/;

  var OFFLINE_MESSAGE =
    "Сервер авторизации недоступен. Запустите сайт командой npm start и откройте http://localhost:8080 — без сервера регистрация и вход не работают.";

  var requestJson = function (url, options) {
    return window
      .fetch(url, {
        credentials: "same-origin",
        cache: "no-store",
        headers: {
          "Content-Type": "application/json",
          Accept: "application/json"
        },
        ...options
      })
      .then(function (response) {
        return response
          .json()
          .catch(function () {
            return null;
          })
          .then(function (data) {
            return { status: response.status, data: data || {} };
          });
      });
  };

  var currentSession = function () {
    if (typeof window.fetch !== "function") return Promise.resolve(null);
    return window
      .fetch("/api/auth/me", {
        credentials: "same-origin",
        cache: "no-store",
        headers: { Accept: "application/json" }
      })
      .then(function (response) {
        return response.ok ? response.json() : null;
      })
      .then(function (data) {
        return data && data.user ? data.user : null;
      })
      .catch(function () {
        return null;
      });
  };

  /* --------------------------------------------------- password visibility */
  document.querySelectorAll("[data-password-toggle]").forEach(function (btn) {
    var input = document.getElementById(btn.getAttribute("aria-controls"));
    if (!input) return;

    btn.addEventListener("click", function () {
      var revealed = input.type === "password";
      input.type = revealed ? "text" : "password";
      btn.setAttribute("aria-pressed", String(revealed));
      btn.setAttribute(
        "aria-label",
        revealed ? "Скрыть пароль" : "Показать пароль"
      );
      input.focus({ preventScroll: true });
    });
  });

  /* ------------------------------------------------------ strength meter */
  var strengthInput = document.querySelector("[data-strength-input]");
  var strengthMeter = document.querySelector("[data-strength]");

  if (strengthInput && strengthMeter) {
    var strengthText = strengthMeter.querySelector("[data-strength-text]");
    var strengthLabels = {
      0: "Минимум 8 символов, буквы и цифры",
      1: "Слабый пароль",
      2: "Средний пароль",
      3: "Хороший пароль",
      4: "Надёжный пароль"
    };

    var updateStrength = function () {
      var value = strengthInput.value;
      var score = 0;

      if (value.length >= 8) score += 1;
      if (value.length >= 12) score += 1;
      if (/[A-Za-zА-Яа-яЁё]/.test(value) && /\d/.test(value)) score += 1;
      if (/[^\w\s]/.test(value)) score += 1;
      if (!value) score = 0;

      strengthMeter.setAttribute("data-score", String(score));
      if (strengthText) {
        strengthText.textContent = strengthLabels[score] || strengthLabels[0];
      }
    };

    updateStrength();
    strengthInput.addEventListener("input", updateStrength);
  }

  /* --------------------------------------------------------- validation */
  var fieldMessage = function (field) {
    var input = field.querySelector("input, select, textarea");
    if (!input) return "";

    var rule = input.getAttribute("data-rule") || "";
    var value = valueOf(input);

    if (input.type === "checkbox") {
      if (input.required && !input.checked) {
        return "Отметьте это поле, чтобы продолжить.";
      }
      return "";
    }

    if (!value) {
      if (rule === "phone") return "";
      if (input.required) return "Заполните поле.";
      return "";
    }

    switch (rule) {
      case "name":
        return NAME_RE.test(value)
          ? ""
          : "Только буквы, пробел или дефис — не меньше 2 символов.";

      case "email":
        return EMAIL_RE.test(value)
          ? ""
          : "Проверьте адрес: например, name@university.ru";

      case "phone":
        return PHONE_RE.test(value)
          ? ""
          : "Телефон в формате +7 (900) 000-00-00.";

      case "org":
        return value.length >= 2
          ? ""
          : "Укажите вуз или организацию — не меньше 2 символов.";

      case "select":
        return value ? "" : "Выберите вариант из списка.";

      case "password":
        return value.length >= 8 && /[A-Za-zА-Яа-яЁё]/.test(value) && /\d/.test(value)
          ? ""
          : "Минимум 8 символов, хотя бы одна буква и одна цифра.";

      case "confirm": {
        var form = input.form;
        var password = form ? form.querySelector('[data-rule="password"]') : null;
        return password && value === password.value
          ? ""
          : "Пароли не совпадают.";
      }

      default:
        return "";
    }
  };

  var setError = function (field, message) {
    if (!field) return;

    var error = field.querySelector(".field__error");
    var input = field.querySelector("input, select, textarea");
    var invalid = Boolean(message);

    field.classList.toggle("is-invalid", invalid);
    if (input) input.setAttribute("aria-invalid", invalid ? "true" : "false");

    if (error) {
      error.textContent = message || "";
      error.hidden = !invalid;
    }
  };

  var initForm = function (form) {
    var mode = form.getAttribute("data-auth-form") || "";

    /* Уже вошли — форма входа/регистрации не нужна. */
    if (mode === "register" || mode === "login") {
      currentSession().then(function (user) {
        if (user) window.location.replace("cabinet.html");
      });
    }

    var fields = Array.prototype.slice.call(
      form.querySelectorAll("[data-field]")
    );
    if (!fields.length) return;

    var alertBox = form.querySelector("[data-form-alert]");
    var alertText = form.querySelector("[data-form-alert-text]");
    var submitBtn = form.querySelector("[data-submit]");
    var card = form.closest(".auth__card");
    var success = card ? card.querySelector("[data-success]") : null;
    var emailField = form.querySelector('[data-rule="email"]');
    var endpoint =
      form.getAttribute("data-api") ||
      (mode === "register" ? "/api/auth/register" : mode === "login" ? "/api/auth/login" : "");

    var redirectTo = form.getAttribute("data-success-redirect") || "";
    var redirectDelay = parseInt(form.getAttribute("data-success-delay"), 10);
    if (!isFinite(redirectDelay) || redirectDelay < 0) redirectDelay = 1400;

    var pending = false;

    var showAlert = function (message) {
      if (!alertBox) return;
      if (alertText) alertText.textContent = message;
      alertBox.hidden = false;
    };

    var hideAlert = function () {
      if (alertBox) alertBox.hidden = true;
    };

    var checkField = function (field) {
      var message = fieldMessage(field);
      setError(field, message);
      return !message;
    };

    var setBusy = function (busy) {
      pending = busy;
      if (!submitBtn) return;
      submitBtn.classList.toggle("is-loading", busy);
      if (busy) submitBtn.setAttribute("aria-busy", "true");
      else submitBtn.removeAttribute("aria-busy");
      submitBtn.disabled = busy;
    };

    var clearSecrets = function () {
      form.querySelectorAll('input[type="password"]').forEach(function (input) {
        input.value = "";
      });
    };

    var revealSuccess = function () {
      clearSecrets();

      if (success) {
        form.hidden = true;
        success.hidden = false;

        var title = success.querySelector("[data-success-title]");
        if (title) title.focus({ preventScroll: true });
      }

      if (redirectTo) {
        window.setTimeout(
          function () {
            window.location.assign(redirectTo);
          },
          reduceMotion.matches ? 300 : redirectDelay
        );
      }
    };

    var markFieldError = function (name, message) {
      var input = form.querySelector('[name="' + name + '"]');
      var wrapper = input ? input.closest("[data-field]") : null;
      if (wrapper) setError(wrapper, message);
      if (input) input.focus({ preventScroll: true });
    };

    var readField = function (name) {
      var input = form.querySelector('[name="' + name + '"]');
      return input ? valueOf(input) : "";
    };

    var registrationPayload = function () {
      var password = form.querySelector('[name="password"]');
      var agree = form.querySelector('[name="agree"]');
      var news = form.querySelector('[name="news"]');

      return {
        first_name: readField("first_name"),
        last_name: readField("last_name"),
        email: readField("email"),
        phone: readField("phone"),
        organization: readField("organization"),
        status: readField("status"),
        password: password ? password.value : "",
        agree: Boolean(agree && agree.checked),
        news: Boolean(news && news.checked)
      };
    };

    var applyFieldErrors = function (details) {
      if (!Array.isArray(details)) return;
      details.forEach(function (item) {
        if (!item || !item.field) return;
        var input = form.querySelector('[name="' + item.field + '"]');
        var wrapper = input ? input.closest("[data-field]") : null;
        if (wrapper) setError(wrapper, item.message || "Проверьте поле.");
      });
    };

    var handleFailure = function (result) {
      var data = result.data || {};
      var status = result.status;

      if (status === 401 && mode === "login") {
        markFieldError("password", "Неверная почта или пароль.");
        showAlert("Неверная почта или пароль. Если аккаунта ещё нет — зарегистрируйтесь.");
        return;
      }

      if (status === 409) {
        markFieldError("email", "Этот адрес уже зарегистрирован.");
        showAlert("Аккаунт с этим адресом уже существует. Войдите или восстановите пароль.");
        return;
      }

      if (status === 422) {
        applyFieldErrors(data.details);
        showAlert(
          typeof data.error === "string" && data.error
            ? data.error
            : "Проверьте поля формы."
        );
        return;
      }

      if (status === 429) {
        showAlert("Слишком много попыток. Попробуйте через несколько минут.");
        return;
      }

      if (status === 404 || status === 405 || status === 501) {
        showAlert(OFFLINE_MESSAGE);
        return;
      }

      showAlert(
        typeof data.error === "string" && data.error
          ? data.error
          : "Не удалось выполнить запрос. Попробуйте ещё раз."
      );
    };

    var submitRegister = function () {
      if (!endpoint || typeof window.fetch !== "function") {
        setBusy(false);
        showAlert(OFFLINE_MESSAGE);
        return;
      }

      requestJson(endpoint, {
        method: "POST",
        body: JSON.stringify(registrationPayload())
      })
        .then(function (result) {
          setBusy(false);
          if (result.status === 201 || result.status === 200) {
            revealSuccess();
            return;
          }
          handleFailure(result);
        })
        .catch(function () {
          setBusy(false);
          showAlert(OFFLINE_MESSAGE);
        });
    };

    var submitLogin = function () {
      if (!endpoint || typeof window.fetch !== "function") {
        setBusy(false);
        showAlert(OFFLINE_MESSAGE);
        return;
      }

      var passwordInput = form.querySelector('[name="password"]');
      var rememberInput = form.querySelector('[name="remember"]');

      requestJson(endpoint, {
        method: "POST",
        body: JSON.stringify({
          email: readField("email"),
          password: passwordInput ? passwordInput.value : "",
          remember: Boolean(rememberInput && rememberInput.checked)
        })
      })
        .then(function (result) {
          setBusy(false);
          if (result.status === 200) {
            revealSuccess();
            return;
          }
          handleFailure(result);
        })
        .catch(function () {
          setBusy(false);
          showAlert(OFFLINE_MESSAGE);
        });
    };

    var submitDemo = function () {
      window.setTimeout(
        function () {
          setBusy(false);
          revealSuccess();
        },
        reduceMotion.matches ? 250 : 850
      );
    };

    fields.forEach(function (field) {
      var input = field.querySelector("input, select, textarea");
      if (!input) return;

      input.addEventListener("blur", function () {
        if (input.type === "checkbox" || valueOf(input) || input.required) {
          checkField(field);
        }
      });

      input.addEventListener("input", function () {
        if (field.classList.contains("is-invalid")) checkField(field);
      });

      input.addEventListener("change", function () {
        if (input.type === "checkbox" || input.tagName === "SELECT") {
          checkField(field);
        }
      });
    });

    form.addEventListener("submit", function (event) {
      event.preventDefault();
      if (pending) return;
      hideAlert();

      var firstInvalid = null;

      fields.forEach(function (field) {
        var valid = checkField(field);
        if (!valid && !firstInvalid) firstInvalid = field;
      });

      if (firstInvalid) {
        showAlert("Проверьте поля, отмеченные красным.");
        var invalidInput = firstInvalid.querySelector("input, select, textarea");
        if (invalidInput) invalidInput.focus({ preventScroll: true });
        return;
      }

      setBusy(true);

      if (mode === "register") submitRegister();
      else if (mode === "login") submitLogin();
      else submitDemo();
    });

    /* "Отправить ещё раз" on the recovery screen */
    var retry = success ? success.querySelector("[data-success-retry]") : null;
    if (retry && success) {
      retry.addEventListener("click", function () {
        success.hidden = true;
        form.hidden = false;
        var emailInput = form.querySelector('[data-rule="email"]');
        if (emailInput) {
          emailInput.value = "";
          emailInput.focus();
        }
        fields.forEach(function (field) {
          setError(field, "");
        });
        hideAlert();
      });
    }
  };

  document.querySelectorAll("[data-auth-form]").forEach(initForm);
})();
