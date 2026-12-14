/**
 * Вход в личный кабинет в два шага: почта и пароль → код из
 * приложения-аутентификатора (TOTP) или резервный код. Для старых аккаунтов
 * без подключённого приложения сервер на этом же шаге предлагает его
 * подключить. Сессия появляется только после проверки кода.
 */

import { useEffect, useRef, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { Icon } from "@/shared/ui/icons";
import {
  OFFLINE_MESSAGE,
  getSession,
  login,
  loginVerify,
  setSessionUser,
  toChallenge,
  type AuthChallenge,
} from "@/features/auth/api";
import { useT } from "@/shared/i18n";
import {
  AuthSuccess,
  FormAlert,
  PasswordField,
  TextField,
  fieldError,
  focusField,
} from "@/features/auth/ui/fields";
import { TotpCodeField, TotpEnrollmentPanel } from "@/features/auth/ui/totp-ui";
import { challengeErrorText } from "@/features/auth/ui/otp";

const PERKS = [
  {
    icon: "briefcase",
    text: "Черновик заявки сохраняется и доступен с любого устройства",
  },
  { icon: "chart", text: "Статус рассмотрения и замечания экспертов" },
  { icon: "doc", text: "Документы и договоры по гранту или стажировке" },
];

const TAGS = ["Гранты", "Акселератор", "Стажировки", "Киберполигон"];

const STATS = [
  ["500", "заявок рассмотрено"],
  ["7", "полученных патентов"],
  ["5", "городов присутствия"],
];

export default function LoginPage() {
  const t = useT();
  const navigate = useNavigate();
  const [step, setStep] = useState<"password" | "code">("password");
  const [values, setValues] = useState<any>({ email: "", password: "", remember: true });
  const [errors, setErrors] = useState<any>({});
  const [alert, setAlert] = useState("");
  const [busy, setBusy] = useState(false);
  const [challenge, setChallenge] = useState<AuthChallenge | null>(null);
  const [code, setCode] = useState("");
  const [codeError, setCodeError] = useState("");
  const [success, setSuccess] = useState(false);
  const successTitle = useRef<any>(null);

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

  const clearError = (name: string) => {
    setErrors((prev: any) => {
      const next = { ...prev };
      delete next[name];
      return next;
    });
  };

  const setError = (name: string, message: string) => {
    setErrors((prev: any) => {
      const next = { ...prev };
      if (message) next[name] = message;
      else delete next[name];
      return next;
    });
  };

  const handleChange = (event: any) => {
    const { name, value, type, checked } = event.target;
    const nextValue = type === "checkbox" ? checked : value;
    setValues((prev: any) => ({ ...prev, [name]: nextValue }));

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

  const handleBlur = (event: any) => {
    const { name, value } = event.target;
    if (name === "email") {
      setError("email", fieldError("email", value, { required: true }));
    }
    if (name === "password") {
      setError("password", fieldError("required", value, { required: true }));
    }
  };

  /* ------------------------------------------------ шаг 1: почта и пароль */
  const handleSubmit = async (event: any) => {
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

    /* Совместимость со старым сервером: он выдавал сессию сразу. */
    if (result.status === 200 && result.data && result.data.user && !result.data.challengeId) {
      setSessionUser(result.data.user);
      setValues((prev: any) => ({ ...prev, password: "" }));
      setSuccess(true);
      return;
    }

    if (result.status === 200 && toChallenge(result.data)) {
      const nextChallenge = toChallenge(result.data);
      setValues((prev: any) => ({ ...prev, password: "" }));
      setChallenge(nextChallenge);
      setCode("");
      setCodeError("");
      setStep("code");
      return;
    }

    const data = result.data || {};

    if (result.status === 401) {
      setError("password", "Неверная почта или пароль.");
      setAlert("Неверная почта или пароль. Если аккаунта ещё нет — зарегистрируйтесь.");
      focusField("login-password");
      return;
    }

    if (result.status === 429) {
      setAlert("Слишком много попыток. Попробуйте через несколько минут.");
      return;
    }

    if (result.status === 403) {
      setAlert("Запрос отклонён. Обновите страницу и попробуйте ещё раз.");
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

  /* ------------------------------------------- шаг 2: код подтверждения */
  const handleVerify = async (event: any) => {
    event.preventDefault();
    if (busy || !challenge) return;

    setCodeError("");
    setAlert("");

    const message = String(code).trim() ? "" : "Введите код подтверждения.";
    if (message) {
      setCodeError(message);
      focusField("login-code");
      return;
    }

    setBusy(true);

    let result;
    try {
      result = await loginVerify(challenge.challengeId, code);
    } catch {
      setBusy(false);
      setCodeError(OFFLINE_MESSAGE);
      return;
    }

    setBusy(false);

    if (result.status === 200 && result.data && result.data.user) {
      setSessionUser(result.data.user);
      setSuccess(true);
      return;
    }

    if (result.status === 200) {
      setCodeError("Не удалось подтвердить код. Попробуйте ещё раз.");
      return;
    }

    const text = challengeErrorText(result, t);
    if (text) {
      setCodeError(text);
      return;
    }

    if (result.status === 403) {
      setCodeError("Запрос отклонён. Обновите страницу и попробуйте ещё раз.");
      return;
    }

    setCodeError(OFFLINE_MESSAGE);
  };

  const resetStep = () => {
    setStep("password");
    setChallenge(null);
    setCode("");
    setCodeError("");
    setAlert("");
  };

  return (
    <div className="container auth__inner auth__inner--login">
      <aside className="auth__aside" aria-labelledby="aside-title">
        <div className="auth__aside-head">
          <p className="eyebrow">
            <span className="eyebrow__num">01</span> {t("Личный кабинет")}
          </p>
          <h2 className="auth__aside-title" id="aside-title">
            {t("Продолжите работу над заявкой")}
          </h2>
          <p className="auth__aside-lead">
            {t("Черновики, статусы рассмотрения и документы по вашим проектам — в личном кабинете участника.")}
          </p>
          <div className="auth__tags" aria-label={t("Программы Академии")}>
            {TAGS.map((tag) => (
              <span className="chip chip--on-dark" key={tag}>
                {t(tag)}
              </span>
            ))}
          </div>
        </div>

        <ul className="auth__perks">
          {PERKS.map((perk) => (
            <li key={perk.text}>
              <span className="auth__perk-icon" aria-hidden="true">
                <Icon name={perk.icon} strokeWidth={1.7} />
              </span>
              <span>{t(perk.text)}</span>
            </li>
          ))}
        </ul>

        <ul className="auth__stats">
          {STATS.map(([value, label]) => (
            <li key={label}>
              <b>{value}</b>
              <span>{t(label)}</span>
            </li>
          ))}
        </ul>

        <p className="auth__aside-foot">
          {t("Забыли почту от аккаунта?")}{" "}
          <a href="mailto:academy@infotecs.ru">academy@infotecs.ru</a>
        </p>
      </aside>

      <section className="auth__card auth__card--login" aria-labelledby="auth-title">
        <div className="auth__head">
          <p className="eyebrow">{t("Вход")}</p>
          <h1 className="auth__title" id="auth-title">
            {step === "password" ? t("Войдите в личный кабинет") : t("Подтвердите вход")}
          </h1>
          <p className="auth__lead">
            {step === "password"
              ? t("Используйте почту, указанную при регистрации.")
              : challenge && challenge.mode === "enroll"
                ? t(
                    "Второй фактор ещё не подключён: перенесите секрет в приложение-аутентификатор и введите первый код — дальше вход будет по коду из приложения."
                  )
                : t(
                    "Введите 6-значный код из приложения-аутентификатора. Если телефон недоступен — введите резервный код."
                  )}
          </p>
        </div>

        {step === "password" ? (
          <>
            <nav className="auth-switch" aria-label={t("Вход или регистрация")}>
              <Link to="/auth/login" aria-current="page">
                {t("Вход")}
              </Link>
              <Link to="/auth/register">{t("Регистрация")}</Link>
            </nav>

            <form className="form auth-form" noValidate onSubmit={handleSubmit} hidden={success}>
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

              <div className="form__row form__row--split auth-form__meta">
                <label className="check">
                  <input
                    id="login-remember"
                    name="remember"
                    type="checkbox"
                    checked={values.remember}
                    onChange={handleChange}
                  />
                  <span className="check__text">{t("Запомнить меня на этом устройстве")}</span>
                </label>
                <Link className="form__link" to="/auth/recover">
                  {t("Забыли пароль?")}
                </Link>
              </div>

              <button
                className={"btn btn--accent btn--lg btn--block auth-submit" + (busy ? " is-loading" : "")}
                type="submit"
                disabled={busy}
                aria-busy={busy ? "true" : undefined}
              >
                <span>{t("Продолжить")}</span>
                <Icon name="arrow" strokeWidth={1.8} />
              </button>

              <p className="form__foot">
                {t("Нет аккаунта?")} <Link to="/auth/register">{t("Зарегистрироваться")}</Link>
              </p>
            </form>

            <p className="auth-hint-note">
              {t(
                "Коды приходят только из приложения-аутентификатора. Если оно ещё не подключено, сервер предложит подключить его при этом входе."
              )}
            </p>
          </>
        ) : (
          <form className="form auth-form auth-otp" noValidate onSubmit={handleVerify} hidden={success}>
            <div className="auth-otp__head">
              <button className="auth-back auth-otp__back" type="button" onClick={resetStep}>
                <Icon name="arrowLeft" strokeWidth={1.8} />
                {t("Изменить почту или пароль")}
              </button>
              <span className="auth-step">{t("Шаг 2 из 2")}</span>
            </div>

            <FormAlert message={alert} />

            {challenge && challenge.mode === "enroll" && challenge.totp ? (
              <TotpEnrollmentPanel enrollment={challenge.totp} />
            ) : null}

            <TotpCodeField
              id="login-code"
              value={code}
              onChange={(next) => {
                setCode(next);
                if (codeError) setCodeError("");
              }}
              error={codeError}
              disabled={busy}
            />

            <button
              className={"btn btn--accent btn--lg btn--block auth-submit" + (busy ? " is-loading" : "")}
              type="submit"
              disabled={busy}
              aria-busy={busy ? "true" : undefined}
            >
              <span>{t("Подтвердить")}</span>
              <Icon name="check" strokeWidth={2} />
            </button>

            <p className="auth-otp__status" role="status">
              {challenge && challenge.mode === "enroll"
                ? t("После подключения покажутся резервные коды — сохраните их.")
                : t("Код меняется каждые 30 секунд. Если приложение недоступно — используйте резервный код.")}
            </p>
          </form>
        )}

        <AuthSuccess
          visible={success}
          title="Вы вошли в личный кабинет"
          titleRef={successTitle}
          actions={
            <>
              <Link className="btn btn--brand" to="/auth/cabinet">
                {t("Открыть личный кабинет")}
              </Link>
              <Link className="btn btn--outline" to="/">
                {t("На главную")}
              </Link>
            </>
          }
          note={
            <>
              {t("Выйти можно в личном кабинете. Если пароль забыт —")}{" "}
              <Link to="/auth/recover">{t("восстановите доступ")}</Link>.
            </>
          }
        >
          Вы вошли. Сессия хранится в защищённой cookie этого браузера — личный кабинет
          уже открыт.
        </AuthSuccess>
      </section>
    </div>
  );
}
