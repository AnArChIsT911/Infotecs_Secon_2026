// @ts-nocheck
import { SITE_URL } from "@/admin/shared/lib/api";
import { SCREENS } from "@/admin/shared/lib/screens";
import AdminIcon from "@/admin/widgets/AdminIcon";

export default function Topbar({ screen, dirty, busy, onPublish, menuOpen, onMenuToggle }) {
  const meta = SCREENS[screen] || SCREENS.overview;
  return (
    <header className="topbar">
      <button
        className="icon-btn topbar__burger"
        type="button"
        onClick={onMenuToggle}
        aria-label={menuOpen ? "Закрыть меню" : "Открыть меню"}
        aria-expanded={menuOpen}
        aria-controls="adminSidebar"
      >
        <AdminIcon name="burger" />
      </button>
      <span className="topbar__icon" aria-hidden="true">
        <AdminIcon name={meta.icon} />
      </span>
      <div className="topbar__titles">
        <h1 className="topbar__title">{meta.label}</h1>
        <p className="topbar__subtitle">{meta.subtitle}</p>
      </div>
      <div className="topbar__actions">
        {dirty ? <span className="dirty-pill">Не опубликовано</span> : null}
        <a
          className="btn btn--ghost btn--sm topbar__site"
          href={SITE_URL}
          target="_blank"
          rel="noopener"
        >
          Открыть сайт
          <AdminIcon name="external" />
        </a>
        <button
          className="btn btn--brand btn--sm"
          type="button"
          onClick={onPublish}
          disabled={busy || !dirty}
          title={dirty ? "" : "Нет неопубликованных изменений"}
        >
          <AdminIcon name="check" />
          {busy ? "Публикую…" : "Опубликовать"}
        </button>
      </div>
    </header>
  );
}
