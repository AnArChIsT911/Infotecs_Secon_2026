import { SITE_URL } from "../lib/api.js";
import { NAV_ORDER, SCREENS } from "../lib/screens.js";
import AdminIcon, { LOGO_MARK } from "./AdminIcon.jsx";

export default function Sidebar({ screen, onScreen, counts, server, onLogout }) {
  return (
    <aside className="sidebar" id="adminSidebar">
      <a className="sidebar__brand" href={SITE_URL} aria-label="На сайт">
        <span className="sidebar__mark" aria-hidden="true">
          {LOGO_MARK}
        </span>
        <span className="sidebar__brand-text">
          <b>ИнфоТеКС</b>
          <span>Админ-панель</span>
        </span>
      </a>

      <nav className="sidebar__nav" aria-label="Разделы админ-панели">
        {NAV_ORDER.map((id) => {
          const meta = SCREENS[id];
          const count = counts ? counts[id] : undefined;
          return (
            <button
              key={id}
              className="nav-item"
              type="button"
              aria-current={screen === id ? "page" : undefined}
              onClick={() => onScreen(id)}
            >
              <AdminIcon name={meta.icon} />
              <span>{meta.label}</span>
              {typeof count === "number" ? <span className="nav-item__count">{count}</span> : null}
            </button>
          );
        })}
      </nav>

      <div className="sidebar__foot">
        <div className={`server ${server && server.online ? "is-online" : "is-offline"}`}>
          <span className="server__dot" aria-hidden="true" />
          <span>
            {server && server.online
              ? "Локальный сервер подключён"
              : "Статический режим: сохранение в файл"}
          </span>
        </div>
        <p className="sidebar__hint">
          Локальный режим.
          <br />
          Не публикуйте админку в интернете.
        </p>
        <button className="sidebar__logout" type="button" onClick={onLogout}>
          Выйти
        </button>
      </div>
    </aside>
  );
}
