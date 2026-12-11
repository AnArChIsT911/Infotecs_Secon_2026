import { Link, Navigate, useLocation } from "react-router-dom";
import { LEGACY_PATHS } from "../lib/routes-meta.js";

export default function NotFoundPage() {
  const location = useLocation();
  const legacy = LEGACY_PATHS[location.pathname];

  if (legacy) return <Navigate to={legacy} replace />;

  return (
    <section className="container error-page">
      <div className="error-page__inner">
        <p className="error-page__code" aria-hidden="true">
          404
        </p>
        <h1>Страница не найдена</h1>
        <p className="error-page__text">
          Возможно, ссылка устарела или в адресе опечатка. Вернитесь на главную или перейдите к
          разделам программы.
        </p>
        <div className="hero__actions actions-center">
          <Link className="btn btn--accent" to="/">
            На главную
          </Link>
          <Link className="btn btn--outline" to="/grants">
            Гранты
          </Link>
          <Link className="btn btn--outline" to="/contacts">
            Контакты
          </Link>
        </div>
      </div>
    </section>
  );
}
