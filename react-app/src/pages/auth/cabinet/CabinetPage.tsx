/**
 * Личный кабинет. Повторяет build/auth-module/cabinet.html и cabinet.js:
 * профиль загружается с сервера, пока ответа нет — скромная заглушка,
 * без сессии — экран-приглашение (gate).
 */

import { useEffect, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { useAuthSession, requestJson } from "@/features/auth/api";
import { DemoNote } from "@/features/auth/ui/fields";

const STATUS_LABELS = {
  student: "Студент",
  postgraduate: "Аспирант",
  staff: "Сотрудник вуза",
  company: "Сотрудник компании",
  other: "Другое",
};

const SERVER_NOTE =
  "Сервер кабинета недоступен. Запустите сайт командой npm start и обновите страницу.";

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
  return (
    <div className="container">
      <div className="cabinet__gate">
        <p className="eyebrow">Личный кабинет</p>
        <h1 className="auth__title" id="cabinet-gate-title">
          Вы не вошли в аккаунт
        </h1>
        <p className="auth__lead">
          Чтобы открыть личный кабинет, зарегистрируйтесь или войдите — регистрация
          займёт полминуты.
        </p>
        <div className="cabinet__actions">
          <Link className="btn btn--accent" to="/auth/register">
            Создать аккаунт
          </Link>
          <Link className="btn btn--outline" to="/auth/login">
            Войти
          </Link>
        </div>
        <p className="cabinet__text" hidden={!note}>
          {note || ""}
        </p>
      </div>
    </div>
  );
}

function Loading() {
  return (
    <div className="container">
      <div className="cabinet__gate" role="status" aria-live="polite" aria-busy="true">
        <p className="eyebrow">Личный кабинет</p>
        <p className="auth__lead">Загружаем профиль…</p>
      </div>
    </div>
  );
}

export default function CabinetPage() {
  const navigate = useNavigate();
  const { setUser, logout } = useAuthSession();
  const [status, setStatus] = useState("loading");
  const [user, setCurrentUser] = useState(null);
  const [note, setNote] = useState("");
  const [pending, setPending] = useState(false);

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

  if (status === "loading") return <Loading />;
  if (status !== "user" || !user) return <Gate note={note} />;

  const firstName = user.firstName || "участник";
  const fullName = [user.firstName, user.lastName].filter(Boolean).join(" ");
  const createdLabel = formatCreated(user.createdAt);

  const facts = [
    ["Имя и фамилия", fullName || "—"],
    ["Почта", user.email || "—"],
    ["Телефон", user.phone || "—"],
    ["Вуз или организация", user.organization || "—"],
    ["Статус участника", STATUS_LABELS[user.status] || "—"],
    ["Дата регистрации", createdLabel || "—"],
  ];

  return (
    <div className="container">
      <div className="cabinet">
        <header className="cabinet__head">
          <p className="eyebrow">Личный кабинет</p>
          <h1 className="auth__title" id="cabinet-title">
            Здравствуйте, <span>{firstName}</span>
          </h1>
          <p className="auth__lead">
            Вы вошли как <b>{user.email || "вашу почту"}</b>. Вход сохранён в этом
            браузере — возвращаться к форме регистрации не нужно.
          </p>
        </header>

        <div className="cabinet__grid">
          <section className="cabinet__card" aria-labelledby="cabinet-profile">
            <h2 className="cabinet__title" id="cabinet-profile">
              Профиль
            </h2>
            <dl className="cabinet__facts">
              {facts.map(([label, value]) => (
                <div className="cabinet__fact" key={label}>
                  <dt>{label}</dt>
                  <dd>{value}</dd>
                </div>
              ))}
            </dl>
          </section>

          <section className="cabinet__card" aria-labelledby="cabinet-application">
            <h2 className="cabinet__title" id="cabinet-application">
              Заявка
            </h2>
            <p className="cabinet__status">
              <span className="cabinet__dot" aria-hidden="true"></span> Черновик · не
              подана
            </p>
            <p className="cabinet__text">
              Выберите программу — черновик заявки сохранится за вашим аккаунтом.
            </p>
            <div className="cabinet__actions">
              <Link className="btn btn--accent" to="/grants">
                Заявка на грант
              </Link>
              <Link className="btn btn--outline" to="/accelerator">
                Акселератор
              </Link>
            </div>
          </section>

          <section className="cabinet__card" aria-labelledby="cabinet-account">
            <h2 className="cabinet__title" id="cabinet-account">
              Аккаунт
            </h2>
            <p className="cabinet__text">
              Вход сохраняется на этом устройстве, пока вы не выйдете. Выйдите, если
              работаете за общим компьютером.
            </p>
            <button
              className="btn btn--outline btn--block"
              type="button"
              onClick={handleLogout}
              disabled={pending}
            >
              Выйти из аккаунта
            </button>
          </section>
        </div>

        <DemoNote>
          Профиль хранится на сервере в зашифрованном виде; в браузере остаётся только
          служебная cookie сессии.
        </DemoNote>
      </div>
    </div>
  );
}
