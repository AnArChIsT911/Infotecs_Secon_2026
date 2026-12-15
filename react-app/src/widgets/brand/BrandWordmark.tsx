import { useId } from "react";

/* Официальные SVG лежат в public/brand: static-ассеты не хешируются и
   одинаково доступны в dev, SSR-сборке и на GitHub Pages (BASE_URL). */
const BASE = import.meta.env.BASE_URL || "/";
const LOGO_WHITE = `${BASE}brand/logo-academy-white.svg`;
const LOGO_COLOR = `${BASE}brand/logo-academy.svg`;

/**
 * Фирменный знак «Академия ИнфоТеКС»: треугольный символ «А» с бирюзово-синим
 * градиентом (брендбук, short_variant) + официальный словесный знак
 * «ИнфоТеКС Академия».
 *
 * variant: "white" — для тёмных и градиентных фонов, "color" — для светлых.
 */
export function BrandMark({ className = "" }: { className?: string }) {
  /* react useId — чтобы уникальные id градиентов не дублировались, когда знак
     выводится в шапке и футере одновременно. */
  const uid = useId().replace(/[^a-zA-Z0-9_-]/g, "");
  const markId = `brand-mark-a-${uid}`;
  const notchId = `brand-mark-notch-${uid}`;

  return (
    <svg
      className={className}
      viewBox="0 0 48 48"
      fill="none"
      aria-hidden="true"
      focusable="false"
    >
      <defs>
        <linearGradient id={markId} x1="9" y1="5" x2="41" y2="43" gradientUnits="userSpaceOnUse">
          <stop stopColor="#a6f4ff" />
          <stop offset="0.42" stopColor="#36a9e1" />
          <stop offset="1" stopColor="#1961ac" />
        </linearGradient>
        <linearGradient id={notchId} x1="24" y1="24" x2="24" y2="41" gradientUnits="userSpaceOnUse">
          <stop stopColor="#64c2c8" />
          <stop offset="1" stopColor="#1961ac" />
        </linearGradient>
      </defs>
      <path d="M24 3 4 45h11.5L24 24.5 32.5 45H44L24 3Z" fill={`url(#${markId})`} />
      <path d="M24 24.5 17.3 40.5h13.4L24 24.5Z" fill={`url(#${notchId})`} />
    </svg>
  );
}

export default function BrandWordmark({
  className = "",
  variant = "white",
  mark = true,
}: {
  className?: string;
  variant?: "white" | "color";
  mark?: boolean;
}) {
  return (
    <span className={`brand-wordmark brand-wordmark--${variant} ${className}`.trim()}>
      {mark ? <BrandMark className="brand-wordmark__mark" /> : null}
      <img
        className="brand-wordmark__logo"
        src={variant === "white" ? LOGO_WHITE : LOGO_COLOR}
        alt=""
        aria-hidden="true"
        draggable={false}
      />
    </span>
  );
}
