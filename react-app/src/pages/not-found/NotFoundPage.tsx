import { Link, Navigate, useLocation } from "react-router-dom";
import { LEGACY_PATHS } from "@/shared/config/routes-meta.js";

export default function NotFoundPage() {
  const location = useLocation();
  const legacy = LEGACY_PATHS[location.pathname];

  if (legacy) return <Navigate to={legacy} replace />;

  return (
    <section className="container error-page flex min-h-[60vh] items-center justify-center">
      <div className="error-page__inner text-center">
        <p className="error-page__code" aria-hidden="true">
          404
        </p>
        <h1 className="mt-4 text-3xl font-extrabold tracking-tight text-brand-ink md:text-5xl">
          Страница не найдена
        </h1>
        <p className="error-page__text mx-auto mt-4 max-w-xl text-slate-600">
          Возможно, ссылка устарела или в адресе опечатка. Вернитесь на главную или перейдите к
          разделам программы.
        </p>
        <div className="hero__actions actions-center mt-8 flex flex-wrap justify-center gap-3">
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
