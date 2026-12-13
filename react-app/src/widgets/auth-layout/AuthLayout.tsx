/**
 * Оболочка всех /auth/*-маршрутов: та же шапка и подвал, что в оригинальных
 * login.html / register.html / recover.html / cabinet.html, но без публичного
 * меню сайта. Контент страниц приходит через <Outlet />.
 */

import { useEffect, useState } from "react";
import { Link, Outlet, useLocation, useNavigate } from "react-router-dom";
import { Icon } from "@/shared/ui/icons";
import BrandWordmark from "@/widgets/brand/BrandWordmark";
import { usePageMeta } from "@/shared/ui/Meta";
import { AuthSessionProvider, useAuthSession } from "@/features/auth/api";
import { PreferencesControls } from "@/shared/preferences/PreferencesControls";
import { AccessibilityBar } from "@/shared/preferences/AccessibilityBar";
import { NewYearDecor } from "@/shared/preferences/NewYearDecor";
import { useT } from "@/shared/i18n";

function TopbarAction({ pathname }) {
  const t = useT();
  const { user, logout } = useAuthSession();
  const navigate = useNavigate();
  const [pending, setPending] = useState(false);

  const signOut = async () => {
    if (pending) return;
    setPending(true);
    await logout();
    navigate("/auth/login", { replace: true });
  };

  if (pathname === "/auth/cabinet") {
    if (!user) {
      return (
        <Link className="btn btn--ghost-light btn--sm" to="/auth/login">
          {t("Войти")}
        </Link>
      );
    }
    return (
      <button
        className="btn btn--ghost-light btn--sm"
        type="button"
        onClick={signOut}
        disabled={pending}
      >
        <span>{pending ? t("Выходим…") : t("Выйти")}</span>
      </button>
    );
  }

  if (pathname === "/auth/register" || pathname === "/auth/recover") {
    return (
      <Link className="btn btn--ghost-light btn--sm" to="/auth/login">
        {t("Войти")}
      </Link>
    );
  }

  return (
    <Link className="btn btn--ghost-light btn--sm" to="/auth/register">
      {t("Регистрация")}
    </Link>
  );
}

function AuthShell() {
  const t = useT();
  const location = useLocation();
  const pathname =
    location.pathname !== "/" ? location.pathname.replace(/\/+$/, "") : "/";
  const pageClass = pathname === "/auth/cabinet"
    ? "auth--cabinet"
    : pathname === "/auth/register"
      ? "auth--register"
      : pathname === "/auth/recover"
        ? "auth--recover"
        : "auth--login";
  const year = new Date().getFullYear();
  const [scrolled, setScrolled] = useState(false);

  usePageMeta();

  useEffect(() => {
    if (typeof window === "undefined") return;
    window.scrollTo({ top: 0, left: 0, behavior: "auto" });
  }, [location.pathname]);

  /* Тот же класс, что в исходном main.js: шапка реагирует на прокрутку. */
  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 8);
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  return (
    <div className="flex min-h-screen flex-col">
      <a className="skip-link" href="#main">
        {t("Перейти к содержанию")}
      </a>
      <AccessibilityBar />
      <div className="display-bar">
        <div className="container display-bar__inner">
          <PreferencesControls />
        </div>
      </div>
      <header className={"site-header" + (scrolled ? " is-scrolled" : "")}>
        <div className="container site-header__inner flex items-center justify-between">
          <Link className="logo" to="/" aria-label={t("ИнфоТеКС Академия — на главную")}>
            <BrandWordmark variant="color" />
          </Link>
          <div className="auth-topbar">
            <Link
              className="auth-topbar__link"
              to="/"
              aria-label={t("Вернуться на главную страницу")}
            >
              <Icon name="arrowLeft" strokeWidth={1.8} />
              <span className="auth-topbar__text">{t("На главную")}</span>
            </Link>
            <TopbarAction pathname={pathname} />
          </div>
        </div>
      </header>

      <main id="main" className={"auth " + pageClass + " flex-1"}>
        <Outlet />
      </main>

      <footer className="auth-foot">
        <div className="container auth-foot__inner">
          <p>
            {t("© 2011–")}
            <span>{year}</span> {t("ИнфоТеКС Академия")}
          </p>
          <div className="auth-foot__links">
            <Link to="/">{t("На главную")}</Link>
            <Link to="/contacts">{t("Контакты")}</Link>
            <Link to="/privacy">{t("Персональные данные")}</Link>
          </div>
        </div>
      </footer>
      <NewYearDecor />
    </div>
  );
}

export default function AuthLayout() {
  return (
    <AuthSessionProvider>
      <AuthShell />
    </AuthSessionProvider>
  );
}
