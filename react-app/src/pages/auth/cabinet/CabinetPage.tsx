/**
 * Личный кабинет: профиль загружается с сервера, пока ответа нет — скромная заглушка,
 * без сессии — экран-приглашение (gate).
 */

import { useEffect, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { Icon } from "@/shared/ui/icons";
import { featureEnabled, moduleContent, useContent } from "@/entities/content/model/content";
import {
  deleteCareerFromAccount,
  phoneStart,
  phoneVerify,
  requestJson,
  saveCareerToAccount,
  useAuthSession,
} from "@/features/auth/api";
import { PHONE_RE } from "@/features/auth/ui/fields";
import {
  DevCodeNote,
  OtpField,
  OtpTarget,
  ResendButton,
  challengeErrorText,
} from "@/features/auth/ui/otp";
import { ROLE_BY_ID, type RoleId } from "@/entities/career/model/career";
import { evaluateCareer } from "@/entities/career/model/evaluate";
import { useT } from "@/shared/i18n";
import {
  clearCareer,
  formatSavedAt,
  readCareer,
  saveCareer,
  type SavedCareer,
} from "@/features/career-assessment/model/storage";
import PortfolioSection from "@/modules/portfolio/PortfolioSection";

const STATUS_LABELS = {
  student: "Студент",
  postgraduate: "Аспирант",
  staff: "Сотрудник вуза",
  company: "Сотрудник компании",
  other: "Другое",
};

const SERVER_NOTE =
  "Сервер кабинета временно недоступен. Обновите страницу или повторите позже.";

function formatCreated(value) {
  if (!value) return "";
  const created = new Date(value);
  if (Number.isNaN(created.getTime())) return "";
  return created.toLocaleDateString("ru-RU", {
    day: "numeric",
    month: "long",
    year: "numeric",
  });
}

function Gate({ note }) {
  const t = useT();
  return (
    <div className="container">
      <div className="cabinet__gate">
        <span className="cabinet__gate-icon" aria-hidden="true">
          <Icon name="key" strokeWidth={1.6} />
        </span>
        <p className="eyebrow">{t("Личный кабинет")}</p>
        <h1 className="auth__title" id="cabinet-gate-title">
          {t("Вы не вошли в аккаунт")}
        </h1>
        <p className="auth__lead">
          {t("Чтобы открыть личный кабинет, зарегистрируйтесь или войдите — регистрация займёт полминуты.")}
        </p>
        <div className="cabinet__actions">
          <Link className="btn btn--accent" to="/auth/register">
            {t("Создать аккаунт")}
          </Link>
          <Link className="btn btn--ghost-light" to="/auth/login">
            {t("Войти")}
          </Link>
        </div>
        <p className="cabinet__text cabinet__gate-note" hidden={!note}>
          {t(note || "")}
        </p>
      </div>
    </div>
  );
}

function Loading() {
  const t = useT();
  return (
    <div className="container">
      <div className="cabinet__gate cabinet__gate--loading" role="status" aria-live="polite" aria-busy="true">
        <span className="auth-spinner" aria-hidden="true"></span>
        <p className="eyebrow">{t("Личный кабинет")}</p>
        <p className="auth__lead">{t("Загружаем профиль…")}</p>
      </div>
    </div>
  );
}

export default function CabinetPage() {
  const t = useT();
  const navigate = useNavigate();
  const { content } = useContent();
  const { setUser, logout } = useAuthSession();
  const [status, setStatus] = useState("loading");
  const [user, setCurrentUser] = useState(null);
  const [note, setNote] = useState("");
  const [pending, setPending] = useState(false);
  const [career, setCareer] = useState<SavedCareer | null>(null);
  const [careerPending, setCareerPending] = useState(false);
  const [careerMessage, setCareerMessage] = useState("");
  const [phone, setPhone] = useState("");
  const [phoneError, setPhoneError] = useState("");
  const [phoneChallenge, setPhoneChallenge] = useState<any>(null);
  const [phoneCode, setPhoneCode] = useState("");
  const [phoneCodeError, setPhoneCodeError] = useState("");
  const [phoneBusy, setPhoneBusy] = useState(false);
  const [phoneResendBusy, setPhoneResendBusy] = useState(false);
  const [phoneStatus, setPhoneStatus] = useState("");

  useEffect(() => {
    setCareer(readCareer());
  }, []);

  useEffect(() => {
    let cancelled = false;

    const load = async () => {
      try {
        const result = await requestJson("/api/auth/me", {
          method: "GET",
          headers: { Accept: "application/json" },
        });
        if (cancelled) return;

        if (result.status === 200 && result.data && result.data.user) {
          setCurrentUser(result.data.user);
          setUser(result.data.user);
          setStatus("user");
          setPhone(result.data.user.phone || "");

          /* Результат из аккаунта важнее локального: он переживает смену устройства. */
          const accountCareer = result.data.user.career;
          if (accountCareer?.roleId && accountCareer?.answers) {
            const saved = saveCareer(accountCareer.roleId, accountCareer.answers);
            if (saved && !cancelled) setCareer(saved);
          } else {
            const localCareer = readCareer();
            if (localCareer) {
              setCareer(localCareer);
              void saveCareerToAccount(localCareer).catch(() => {});
            }
          }
          return;
        }

        /* 200 без user или 401 — сессии нет, это не ошибка сервера. */
        if (result.status === 200 || result.status === 401) {
          setUser(null);
          setStatus("guest");
          return;
        }

        setUser(null);
        setNote(SERVER_NOTE);
        setStatus("guest");
      } catch {
        if (cancelled) return;
        setUser(null);
        setNote(SERVER_NOTE);
        setStatus("guest");
      }
    };

    load();

    return () => {
      cancelled = true;
    };
  }, [setUser]);

  const handleLogout = async () => {
    if (pending) return;
    setPending(true);
    await logout();
    navigate("/auth/login", { replace: true });
  };

  const handleDeleteCareer = async () => {
    if (!career || careerPending) return;
    const confirmed = window.confirm(
      t("Удалить радар из аккаунта и этого браузера? Отменить это действие нельзя.")
    );
    if (!confirmed) return;

    setCareerPending(true);
    setCareerMessage("");
    const result = await deleteCareerFromAccount();
    setCareerPending(false);

    if (result.status === 200) {
      clearCareer();
      setCareer(null);
      setCareerMessage("Радар удалён из аккаунта и браузера.");
    } else if (result.status === 401) {
      setCareerMessage("Сессия истекла. Войдите снова, чтобы удалить серверную копию.");
    } else {
      setCareerMessage("Не удалось удалить серверную копию. Попробуйте позже.");
    }
  };

  /* ------------------------------------- подтверждение телефона звонком */
  const verified = {
    email: user
      ? user.verified
        ? user.verified.email !== false
        : Boolean(user.email)
      : false,
    phone: Boolean(user && user.verified && user.verified.phone),
  };

  const startPhoneVerify = async (event: any) => {
    event.preventDefault();
    if (phoneBusy) return;
    setPhoneError("");
    setPhoneStatus("");

    const text = String(phone || "").trim();
    if (!text) {
      setPhoneError("Заполните поле.");
      return;
    }
    if (!PHONE_RE.test(text)) {
      setPhoneError("Телефон в формате +7 (900) 000-00-00.");
      return;
    }

    setPhoneBusy(true);
    let result;
    try {
      result = await phoneStart(text);
    } catch {
      setPhoneBusy(false);
      setPhoneError("Сервер кабинета временно недоступен. Повторите позже.");
      return;
    }
    setPhoneBusy(false);

    if (result.status === 200 && result.data && result.data.challengeId) {
      setPhoneChallenge(result.data);
      setPhoneCode("");
      setPhoneCodeError("");
      return;
    }

    if (result.status === 401) {
      setPhoneError("Сессия истекла. Войдите снова.");
      return;
    }
    if (result.status === 429) {
      setPhoneError("Слишком много попыток. Попробуйте через несколько минут.");
      return;
    }
    setPhoneError(
      typeof result.data.error === "string" && result.data.error
        ? result.data.error
        : "Не удалось отправить код. Попробуйте ещё раз."
    );
  };

  const verifyPhoneCode = async (event: any) => {
    event.preventDefault();
    if (phoneBusy || !phoneChallenge) return;
    setPhoneCodeError("");
    setPhoneStatus("");

    if (!/^\d{6}$/.test(phoneCode)) {
      setPhoneCodeError("Введите код из 6 цифр.");
      return;
    }

    setPhoneBusy(true);
    let result;
    try {
      result = await phoneVerify(phoneChallenge.challengeId, phoneCode);
    } catch {
      setPhoneBusy(false);
      setPhoneCodeError("Сервер кабинета временно недоступен. Повторите позже.");
      return;
    }
    setPhoneBusy(false);

    if (result.status === 200 && result.data && result.data.user) {
      const nextUser = result.data.user;
      setCurrentUser(nextUser);
      setUser(nextUser);
      setPhone(nextUser.phone || phone);
      setPhoneChallenge(null);
      setPhoneCode("");
      setPhoneStatus("Телефон подтверждён. Теперь код для входа можно получать звонком.");
      return;
    }

    if (result.status === 401 && (!result.data || result.data.code !== "OTP_INVALID")) {
      setPhoneCodeError("Сессия истекла. Войдите снова.");
      return;
    }

    setPhoneCodeError(
      challengeErrorText(result, t) ||
        "Не удалось подтвердить код. Попробуйте ещё раз."
    );
  };

  const resendPhoneCode = async () => {
    if (phoneResendBusy) return;
    setPhoneResendBusy(true);
    setPhoneStatus("");
    setPhoneCode("");

    let result;
    try {
      result = await phoneStart(String(phone || "").trim());
    } catch {
      setPhoneResendBusy(false);
      setPhoneStatus("Сервер кабинета временно недоступен. Повторите позже.");
      return;
    }
    setPhoneResendBusy(false);

    if (result.status === 200 && result.data && result.data.challengeId) {
      setPhoneChallenge(result.data);
      setPhoneStatus("Код отправлен повторно.");
      return;
    }
    setPhoneStatus(
      challengeErrorText(result, t) || "Не удалось отправить код. Попробуйте ещё раз."
    );
  };

  if (status === "loading") return <Loading />;
  if (status !== "user" || !user) return <Gate note={note} />;

  const firstName = user.firstName || t("участник");
  const fullName = [user.firstName, user.lastName].filter(Boolean).join(" ");
  const createdLabel = formatCreated(user.createdAt);
  const initials =
    [user.firstName, user.lastName]
      .filter(Boolean)
      .map((part) => String(part).trim().charAt(0))
      .join("")
      .toUpperCase() || "А";

  /* Цифровое портфолио — функция из контента: тексты и флаг редактируются
     в админке, при выключенном флаге раздел не рендерится вовсе. */
  const portfolioEnabled = featureEnabled(content, "portfolio");
  const portfolioModule = moduleContent(content, "portfolio");
  const careerEnabled = featureEnabled(content, "careerRadar");
  const careerResult = career ? evaluateCareer(career.roleId, career.answers) : null;
  const programRole =
    user.programRole && user.programRole in ROLE_BY_ID
      ? ROLE_BY_ID[user.programRole as RoleId]
      : null;

  const facts = [
    ["Имя и фамилия", fullName || "—"],
    ["Почта", user.email || "—"],
    ["Телефон", user.phone || "—"],
    ["Вуз или организация", user.organization || "—"],
    ["Статус участника", t(STATUS_LABELS[user.status] || "—")],
    ["Дата регистрации", createdLabel || "—"],
  ];

  return (
    <div className="container">
      <div className="cabinet">
        <header className="cabinet__head">
          <div className="cabinet__head-main">
            <p className="eyebrow">{t("Личный кабинет")}</p>
            <h1 className="auth__title cabinet__greeting" id="cabinet-title">
              {t("Здравствуйте,")} <span className="cabinet__name">{firstName}</span>
            </h1>
            <p className="auth__lead">
              {t("Вы вошли как")} <b>{user.email || t("вашу почту")}</b>.{" "}
              {t("Вход сохранён в этом браузере — возвращаться к форме регистрации не нужно.")}
            </p>
            <ul className="cabinet__meta" aria-label={t("Данные сессии")}>
              {user.email ? (
                <li className="chip chip--brand">
                  <Icon name="mail" strokeWidth={1.7} />
                  {user.email}
                </li>
              ) : null}
              {createdLabel ? (
                <li className="chip">
                  <Icon name="calendar" strokeWidth={1.7} />
                  {t("В Академии с")} {createdLabel}
                </li>
              ) : null}
              <li className="chip chip--accent">
                <Icon name="shield" strokeWidth={1.7} />
                {t("Сессия активна")}
              </li>
            </ul>
          </div>
          <div className="cabinet__id" aria-hidden="true">
            <span className="cabinet__avatar">{initials}</span>
            <span className="cabinet__id-label">{t("участник Академии")}</span>
          </div>
        </header>

        <div className="cabinet__grid">
          <section className="cabinet__card cabinet__card--profile" aria-labelledby="cabinet-profile">
            <h2 className="cabinet__title" id="cabinet-profile">
              <span className="cabinet__icon" aria-hidden="true">
                <Icon name="people" strokeWidth={1.7} />
              </span>
              {t("Профиль")}
            </h2>
            <dl className="cabinet__facts">
              {facts.map(([label, value]) => (
                <div className="cabinet__fact" key={label}>
                  <dt>{t(label)}</dt>
                  <dd>{value}</dd>
                </div>
              ))}
            </dl>
          </section>

          <section className="cabinet__card cabinet__card--application" aria-labelledby="cabinet-application">
            <h2 className="cabinet__title" id="cabinet-application">
              <span className="cabinet__icon" aria-hidden="true">
                <Icon name="doc" strokeWidth={1.7} />
              </span>
              {t("Заявка")}
            </h2>
            <p className="cabinet__status">
              <span className="cabinet__dot" aria-hidden="true"></span>{" "}
              {t("Черновик · не подана")}
            </p>
            <p className="cabinet__text">
              {t("Выберите программу — черновик заявки сохранится за вашим аккаунтом.")}
            </p>
            <div className="cabinet__actions">
              <Link className="btn btn--accent" to="/grants">
                {t("Заявка на грант")}
              </Link>
              <Link className="btn btn--outline" to="/accelerator">
                {t("Акселератор")}
              </Link>
            </div>
          </section>

          {careerEnabled ? (
            <section className="cabinet__card cabinet__card--career" aria-labelledby="cabinet-career">
              <h2 className="cabinet__title" id="cabinet-career">
                <span className="cabinet__icon" aria-hidden="true">
                  <Icon name="radar" strokeWidth={1.7} />
                </span>
                {t("Карьерный профиль")}
              </h2>
              {careerResult ? (
                <>
                  <div className="cabinet__metric">
                    <b className="cabinet__metric-value">{careerResult.readiness}%</b>
                    <span className="cabinet__metric-label">{t("готовность к роли")}</span>
                  </div>
                  <p className="cabinet__status">
                    <span className="cabinet__dot cabinet__dot--career" aria-hidden="true"></span>
                    {careerResult.role.title} · {careerResult.readiness}%
                  </p>
                  <p className="cabinet__text">
                    {t("Уровень")} «{careerResult.level.label}». {t("Сильная сторона —")}{" "}
                    {careerResult.strengths[0]?.label || t("профиль формируется")};{" "}
                    {t("зона роста —")}{" "}
                    {careerResult.gaps[0]?.label || t("ключевые навыки закрыты")}.
                  </p>
                  <div className="cabinet__actions">
                    <Link className="btn btn--accent" to="/professions#result">
                      {t("Открыть радар")}
                    </Link>
                    <Link className="btn btn--outline" to="/professions#checkup">
                      {t("Пройти заново")}
                    </Link>
                    <button
                      className="btn btn--outline"
                      type="button"
                      onClick={handleDeleteCareer}
                      disabled={careerPending}
                    >
                      {careerPending ? t("Удаляем…") : t("Удалить радар")}
                    </button>
                  </div>
                  {career.savedAt ? (
                    <p className="cabinet__text cabinet__text--muted">
                      {t("Результат от")} {formatSavedAt(career.savedAt)} ·{" "}
                      {t("хранится в аккаунте и в этом браузере.")}
                    </p>
                  ) : null}
                </>
              ) : (
                <>
                  <p className="cabinet__text">
                    {t("Пройдите чек-ап — увидите радар навыков, сильные стороны, пробелы и подходящие курсы, программы вузов и стажировки.")}
                    {programRole ? (
                      <>
                        {" "}
                        {t("Вы указали роль")} «{programRole.title}» {t("при регистрации.")}
                      </>
                    ) : null}
                  </p>
                  <Link className="btn btn--accent" to="/professions">
                    {t("Пройти чек-ап")}
                  </Link>
                </>
              )}
              {careerMessage ? (
                <p className="cabinet__text" role="status">
                  {t(careerMessage)}
                </p>
              ) : null}
            </section>
          ) : null}

          <section className="cabinet__card cabinet__card--account" aria-labelledby="cabinet-account">
            <h2 className="cabinet__title" id="cabinet-account">
              <span className="cabinet__icon" aria-hidden="true">
                <Icon name="key" strokeWidth={1.7} />
              </span>
              {t("Аккаунт")}
            </h2>
            <p className="cabinet__text">
              {t("Вход сохраняется на этом устройстве, пока вы не выйдете. Выйдите, если работаете за общим компьютером.")}
            </p>
            <button
              className="btn btn--outline btn--block"
              type="button"
              onClick={handleLogout}
              disabled={pending}
            >
              {pending ? t("Выходим…") : t("Выйти из аккаунта")}
            </button>
          </section>

          <section className="cabinet__card cabinet__card--security" aria-labelledby="cabinet-security">
            <h2 className="cabinet__title" id="cabinet-security">
              <span className="cabinet__icon" aria-hidden="true">
                <Icon name="shield" strokeWidth={1.7} />
              </span>
              {t("Безопасность")}
            </h2>

            <p className="cabinet__text">
              {t("Подтверждённые каналы защищают вход: код для входа приходит на почту или звонком на телефон.")}
            </p>

            <ul className="cabinet__channels" aria-label={t("Подтверждённые каналы")}>
              <li className="cabinet__channel">
                <span className="cabinet__channel-icon" aria-hidden="true">
                  <Icon name="mail" strokeWidth={1.7} />
                </span>
                <span className="cabinet__channel-main">
                  <b>{t("Почта")}</b>
                  <small>{user.email || "—"}</small>
                </span>
                <span
                  className={
                    "cabinet__channel-state" + (verified.email ? " is-on" : " is-off")
                  }
                >
                  {verified.email ? t("Подтверждена") : t("Не подтверждена")}
                </span>
              </li>
              <li className="cabinet__channel">
                <span className="cabinet__channel-icon" aria-hidden="true">
                  <Icon name="speech" strokeWidth={1.7} />
                </span>
                <span className="cabinet__channel-main">
                  <b>{t("Телефон")}</b>
                  <small>{user.phone || t("не указан")}</small>
                </span>
                <span
                  className={
                    "cabinet__channel-state" + (verified.phone ? " is-on" : " is-off")
                  }
                >
                  {verified.phone ? t("Подтверждён") : t("Не подтверждён")}
                </span>
              </li>
            </ul>

            {!verified.phone && !phoneChallenge ? (
              <form className="cabinet__phone" noValidate onSubmit={startPhoneVerify}>
                <p className="cabinet__text">
                  {t("Подтвердите телефон — на него придёт звонок с кодом.")}
                </p>
                <div className="cabinet__phone-row">
                  <div className={"field" + (phoneError ? " is-invalid" : "")}>
                    <label className="field__label" htmlFor="cabinet-phone">
                      {t("Номер телефона")}
                    </label>
                    <input
                      className="input"
                      id="cabinet-phone"
                      name="phone"
                      type="tel"
                      inputMode="tel"
                      autoComplete="tel"
                      placeholder="+7 (900) 000-00-00"
                      value={phone}
                      onChange={(event) => {
                        setPhone(event.target.value);
                        if (phoneError) setPhoneError("");
                      }}
                      aria-invalid={phoneError ? "true" : "false"}
                      aria-describedby="cabinet-phone-error"
                    />
                    <p className="field__error" id="cabinet-phone-error" hidden={!phoneError}>
                      {phoneError ? t(phoneError) : ""}
                    </p>
                  </div>
                  <button
                    className={"btn btn--accent" + (phoneBusy ? " is-loading" : "")}
                    type="submit"
                    disabled={phoneBusy}
                  >
                    {phoneBusy ? t("Отправляем…") : t("Получить код")}
                  </button>
                </div>
              </form>
            ) : null}

            {phoneChallenge ? (
              <form className="cabinet__otp" noValidate onSubmit={verifyPhoneCode}>
                <OtpTarget challenge={phoneChallenge} />
                <OtpField
                  id="cabinet-code"
                  value={phoneCode}
                  onChange={(next) => {
                    setPhoneCode(next);
                    if (phoneCodeError) setPhoneCodeError("");
                  }}
                  error={phoneCodeError}
                  disabled={phoneBusy}
                />
                <DevCodeNote code={phoneChallenge.devCode} />
                <div className="cabinet__actions">
                  <button
                    className={"btn btn--accent" + (phoneBusy ? " is-loading" : "")}
                    type="submit"
                    disabled={phoneBusy}
                  >
                    {phoneBusy ? t("Проверяем…") : t("Подтвердить телефон")}
                  </button>
                  <ResendButton
                    challenge={phoneChallenge}
                    onResend={() => void resendPhoneCode()}
                    busy={phoneResendBusy}
                  />
                </div>
              </form>
            ) : null}

            {phoneStatus ? (
              <p className="cabinet__text" role="status">
                {t(phoneStatus)}
              </p>
            ) : null}
          </section>
        </div>

        {portfolioEnabled ? (
          <PortfolioSection
            eyebrow={portfolioModule.eyebrow}
            title={portfolioModule.title}
            lead={portfolioModule.lead}
          />
        ) : null}

      </div>
    </div>
  );
}
