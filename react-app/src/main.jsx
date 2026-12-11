import { StrictMode } from "react";
import { hydrateRoot, createRoot } from "react-dom/client";
import { BrowserRouter } from "react-router-dom";
import App from "./App.jsx";
import { ContentProvider } from "./lib/content.jsx";

import "./styles/site/tokens.css";
import "./styles/site/base.css";
import "./styles/site/components.css";
import "./styles/site/pages.css";
import "./styles/site/theme.css";
import "./styles/auth.css";
import "./styles/reference.css";
import "./styles/flat-labels.css";
import "./styles/brand.css";
import "./styles/app.css";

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
