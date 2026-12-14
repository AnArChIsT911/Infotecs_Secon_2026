/**
 * Восстановление пароля без почты и звонков: почта аккаунта + код из
 * приложения-аутентификатора (или резервный код) + новый пароль.
 * После смены пароля все сессии аккаунта завершаются.
 */

import { useEffect, useRef, useState } from "react";
import { Link } from "react-router-dom";
import { Icon } from "@/shared/ui/icons";
import { useT } from "@/shared/i18n";
import { OFFLINE_MESSAGE, recoverVerify } from "@/features/auth/api";
import { PHONE_RE } from "@/features/auth/ui/fields";
import {
  AuthSuccess,
  FormAlert,
  PasswordField,
  TextField,
  fieldError,
  focusField,
} from "@/features/auth/ui/fields";
import { TotpCodeField } from "@/features/auth/ui/totp-ui";

const TRUST = [
  { icon: "key", text: "Нужен код из приложения-аутентификатора" },
  { icon: "clock", text: "Каждый резервный код работает один раз" },
  { icon: "doc", text: "После смены пароля все сессии завершаются" },
];

const EMAIL_ID = "recover-email";

export default function RecoverPage() {
  const t = useT();
  const [values, setValues] = useState({ email: "", code: "", password: "", confirm: "" });
  const [errors, setErrors] = useState<any>({});
  const [alert, setAlert] = useState("");
  const [busy, setBusy] = useState(false);
  const [success, setSuccess] = useState(false);
  const successTitle = useRef<any>(null);

  useEffect(() => {
    if (success && successTitle.current) successTitle.current.focus({ preventScroll: true });
  }, [success]);

  const handleChange = (event: any) => {
    const { name, value } = event.target;
    setValues((prev) => ({ ...prev, [name]: value }));
    if (errors[name]) {
      setErrors((prev: any) => {
        const next = { ...prev };
        delete next[name];
        return next;
      });
    }
  };

  const handleSubmit = async (event: any) => {
    event.preventDefault();
    if (busy) return;
    setAlert("");

    const nextErrors: Record<string, string> = {};
    const emailMessage = fieldError("email", values.email, { required: true });
    if (emailMessage) nextErrors.email = emailMessage;
    if (!String(values.code).trim()) nextErrors.code = "Введите код из приложения.";
    const passwordMessage = fieldError("password", values.password);
    if (passwordMessage) nextErrors.password = passwordMessage;
    if (values.password !== values.confirm) nextErrors.confirm = "Пароли не совпадают.";
    setErrors(nextErrors);

    const firstInvalid = Object.keys(nextErrors)[0];
    if (firstInvalid) {
      setAlert("Проверьте поля, отмеченные красным.");
      if (firstInvalid === "email") focusField(EMAIL_ID);
      return;
    }

    setBusy(true);
    let result;
    try {
      result = await recoverVerify(
        values.email.trim(),
        String(values.code).trim(),
        values.password
      );
    } catch {
      setBusy(false);
      setAlert(OFFLINE_MESSAGE);
      return;
    }
    setBusy(false);

    if (result.status === 200) {
      setValues({ email: "", code: "", password: "", confirm: "" });
      setSuccess(true);
      return;
    }

    if (result.status === 422) {
      const details = Array.isArray(result.data.details) ? result.data.details : [];
      if (details.length) {
        setErrors((prev: any) => {
          const next = { ...prev };
          details.forEach((item: any) => {
            if (item && item.field) next[item.field] = item.message || "Проверьте поле.";
          });
          return next;
        });
      }
      setAlert(result.data.error || "Проверьте поля формы.");
      return;
    }

    if (result.status === 401) {
      setErrors({ code: "Неверный код подтверждения." });
      setAlert(
        "Неверный код или аккаунт не найден. Проверьте код в приложении-аутентификаторе."
      );
      return;
    }

    if (result.status === 429) {
      setAlert("Слишком много попыток. Попробуйте через несколько минут.");
      return;
    }

    setAlert(result.data.error || "Не удалось изменить пароль. Попробуйте ещё раз.");
  };

  return (
    <div className="container auth__inner auth__inner--center">
      <div className="auth-recover">
        <section className="auth__card auth__card--glass" aria-labelledby="auth-title">
          <Link className="auth-back auth-back--light" to="/auth/login">
            <Icon name="arrowLeft" strokeWidth={1.8} />
            {t("К входу")}
          </Link>

          <div className="auth__head">
            <p className="eyebrow">{t("Восстановление")}</p>
            <h1 className="auth__title" id="auth-title">
              {t("Сброс пароля")}
            </h1>
            <p className="auth__lead">
              {t(
                "Укажите почту аккаунта, код из приложения-аутентификатора (или резервный код) и новый пароль."
              )}
            </p>
          </div>

          <form className="form auth-form" noValidate onSubmit={handleSubmit} hidden={success}>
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
              value={values.email}
              onChange={handleChange}
              error={errors.email}
            />

            <TotpCodeField
              id="recover-code"
              value={values.code}
              onChange={(next) => handleChange({ target: { name: "code", value: next } })}
              error={errors.code}
              disabled={busy}
            />

            <PasswordField
              id="recover-password"
              name="password"
              label="Новый пароль"
              autoComplete="new-password"
              required
              strength
              value={values.password}
              onChange={handleChange}
              error={errors.password}
            />
            <PasswordField
              id="recover-password2"
              name="confirm"
              label="Повторите новый пароль"
              autoComplete="new-password"
              required
              value={values.confirm}
              onChange={handleChange}
              error={errors.confirm}
            />

            <button
              className={"btn btn--accent btn--lg btn--block auth-submit" + (busy ? " is-loading" : "")}
              type="submit"
              disabled={busy}
              aria-busy={busy ? "true" : undefined}
            >
              <span>{t("Сохранить новый пароль")}</span>
              <Icon name="arrow" strokeWidth={1.8} />
            </button>

            <p className="form__foot">
              {t("Вспомнили пароль?")} <Link to="/auth/login">{t("Войти")}</Link>
            </p>
          </form>

          <AuthSuccess
            visible={success}
            title="Пароль изменён"
            titleRef={successTitle}
            icon="check"
            iconStroke={2}
            actions={
              <Link className="btn btn--brand" to="/auth/login">
                {t("Войти с новым паролем")}
              </Link>
            }
            note={
              <>
                {t("Если код не подходит, проверьте время на телефоне или используйте резервный код.")}
              </>
            }
          >
            {t("Все прежние сессии завершены. Войдите с новым паролем и кодом из приложения.")}
          </AuthSuccess>
        </section>

        <ul className="auth-trust" aria-label={t("Как работает восстановление доступа")}>
          {TRUST.map((item) => (
            <li key={item.text}>
              <span className="auth-trust__icon" aria-hidden="true">
                <Icon name={item.icon} strokeWidth={1.7} />
              </span>
              {t(item.text)}
            </li>
          ))}
        </ul>
      </div>
    </div>
  );
}
