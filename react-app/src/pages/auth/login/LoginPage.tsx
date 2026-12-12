/**
 * Вход в личный кабинет. Повторяет build/auth-module/login.html и логику
 * auth.js: валидация полей на клиенте, POST /api/auth/login, панель успеха
 * и автопереход в кабинет через 1200 мс.
 */

import { useEffect, useRef, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { Icon } from "@/shared/ui/icons";
import { OFFLINE_MESSAGE, getSession, login } from "@/features/auth/api";
import {
  AuthSuccess,
  DemoNote,
  FormAlert,
  PasswordField,
  TextField,
  fieldError,
  focusField,
} from "@/features/auth/ui/fields";

const PERKS = [
  "Черновик заявки сохраняется и доступен с любого устройства",
  "Статус рассмотрения и замечания экспертов",
  "Документы и договоры по гранту или стажировке",
];

const STATS = [
  ["500", "заявок рассмотрено"],
  ["7", "полученных патентов"],
  ["5", "городов присутствия"],
];

export default function LoginPage() {
  const navigate = useNavigate();
  const [values, setValues] = useState<any>({ email: "", password: "", remember: true });
  const [errors, setErrors] = useState<any>({});
  const [alert, setAlert] = useState("");
  const [busy, setBusy] = useState(false);
  const [success, setSuccess] = useState(false);
  const successTitle = useRef(null);

  /* Уже вошли — форма входа не нужна. */
  useEffect(() => {
    let cancelled = false;
    getSession().then((user) => {
      if (!cancelled && user) navigate("/auth/cabinet", { replace: true });
    });
    return () => {
      cancelled = true;
    };
  }, [navigate]);

  /* После успеха: фокус на заголовке и переход в кабинет. */
  useEffect(() => {
    if (!success) return undefined;
    if (successTitle.current) successTitle.current.focus({ preventScroll: true });
    const timer = window.setTimeout(() => {
      navigate("/auth/cabinet", { replace: true });
    }, 1200);
    return () => window.clearTimeout(timer);
  }, [success, navigate]);

  const clearError = (name) => {
    setErrors((prev) => {
      const next = { ...prev };
      delete next[name];
      return next;
    });
  };

  const setError = (name, message) => {
    setErrors((prev) => {
      const next = { ...prev };
      if (message) next[name] = message;
      else delete next[name];
      return next;
    });
  };

  const handleChange = (event) => {
    const { name, value, type, checked } = event.target;
    const nextValue = type === "checkbox" ? checked : value;
    setValues((prev) => ({ ...prev, [name]: nextValue }));

    if (name === "email" && errors.email) {
      const message = fieldError("email", nextValue, { required: true });
      if (message) setError("email", message);
      else clearError("email");
    }

    /* Ошибку «Неверная почта или пароль» снимаем, как только правят пароль. */
    if (name === "password" && errors.password) {
      const message = fieldError("required", nextValue, { required: true });
      if (message) setError("password", message);
      else clearError("password");
    }
  };

  const handleBlur = (event) => {
    const { name, value } = event.target;
    if (name === "email") {
      setError("email", fieldError("email", value, { required: true }));
    }
    if (name === "password") {
      setError("password", fieldError("required", value, { required: true }));
    }
  };

  const handleSubmit = async (event) => {
    event.preventDefault();
    if (busy) return;

    setAlert("");

    const nextErrors: Record<string, string> = {};
    const emailMessage = fieldError("email", values.email, { required: true });
    if (emailMessage) nextErrors.email = emailMessage;
    const passwordMessage = fieldError("required", values.password, { required: true });
    if (passwordMessage) nextErrors.password = passwordMessage;

    setErrors(nextErrors);

    const firstInvalid = Object.keys(nextErrors)[0];
    if (firstInvalid) {
      setAlert("Проверьте поля, отмеченные красным.");
      focusField(firstInvalid === "email" ? "login-email" : "login-password");
      return;
    }

    setBusy(true);

    let result;
    try {
      result = await login({
        email: values.email.trim(),
        password: values.password,
        remember: values.remember,
      });
    } catch {
      setBusy(false);
      setAlert(OFFLINE_MESSAGE);
      return;
    }

    setBusy(false);

    if (result.status === 200) {
      setValues((prev) => ({ ...prev, password: "" }));
      setSuccess(true);
      return;
    }

    const data = result.data || {};

    if (result.status === 401) {
      setError("password", "Неверная почта или пароль.");
      setAlert(
        "Неверная почта или пароль. Если аккаунта ещё нет — зарегистрируйтесь."
      );
      focusField("login-password");
      return;
    }

    if (result.status === 429) {
      setAlert("Слишком много попыток. Попробуйте через несколько минут.");
      return;
    }

    if (result.status === 404 || result.status === 405 || result.status === 501) {
      setAlert(OFFLINE_MESSAGE);
      return;
    }

    setAlert(
      typeof data.error === "string" && data.error
        ? data.error
        : "Не удалось выполнить запрос. Попробуйте ещё раз."
    );
  };

  return (
    <div className="container auth__inner">
      <aside className="auth__aside" aria-labelledby="aside-title">
        <div className="auth__aside-head">
          <p className="eyebrow">
            <span className="eyebrow__num">01</span> Личный кабинет
          </p>
          <h2 className="auth__aside-title" id="aside-title">
            Продолжите работу над заявкой
          </h2>
          <p className="auth__aside-lead">
            Черновики, статусы рассмотрения и документы по вашим проектам — в личном
            кабинете участника.
          </p>
        </div>

        <ul className="auth__perks">
          {PERKS.map((text) => (
            <li key={text}>
              <span className="auth__perk-icon" aria-hidden="true">
                <Icon name="check" strokeWidth={2} />
              </span>
              <span>{text}</span>
            </li>
          ))}
        </ul>

        <ul className="auth__stats">
          {STATS.map(([value, label]) => (
            <li key={label}>
              <b>{value}</b>
              <span>{label}</span>
            </li>
          ))}
        </ul>

        <p className="auth__aside-foot">
          Забыли почту от аккаунта?{" "}
          <a href="mailto:academy@infotecs.ru">academy@infotecs.ru</a>
        </p>
      </aside>

      <section className="auth__card" aria-labelledby="auth-title">
        <div className="auth__head">
          <p className="eyebrow">Вход</p>
          <h1 className="auth__title" id="auth-title">
            Войдите в личный кабинет
          </h1>
          <p className="auth__lead">Используйте почту, указанную при регистрации.</p>
        </div>

        <nav className="auth-switch" aria-label="Вход или регистрация">
          <Link to="/auth/login" aria-current="page">
            Вход
          </Link>
          <Link to="/auth/register">Регистрация</Link>
        </nav>

        <form className="form" noValidate onSubmit={handleSubmit} hidden={success}>
          <FormAlert message={alert} />

          <TextField
            id="login-email"
            name="email"
            label="Электронная почта"
            type="email"
            autoComplete="email"
            inputMode="email"
            placeholder="name@university.ru"
            required
            value={values.email}
            onChange={handleChange}
            onBlur={handleBlur}
            error={errors.email}
          />

          <PasswordField
            id="login-password"
            name="password"
            label="Пароль"
            autoComplete="current-password"
            required
            value={values.password}
            onChange={handleChange}
            onBlur={handleBlur}
            error={errors.password}
          />

          <div className="form__row form__row--split">
            <label className="check">
              <input
                id="login-remember"
                name="remember"
                type="checkbox"
                checked={values.remember}
                onChange={handleChange}
              />
              <span className="check__text">Запомнить меня на этом устройстве</span>
            </label>
            <Link className="form__link" to="/auth/recover">
              Забыли пароль?
            </Link>
          </div>

          <button
            className={"btn btn--accent btn--lg btn--block" + (busy ? " is-loading" : "")}
            type="submit"
            disabled={busy}
            aria-busy={busy ? "true" : undefined}
          >
            <span>Войти</span>
            <Icon name="arrow" strokeWidth={1.8} />
          </button>

          <p className="form__foot">
            Нет аккаунта? <Link to="/auth/register">Зарегистрироваться</Link>
          </p>
        </form>

        <AuthSuccess
          visible={success}
          title="Вы вошли в личный кабинет"
          titleRef={successTitle}
          actions={
            <>
              <Link className="btn btn--brand" to="/auth/cabinet">
                Открыть личный кабинет
              </Link>
              <Link className="btn btn--outline" to="/">
                На главную
              </Link>
            </>
          }
          note={
            <>
              Выйти можно в личном кабинете. Если пароль забыт —{" "}
              <Link to="/auth/recover">восстановите доступ</Link>.
            </>
          }
        >
          Вы вошли. Сессия хранится в защищённой cookie этого браузера — личный кабинет
          уже открыт.
        </AuthSuccess>

        <DemoNote>
          Вход проверяется на сервере: почта и пароль сверяются со scrypt-хешем в
          зашифрованном хранилище. Без <code>npm start</code> войти нельзя.
        </DemoNote>
      </section>
    </div>
  );
}
