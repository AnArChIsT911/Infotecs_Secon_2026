/**
 * Общие блоки второго шага подтверждения: поле кода из 6 цифр, таймер
 * повторной отправки, переключатель канала и техническая строка devCode.
 *
 * Используются во входе, регистрации, восстановлении пароля и карточке
 * безопасности кабинета — внешний вид и тексты совпадают.
 */

import { useEffect, useRef, useState } from "react";
import { Icon } from "@/shared/ui/icons";
import { useT } from "@/shared/i18n";
import type { OtpChallenge, OtpChannel } from "@/features/auth/api";

/** Мм:сс для таймера повторной отправки. */
export function formatCountdown(totalSeconds: number): string {
  const seconds = Math.max(0, Math.floor(Number(totalSeconds) || 0));
  const minutes = Math.floor(seconds / 60);
  return `${String(minutes).padStart(2, "0")}:${String(seconds % 60).padStart(2, "0")}`;
}

/**
 * Обратный отсчёт до повторной отправки. resetKey (например, challengeId)
 * перезапускает таймер, даже если сервер вернул то же число секунд.
 */
export function useCountdown(seconds: number, resetKey?: unknown): number {
  const [left, setLeft] = useState(Math.max(0, Number(seconds) || 0));

  useEffect(() => {
    setLeft(Math.max(0, Number(seconds) || 0));
  }, [seconds, resetKey]);

  const running = left > 0;

  useEffect(() => {
    if (!running) return undefined;
    const timer = window.setInterval(() => {
      setLeft((current) => (current > 0 ? current - 1 : 0));
    }, 1000);
    return () => window.clearInterval(timer);
  }, [running]);

  return left;
}

/**
 * Технический текст ошибки для шага подтверждения. Возвращает null, если
 * ошибка не про код: такие ответы страницы показывают в форме шага 1.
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

/** Поле кода: моноширинное, только цифры, максимум 6. */
export function OtpField({
  id = "auth-otp-code",
  value,
  onChange,
  onComplete,
  error,
  disabled = false,
  autoFocus = true,
}: {
  id?: string;
  value: string;
  onChange: (value: string) => void;
  onComplete?: (value: string) => void;
  error?: string;
  disabled?: boolean;
  autoFocus?: boolean;
}) {
  const t = useT();
  const inputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    if (!autoFocus) return;
    const timer = window.setTimeout(() => {
      if (inputRef.current) inputRef.current.focus({ preventScroll: true });
    }, 60);
    return () => window.clearTimeout(timer);
  }, [autoFocus]);

  return (
    <div className={"field field--otp" + (error ? " is-invalid" : "")}>
      <label className="field__label" htmlFor={id}>
        {t("Код подтверждения")}
      </label>
      <div className="field__control">
        <input
          ref={inputRef}
          className="input input--otp"
          id={id}
          name="code"
          type="text"
          inputMode="numeric"
          autoComplete="one-time-code"
          pattern="[0-9]*"
          maxLength={6}
          placeholder="000000"
          disabled={disabled}
          value={value}
          onChange={(event) => {
            const next = event.target.value.replace(/\D/g, "").slice(0, 6);
            onChange(next);
            if (next.length === 6 && typeof onComplete === "function") onComplete(next);
          }}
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

/** Кнопка «Отправить ещё раз» с таймером; значение resendIn приходит с сервера. */
export function ResendButton({
  challenge,
  onResend,
  busy = false,
}: {
  challenge: OtpChallenge | null;
  onResend: () => void;
  busy?: boolean;
}) {
  const t = useT();
  const left = useCountdown(challenge ? challenge.resendIn : 0, challenge ? challenge.challengeId : "");

  return (
    <button
      className="btn btn--outline btn--sm auth-otp__resend"
      type="button"
      onClick={onResend}
      disabled={busy || !challenge || left > 0}
    >
      {busy
        ? t("Отправляем…")
        : left > 0
          ? `${t("Отправить ещё раз")} · ${formatCountdown(left)}`
          : t("Отправить ещё раз")}
    </button>
  );
}

/** Строка «куда отправили код» с маскированным адресом сервера. */
export function OtpTarget({
  challenge,
  fallback = "Код отправлен на",
}: {
  challenge: OtpChallenge | null;
  fallback?: string;
}) {
  const t = useT();
  if (!challenge) return null;
  return (
    <p className="auth-otp__target">
      <Icon name={challenge.method === "phone" ? "speech" : "mail"} strokeWidth={1.7} />
      <span>
        {t(fallback)} <b>{challenge.maskedTarget}</b>
      </span>
    </p>
  );
}

/** Переключатель канала: показывается, только если сервер разрешил оба. */
export function ChannelSwitch({
  id = "auth-channel",
  value,
  methods,
  onChange,
  disabled = false,
}: {
  id?: string;
  value: OtpChannel;
  methods: OtpChannel[];
  onChange: (channel: OtpChannel) => void;
  disabled?: boolean;
}) {
  const t = useT();
  if (!Array.isArray(methods) || methods.length < 2) return null;

  const allOptions: Array<{ id: OtpChannel; label: string; icon: string }> = [
    { id: "email", label: "На почту", icon: "mail" },
    { id: "phone", label: "Звонком на телефон", icon: "speech" },
  ];
  const options = allOptions.filter((option) => methods.includes(option.id));

  if (options.length < 2) return null;

  return (
    <div className="field auth-channel" id={id} role="radiogroup" aria-label={t("Куда отправить код")}>
      <span className="field__label">{t("Куда отправить код")}</span>
      <div className="auth-channel__options">
        {options.map((option) => (
          <button
            key={option.id}
            className={"auth-channel__option" + (value === option.id ? " is-active" : "")}
            type="button"
            role="radio"
            aria-checked={value === option.id}
            disabled={disabled}
            onClick={() => onChange(option.id)}
          >
            <Icon name={option.icon} strokeWidth={1.7} />
            <span>{t(option.label)}</span>
          </button>
        ))}
      </div>
    </div>
  );
}

/**
 * Выбор канала до отправки кода (регистрация). Звонок доступен, только если
 * телефон заполнен и проходит проверку формата.
 */
export function ChannelChoice({
  value,
  onChange,
  phoneAvailable,
  disabled = false,
}: {
  value: OtpChannel;
  onChange: (channel: OtpChannel) => void;
  phoneAvailable: boolean;
  disabled?: boolean;
}) {
  const t = useT();

  return (
    <div className="auth-channel__options auth-channel__options--choice" role="radiogroup" aria-label={t("Куда отправить код")}>
      <button
        className={"auth-channel__option" + (value === "email" ? " is-active" : "")}
        type="button"
        role="radio"
        aria-checked={value === "email"}
        disabled={disabled}
        onClick={() => onChange("email")}
      >
        <Icon name="mail" strokeWidth={1.7} />
        <span>
          <b>{t("На почту")}</b>
          <small>{t("Код придёт на адрес аккаунта")}</small>
        </span>
      </button>
      <button
        className={"auth-channel__option" + (value === "phone" ? " is-active" : "")}
        type="button"
        role="radio"
        aria-checked={value === "phone"}
        disabled={disabled || !phoneAvailable}
        onClick={() => onChange("phone")}
      >
        <Icon name="speech" strokeWidth={1.7} />
        <span>
          <b>{t("Звонок на телефон")}</b>
          <small>
            {phoneAvailable
              ? t("Код продиктуют голосом")
              : t("Сначала укажите номер телефона")}
          </small>
        </span>
      </button>
    </div>
  );
}

/**
 * devCode из ответа сервера (OTP_DEV_ECHO=1, вне production): техническая
 * строка для проверки доставки. В обычном окружении сервер её не присылает.
 */
export function DevCodeNote({ code }: { code?: string }) {
  if (!code) return null;
  return (
    <p className="auth-otp__dev">
      <span className="auth-otp__dev-label">devCode</span>
      <code>{code}</code>
    </p>
  );
}
