// @ts-nocheck
import { createRoot } from "react-dom/client";

import "@/shared/styles/fonts.css";
import "@/shared/styles/site/tokens.css";
import "@/shared/styles/site/base.css";
import "@/admin/app/styles/admin.css";
import "@/admin/app/styles/admin-theme.css";
import "@/admin/app/styles/reference-admin.css";
import "@/admin/app/styles/admin-extra.css";
import "@/app/styles/tailwind.css";
import "@/shared/styles/site/flat.css";

import AdminApp from "@/admin/app/AdminApp";

const container = document.getElementById("admin-root");

if (!container) {
  throw new Error("Не найден контейнер #admin-root");
}

createRoot(container).render(<AdminApp />);
