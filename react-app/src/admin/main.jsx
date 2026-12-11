import { createRoot } from "react-dom/client";

import "../styles/site/tokens.css";
import "../styles/site/base.css";
import "../styles/admin/admin.css";
import "../styles/admin/admin-theme.css";
import "./reference-admin.css";
import "./admin-extra.css";

import AdminApp from "./AdminApp.jsx";

const container = document.getElementById("admin-root");

if (!container) {
  throw new Error("Не найден контейнер #admin-root");
}

createRoot(container).render(<AdminApp />);
