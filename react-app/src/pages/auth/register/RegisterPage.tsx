/**
 * Регистрация участника: профиль, пароль и выбор канала подтверждения (почта
 * или звонок), затем код из 6 цифр. Аккаунт создаётся только после verify —
 * сервер возвращает профиль и открывает сессию (контракт 3.1).
 */

import { useEffect, useRef, useState } from "react";
import { Link, useNavigate, useSearchParams } from "react-router-dom";
import { Icon } from "@/shared/ui/icons";
import {
  OFFLINE_MESSAGE,
  getSession,
  mergeChallenge,
  registerResend,
  registerStart,
  registerVerify,
  setSessionUser,
  toChallenge,
  type OtpChannel,
  type OtpChallenge,
} from "@/features/auth/api";
import { ROLE_BY_ID, type RoleId } from "@/entities/career/model/career";
import { useT } from "@/shared/i18n";
import {
  AuthSuccess,
  CheckField,
  FormAlert,
  PasswordField,
  SelectField,
  TextField,
  fieldError,
  focusField,
} from "@/features/auth/ui/fields";
import {
  ChannelChoice,
  DevCodeNote,
  OtpField,
  OtpTarget,
  ResendButton,
  challengeErrorText,
} from "@/features/auth/ui/otp";

const PERKS = [
  {
    icon: "graduation",
    text: "Подача заявок на гранты и в акселератор онлайн",
  },
  { icon: "chart", text: "Статус рассмотрения и замечания экспертов" },
  { icon: "doc", text: "Документы и договоры по проекту в одном месте" },
];

const FLOW = [
  "Выберите направление и соберите команду до 3 человек",
  "Заполните заявку в кабинете — черновик сохраняется",
  "Эксперты оценивают заявку до 4 недель",
  "При поддержке куратор помогает с договором и планом работ",
];

const STATS = [
  ["2011", "год основания программы"],
  ["49", "проектов реализовано"],
  ["до 4 нед.", "оценка заявки"],
];

const STATUS_OPTIONS = [
  { value: "student", label: "Студент" },
  { value: "postgraduate", label: "Аспирант" },
  { value: "staff", label: "Сотрудник вуза" },
  { value: "company", label: "Сотрудник компании" },
  { value: "other", label: "Другое" },
];

const RULES = {
  first_name: { rule: "name", required: true },
  last_name: { rule: "name", required: true },
  email: { rule: "email", required: true },
  phone: { rule: "phone", required: false },
  organization: { rule: "org", required: true },
  status: { rule: "select", required: true },
  password: { rule: "password", required: true },
  password_confirm: { rule: "confirm", required: true },
  agree: { rule: "agree", required: true },
};

const FIELD_IDS = {
  first_name: "reg-first",
  last_name: "reg-last",
  email: "reg-email",
  phone: "reg-phone",
  organization: "reg-org",
  status: "reg-status",
  password: "reg-password",
  password_confirm: "reg-password2",
  agree: "reg-agree",
};

export default function RegisterPage() {
  const t = useT();
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const intent = (searchParams.get("intent") || "").trim().slice(0, 160);
  const roleParam = searchParams.get("role") || "";
  const intentRole = roleParam && roleParam in ROLE_BY_ID ? ROLE_BY_ID[roleParam as RoleId] : null;
  const [mounted, setMounted] = useState(false);
  const [values, setValues] = useState<any>({
    first_name: "",
    last_name: "",
    email: "",
    phone: "",
    organization: "",
    status: "",
    password: "",
    password_confirm: "",
    agree: false,
    news: false,
  });
  const [errors, setErrors] = useState<any>({});
  const [alert, setAlert] = useState("");
  const [busy, setBusy] = useState(false);
  const [step, setStep] = useState<"form" | "code">("form");
  const [channel, setChannel] = useState<OtpChannel>("email");
  const [challenge, setChallenge] = useState<OtpChallenge | null>(null);
  const [code, setCode] = useState("");
  const [codeError, setCodeError] = useState("");
  const [resendBusy, setResendBusy] = useState(false);
  const [resendStatus, setResendStatus] = useState("");
  const [success, setSuccess] = useState(false);
  const successTitle = useRef<any>(null);

  /* Баннер из навигатора ролей показываем только после монтирования:
     статическая страница собрана без query-параметров. */
  useEffect(() => {
    setMounted(true);
  }, []);

  /* Уже вошли — регистрация не нужна. */
  useEffect(() => {
    let cancelled = false;
    getSession().then((user) => {
      if (!cancelled && user) navigate("/auth/cabinet", { replace: true });
    });
    return () => {
      cancelled = true;
    };
  }, [navigate]);

  useEffect(() => {
    if (!success) return undefined;
    if (successTitle.current) successTitle.current.focus({ preventScroll: true });
    const timer = window.setTimeout(() => {
      navigate("/auth/cabinet", { replace: true });
    }, 1200);
    return () => window.clearTimeout(timer);
  }, [success, navigate]);

  const applyError = (name: string, message: string) => {
    setErrors((prev: any) => {
      const next = { ...prev };
      if (message) next[name] = message;
      else delete next[name];
      return next;
    });
  };

  const validateField = (name: string, vals: any) => {
    const rule = RULES[name as keyof typeof RULES];
    if (!rule) return "";
    return fieldError(rule.rule, vals[name], {
      required: rule.required,
      checked: Boolean(vals[name]),
      password: vals.password,
    });
  };

  const validateAll = (vals: any) => {
    const next: Record<string, string> = {};
    Object.keys(RULES).forEach((name) => {
      const message = validateField(name, vals);
      if (message) next[name] = message;
    });
    return next;
  };

  const handleChange = (event: any) => {
    const { name, value: rawValue, type, checked, tagName } = event.target;
    const value = type === "checkbox" ? checked : rawValue;
    const nextValues = { ...values, [name]: value };
    setValues(nextValues);

    const alwaysCheck = type === "checkbox" || tagName === "SELECT";
    if (alwaysCheck || errors[name]) {
      applyError(name, validateField(name, nextValues));
    }

    /* Пароль изменился — перепроверяем уже показанную ошибку повтора. */
    if (name === "password" && errors.password_confirm) {
      applyError("password_confirm", validateField("password_confirm", nextValues));
    }

    /* Канал «звонок» без валидного телефона недоступен — мягко возвращаем почту. */
    if (name === "phone" && channel === "phone") {
      if (!String(value || "").trim() || fieldError("phone", value)) setChannel("email");
    }
  };

  const handleBlur = (event: any) => {
    const { name } = event.target;
    if (!(name in RULES)) return;
    applyError(name, validateField(name, values));
  };

  /* -------------------------------------------------- шаг 1: профиль */
  const handleSubmit = async (event: any) => {
    event.preventDefault();
    if (busy) return;

    setAlert("");

    const nextErrors = validateAll(values);
    if (channel === "phone" && !String(values.phone || "").trim()) {
      nextErrors.phone = "Для звонка нужен номер телефона.";
    }
    setErrors(nextErrors);

    const firstInvalid = Object.keys(RULES).find((name) => nextErrors[name]);
    if (firstInvalid) {
      setAlert("Проверьте поля, отмеченные красным.");
      focusField(FIELD_IDS[firstInvalid as keyof typeof FIELD_IDS]);
      return;
    }

    setBusy(true);

    let result;
    try {
      result = await registerStart({
        first_name: values.first_name.trim(),
        last_name: values.last_name.trim(),
        email: values.email.trim(),
        phone: values.phone.trim(),
        organization: values.organization.trim(),
        status: values.status,
        password: values.password,
        agree: values.agree === true,
        news: values.news === true,
        program: intent || "",
        program_role: intentRole?.id || "",
        channel,
      });
    } catch {
      setBusy(false);
      setAlert(OFFLINE_MESSAGE);
      return;
    }

    setBusy(false);

    /* Совместимость со старым сервером: сессия выдавалась сразу. */
    if (
      (result.status === 201 || result.status === 200) &&
      result.data &&
      result.data.user &&
      !result.data.challengeId
    ) {
      setSessionUser(result.data.user);
      setSuccess(true);
      return;
    }

    if (result.status === 201 || (result.status === 200 && result.data && result.data.pending)) {
      const nextChallenge = toChallenge(result.data);
      if (!nextChallenge) {
        setAlert("Сервер не вернул параметры подтверждения. Попробуйте ещё раз.");
        return;
      }
      setChallenge(nextChallenge);
      setChannel(nextChallenge.method);
      setCode("");
      setCodeError("");
      setResendStatus("");
      setStep("code");
      return;
    }

    const data = result.data || {};

    if (result.status === 409) {
      applyError("email", "Этот адрес уже зарегистрирован.");
      setAlert("Аккаунт с этим адресом уже существует. Войдите или восстановите пароль.");
      focusField(FIELD_IDS.email);
      return;
    }

    if (result.status === 422) {
      const details = Array.isArray(data.details) ? data.details : [];
      if (details.length) {
        setErrors((prev: any) => {
          const next = { ...prev };
          details.forEach((item: any) => {
            if (item && item.field) {
              next[item.field] = item.message || "Проверьте поле.";
            }
          });
          return next;
        });
      }
      setAlert(
        typeof data.error === "string" && data.error ? data.error : "Проверьте поля формы."
      );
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

  /* --------------------------------------------------- шаг 2: код */
  const handleVerify = async (event: any) => {
    event.preventDefault();
    if (busy || !challenge) return;

    setCodeError("");
    setAlert("");

    const message = fieldError("code", code);
    if (message) {
      setCodeError(message);
      focusField("reg-code");
      return;
    }

    setBusy(true);

    let result;
    try {
      result = await registerVerify(challenge.challengeId, code);
    } catch {
      setBusy(false);
      setCodeError(OFFLINE_MESSAGE);
      return;
    }

    setBusy(false);

    if (result.status === 200 && result.data && result.data.user) {
      setSessionUser(result.data.user);
      setValues((prev: any) => ({ ...prev, password: "", password_confirm: "" }));
      setSuccess(true);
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

  const handleResend = async () => {
    if (!challenge || resendBusy) return;
    setResendBusy(true);
    setResendStatus("");
    setCodeError("");

    let result;
    try {
      result = await registerResend(challenge.challengeId);
    } catch {
      setResendBusy(false);
      setResendStatus(OFFLINE_MESSAGE);
      return;
    }

    setResendBusy(false);
    setCode("");

    if (result.status === 200) {
      setChallenge((prev) => mergeChallenge(prev, result.data));
      setResendStatus("Код отправлен повторно.");
      return;
    }

    if (result.status === 410) {
      resetStep();
      return;
    }

    setResendStatus(challengeErrorText(result, t) || OFFLINE_MESSAGE);
  };

  const resetStep = () => {
    setStep("form");
    setChallenge(null);
    setCode("");
    setCodeError("");
    setAlert("");
    setResendStatus("");
  };

  return (
    <div className="container auth__inner auth__inner--register">
      <aside className="auth__aside auth__aside--register" aria-labelledby="aside-title">
        <div className="auth__aside-head">
          <p className="eyebrow">
            <span className="eyebrow__num">02</span> {t("Аккаунт участника")}
          </p>
          <h2 className="auth__aside-title" id="aside-title">
            {t("Один аккаунт — все программы Академии")}
          </h2>
          <p className="auth__aside-lead">
            {t("Стажировки, гранты до 1 000 000 ₽ и акселератор: заявки, статусы и документы — в одном личном кабинете.")}
          </p>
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

        <div className="auth__flow">
          <p className="auth__flow-title">{t("Как проходит заявка")}</p>
          <ol className="auth__flow-list">
            {FLOW.map((text, index) => (
              <li key={text}>
                <span className="auth__flow-num">{String(index + 1).padStart(2, "0")}</span>
                <span>{t(text)}</span>
              </li>
            ))}
          </ol>
        </div>

        <ul className="auth__stats">
          {STATS.map(([value, label]) => (
            <li key={label}>
              <b>{t(value)}</b>
              <span>{t(label)}</span>
            </li>
          ))}
        </ul>

        <p className="auth__aside-foot">
          {t("Нужна помощь?")} <a href="mailto:academy@infotecs.ru">academy@infotecs.ru</a>
        </p>
      </aside>

      <section className="auth__card auth__card--register" aria-labelledby="auth-title">
        <div className="auth__head">
          <p className="eyebrow">{t("Регистрация")}</p>
          <h1 className="auth__title" id="auth-title">
            {step === "form" ? t("Создайте аккаунт участника") : t("Подтвердите аккаунт")}
          </h1>
          <p className="auth__lead">
            {step === "form"
              ? t("Заполните профиль — он понадобится для заявок на гранты, в акселератор и на стажировку.")
              : t("Введите код из 6 цифр, который мы отправили. Аккаунт создаётся после подтверждения.")}
          </p>
        </div>

        {mounted && intent ? (
          <div className="auth-intent" role="status">
            <span className="auth-intent__icon" aria-hidden="true">
              <Icon name="compass" />
            </span>
            <div>
              <b>{t("Заявка из навигатора ролей")}</b>
              <p>{intent}</p>
              {intentRole ? (
                <small>
                  {t("Роль:")} {intentRole.title}
                </small>
              ) : null}
            </div>
          </div>
        ) : null}

        {step === "form" ? (
          <>
            <nav className="auth-switch" aria-label={t("Вход или регистрация")}>
              <Link to="/auth/login">{t("Вход")}</Link>
              <Link to="/auth/register" aria-current="page">
                {t("Регистрация")}
              </Link>
            </nav>

            <form className="form auth-form" noValidate onSubmit={handleSubmit} hidden={success}>
              <FormAlert message={alert} />

              <fieldset className="form__group">
                <legend className="form__legend">
                  <span className="form__legend-num">01</span> {t("Личные данные")}
                </legend>
                <div className="form__row form__row--2">
                  <TextField
                    id="reg-first"
                    name="first_name"
                    label="Имя"
                    autoComplete="given-name"
                    placeholder="Анна"
                    required
                    value={values.first_name}
                    onChange={handleChange}
                    onBlur={handleBlur}
                    error={errors.first_name}
                  />
                  <TextField
                    id="reg-last"
                    name="last_name"
                    label="Фамилия"
                    autoComplete="family-name"
                    placeholder="Иванова"
                    required
                    value={values.last_name}
                    onChange={handleChange}
                    onBlur={handleBlur}
                    error={errors.last_name}
                  />
                </div>

                <div className="form__row form__row--2">
                  <TextField
                    id="reg-email"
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
                  <TextField
                    id="reg-phone"
                    name="phone"
                    label="Телефон"
                    type="tel"
                    autoComplete="tel"
                    inputMode="tel"
                    placeholder="+7 (900) 000-00-00"
                    value={values.phone}
                    onChange={handleChange}
                    onBlur={handleBlur}
                    error={errors.phone}
                  />
                </div>
              </fieldset>

              <fieldset className="form__group">
                <legend className="form__legend">
                  <span className="form__legend-num">02</span> {t("Учёба или работа")}
                </legend>
                <div className="form__row form__row--2">
                  <TextField
                    id="reg-org"
                    name="organization"
                    label="Вуз или организация"
                    autoComplete="organization"
                    placeholder="МГТУ им. Н. Э. Баумана"
                    required
                    value={values.organization}
                    onChange={handleChange}
                    onBlur={handleBlur}
                    error={errors.organization}
                  />
                  <SelectField
                    id="reg-status"
                    name="status"
                    label="Статус участника"
                    placeholder="Выберите статус"
                    required
                    options={STATUS_OPTIONS}
                    value={values.status}
                    onChange={handleChange}
                    onBlur={handleBlur}
                    error={errors.status}
                  />
                </div>
              </fieldset>

              <fieldset className="form__group">
                <legend className="form__legend">
                  <span className="form__legend-num">03</span> {t("Пароль")}
                </legend>
                <div className="form__row form__row--2 auth-form__passwords">
                  <PasswordField
                    id="reg-password"
                    name="password"
                    label="Пароль"
                    autoComplete="new-password"
                    required
                    strength
                    value={values.password}
                    onChange={handleChange}
                    onBlur={handleBlur}
                    error={errors.password}
                  />
                  <PasswordField
                    id="reg-password2"
                    name="password_confirm"
                    label="Повторите пароль"
                    autoComplete="new-password"
                    required
                    value={values.password_confirm}
                    onChange={handleChange}
                    onBlur={handleBlur}
                    error={errors.password_confirm}
                  />
                </div>
              </fieldset>

              <fieldset className="form__group">
                <legend className="form__legend">
                  <span className="form__legend-num">04</span> {t("Подтверждение аккаунта")}
                </legend>
                <ChannelChoice
                  value={channel}
                  onChange={setChannel}
                  phoneAvailable={
                    Boolean(String(values.phone || "").trim()) &&
                    !fieldError("phone", values.phone)
                  }
                />
                <p className="field__hint">
                  {t("Код придёт на выбранный канал. Изменить его можно до отправки кода.")}
                </p>
              </fieldset>

              <div className="form__consents">
                <CheckField
                  id="reg-agree"
                  name="agree"
                  required
                  checked={values.agree}
                  onChange={handleChange}
                  error={errors.agree}
                >
                  {t("Согласен на")}{" "}
                  <Link to="/privacy">{t("обработку персональных данных")}</Link>{" "}
                  {t("и принимаю условия участия в программах Академии.")}
                </CheckField>

                <div className="field field--check">
                  <label className="check">
                    <input
                      id="reg-news"
                      name="news"
                      type="checkbox"
                      checked={values.news}
                      onChange={handleChange}
                    />
                    <span className="check__text">
                      {t("Хочу получать новости Академии — не чаще раза в месяц.")}
                    </span>
                  </label>
                </div>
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
                {t("Уже есть аккаунт?")} <Link to="/auth/login">{t("Войти")}</Link>
              </p>
            </form>
          </>
        ) : (
          <form className="form auth-form auth-otp" noValidate onSubmit={handleVerify} hidden={success}>
            <div className="auth-otp__head">
              <button className="auth-back auth-otp__back" type="button" onClick={resetStep}>
                <Icon name="arrowLeft" strokeWidth={1.8} />
                {t("Изменить данные")}
              </button>
              <span className="auth-step">{t("Шаг 2 из 2")}</span>
            </div>

            <OtpTarget challenge={challenge} />

            <FormAlert message={alert} />

            <OtpField
              id="reg-code"
              value={code}
              onChange={(next) => {
                setCode(next);
                if (codeError) setCodeError("");
              }}
              error={codeError}
              disabled={busy}
            />

            <DevCodeNote code={challenge ? challenge.devCode : undefined} />

            <button
              className={"btn btn--accent btn--lg btn--block auth-submit" + (busy ? " is-loading" : "")}
              type="submit"
              disabled={busy}
              aria-busy={busy ? "true" : undefined}
            >
              <span>{t("Подтвердить")}</span>
              <Icon name="check" strokeWidth={2} />
            </button>

            <div className="auth-otp__actions">
              <ResendButton challenge={challenge} onResend={() => void handleResend()} busy={resendBusy} />
              <p className="auth-otp__status" role="status">
                {t(resendStatus)}
              </p>
            </div>
          </form>
        )}

        <AuthSuccess
          visible={success}
          title="Аккаунт создан"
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
              {t("Выйти можно в личном кабинете. Вопросы —")}{" "}
              <a href="mailto:academy@infotecs.ru">academy@infotecs.ru</a>.
            </>
          }
        >
          Канал подтверждён, профиль сохранён. Вы вошли — личный кабинет откроется
          автоматически.
        </AuthSuccess>
      </section>
    </div>
  );
}
