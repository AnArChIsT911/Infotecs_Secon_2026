/**
 * Регистрация участника. Повторяет build/auth-module/register.html и логику
 * auth.js: три группы полей, индикатор надёжности пароля, согласия и
 * POST /api/auth/register с payload в snake_case.
 */

import { useEffect, useRef, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { Icon } from "@/shared/ui/icons";
import { OFFLINE_MESSAGE, getSession, register } from "@/features/auth/api";
import {
  AuthSuccess,
  CheckField,
  DemoNote,
  FormAlert,
  PasswordField,
  SelectField,
  TextField,
  fieldError,
  focusField,
} from "@/features/auth/ui/fields";

const PERKS = [
  "Подача заявок на гранты и в акселератор онлайн",
  "Статус рассмотрения и замечания экспертов",
  "Документы и договоры по проекту в одном месте",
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
  const navigate = useNavigate();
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
  const [success, setSuccess] = useState(false);
  const successTitle = useRef(null);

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

  const applyError = (name, message) => {
    setErrors((prev) => {
      const next = { ...prev };
      if (message) next[name] = message;
      else delete next[name];
      return next;
    });
  };

  const validateField = (name, vals) => {
    const rule = RULES[name];
    if (!rule) return "";
    return fieldError(rule.rule, vals[name], {
      required: rule.required,
      checked: Boolean(vals[name]),
      password: vals.password,
    });
  };

  const validateAll = (vals) => {
    const next = {};
    Object.keys(RULES).forEach((name) => {
      const message = validateField(name, vals);
      if (message) next[name] = message;
    });
    return next;
  };

  const handleChange = (event) => {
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
  };

  const handleBlur = (event) => {
    const { name } = event.target;
    if (!RULES[name]) return;
    applyError(name, validateField(name, values));
  };

  const handleSubmit = async (event) => {
    event.preventDefault();
    if (busy) return;

    setAlert("");

    const nextErrors = validateAll(values);
    setErrors(nextErrors);

    const firstInvalid = Object.keys(RULES).find((name) => nextErrors[name]);
    if (firstInvalid) {
      setAlert("Проверьте поля, отмеченные красным.");
      focusField(FIELD_IDS[firstInvalid]);
      return;
    }

    setBusy(true);

    let result;
    try {
      result = await register({
        first_name: values.first_name.trim(),
        last_name: values.last_name.trim(),
        email: values.email.trim(),
        phone: values.phone.trim(),
        organization: values.organization.trim(),
        status: values.status,
        password: values.password,
        agree: values.agree === true,
        news: values.news === true,
      });
    } catch {
      setBusy(false);
      setAlert(OFFLINE_MESSAGE);
      return;
    }

    setBusy(false);

    if (result.status === 201 || result.status === 200) {
      setValues((prev) => ({ ...prev, password: "", password_confirm: "" }));
      setSuccess(true);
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
        setErrors((prev) => {
          const next = { ...prev };
          details.forEach((item) => {
            if (item && item.field) {
              next[item.field] = item.message || "Проверьте поле.";
            }
          });
          return next;
        });
      }
      setAlert(
        typeof data.error === "string" && data.error
          ? data.error
          : "Проверьте поля формы."
      );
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
            <span className="eyebrow__num">01</span> Аккаунт участника
          </p>
          <h2 className="auth__aside-title" id="aside-title">
            Один аккаунт — все программы Академии
          </h2>
          <p className="auth__aside-lead">
            Стажировки, гранты до 1 000 000 ₽ и акселератор: заявки, статусы и документы
            — в одном личном кабинете.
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

        <div className="auth__flow">
          <p className="auth__flow-title">Как проходит заявка</p>
          <ol className="auth__flow-list">
            {FLOW.map((text, index) => (
              <li key={text}>
                <span className="auth__flow-num">
                  {String(index + 1).padStart(2, "0")}
                </span>
                <span>{text}</span>
              </li>
            ))}
          </ol>
        </div>

        <ul className="auth__stats">
          {STATS.map(([value, label]) => (
            <li key={label}>
              <b>{value}</b>
              <span>{label}</span>
            </li>
          ))}
        </ul>

        <p className="auth__aside-foot">
          Нужна помощь? <a href="mailto:academy@infotecs.ru">academy@infotecs.ru</a>
        </p>
      </aside>

      <section className="auth__card" aria-labelledby="auth-title">
        <div className="auth__head">
          <p className="eyebrow">Регистрация</p>
          <h1 className="auth__title" id="auth-title">
            Создайте аккаунт участника
          </h1>
          <p className="auth__lead">
            Заполните профиль — он понадобится для заявок на гранты, в акселератор и на
            стажировку.
          </p>
        </div>

        <nav className="auth-switch" aria-label="Вход или регистрация">
          <Link to="/auth/login">Вход</Link>
          <Link to="/auth/register" aria-current="page">
            Регистрация
          </Link>
        </nav>

        <form className="form" noValidate onSubmit={handleSubmit} hidden={success}>
          <FormAlert message={alert} />

          <fieldset className="form__group">
            <legend className="form__legend">Учётные данные</legend>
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
            <legend className="form__legend">Учёба или работа</legend>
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
            <legend className="form__legend">Пароль</legend>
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
              Согласен на <Link to="/privacy">обработку персональных данных</Link> и
              принимаю условия участия в программах Академии.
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
                  Хочу получать новости Академии — не чаще раза в месяц.
                </span>
              </label>
            </div>
          </div>

          <button
            className={"btn btn--accent btn--lg btn--block" + (busy ? " is-loading" : "")}
            type="submit"
            disabled={busy}
            aria-busy={busy ? "true" : undefined}
          >
            <span>Создать аккаунт</span>
            <Icon name="arrow" strokeWidth={1.8} />
          </button>

          <p className="form__foot">
            Уже есть аккаунт? <Link to="/auth/login">Войти</Link>
          </p>
        </form>

        <AuthSuccess
          visible={success}
          title="Аккаунт создан"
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
              Выйти можно в личном кабинете. Вопросы —{" "}
              <a href="mailto:academy@infotecs.ru">academy@infotecs.ru</a>.
            </>
          }
        >
          Профиль зашифрован и сохранён на сервере. Вы вошли — личный кабинет откроется
          автоматически, регистрироваться заново не нужно.
        </AuthSuccess>

        <DemoNote>
          Данные формы уходят на сервер и шифруются (AES-256-GCM); в браузере профиль
          не хранится. Локально регистрация работает через <code>npm start</code>.
        </DemoNote>
      </section>
    </div>
  );
}
