import { Link } from "react-router-dom";
import { LEGACY_PATHS } from "@/shared/config/routes-meta.js";

/* Словари без наследования от Object: иначе file = "constructor" вернёт Object.prototype.constructor
   и ссылка превратится в "/function Object() { [native code] }". */
const ROUTE_FILES = Object.assign(Object.create(null), {
  "index.html": "/",
  "grants.html": "/grants",
  "accelerator.html": "/accelerator",
  "news.html": "/news",
  "about.html": "/about",
  "contacts.html": "/contacts",
  "privacy.html": "/privacy",
  "auth-module/login.html": "/auth/login",
  "auth-module/register.html": "/auth/register",
  "auth-module/recover.html": "/auth/recover",
  "auth-module/cabinet.html": "/auth/cabinet",
});

/**
 * Приводит ссылку из контента (grants.html, ./auth-module/register.html#x)
 * к маршруту React-приложения, сохраняя якорь и query.
 */
export function resolveHref(href) {
  const raw = String(href == null ? "" : href).trim();
  if (!raw) return { type: "anchor", to: "#" };
  if (/^(https?:|mailto:|tel:)/i.test(raw)) return { type: "external", to: raw };
  if (/^javascript:/i.test(raw)) return { type: "anchor", to: "#" };
  if (raw.startsWith("#")) return { type: "anchor", to: raw };

  const match = /^([^?#]*)(\?[^#]*)?(#.*)?$/.exec(raw);
  const file = (match[1] || "").replace(/^(\.\/|\.\.\/)+/, "").replace(/^\//, "");
  const search = match[2] || "";
  const hash = match[3] || "";
  const route = LEGACY_PATHS["/" + file] || ROUTE_FILES[file] || (file ? "/" + file : "/");

  return { type: "route", to: `${route}${search}${hash}` };
}

/**
 * Ссылка на внутреннюю страницу сайта. Внешние адреса, mailto/tel и якоря
 * остаются обычными <a>, остальное рендерится через <Link>.
 */
export function SmartLink({ href, children, className, ...rest }: any) {
  const resolved = resolveHref(href);

  if (resolved.type === "route") {
    return (
      <Link to={resolved.to} className={className} {...rest}>
        {children}
      </Link>
    );
  }

  const external = resolved.type === "external" && /^https?:/i.test(resolved.to);
  return (
    <a
      href={resolved.to}
      className={className}
      {...(external ? { target: "_blank", rel: "noopener" } : {})}
      {...rest}
    >
      {children}
    </a>
  );
}

export function isExternalHref(href) {
  return /^https?:\/\//i.test(String(href || ""));
}
