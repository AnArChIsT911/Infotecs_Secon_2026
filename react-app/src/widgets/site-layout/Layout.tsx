import { useEffect, useRef, useState } from "react";
import { Link, NavLink, Outlet, useLocation } from "react-router-dom";
import { Icon } from "@/shared/ui/icons";
import { featureEnabled, useContent } from "@/entities/content/model/content";
import { usePageMeta } from "@/shared/ui/Meta";
import { useT } from "@/shared/i18n";
import BrandWordmark from "@/widgets/brand/BrandWordmark";
import { PreferencesControls } from "@/shared/preferences/PreferencesControls";
import { AccessibilityBar } from "@/shared/preferences/AccessibilityBar";
import { NewYearDecor } from "@/shared/preferences/NewYearDecor";
import { usePreferences } from "@/shared/preferences";
import { useSessionUser } from "@/features/auth/useSessionUser";

const NAV_ITEMS = [
  { to: "/accelerator", label: "Акселератор" },
  { to: "/grants", label: "Гранты" },
  { to: "/professions", label: "Навигатор" },
  { to: "/constructor", label: "Конструктор" },
  { to: "/news", label: "Новости" },
  { to: "/about", label: "Об академии" },
  { to: "/contacts", label: "Контакты" },
];

function Logo({ onClick, variant = "color" }: any) {
  const t = useT();
  return (
    <Link
      className="logo"
      to="/"
      aria-label={t("ИнфоТеКС Академия — на главную")}
      onClick={onClick}
    >
      <BrandWordmark variant={variant} />
    </Link>
  );
}

function Header() {
  const location = useLocation();
  const { content } = useContent();
  const t = useT();
  const [open, setOpen] = useState(false);
  const [scrolled, setScrolled] = useState(false);
  const burgerRef = useRef<HTMLButtonElement | null>(null);
  const lastFocused = useRef<HTMLElement | null>(null);
  /* Вошедшему пользователю шапка показывает вход в кабинет, гостю — «Войти». */
  const sessionUser = useSessionUser();

  /* Функции, выключенные в админке, не должны светиться в навигации. */
  const navItems = NAV_ITEMS.filter((item) => {
    if (item.to === "/constructor") return featureEnabled(content, "constructor");
    if (item.to === "/professions") return featureEnabled(content, "careerRadar");
    return true;
  });

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 8);
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  useEffect(() => {
    setOpen(false);
  }, [location.pathname]);

  useEffect(() => {
    if (!open) return undefined;

    lastFocused.current = document.activeElement as HTMLElement | null;
    const nav = document.getElementById("primaryNav");
    const firstLink = nav ? nav.querySelector("a, button") : null;
    if (firstLink) (firstLink as HTMLElement).focus({ preventScroll: true });

    const html = document.documentElement;
    html.classList.add("is-locked");
    document.body.classList.add("is-locked");

    const onKey = (event) => {
      if (event.key === "Escape") {
        setOpen(false);
        if (burgerRef.current) burgerRef.current.focus({ preventScroll: true });
      }
    };

    const onResize = () => {
      if (window.innerWidth > 1080) setOpen(false);
    };

    document.addEventListener("keydown", onKey);
    window.addEventListener("resize", onResize);

    return () => {
      html.classList.remove("is-locked");
      document.body.classList.remove("is-locked");
      document.removeEventListener("keydown", onKey);
      window.removeEventListener("resize", onResize);
    };
  }, [open]);

  const close = (restoreFocus = true) => {
    setOpen(false);
    if (restoreFocus && lastFocused.current) {
      lastFocused.current.focus({ preventScroll: true });
    }
  };

  return (
    <>
      <header className={"site-header" + (scrolled ? " is-scrolled" : "")}>
        <div className="container site-header__inner">
          <Logo />
          <nav
            className={"nav" + (open ? " is-open" : "")}
            id="primaryNav"
            aria-label={t("Основная навигация")}
          >
            <ul className="nav__list">
              {navItems.map((item) => (
                <li key={item.to}>
                  <NavLink className="nav__link" to={item.to} onClick={() => close(false)}>
                    {t(item.label)}
                  </NavLink>
                </li>
              ))}
            </ul>
            <Link className="btn btn--ghost-light btn--sm nav__cta" to="/auth/cabinet" onClick={() => close(false)}>
              {sessionUser ? t("Личный кабинет") : t("Войти")} <Icon name="arrow" />
            </Link>
          </nav>
          <button
            className="burger"
            ref={burgerRef}
            type="button"
            aria-label={open ? t("Закрыть меню") : t("Открыть меню")}
            aria-expanded={open ? "true" : "false"}
            aria-controls="primaryNav"
            onClick={() => (open ? close() : setOpen(true))}
          >
            <span aria-hidden="true" />
            <span aria-hidden="true" />
            <span aria-hidden="true" />
          </button>
        </div>
      </header>
      <div
        className={"nav-backdrop" + (open ? " is-open" : "")}
        hidden={!open}
        onClick={() => close()}
        aria-hidden="true"
      />
    </>
  );
}

function Footer() {
  const t = useT();
  const year = new Date().getFullYear();
  const { content } = useContent();
  const constructorEnabled = featureEnabled(content, "constructor");
  const careerEnabled = featureEnabled(content, "careerRadar");

  return (
    <footer className="site-footer">
      <div className="container">
        <div className="footer__top">
          <div className="footer__brand">
            <Logo variant="white" />
            <p className="footer__tagline">
              {t(
                "Центр экспертизы ГК «ИнфоТеКС»: стажировки, гранты до 1 000 000 ₽ и акселератор для исследовательских команд вузов."
              )}
            </p>
            <div className="footer__socials">
              <a href="https://vk.ru/infotecs_academy" target="_blank" rel="noopener">
                VK
              </a>
              <a href="https://max.ru/channel_infotecs_academy" target="_blank" rel="noopener">
                MAX
              </a>
            </div>
          </div>
          <div className="footer__cols">
            <div className="footer__col">
              <h3>{t("Разделы")}</h3>
              <ul>
                <li>
                  <Link to="/accelerator">{t("Акселератор")}</Link>
                </li>
                <li>
                  <Link to="/grants">{t("Гранты")}</Link>
                </li>
                {careerEnabled ? (
                  <li>
                    <Link to="/professions">{t("Навигатор ролей")}</Link>
                  </li>
                ) : null}
                {constructorEnabled ? (
                  <li>
                    <Link to="/constructor">{t("Конструктор обучения")}</Link>
                  </li>
                ) : null}
                <li>
                  <Link to="/news">{t("Новости")}</Link>
                </li>
                <li>
                  <Link to="/about">{t("Об академии")}</Link>
                </li>
                <li>
                  <Link to="/contacts">{t("Контакты")}</Link>
                </li>
                <li>
                  <Link to="/auth/cabinet">{t("Личный кабинет")}</Link>
                </li>
                <li>
                  <Link to="/auth/register">{t("Регистрация")}</Link>
                </li>
              </ul>
            </div>
            <div className="footer__col">
              <h3>{t("Документы")}</h3>
              <ul>
                <li>
                  <Link to="/grants">{t("Положение о грантах")}</Link>
                </li>
                {careerEnabled ? (
                  <>
                    <li>
                      <Link to="/professions#courses">{t("Курсы Академии")}</Link>
                    </li>
                    <li>
                      <Link to="/professions#internships">{t("Стажировки")}</Link>
                    </li>
                  </>
                ) : null}
                <li>
                  <Link to="/privacy">{t("Персональные данные")}</Link>
                </li>
                <li>
                  <Link to="/auth/register">{t("Анкета стажёра")}</Link>
                </li>
              </ul>
            </div>
            <div className="footer__col">
              <h3>{t("Контакты")}</h3>
              <address>
                {t("127273, Москва,")}
                <br />
                {t("Отрадная ул., 2Б стр. 1")}
                <br />
                <a href="tel:+74957376192">+7 (495) 737-6192</a>
                <br />
                <a href="tel:88002500260">8 800 250-0-260</a>
                <br />
                <a href="mailto:academy@infotecs.ru">academy@infotecs.ru</a>
              </address>
            </div>
          </div>
        </div>
        <div className="footer__bottom">
          <p>
            {t("© 2011–")}
            <span>{year}</span> {t("ИнфоТеКС Академия")}
          </p>
          <div className="footer__bottom-links">
            <Link to="/privacy">{t("Персональные данные")}</Link>
            <Link to="/contacts">{t("Все контакты")}</Link>
          </div>
        </div>
      </div>
    </footer>
  );
}

function ToTop() {
  const t = useT();
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    const onScroll = () => setVisible(window.scrollY > 640);
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  return (
    <button
      className={"to-top" + (visible ? " is-visible" : "")}
      type="button"
      aria-label={t("Наверх")}
      onClick={() => {
        const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
        window.scrollTo({ top: 0, behavior: reduce ? "auto" : "smooth" });
      }}
    >
      <Icon name="arrowUp" />
    </button>
  );
}

/** Плавное появление блоков и переход к якорю после навигации. */
function useReveal() {
  const location = useLocation();
  const { content } = useContent();

  useEffect(() => {
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const canObserve = "IntersectionObserver" in window;
    const markTree = (root: Element) => {
      if (root.matches(".reveal")) root.classList.add("is-visible");
      root.querySelectorAll(".reveal:not(.is-visible)").forEach((el) => el.classList.add("is-visible"));
    };

    if (reduce || !canObserve) {
      markTree(document.body);
      if (!("MutationObserver" in window)) return undefined;
      /* Ленивые страницы и переключение вкладок добавляют .reveal уже после
         запуска эффекта — показываем такие блоки сразу. */
      const mutations = new MutationObserver((records) => {
        records.forEach((record) => {
          record.addedNodes.forEach((node) => {
            if (node instanceof Element) markTree(node);
          });
        });
      });
      mutations.observe(document.body, { childList: true, subtree: true });
      return () => mutations.disconnect();
    }

    const observer = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (entry.isIntersecting) {
            entry.target.classList.add("is-visible");
            observer.unobserve(entry.target);
          }
        });
      },
      { rootMargin: "0px 0px -8% 0px", threshold: 0.08 }
    );

    const observeTree = (root: Element) => {
      if (root.matches(".reveal:not(.is-visible)")) observer.observe(root);
      root.querySelectorAll(".reveal:not(.is-visible)").forEach((el) => observer.observe(el));
    };

    observeTree(document.body);

    /* Страница «Навигатор» и другие ленивые блоки появляются после первого
       рендера. Наблюдаем за DOM, чтобы не оставлять их навсегда скрытыми. */
    const mutations = new MutationObserver((records) => {
      records.forEach((record) => {
        record.addedNodes.forEach((node) => {
          if (node instanceof Element) observeTree(node);
        });
      });
    });
    mutations.observe(document.body, { childList: true, subtree: true });

    return () => {
      mutations.disconnect();
      observer.disconnect();
    };
  }, [location.pathname, content]);
}

function ScrollManager() {
  const location = useLocation();

  useEffect(() => {
    if (location.hash) {
      const target = document.getElementById(location.hash.slice(1));
      if (target) {
        target.scrollIntoView({ block: "start" });
        return;
      }
    }
    window.scrollTo({ top: 0, left: 0, behavior: "auto" });
  }, [location.pathname, location.hash]);

  return null;
}

export default function Layout() {
  const t = useT();
  const { newYear } = usePreferences();
  usePageMeta();
  useReveal();

  return (
    <div className="flex min-h-screen flex-col">
      <a className="skip-link" href="#main">
        {t("Перейти к содержанию")}
      </a>
      <AccessibilityBar />
      <div className="display-bar">
        <div
          className={
            "container display-bar__inner" + (newYear ? " display-bar__inner--greeting" : "")
          }
        >
          {newYear ? (
            <p className="display-bar__greeting">
              <Icon name="snowflake" />
              {t("С Новым годом!")}
            </p>
          ) : null}
          <PreferencesControls />
        </div>
      </div>
      <Header />
      <main id="main" className="flex-1">
        <Outlet />
      </main>
      <Footer />
      <ToTop />
      <NewYearDecor />
      <ScrollManager />
    </div>
  );
}
