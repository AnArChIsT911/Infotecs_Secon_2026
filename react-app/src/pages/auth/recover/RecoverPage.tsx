/**
 * Восстановление пароля. Повторяет build/auth-module/recover.html:
 * демонстрационный прототип — запрос на сервер не уходит, после короткой
 * паузы показывается панель «Письмо отправлено» с введённым адресом.
 */

import { useEffect, useRef, useState } from "react";
import { Link } from "react-router-dom";
import { Icon } from "@/shared/ui/icons";
import {
  AuthSuccess,
  DemoNote,
  FormAlert,
  TextField,
  fieldError,
  focusField,
} from "@/features/auth/ui/fields";

const PERKS = [
  "Одна ссылка — новый пароль, старый перестаёт работать",
  "Черновики заявок и документы сохраняются",
  "Почта недоступна? Поможем вручную",
];

const STATS = [
  ["2011", "год основания программы"],
  ["500", "заявок рассмотрено"],
  ["5", "городов присутствия"],
];

const EMAIL_ID = "recover-email";

export default function RecoverPage() {
  const [email, setEmail] = useState("");
  const [error, setError] = useState("");
  const [alert, setAlert] = useState("");
  const [busy, setBusy] = useState(false);
  const [success, setSuccess] = useState(false);
  const [sentEmail, setSentEmail] = useState("");
  const successTitle = useRef(null);
  const timerRef = useRef(0);
  const focusEmailRef = useRef(false);

  useEffect(() => () => window.clearTimeout(timerRef.current), []);

  /* Фокус: на заголовке успеха, а после «Отправить ещё раз» — на почте. */
  useEffect(() => {
    if (success) {
      if (successTitle.current) successTitle.current.focus({ preventScroll: true });
      return;
    }
    if (focusEmailRef.current) {
      focusEmailRef.current = false;
      focusField(EMAIL_ID);
    }
  }, [success]);

  const handleChange = (event) => {
    const value = event.target.value;
    setEmail(value);
    if (error) setError(fieldError("email", value, { required: true }));
  };

  const handleBlur = (event) => {
    setError(fieldError("email", event.target.value, { required: true }));
  };

  const handleSubmit = (event) => {
    event.preventDefault();
    if (busy) return;

    setAlert("");

    const message = fieldError("email", email, { required: true });
    setError(message);

    if (message) {
      setAlert("Проверьте поля, отмеченные красным.");
      focusField(EMAIL_ID);
      return;
    }

    setBusy(true);
    timerRef.current = window.setTimeout(() => {
      setBusy(false);
      setSentEmail(email.trim());
      setSuccess(true);
    }, 600);
  };

  const handleRetry = () => {
    focusEmailRef.current = true;
    setSuccess(false);
    setEmail("");
    setError("");
    setAlert("");
  };

  return (
    <div className="container auth__inner">
      <aside className="auth__aside" aria-labelledby="aside-title">
        <div className="auth__aside-head">
          <p className="eyebrow">
            <span className="eyebrow__num">01</span> Доступ к аккаунту
          </p>
          <h2 className="auth__aside-title" id="aside-title">
            Верните доступ без звонков и заявок
          </h2>
          <p className="auth__aside-lead">
            Ссылка для смены пароля приходит на почту, указанную при регистрации, и
            действует 30 минут.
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
          Помощь: <a href="mailto:academy@infotecs.ru">academy@infotecs.ru</a>
        </p>
      </aside>

      <section className="auth__card" aria-labelledby="auth-title">
        <Link className="auth-back" to="/auth/login">
          <Icon name="arrowLeft" strokeWidth={1.8} />
          К входу
        </Link>

        <div className="auth__head">
          <p className="eyebrow">Восстановление</p>
          <h1 className="auth__title" id="auth-title">
            Забыли пароль?
          </h1>
          <p className="auth__lead">
            Укажите почту аккаунта — отправим ссылку для смены пароля.
          </p>
        </div>

        <form className="form" noValidate onSubmit={handleSubmit} hidden={success}>
          <FormAlert message={alert} />

          <TextField
            id={EMAIL_ID}
            name="email"
            label="Электронная почта"
            type="email"
            autoComplete="email"
            inputMode="email"
            placeholder="name@university.ru"
            required
            hint="Почта, на которую зарегистрирован аккаунт участника."
            value={email}
            onChange={handleChange}
            onBlur={handleBlur}
            error={error}
          />

          <button
            className={"btn btn--accent btn--lg btn--block" + (busy ? " is-loading" : "")}
            type="submit"
            disabled={busy}
            aria-busy={busy ? "true" : undefined}
          >
            <span>Отправить ссылку</span>
            <Icon name="arrow" strokeWidth={1.8} />
          </button>

          <p className="form__foot">
            Вспомнили пароль? <Link to="/auth/login">Войти</Link>
          </p>
        </form>

        <AuthSuccess
          visible={success}
          title="Письмо отправлено"
          titleRef={successTitle}
          icon="mail"
          iconStroke={1.8}
          actions={
            <>
              <Link className="btn btn--brand" to="/auth/login">
                Вернуться к входу
              </Link>
              <button className="btn btn--outline" type="button" onClick={handleRetry}>
                Отправить ещё раз
              </button>
            </>
          }
          note={
            <>
              Письма нет дольше 5 минут? Проверьте «Спам» или напишите на{" "}
              <a href="mailto:academy@infotecs.ru">academy@infotecs.ru</a>.
            </>
          }
        >
          Если аккаунт с адресом <b>{sentEmail}</b> существует, на него придёт ссылка
          для смены пароля. Она действует 30 минут.
        </AuthSuccess>

        <DemoNote>Демонстрационный прототип: письмо не отправляется.</DemoNote>
      </section>
    </div>
  );
}
