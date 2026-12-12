import { StrictMode } from "react";
import { hydrateRoot, createRoot } from "react-dom/client";
import { BrowserRouter } from "react-router-dom";
import App from "@/app/App";
import { ContentProvider } from "@/entities/content/model/content";

import "@/shared/styles/site/tokens.css";
import "@/shared/styles/site/base.css";
import "@/shared/styles/site/components.css";
import "@/shared/styles/site/pages.css";
import "@/shared/styles/site/theme.css";
import "@/shared/styles/auth.css";
import "@/shared/styles/reference.css";
import "@/shared/styles/flat-labels.css";
import "@/shared/styles/brand.css";
import "@/shared/styles/app.css";
import "@/app/styles/tailwind.css";

const base = import.meta.env.BASE_URL || "/";
const basename = base === "/" ? undefined : base.replace(/\/$/, "");
const container = document.getElementById("root");

const tree = (
  <StrictMode>
    <BrowserRouter basename={basename}>
      <ContentProvider>
        <App />
      </ContentProvider>
    </BrowserRouter>
  </StrictMode>
);

if (container.childElementCount > 0) {
  hydrateRoot(container, tree);
} else {
  createRoot(container).render(tree);
}

window.setTimeout(() => {
  if (window.__revealGuard) {
    window.clearTimeout(window.__revealGuard);
    window.__revealGuard = null;
  }
  document.documentElement.classList.remove("no-reveal");
}, 2600);
