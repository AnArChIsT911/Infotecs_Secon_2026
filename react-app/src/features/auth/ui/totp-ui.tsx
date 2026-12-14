/**
 * Блоки второго фактора через приложение-аутентификатор: подключение секрета,
 * резервные коды и поле ввода кода (6 цифр или резервный код).
 * Используются в регистрации, входе, кабинете и админке.
 */

import { useState } from "react";
import { QRCodeSVG } from "qrcode.react";
import { Icon } from "@/shared/ui/icons";
import { useT } from "@/shared/i18n";
import type { TotpEnrollment } from "@/features/auth/api";

/** Копирование в буфер обмена с запасным вариантом для http-страниц. */
export function CopyButton({ value, label }: { value: string; label?: string }) {
  const t = useT();
  const [copied, setCopied] = useState(false);

  async function handleCopy() {
    let ok = false;
    try {
      if (navigator.clipboard && window.isSecureContext) {
        await navigator.clipboard.writeText(value);
        ok = true;
      }
    } catch {
      ok = false;
    }
    if (!ok) {
      try {
        const area = document.createElement("textarea");
        area.value = value;
        area.setAttribute("readonly", "");
        area.style.position = "fixed";
        area.style.opacity = "0";
        document.body.appendChild(area);
        area.select();
        document.execCommand("copy");
        document.body.removeChild(area);
        ok = true;
      } catch {
        ok = false;
      }
    }
    if (ok) {
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2000);
    }
  }

  return (
    <button className="btn btn--ghost btn--sm auth-totp__copy" type="button" onClick={handleCopy}>
      <Icon name={copied ? "check" : "doc"} strokeWidth={1.8} />
      {copied ? t("Скопировано") : label || t("Скопировать")}
    </button>
  );
}

/**
 * Подключение приложения-аутентификатора: QR-код с otpauth://-ссылкой
 * (основной способ — сканирование камерой) и секрет для ручного ввода
 * как запасной вариант, если камера недоступна или QR не читается.
 */
export function TotpEnrollmentPanel({ enrollment }: { enrollment: TotpEnrollment }) {
  const t = useT();
  const rawSecret = enrollment.secretRaw || enrollment.secret.replace(/\s+/g, "");
  const otpauthUrl = typeof enrollment.otpauthUrl === "string" ? enrollment.otpauthUrl.trim() : "";
  const hasQr = otpauthUrl.length > 0;
  return (
    <div className="auth-totp" role="group" aria-label={t("Подключение приложения-аутентификатора")}>
      <p className="auth-totp__title">
        <Icon name="key" strokeWidth={1.8} />
        {t("Подключите приложение-аутентификатор")}
      </p>
      {hasQr ? (
        <div className="auth-totp__qr">
          <div className="auth-totp__qr-code">
            <QRCodeSVG
              value={otpauthUrl}
              size={184}
              level="M"
              marginSize={2}
              bgColor="#ffffff"
              fgColor="#0b1f3a"
              title={t("QR-код для подключения приложения-аутентификатора")}
            />
          </div>
          <p className="auth-totp__qr-caption">
            {t("Отсканируйте QR-код камерой приложения-аутентификатора.")}
          </p>
        </div>
      ) : null}
      <ol className="auth-totp__steps">
        <li>
          {t("Откройте Google Authenticator, Яндекс Ключ, Aegis или другое TOTP-приложение.")}
        </li>
        {hasQr ? (
          <li>{t("Нажмите «Сканировать QR-код» и наведите камеру на код выше.")}</li>
        ) : null}
        <li>
          {hasQr
            ? t("Если камера недоступна — введите ключ вручную:")
            : t("Нажмите «Ввести ключ вручную» и укажите секрет:")}
          <span className="auth-totp__secret">
            <code>{enrollment.secret}</code>
            <CopyButton value={rawSecret} />
          </span>
        </li>
        <li>{t("Введите 6-значный код из приложения ниже.")}</li>
      </ol>
      {enrollment.account ? (
        <p className="auth-totp__hint">
          {t("Аккаунт:")} <b>{enrollment.account}</b>
        </p>
      ) : null}
    </div>
  );
}

/** Резервные коды показываются один раз — после подключения второго фактора. */
export function RecoveryCodesPanel({
  codes,
  onContinue,
}: {
  codes: string[];
  onContinue: () => void;
}) {
  const t = useT();
  return (
    <div className="auth-recovery" role="group" aria-label={t("Резервные коды")}>
      <p className="auth-recovery__title">
        <Icon name="shield" strokeWidth={1.8} />
        {t("Резервные коды")}
      </p>
      <p className="auth-recovery__lead">
        {t(
          "Сохраните коды в надёжном месте. Каждый код одноразовый: он заменит код из приложения, если телефон потеряется. Больше вы их не увидите."
        )}
      </p>
      <ul className="auth-recovery__list">
        {codes.map((code) => (
          <li key={code}>
            <code>{code}</code>
          </li>
        ))}
      </ul>
      <div className="auth-recovery__actions">
        <CopyButton value={codes.join("\n")} label={t("Скопировать коды")} />
        <button className="btn btn--brand" type="button" onClick={onContinue}>
          {t("Я сохранил коды")}
        </button>
      </div>
    </div>
  );
}

/**
 * Поле кода второго фактора: 6 цифр из приложения или резервный код
 * (8 символов, обычно с дефисом). Приводим ввод к верхнему регистру.
 */
export function TotpCodeField({
  id = "auth-totp-code",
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
  return (
    <div className={"field field--otp" + (error ? " is-invalid" : "")}>
      <label className="field__label" htmlFor={id}>
        {t("Код подтверждения")}
      </label>
      <div className="field__control">
        <input
          className="input input--otp input--totp"
          id={id}
          name="code"
          type="text"
          autoComplete="one-time-code"
          autoCapitalize="characters"
          spellCheck={false}
          maxLength={9}
          placeholder={t("123456 или XXXX-XXXX")}
          disabled={disabled}
          value={value}
          onChange={(event) => {
            const next = event.target.value
              .toUpperCase()
              .replace(/[^A-Z0-9-]/g, "")
              .slice(0, 9);
            onChange(next);
          }}
          aria-invalid={error ? "true" : "false"}
          aria-describedby={`${id}-error`}
        />
      </div>
      <p className="field__hint">
        {t("6 цифр из приложения или один из резервных кодов.")}
      </p>
      <p className="field__error" id={`${id}-error`} hidden={!error}>
        {error ? t(error) : ""}
      </p>
    </div>
  );
}
