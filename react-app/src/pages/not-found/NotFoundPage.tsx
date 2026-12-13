import { Link, Navigate, useLocation } from "react-router-dom";
import { useT } from "@/shared/i18n";
import { Icon } from "@/shared/ui/icons";
import { LEGACY_PATHS } from "@/shared/config/routes-meta.js";

const QUICK_LINKS = [
  { to: "/grants", label: "Грантовые программы", icon: "graduation" },
  { to: "/news", label: "Новости Академии", icon: "book" },
  { to: "/contacts", label: "Контакты", icon: "mail" },
];

export default function NotFoundPage() {
  const t = useT();
  const location = useLocation();
  const legacy = LEGACY_PATHS[location.pathname];

  if (legacy) return <Navigate to={legacy} replace />;

  return (
    <section className="section error-stage" aria-labelledby="error-title">
      <div className="container">
        <div className="error-card">
          <p className="eyebrow">{t("Ошибка 404")}</p>
          <p className="error-card__code" aria-hidden="true">
            404
          </p>
          <h1 className="error-card__title" id="error-title">
            {t("Страница не найдена")}
          </h1>
          <p className="error-card__text">
            {t(
              "Возможно, ссылка устарела или в адресе опечатка. Вернитесь на главную или перейдите к разделам программы.",
            )}
          </p>
          <div className="error-card__actions">
            <Link className="btn btn--light btn--lg" to="/">
              {t("На главную")}
            </Link>
            <Link className="btn btn--ghost-light btn--lg" to="/about">
              {t("Об академии")}
            </Link>
          </div>
          <div className="error-card__links">
            {QUICK_LINKS.map((link) => (
              <Link className="error-link" to={link.to} key={link.to}>
                <Icon name={link.icon} />
                <span>{t(link.label)}</span>
                <Icon name="arrow" />
              </Link>
            ))}
          </div>
        </div>
      </div>
    </section>
  );
}
