/**
 * Вход в админ-панель: почта и пароль администратора → одноразовый код на
 * e-mail админа → cookie сессии academy_admin. Пароль и сессия проверяются
 * только на сервере: в браузере нет ни хеша, ни локального «пароля по
 * умолчанию». Любая ошибка 401 сбрасывает шаг к вводу почты и пароля.
 */

import { useEffect, useRef, useState } from "react";
import {
  adminLogin,
  adminLoginResend,
  adminLoginVerify,
  isUnauthorized,
  SITE_URL,
} from "@/admin/shared/lib/api";
import { LOGO_MARK } from "@/admin/widgets/AdminIcon";

type Step = "password" | "code";

function formatCountdown(totalSeconds: number): string {
  const seconds = Math.max(0, Math.floor(Number(totalSeconds) || 0));
  const minutes = Math.floor(seconds / 60);
  return `${String(minutes).padStart(2, "0")}:${String(seconds % 60).padStart(2, "0")}`;
}

/** Текст ошибки серверного входа: без деталей, понятный администратору. */
function loginErrorText(error: any, step: Step): string {
  if (!error) return "Не удалось выполнить запрос. Попробуйте ещё раз.";
  if (error.code === "ADMIN_NOT_CONFIGURED") {
    return "Вход в админ-панель не настроен на сервере.";
  }
  if (error.status === 429) {
    return "Слишком много попыток. Попробуйте через несколько минут.";
  }
  if (isUnauthorized(error)) {
    return step === "code"
      ? "Неверный или просроченный код подтверждения."
      : "Неверная почта или пароль.";
  }
  if (error.status === 403) {
    return "Запрос отклонён. Обновите страницу и попробуйте ещё раз.";
  }
  if (!error.status) {
    return "Сервер недоступен. Проверьте соединение и попробуйте ещё раз.";
  }
  return typeof error.message === "string" && error.message
    ? error.message
    : "Не удалось выполнить запрос. Попробуйте ещё раз.";
}

export default function LoginGate({
  onLogin,
  initialError = "",
}: {
  onLogin: (admin: { email: string }) => void;
  initialError?: string;
}) {
  const [step, setStep] = useState<Step>("password");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState(initialError);
  const [busy, setBusy] = useState(false);
  const [challenge, setChallenge] = useState<any>(null);
  const [code, setCode] = useState("");
  const [codeError, setCodeError] = useState("");
  const [resendLeft, setResendLeft] = useState(0);
  const [resendStatus, setResendStatus] = useState("");
  const [resendBusy, setResendBusy] = useState(false);
  const emailRef = useRef<HTMLInputElement | null>(null);
  const passwordRef = useRef<HTMLInputElement | null>(null);
  const codeRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      const node = step === "code" ? codeRef.current : emailRef.current;
      if (node) node.focus({ preventScroll: true });
    }, 60);
    return () => window.clearTimeout(timer);
  }, [step]);

  /* Таймер повторной отправки кода. */
  useEffect(() => {
    if (!challenge) {
      setResendLeft(0);
      return undefined;
    }
    setResendLeft(Math.max(0, Number(challenge.resendIn) || 0));
  }, [challenge]);

  const counting = resendLeft > 0;

  useEffect(() => {
    if (!counting) return undefined;
    const timer = window.setInterval(() => {
      setResendLeft((current) => (current > 0 ? current - 1 : 0));
    }, 1000);
    return () => window.clearInterval(timer);
  }, [counting]);

  const showChallenge = (data: any) => {
    setChallenge(data);
    setCode("");
    setCodeError("");
    setResendStatus("");
    setError("");
    setPassword("");
    setStep("code");
  };

  const resetToPassword = () => {
    setStep("password");
    setChallenge(null);
    setCode("");
    setCodeError("");
    setResendStatus("");
    setError("");
  };

  async function handleCredentials(event: React.FormEvent) {
    event.preventDefault();
    if (busy) return;
    setError("");

    if (!email.trim()) {
      setError("Укажите почту администратора.");
      if (emailRef.current) emailRef.current.focus({ preventScroll: true });
      return;
    }
    if (!password) {
      setError("Укажите пароль.");
      if (passwordRef.current) passwordRef.current.focus({ preventScroll: true });
      return;
    }

    setBusy(true);
    try {
      const data = await adminLogin(email.trim(), password);
      if (data && data.pending && data.challengeId) {
        setBusy(false);
        showChallenge(data);
        return;
      }
      if (data && data.admin) {
        setBusy(false);
        onLogin(data.admin);
        return;
      }
      setBusy(false);
      setError("Сервер не вернул параметры подтверждения. Попробуйте ещё раз.");
    } catch (loginFailure) {
      setBusy(false);
      setError(loginErrorText(loginFailure, "password"));
    }
  }

  async function handleCode(event: React.FormEvent) {
    event.preventDefault();
    if (busy || !challenge) return;
    setCodeError("");

    if (!/^\d{6}$/.test(code)) {
      setCodeError("Введите код из 6 цифр.");
      if (codeRef.current) codeRef.current.focus({ preventScroll: true });
      return;
    }

    setBusy(true);
    try {
      const data = await adminLoginVerify(challenge.challengeId, code);
      setBusy(false);
      if (data && data.admin) {
        onLogin(data.admin);
        return;
      }
      setCodeError("Не удалось подтвердить вход. Попробуйте ещё раз.");
    } catch (codeFailure: any) {
      setBusy(false);
      const details = codeFailure && codeFailure.details;
      if (codeFailure && codeFailure.code === "OTP_INVALID") {
        const attempts = details && Number(details.attemptsLeft);
        setCodeError(
          attempts > 0
            ? `Неверный код подтверждения. Осталось попыток: ${attempts}`
            : "Неверный код подтверждения."
        );
        return;
      }
      if (codeFailure && codeFailure.status === 410) {
        setCodeError("Код истёк. Запросите новый.");
        return;
      }
      if (isUnauthorized(codeFailure)) {
        resetToPassword();
        setError("Сессия входа истекла. Введите почту и пароль заново.");
        return;
      }
      setCodeError(loginErrorText(codeFailure, "code"));
    }
  }

  async function handleResend() {
    if (!challenge || resendBusy) return;
    setResendBusy(true);
    setResendStatus("");
    setCodeError("");
    try {
      const data = await adminLoginResend(challenge.challengeId);
      setResendBusy(false);
      if (data && data.expiresIn !== undefined) {
        setChallenge({ ...challenge, ...data });
        setResendStatus("Код отправлен повторно.");
        return;
      }
      setResendStatus("Код отправлен повторно.");
    } catch (resendFailure: any) {
      setResendBusy(false);
      if (resendFailure && resendFailure.status === 410) {
        resetToPassword();
        setError("Срок действия кода истёк. Введите почту и пароль заново.");
        return;
      }
      setResendStatus(loginErrorText(resendFailure, "code"));
    }
  }

  return (
    <section className="auth">
      <div className="auth__panel">
        <a className="auth__brand" href={SITE_URL}>
          <span className="auth__mark" aria-hidden="true">
            {LOGO_MARK}
          </span>
          <span>
            <b>ИнфоТеКС</b>
            <span>Академия · CMS</span>
          </span>
        </a>

        <p className="auth__eyebrow">Администрирование сайта</p>
        <h1 className="auth__title">
          {step === "password" ? "Вход в админ-панель" : "Подтверждение входа"}
        </h1>
        <p className="auth__lead">
          {step === "password"
            ? "Введите почту и пароль администратора. Затем мы отправим код подтверждения на почту."
            : "Введите код из 6 цифр, который отправлен на почту администратора."}
        </p>

        {step === "password" ? (
          <form className="auth__form" onSubmit={handleCredentials} noValidate>
            <label className="field">
              <span className="field__label">Электронная почта</span>
              <input
                ref={emailRef}
                id="admin-email"
                className="input"
                type="email"
                name="email"
                autoComplete="username"
                inputMode="email"
                required
                value={email}
                onChange={(event) => setEmail(event.target.value)}
              />
            </label>
            <label className="field">
              <span className="field__label">Пароль</span>
              <input
                ref={passwordRef}
                id="admin-password"
                className="input"
                type="password"
                name="password"
                autoComplete="current-password"
                required
                value={password}
                onChange={(event) => setPassword(event.target.value)}
              />
            </label>
            <p className="auth__error" role="alert">
              {error || "\u00A0"}
            </p>
            <button className="btn btn--brand btn--block" type="submit" disabled={busy}>
              {busy ? "Проверяю…" : "Продолжить"}
            </button>
          </form>
        ) : (
          <form className="auth__form auth-otp" onSubmit={handleCode} noValidate>
            <button className="auth__back auth__back--inline" type="button" onClick={resetToPassword}>
              ← Вернуться к вводу пароля
            </button>

            {challenge && challenge.maskedTarget ? (
              <p className="auth-otp__target">
                Код отправлен на <b>{challenge.maskedTarget}</b>
              </p>
            ) : null}

            <label className="field field--otp">
              <span className="field__label">Код подтверждения</span>
              <input
                ref={codeRef}
                id="admin-code"
                className="input input--otp"
                type="text"
                name="code"
                inputMode="numeric"
                autoComplete="one-time-code"
                pattern="[0-9]*"
                maxLength={6}
                placeholder="000000"
                value={code}
                onChange={(event) => {
                  setCode(event.target.value.replace(/\D/g, "").slice(0, 6));
                  if (codeError) setCodeError("");
                }}
              />
            </label>

            {challenge && challenge.devCode ? (
              <p className="auth-otp__dev">
                <span className="auth-otp__dev-label">devCode</span>
                <code>{challenge.devCode}</code>
              </p>
            ) : null}

            <p className="auth__error" role="alert">
              {codeError || "\u00A0"}
            </p>

            <button className="btn btn--brand btn--block" type="submit" disabled={busy}>
              {busy ? "Проверяю…" : "Подтвердить"}
            </button>

            <div className="auth-otp__actions">
              <button
                className="btn btn--ghost btn--sm"
                type="button"
                onClick={handleResend}
                disabled={resendBusy || counting}
              >
                {resendBusy
                  ? "Отправляю…"
                  : counting
                    ? `Отправить ещё раз · ${formatCountdown(resendLeft)}`
                    : "Отправить ещё раз"}
              </button>
              <p className="auth-otp__status" role="status">
                {resendStatus}
              </p>
            </div>
          </form>
        )}

        <a className="auth__back" href={SITE_URL}>
          ← Вернуться на сайт
        </a>
      </div>
    </section>
  );
}
