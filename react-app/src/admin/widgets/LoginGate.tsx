/**
 * Вход в админ-панель: почта и пароль администратора → код из
 * приложения-аутентификатора (TOTP) или резервный код. Если второй фактор ещё
 * не подключён (старое хранилище), сервер на этом шаге предложит подключить
 * приложение и подтвердить первый код. Пароль и сессия проверяются только на
 * сервере: в браузере нет ни хеша, ни локального «пароля по умолчанию».
 */

import { useEffect, useRef, useState } from "react";
import {
  adminLogin,
  adminLoginVerify,
  isUnauthorized,
  SITE_URL,
} from "@/admin/shared/lib/api";
import { RecoveryCodesPanel, TotpCodeField, TotpEnrollmentPanel } from "@/features/auth/ui/totp-ui";
import { LOGO_MARK } from "@/admin/widgets/AdminIcon";

type Step = "password" | "code";

function loginErrorText(error: any, step: Step): string {
  if (!error) return "Не удалось выполнить запрос. Попробуйте ещё раз.";
  if (error.code === "ADMIN_NOT_CONFIGURED") {
    return "Вход в админ-панель не настроен на сервере.";
  }
  if (error.status === 429) {
    return "Слишком много попыток. Попробуйте через несколько минут.";
  }
  if (isUnauthorized(error)) {
    if (error.code === "OTP_INVALID") {
      const attempts = Number(error.attemptsLeft);
      return attempts > 0
        ? `Неверный код. Осталось попыток: ${attempts}`
        : "Неверный или просроченный код подтверждения.";
    }
    if (error.code === "LOGIN_EXPIRED") {
      return "Время ввода кода истекло. Начните вход заново.";
    }
    return step === "code"
      ? "Неверный или просроченный код подтверждения."
      : "Неверная почта или пароль.";
  }
  if (error.status === 403) {
    return "Запрос отклонён. Обновите страницу и попробуйте ещё раз.";
  }
  if (error.status === 410) {
    return "Время ввода кода истекло. Начните вход заново.";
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
  const [recoveryCodes, setRecoveryCodes] = useState<string[] | null>(null);
  const [pendingAdmin, setPendingAdmin] = useState<any>(null);
  const emailRef = useRef<HTMLInputElement | null>(null);
  const passwordRef = useRef<HTMLInputElement | null>(null);
  const codeRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      const node =
        step === "code" ? codeRef.current : email ? passwordRef.current : emailRef.current;
      if (node) node.focus({ preventScroll: true });
    }, 60);
    return () => window.clearTimeout(timer);
  }, [step, email]);

  async function handlePasswordSubmit(event: any) {
    event.preventDefault();
    if (busy) return;
    setError("");

    if (!String(email || "").trim()) {
      setError("Введите почту администратора.");
      return;
    }
    if (!String(password || "").trim()) {
      setError("Введите пароль.");
      return;
    }

    setBusy(true);
    try {
      const result = await adminLogin(email.trim(), password);
      if (result && result.pending && result.challengeId) {
        setChallenge(result);
        setPassword("");
        setCode("");
        setCodeError("");
        setStep("code");
        return;
      }
      /* Совместимость: если сервер сразу вернул админа. */
      if (result && result.admin) {
        onLogin(result.admin);
        return;
      }
      setError("Сервер не вернул параметры подтверждения. Попробуйте ещё раз.");
    } catch (failure) {
      setError(loginErrorText(failure, "password"));
    } finally {
      setBusy(false);
    }
  }

  async function handleCodeSubmit(event: any) {
    event.preventDefault();
    if (busy || !challenge) return;
    setCodeError("");

    if (!String(code || "").trim()) {
      setCodeError("Введите код из приложения или резервный код.");
      if (codeRef.current) codeRef.current.focus({ preventScroll: true });
      return;
    }

    setBusy(true);
    try {
      const result = await adminLoginVerify(challenge.challengeId, String(code).trim());
      if (result && result.admin) {
        if (Array.isArray(result.recoveryCodes) && result.recoveryCodes.length) {
          setRecoveryCodes(result.recoveryCodes);
          setPendingAdmin(result.admin);
          return;
        }
        onLogin(result.admin);
        return;
      }
      setCodeError("Не удалось подтвердить код. Попробуйте ещё раз.");
    } catch (failure) {
      const message = loginErrorText(failure, "code");
      setCodeError(message);
      /* Истёкший челлендж — возвращаем к вводу почты и пароля. */
      if (failure && (failure.status === 410 || failure.code === "LOGIN_EXPIRED")) {
        window.setTimeout(() => {
          setStep("password");
          setChallenge(null);
          setCode("");
          setError("Время ввода кода истекло. Войдите заново.");
        }, 900);
      }
    } finally {
      setBusy(false);
    }
  }

  const isEnroll = Boolean(challenge && challenge.mode === "enroll" && challenge.totp);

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
            ? "Введите почту и пароль администратора. Затем — код из приложения-аутентификатора."
            : recoveryCodes
              ? "Второй фактор подключён. Сохраните резервные коды — они показываются один раз."
              : isEnroll
              ? "Приложение-аутентификатор ещё не подключено: перенесите секрет в приложение и введите первый код. После этого вход будет по коду."
              : "Введите 6-значный код из приложения-аутентификатора или резервный код."}
        </p>

        {step === "password" ? (
          <form className="auth__form" onSubmit={handlePasswordSubmit} noValidate>
            <label className="field" htmlFor="admin-email">
              <span className="field__label">Почта</span>
              <input
                id="admin-email"
                ref={emailRef}
                className="input"
                type="email"
                name="email"
                autoComplete="username"
                placeholder="admin@example.org"
                required
                value={email}
                onChange={(event) => {
                  setEmail(event.target.value);
                  if (error) setError("");
                }}
              />
            </label>
            <label className="field" htmlFor="admin-password">
              <span className="field__label">Пароль</span>
              <input
                id="admin-password"
                ref={passwordRef}
                className="input"
                type="password"
                name="password"
                autoComplete="current-password"
                required
                value={password}
                onChange={(event) => {
                  setPassword(event.target.value);
                  if (error) setError("");
                }}
              />
            </label>
            <p className="auth__error" role="alert">
              {error || "\u00A0"}
            </p>
            <button className="btn btn--brand btn--block" type="submit" disabled={busy}>
              {busy ? "Проверяю…" : "Продолжить"}
            </button>
          </form>
        ) : recoveryCodes && pendingAdmin ? (
          <RecoveryCodesPanel
            codes={recoveryCodes}
            onContinue={() => {
              setRecoveryCodes(null);
              onLogin(pendingAdmin);
            }}
          />
        ) : (
          <form className="auth__form auth-otp" onSubmit={handleCodeSubmit} noValidate>
            <button
              className="auth-back auth-otp__back"
              type="button"
              onClick={() => {
                setStep("password");
                setChallenge(null);
                setCode("");
                setCodeError("");
              }}
            >
              ← Вернуться к вводу пароля
            </button>

            {isEnroll ? <TotpEnrollmentPanel enrollment={challenge.totp} /> : null}

            <TotpCodeField
              id="admin-code"
              value={code}
              onChange={(next) => {
                setCode(next);
                if (codeError) setCodeError("");
              }}
              error={codeError}
              disabled={busy}
            />

            <p className="auth__hint">
              {isEnroll
                ? "После подключения покажутся резервные коды — сохраните их."
                : "Код меняется каждые 30 секунд. Резервный код одноразовый."}
            </p>

            <button className="btn btn--brand btn--block" type="submit" disabled={busy}>
              {busy ? "Проверяю…" : "Подтвердить"}
            </button>
          </form>
        )}

        <a className="auth__back" href={SITE_URL}>
          ← Вернуться на сайт
        </a>
      </div>
    </section>
  );
}
