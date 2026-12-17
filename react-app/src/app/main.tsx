import { StrictMode } from "react";
import { hydrateRoot, createRoot } from "react-dom/client";
import { BrowserRouter } from "react-router-dom";
import App from "@/app/App";
import { loadProfessionsPage } from "@/pages/professions/route";
import { ContentProvider } from "@/entities/content/model/content";
import { PreferencesProvider } from "@/shared/preferences";

import "@/shared/styles/fonts.css";
import "@/shared/styles/site/tokens.css";
import "@/shared/styles/site/base.css";
import "@/shared/styles/site/components.css";
import "@/shared/styles/site/pages.css";
import "@/shared/styles/site/theme.css";
import "@/shared/styles/auth.css";
import "@/shared/styles/reference.css";
import "@/shared/styles/site/redesign.css";
import "@/shared/styles/brand.css";
import "@/shared/styles/app.css";
import "@/shared/styles/career.css";
import "@/modules/portfolio/portfolio.css";
import "@/pages/constructor/constructor.css";
import "@/app/styles/tailwind.css";
import "@/shared/styles/site/flat.css";
import "@/shared/preferences/preferences.css";

/* Модуль загрузился — таймер-страховка для страниц без JS больше не нужен. */
window.__appBooted = true;
if (window.__revealGuard) {
  window.clearTimeout(window.__revealGuard);
  window.__revealGuard = null;
}
document.documentElement.classList.remove("no-reveal");

const base = import.meta.env.BASE_URL || "/";
const basename = base === "/" ? undefined : base.replace(/\/$/, "");
const container = document.getElementById("root");

const tree = (
  <StrictMode>
    <BrowserRouter basename={basename}>
      <PreferencesProvider>
        <ContentProvider>
          <App />
        </ContentProvider>
      </PreferencesProvider>
    </BrowserRouter>
  </StrictMode>
);

/*
 * Прямой заход на «Навигатор ролей»: чанк страницы грузим ДО гидратации.
 * Так первый клиентский рендер совпадает со статическим HTML — без мигания
 * запасного состояния и без hydration mismatch. На остальных маршрутах чанк не грузится.
 */
const pathname = window.location.pathname;
const needsProfessions = /\/professions\/?$/.test(pathname);

async function boot() {
  if (needsProfessions) {
    try {
      await loadProfessionsPage();
    } catch {
      /* чанк не загрузился — отрисуется запасное состояние, страница обновится по переходу */
    }
  }

  if (container.childElementCount > 0) {
    hydrateRoot(container, tree);
  } else {
    createRoot(container).render(tree);
  }
}

void boot();
