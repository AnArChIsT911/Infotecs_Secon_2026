/**
 * Общие поля и куски auth-форм: текстовое поле, пароль с переключателем
 * видимости, индикатор надёжности, select, чекбокс, алерт формы и панель
 * успеха. Единые правила валидации и сообщения для всех auth-экранов проекта.
 */

import { useState } from "react";
import { Icon } from "@/shared/ui/icons";
import { useT } from "@/shared/i18n";

/* ------------------------------------------------------------- правила */

export const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[A-Za-zА-Яа-яЁё]{2,}$/;
export const NAME_RE = /^[А-Яа-яЁёA-Za-z][А-Яа-яЁёA-Za-z\s-]{1,}$/;
export const PHONE_RE = /^\+?[0-9\s()-]{10,18}$/;

export const MESSAGES = {
  required: "Заполните поле.",
  name: "Только буквы, пробел или дефис — не меньше 2 символов.",
  email: "Проверьте адрес: например, name@university.ru",
  phone: "Телефон в формате +7 (900) 000-00-00.",
  phoneRequired: "Для звонка нужен номер телефона.",
  code: "Введите код из 6 цифр.",
  org: "Укажите вуз или организацию — не меньше 2 символов.",
  select: "Выберите вариант из списка.",
  password: "Минимум 8 символов, хотя бы одна буква и одна цифра.",
  confirm: "Пароли не совпадают.",
  agree: "Отметьте это поле, чтобы продолжить.",
};

/**
 * Текст ошибки для поля. Пустая строка — поле валидно.
 * rule: "required" | "name" | "email" | "phone" | "phoneRequired" | "code" |
 *       "org" | "select" | "password" | "confirm" | "agree".
 */
export function fieldError(rule: string, value: any, options: any = {}) {
  const { required = false, checked = false, password = "" } = options;

  if (rule === "agree") {
    return checked ? "" : MESSAGES.agree;
  }

  const text = String(value == null ? "" : value).trim();

  if (!text) {
    if (rule === "phone") return "";
    if (rule === "phoneRequired") return MESSAGES.phoneRequired;
    if (rule === "code") return MESSAGES.code;
    if (rule === "select") return MESSAGES.select;
    return required ? MESSAGES.required : "";
  }

  switch (rule) {
    case "name":
      return NAME_RE.test(text) ? "" : MESSAGES.name;
    case "email":
      return EMAIL_RE.test(text) ? "" : MESSAGES.email;
    case "phone":
      return PHONE_RE.test(text) ? "" : MESSAGES.phone;
    case "code":
      return /^\d{6}$/.test(text) ? "" : MESSAGES.code;
    case "org":
      return text.length >= 2 ? "" : MESSAGES.org;
    case "password":
      return text.length >= 8 &&
        /[A-Za-zА-Яа-яЁё]/.test(text) &&
        /\d/.test(text)
        ? ""
        : MESSAGES.password;
    case "confirm":
      return password && text === password ? "" : MESSAGES.confirm;
    case "select":
      return "";
    default:
      return "";
  }
}

/** Фокус на поле по id. Вызывать только из обработчиков и эффектов. */
export function focusField(id) {
  if (typeof document === "undefined") return;
  const node = document.getElementById(id);
  if (node) node.focus({ preventScroll: true });
}

/* ----------------------------------------------------------- компоненты */

export function TextField({
  id,
  name,
  label,
  type = "text",
  value,
  onChange,
  onBlur,
  error,
  required = false,
  placeholder,
  autoComplete,
  inputMode,
  hint,
}: any) {
  const t = useT();
  const describedBy = [hint ? `${id}-hint` : "", `${id}-error`]
    .filter(Boolean)
    .join(" ");

  return (
    <div className={"field" + (error ? " is-invalid" : "")}>
      <label className="field__label" htmlFor={id}>
        {t(label)} {required ? <span className="field__req" aria-hidden="true">*</span> : null}
      </label>
      <div className="field__control">
        <input
          className="input"
          id={id}
          name={name}
          type={type}
          autoComplete={autoComplete}
          inputMode={inputMode}
          placeholder={placeholder ? t(placeholder) : placeholder}
          required={required}
          value={value}
          onChange={onChange}
          onBlur={onBlur}
          aria-invalid={error ? "true" : "false"}
          aria-describedby={describedBy || undefined}
        />
      </div>
      {hint ? (
        <p className="field__hint" id={`${id}-hint`}>
          {t(hint)}
        </p>
      ) : null}
      <p className="field__error" id={`${id}-error`} hidden={!error}>
        {error ? t(error) : ""}
      </p>
    </div>
  );
}

export function PasswordField({
  id,
  name,
  label,
  value,
  onChange,
  onBlur,
  error,
  required = false,
  autoComplete = "current-password",
  strength = false,
  hint,
}: any) {
  const t = useT();
  const [revealed, setRevealed] = useState(false);
  const describedBy = [strength || hint ? `${id}-hint` : "", `${id}-error`]
    .filter(Boolean)
    .join(" ");

  return (
    <div className={"field field--password" + (error ? " is-invalid" : "")}>
      <label className="field__label" htmlFor={id}>
        {t(label)} {required ? <span className="field__req" aria-hidden="true">*</span> : null}
      </label>
      <div className="field__control">
        <input
          className="input"
          id={id}
          name={name}
          type={revealed ? "text" : "password"}
          autoComplete={autoComplete}
          required={required}
          value={value}
          onChange={onChange}
          onBlur={onBlur}
          aria-invalid={error ? "true" : "false"}
          aria-describedby={describedBy || undefined}
        />
        <button
          className="field__toggle"
          type="button"
          aria-controls={id}
          aria-pressed={revealed}
          aria-label={revealed ? t("Скрыть пароль") : t("Показать пароль")}
          onClick={() => setRevealed((current) => !current)}
        >
          <Icon name="eye" className="icon-eye" />
          <Icon name="eyeOff" className="icon-eye-off" />
        </button>
      </div>
      {strength ? (
        <StrengthMeter value={value} id={`${id}-hint`} />
      ) : hint ? (
        <p className="field__hint" id={`${id}-hint`}>
          {t(hint)}
        </p>
      ) : null}
      <p className="field__error" id={`${id}-error`} hidden={!error}>
        {error ? t(error) : ""}
      </p>
    </div>
  );
}

const STRENGTH_LABELS = {
  0: "Минимум 8 символов, буквы и цифры",
  1: "Слабый пароль",
  2: "Средний пароль",
  3: "Хороший пароль",
  4: "Надёжный пароль",
};

/** Та же арифметика, что в auth.js: 0..4. */
export function passwordScore(value) {
  const text = String(value || "");
  let score = 0;
  if (text.length >= 8) score += 1;
  if (text.length >= 12) score += 1;
  if (/[A-Za-zА-Яа-яЁё]/.test(text) && /\d/.test(text)) score += 1;
  if (/[^\w\s]/.test(text)) score += 1;
  return text ? score : 0;
}

export function StrengthMeter({ value, id }: any) {
  const t = useT();
  const score = passwordScore(value);
  return (
    <div className="strength" data-score={score}>
      <div className="strength__bars" aria-hidden="true">
        <span className="strength__bar" />
        <span className="strength__bar" />
        <span className="strength__bar" />
        <span className="strength__bar" />
      </div>
      <p className="strength__text" id={id}>
        {t(STRENGTH_LABELS[score] || STRENGTH_LABELS[0])}
      </p>
    </div>
  );
}

export function SelectField({
  id,
  name,
  label,
  value,
  onChange,
  onBlur,
  error,
  required = false,
  placeholder = "Выберите вариант",
  options = [],
}: any) {
  const t = useT();
  return (
    <div className={"field" + (error ? " is-invalid" : "")}>
      <label className="field__label" htmlFor={id}>
        {t(label)} {required ? <span className="field__req" aria-hidden="true">*</span> : null}
      </label>
      <div className="field__control">
        <select
          className="input input--select"
          id={id}
          name={name}
          required={required}
          value={value}
          onChange={onChange}
          onBlur={onBlur}
          aria-invalid={error ? "true" : "false"}
          aria-describedby={`${id}-error`}
        >
          <option value="">{t(placeholder)}</option>
          {options.map((option) => (
            <option key={option.value} value={option.value}>
              {t(option.label)}
            </option>
          ))}
        </select>
      </div>
      <p className="field__error" id={`${id}-error`} hidden={!error}>
        {error ? t(error) : ""}
      </p>
    </div>
  );
}

export function CheckField({
  id,
  name,
  checked,
  onChange,
  error,
  required = false,
  children,
}: any) {
  const t = useT();
  return (
    <div className={"field field--check" + (error ? " is-invalid" : "")}>
      <label className="check">
        <input
          id={id}
          name={name}
          type="checkbox"
          required={required}
          checked={checked}
          onChange={onChange}
          aria-invalid={error ? "true" : "false"}
          aria-describedby={`${id}-error`}
        />
        <span className="check__text">{children}</span>
      </label>
      <p className="field__error" id={`${id}-error`} hidden={!error}>
        {error ? t(error) : ""}
      </p>
    </div>
  );
}

/** Блок внимания над полями. Сообщение меняется, блок не размонтируется. */
export function FormAlert({ message }: any) {
  const t = useT();
  return (
    <div className="form__alert" role="alert" hidden={!message}>
      <Icon name="info" strokeWidth={1.8} />
      <span>{t(message || "Проверьте поля, отмеченные красным.")}</span>
    </div>
  );
}

/** Панель успеха: форма скрывается, панель получает фокус. */
export function AuthSuccess({
  visible,
  title,
  titleRef,
  icon = "check",
  iconStroke = 2,
  actions,
  note,
  children,
}: any) {
  const t = useT();
  return (
    <div className="auth-success" hidden={!visible}>
      <span className="auth-success__icon" aria-hidden="true">
        <Icon name={icon} strokeWidth={iconStroke} />
      </span>
      <h2 className="auth-success__title" tabIndex={-1} ref={titleRef}>
        {t(title)}
      </h2>
      <p className="auth-success__text">
        {typeof children === "string" ? t(children) : children}
      </p>
      <div className="auth-success__actions">{actions}</div>
      <p className="auth-success__note">{typeof note === "string" ? t(note) : note}</p>
    </div>
  );
}
