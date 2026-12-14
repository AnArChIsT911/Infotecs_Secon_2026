/**
 * Общие блоки подтверждения: поле кода из 6 цифр и текст ошибки сервера.
 * Второй фактор — приложение-аутентификатор: код вводится здесь, а секрет и
 * резервные коды показываются отдельным блоком (totp-ui).
 */

import { useEffect, useRef } from "react";
import { useT } from "@/shared/i18n";

/**
 * Технический текст ошибки шага подтверждения. Возвращает null, если ошибка
 * не про код: такие ответы страницы показывают в форме первого шага.
 */
export function challengeErrorText(result: any, t: (text: string) => string): string | null {
  if (!result) return null;
  const data = result.data || {};

  if (result.status === 401 && (data.code === "OTP_INVALID" || !data.code)) {
    const attempts = Number(data.attemptsLeft);
    if (Number.isFinite(attempts) && attempts > 0) {
      return `${t("Неверный код подтверждения.")} ${t("Осталось попыток:")} ${attempts}`;
    }
    return t("Неверный код подтверждения.");
  }

  if (result.status === 401 && data.code === "OTP_ATTEMPTS") {
    return t("Слишком много неверных кодов. Начните заново.");
  }

  if (result.status === 410) {
    return t("Код истёк. Запросите новый.");
  }

  if (result.status === 429) {
    return t("Слишком много попыток. Попробуйте позже.");
  }

  if (result.status === 403) {
    return t("Запрос отклонён. Обновите страницу и попробуйте ещё раз.");
  }

  if (result.status === 404 || result.status === 405 || result.status === 501) {
    return t("Сервер авторизации недоступен. Проверьте соединение и попробуйте ещё раз.");
  }

  if (typeof data.error === "string" && data.error) return data.error;
  return t("Не удалось подтвердить код. Попробуйте ещё раз.");
}

/** Поле кода из приложения: только цифры, максимум 6. */
export function OtpField({
  id = "auth-otp-code",
  value,
  onChange,
  error,
  disabled = false,
}: {
  id?: string;
  value: string;
  onChange: (value: string) => void;
  error?: string;
  disabled?: boolean;
}) {
  const t = useT();
  const inputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      if (inputRef.current) inputRef.current.focus({ preventScroll: true });
    }, 60);
    return () => window.clearTimeout(timer);
  }, []);

  return (
    <div className={"field field--otp" + (error ? " is-invalid" : "")}>
      <label className="field__label" htmlFor={id}>
        {t("Код подтверждения")}
      </label>
      <div className="field__control">
        <input
          className="input input--otp"
          id={id}
          name="code"
          type="text"
          autoComplete="one-time-code"
          inputMode="numeric"
          pattern="[0-9]*"
          maxLength={6}
          placeholder="000000"
          ref={inputRef}
          disabled={disabled}
          value={value}
          onChange={(event) => onChange(event.target.value.replace(/\D/g, "").slice(0, 6))}
          aria-invalid={error ? "true" : "false"}
          aria-describedby={`${id}-error`}
        />
      </div>
      <p className="field__error" id={`${id}-error`} hidden={!error}>
        {error ? t(error) : ""}
      </p>
    </div>
  );
}
