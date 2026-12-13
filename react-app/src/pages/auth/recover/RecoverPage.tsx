/**
 * Восстановление пароля: почта → код из письма и новый пароль → «Пароль
 * изменён». Сервер отвечает 200 на любой адрес (анти-энумерация), пароль
 * меняется только после верного кода (контракт 3.3).
 */

import { useEffect, useRef, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { Icon } from "@/shared/ui/icons";
import {
  OFFLINE_MESSAGE,
  recoverStart,
  recoverVerify,
  toChallenge,
  type OtpChallenge,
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
import {
  DevCodeNote,
  OtpField,
  OtpTarget,
  ResendButton,
  challengeErrorText,
} from "@/features/auth/ui/otp";

const TRUST = [
  { icon: "mail", text: "Код приходит на почту аккаунта" },
  { icon: "key", text: "Новый пароль — только после верного кода" },
  { icon: "shield", text: "После смены пароля все сессии завершаются" },
];

const EMAIL_ID = "recover-email";

export default function RecoverPage() {
  const t = useT();
  const navigate = useNavigate();
  const [step, setStep] = useState<"email" | "code">("email");
  const [email, setEmail] = useState("");
  const [emailError, setEmailError] = useState("");
  const [alert, setAlert] = useState("");
  const [busy, setBusy] = useState(false);
  const [challenge, setChallenge] = useState<OtpChallenge | null>(null);
  const [code, setCode] = useState("");
  const [codeError, setCodeError] = useState("");
  const [passwords, setPasswords] = useState({ password: "", confirm: "" });
  const [passwordErrors, setPasswordErrors] = useState<any>({});
  const [resendBusy, setResendBusy] = useState(false);
  const [resendStatus, setResendStatus] = useState("");
  const [success, setSuccess] = useState(false);
  const successTitle = useRef<any>(null);

  useEffect(() => {
    if (!success) return undefined;
    if (successTitle.current) successTitle.current.focus({ preventScroll: true });
    return undefined;
  }, [success]);

  const handleEmailChange = (event: any) => {
    const value = event.target.value;
    setEmail(value);
    if (emailError) setEmailError(fieldError("email", value, { required: true }));
  };

  const handleEmailBlur = (event: any) => {
    setEmailError(fieldError("email", event.target.value, { required: true }));
  };

  /* ------------------------------------------- шаг 1: почта аккаунта */
  const handleStart = async (event: any) => {
    event.preventDefault();
    if (busy) return;

    setAlert("");

    const message = fieldError("email", email, { required: true });
    setEmailError(message);

    if (message) {
      setAlert("Проверьте поля, отмеченные красным.");
      focusField(EMAIL_ID);
      return;
    }

    setBusy(true);

    let result;
    try {
      result = await recoverStart(email.trim(), "email");
    } catch {
      setBusy(false);
      setAlert(OFFLINE_MESSAGE);
      return;
    }

    setBusy(false);

    if (result.status === 200 && toChallenge(result.data)) {
      const nextChallenge = toChallenge(result.data);
      setChallenge(nextChallenge);
      setCode("");
      setCodeError("");
      setResendStatus("");
      setPasswordErrors({});
      setStep("code");
      return;
    }

    const data = result.data || {};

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

  /* ----------------------------- шаг 2: код и новый пароль */
  const validatePasswords = () => {
    const next: Record<string, string> = {};
    const passwordMessage = fieldError("password", passwords.password, { required: true });
    if (passwordMessage) next.password = passwordMessage;
    const confirmMessage = passwords.confirm
      ? passwords.password === passwords.confirm
        ? ""
        : "Пароли не совпадают."
      : "Повторите новый пароль.";
    if (confirmMessage) next.confirm = confirmMessage;
    return next;
  };

  const handleVerify = async (event: any) => {
    event.preventDefault();
    if (busy || !challenge) return;

    setAlert("");
    setCodeError("");

    const codeMessage = fieldError("code", code);
    const nextPasswordErrors = validatePasswords();
    setPasswordErrors(nextPasswordErrors);

    if (codeMessage) {
      setCodeError(codeMessage);
      focusField("recover-code");
      return;
    }
    if (Object.keys(nextPasswordErrors).length) {
      setAlert("Проверьте поля, отмеченные красным.");
      focusField(nextPasswordErrors.password ? "recover-password" : "recover-password2");
      return;
    }

    setBusy(true);

    let result;
    try {
      result = await recoverVerify(challenge.challengeId, code, passwords.password);
    } catch {
      setBusy(false);
      setCodeError(OFFLINE_MESSAGE);
      return;
    }

    setBusy(false);

    if (result.status === 200) {
      setPasswords({ password: "", confirm: "" });
      setSuccess(true);
      return;
    }

    if (
      result.status === 422 &&
      Array.isArray(result.data && result.data.details) &&
      result.data.details.length
    ) {
      const next: Record<string, string> = {};
      result.data.details.forEach((item: any) => {
        if (item && item.field) next[item.field] = item.message || "Проверьте поле.";
      });
      setPasswordErrors(next);
      return;
    }

    const text = challengeErrorText(result, t);
    if (text) {
      setCodeError(text);
      return;
    }

    setCodeError(OFFLINE_MESSAGE);
  };

  const handleResend = async () => {
    if (resendBusy) return;
    setResendBusy(true);
    setResendStatus("");
    setCodeError("");

    let result;
    try {
      result = await recoverStart(email.trim(), "email");
    } catch {
      setResendBusy(false);
      setResendStatus(OFFLINE_MESSAGE);
      return;
    }

    setResendBusy(false);
    setCode("");

    if (result.status === 200 && toChallenge(result.data)) {
      setChallenge(toChallenge(result.data));
      setResendStatus("Код отправлен повторно.");
      return;
    }

    setResendStatus(challengeErrorText(result, t) || OFFLINE_MESSAGE);
  };

  const resetStep = () => {
    setStep("email");
    setChallenge(null);
    setCode("");
    setCodeError("");
    setPasswordErrors({});
    setResendStatus("");
  };

  /* Анти-энумерация: для неизвестной почты сервер отдаёт maskedTarget "***" —
     не утверждаем, что аккаунт существует. */
  const masked = challenge ? challenge.maskedTarget : "";
  const hiddenTarget = !masked || masked === "***";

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
              {step === "email" ? t("Забыли пароль?") : t("Код и новый пароль")}
            </h1>
            <p className="auth__lead">
              {step === "email"
                ? t("Укажите почту аккаунта — отправим код для смены пароля.")
                : hiddenTarget
                  ? t("Если аккаунт с таким адресом существует, код отправлен на его почту.")
                  : t("Введите код из письма и придумайте новый пароль.")}
            </p>
          </div>

          {step === "email" ? (
            <form className="form auth-form" noValidate onSubmit={handleStart} hidden={success}>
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
                onChange={handleEmailChange}
                onBlur={handleEmailBlur}
                error={emailError}
              />

              <button
                className={"btn btn--accent btn--lg btn--block auth-submit" + (busy ? " is-loading" : "")}
                type="submit"
                disabled={busy}
                aria-busy={busy ? "true" : undefined}
              >
                <span>{t("Получить код")}</span>
                <Icon name="arrow" strokeWidth={1.8} />
              </button>

              <p className="form__foot">
                {t("Вспомнили пароль?")} <Link to="/auth/login">{t("Войти")}</Link>
              </p>
            </form>
          ) : (
            <form className="form auth-form auth-otp" noValidate onSubmit={handleVerify} hidden={success}>
              <div className="auth-otp__head">
                <button className="auth-back auth-otp__back" type="button" onClick={resetStep}>
                  <Icon name="arrowLeft" strokeWidth={1.8} />
                  {t("Указать другую почту")}
                </button>
                <span className="auth-step">{t("Шаг 2 из 2")}</span>
              </div>

              {hiddenTarget ? null : <OtpTarget challenge={challenge} />}

              <FormAlert message={alert} />

              <OtpField
                id="recover-code"
                value={code}
                onChange={(next) => {
                  setCode(next);
                  if (codeError) setCodeError("");
                }}
                error={codeError}
                disabled={busy}
              />

              <DevCodeNote code={challenge ? challenge.devCode : undefined} />

              <div className="auth-otp__divider" role="presentation" />

              <PasswordField
                id="recover-password"
                name="password"
                label="Новый пароль"
                autoComplete="new-password"
                required
                strength
                value={passwords.password}
                onChange={(event: any) => {
                  const next = { ...passwords, password: event.target.value };
                  setPasswords(next);
                  if (passwordErrors.password) {
                    setPasswordErrors((prev: any) => ({
                      ...prev,
                      password: fieldError("password", next.password, { required: true }),
                    }));
                  }
                  if (passwordErrors.confirm && next.confirm) {
                    setPasswordErrors((prev: any) => ({
                      ...prev,
                      confirm: next.password === next.confirm ? "" : "Пароли не совпадают.",
                    }));
                  }
                }}
                error={passwordErrors.password}
              />

              <PasswordField
                id="recover-password2"
                name="confirm"
                label="Повторите новый пароль"
                autoComplete="new-password"
                required
                value={passwords.confirm}
                onChange={(event: any) => {
                  const next = { ...passwords, confirm: event.target.value };
                  setPasswords(next);
                  if (passwordErrors.confirm) {
                    setPasswordErrors((prev: any) => ({
                      ...prev,
                      confirm:
                        next.confirm && next.password !== next.confirm
                          ? "Пароли не совпадают."
                          : "",
                    }));
                  }
                }}
                error={passwordErrors.confirm}
              />

              <button
                className={"btn btn--accent btn--lg btn--block auth-submit" + (busy ? " is-loading" : "")}
                type="submit"
                disabled={busy}
                aria-busy={busy ? "true" : undefined}
              >
                <span>{t("Сохранить новый пароль")}</span>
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
            title="Пароль изменён"
            titleRef={successTitle}
            icon="check"
            iconStroke={2}
            actions={
              <>
                <button
                  className="btn btn--brand"
                  type="button"
                  onClick={() => navigate("/auth/login", { replace: true })}
                >
                  {t("Войти с новым паролем")}
                </button>
                <Link className="btn btn--outline" to="/">
                  {t("На главную")}
                </Link>
              </>
            }
            note={<>{t("Все прежние сессии завершены. Если это были не вы — напишите на")}{" "}
              <a href="mailto:academy@infotecs.ru">academy@infotecs.ru</a>.</>}
          >
            {t("Пароль обновлён. Войдите в личный кабинет с новым паролем.")}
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
