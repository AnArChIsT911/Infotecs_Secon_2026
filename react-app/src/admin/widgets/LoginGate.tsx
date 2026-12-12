// @ts-nocheck
import { useEffect, useRef, useState } from "react";
import { SITE_URL } from "@/admin/shared/lib/api";
import { authRecord, verifyPassword } from "@/admin/shared/lib/auth";
import { LOGO_MARK } from "@/admin/widgets/AdminIcon";

export default function LoginGate({ onLogin }) {
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const inputRef = useRef(null);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      if (inputRef.current) inputRef.current.focus();
    }, 60);
    return () => window.clearTimeout(timer);
  }, []);

  const hintVisible = !authRecord();

  async function handleSubmit(event) {
    event.preventDefault();
    if (busy) return;
    setError("");
    setBusy(true);
    try {
      const ok = await verifyPassword(password);
      if (!ok) {
        setError("Неверный пароль. Попробуйте ещё раз.");
        window.setTimeout(() => setBusy(false), 400);
        return;
      }
      setBusy(false);
      setPassword("");
      if (typeof onLogin === "function") onLogin();
    } catch (verifyError) {
      setError(verifyError.message || "Не удалось проверить пароль.");
      setBusy(false);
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

        <h1 className="auth__title">Вход в админ-панель</h1>
        <p className="auth__lead">
          Локальный режим: контент хранится в <code>content.json</code> и сохраняется на вашем
          компьютере. Наружу ничего не отправляется.
        </p>

        <form className="auth__form" onSubmit={handleSubmit} noValidate>
          <label className="field">
            <span className="field__label">Пароль</span>
            <input
              ref={inputRef}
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
            {busy ? "Проверяю…" : "Войти"}
          </button>
        </form>

        {hintVisible ? (
          <p className="auth__hint">
            Пароль по умолчанию — <code>admin</code>. Сменить его можно в настройках.
          </p>
        ) : null}
        <a className="auth__back" href={SITE_URL}>
          ← Вернуться на сайт
        </a>
      </div>
    </section>
  );
}
