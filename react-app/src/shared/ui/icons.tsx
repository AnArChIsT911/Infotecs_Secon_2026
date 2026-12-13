/**
 * Иконки CMS и интерфейса. Геометрия совпадает с исходным cms-templates.js,
 * чтобы карточки выглядели ровно так же.
 */

const SHAPES = {
  stack: (
    <>
      <path d="m12 3 9 5-9 5-9-5 9-5Z" />
      <path d="m3 12.5 9 5 9-5" />
      <path d="m3 17 9 5 9-5" />
    </>
  ),
  shield: (
    <>
      <path d="m12 3 7 3v6c0 4.4-3 7.9-7 9-4-1.1-7-4.6-7-9V6l7-3Z" />
      <path d="m9 12 2 2 4-4" />
    </>
  ),
  atom: (
    <>
      <circle cx="12" cy="12" r="2.1" />
      <ellipse cx="12" cy="12" rx="9" ry="4" transform="rotate(30 12 12)" />
      <ellipse cx="12" cy="12" rx="9" ry="4" transform="rotate(-30 12 12)" />
    </>
  ),
  briefcase: (
    <>
      <rect x="3" y="7.5" width="18" height="12" rx="2.6" />
      <path d="M8.5 7.5V6.2a2 2 0 0 1 2-2h3a2 2 0 0 1 2 2v1.3" />
      <path d="M3 12.6h18" />
    </>
  ),
  doc: (
    <>
      <path d="M14 3H7a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V8l-5-5Z" />
      <path d="M14 3v5h5" />
      <path d="M9 13h6M9 17h4" />
    </>
  ),
  rocket: (
    <>
      <path d="M13.5 4.5c2.5-1.2 5-1 6 0s1.2 3.5 0 6c-1.6 3.3-4.6 6-8 7l-3-3c1-3.4 3.7-6.4 7-8Z" />
      <circle cx="15" cy="9" r="1.6" />
      <path d="M8.5 15.5 5 19M4 15l1.5 3.5L9 20" />
    </>
  ),
  graduation: (
    <>
      <path d="m12 4 9 4.5-9 4.5-9-4.5L12 4Z" />
      <path d="M7 11v4.6c0 1.7 2.2 3 5 3s5-1.3 5-3V11" />
    </>
  ),
  people: (
    <>
      <circle cx="9" cy="8" r="3.2" />
      <path d="M3 20c0-3.3 2.7-6 6-6s6 2.7 6 6" />
      <path d="M16 5.4a3.2 3.2 0 0 1 0 5.2" />
      <path d="M17.6 14.4c2.1.9 3.4 2.9 3.4 5.1" />
    </>
  ),
  calendar: (
    <>
      <rect x="3.5" y="5" width="17" height="16" rx="3" />
      <path d="M8 3v4M16 3v4M3.5 10h17" />
    </>
  ),
  flag: (
    <>
      <path d="M5 21V4" />
      <path d="M5 4h10l-2.2 3.4L15 11H5" />
    </>
  ),
  target: (
    <>
      <circle cx="12" cy="12" r="8.4" />
      <circle cx="12" cy="12" r="4.2" />
      <circle cx="12" cy="12" r="0.9" />
    </>
  ),
  code: <path d="m9 8-4 4 4 4M15 8l4 4-4 4" />,
  mail: (
    <>
      <rect x="3" y="5" width="18" height="14" rx="3" />
      <path d="m4 7.5 8 5.6 8-5.6" />
    </>
  ),
  clock: (
    <>
      <circle cx="12" cy="12" r="8.5" />
      <path d="M12 7.5V12l3 2" />
    </>
  ),
  book: (
    <>
      <path d="M4 5.5A2.5 2.5 0 0 1 6.5 3H20v15H6.5A2.5 2.5 0 0 0 4 20.5v-15Z" />
      <path d="M4 20.5A2.5 2.5 0 0 1 6.5 18H20" />
    </>
  ),
  chart: <path d="M4 20V10M10 20V4M16 20v-7M22 20H2" />,
  arrow: <path d="M5 12h14M13 6l6 6-6 6" />,
  arrowLeft: <path d="M19 12H5M11 6l-6 6 6 6" />,
  arrowUp: <path d="M12 19V5M6 11l6-6 6 6" />,
  check: <path d="m5 12 4.5 4.5L19 7" />,
  eye: (
    <>
      <path d="M2.5 12S6 5.8 12 5.8 21.5 12 21.5 12 18 18.2 12 18.2 2.5 12 2.5 12Z" />
      <circle cx="12" cy="12" r="2.7" />
    </>
  ),
  eyeOff: (
    <>
      <path d="M3.5 3.5 20.5 20.5" />
      <path d="M10.4 6.1a10.4 10.4 0 0 1 1.6-.1c6 0 9.5 6.2 9.5 6.2a16.6 16.6 0 0 1-2.7 3.1" />
      <path d="M6.6 7.6A17.7 17.7 0 0 0 2.5 12.2S6 18.4 12 18.4a11 11 0 0 0 4-.7" />
    </>
  ),
  close: <path d="M6 6l12 12M18 6 6 18" />,
  burger: <path d="M4 7h16M4 12h16M4 17h16" />,
  info: (
    <>
      <circle cx="12" cy="12" r="9" />
      <path d="M12 11v5M12 7.8v.1" />
    </>
  ),
  external: (
    <>
      <path d="M14 4h6v6M20 4l-9 9" />
      <path d="M11 5H6a2 2 0 0 0-2 2v11a2 2 0 0 0 2 2h11a2 2 0 0 0 2-2v-5" />
    </>
  ),
  /* Иконки навигатора ролей и радара навыков. */
  network: (
    <>
      <circle cx="12" cy="5" r="2.4" />
      <circle cx="5" cy="19" r="2.4" />
      <circle cx="19" cy="19" r="2.4" />
      <path d="M12 7.4v3.2M10.1 10.9 6.7 16.6M13.9 10.9l3.4 5.7" />
    </>
  ),
  key: (
    <>
      <circle cx="8" cy="12" r="4" />
      <path d="M12 12h9M17 12v3M20 12v2" />
    </>
  ),
  server: (
    <>
      <rect x="3" y="4" width="18" height="7" rx="2" />
      <rect x="3" y="13" width="18" height="7" rx="2" />
      <path d="M7 7.5h.01M7 16.5h.01M12 7.5h5M12 16.5h5" />
    </>
  ),
  radar: (
    <>
      <circle cx="12" cy="12" r="9" />
      <circle cx="12" cy="12" r="5" />
      <path d="M12 12l6.4-6.4" />
      <circle cx="12" cy="12" r="1.2" fill="currentColor" stroke="none" />
    </>
  ),
  blueprint: (
    <>
      <rect x="3" y="4" width="18" height="16" rx="2" />
      <path d="M3 10h18M9 4v16M15 10v10" />
    </>
  ),
  speech: (
    <>
      <path d="M4 5.5A2.5 2.5 0 0 1 6.5 3h11A2.5 2.5 0 0 1 20 5.5v7a2.5 2.5 0 0 1-2.5 2.5H10l-4.5 4v-4A2.5 2.5 0 0 1 4 12.5v-7Z" />
      <path d="M8 7.5h8M8 11h5" />
    </>
  ),
  factory: (
    <>
      <path d="M3 20V9l5 3V9l5 3V8l5 3v9H3Z" />
      <path d="M7 20v-3M12 20v-3M17 20v-3" />
    </>
  ),
  compass: (
    <>
      <circle cx="12" cy="12" r="9" />
      <path d="m15.5 8.5-2 5-5 2 2-5 5-2Z" />
    </>
  ),
  search: (
    <>
      <circle cx="11" cy="11" r="7" />
      <path d="m16.5 16.5 4 4" />
    </>
  ),
  /* Снежинка — новогодняя тема и переключатель сезонного оформления. */
  snowflake: (
    <>
      <path d="M12 2v20M3.4 7l17.2 10M20.6 7 3.4 17" />
      <path d="M12 6.6 9 4.2M12 6.6l3-2.4M12 17.4 9 19.8M12 17.4l3 2.4" />
      <path d="m5.6 8.6-3.7-.6M5.6 8.6l-.6 3.6M18.4 15.4l3.7.6M18.4 15.4l.6-3.6" />
      <path d="m5.6 15.4-3.7.6M5.6 15.4l-.6-3.6M18.4 8.6l3.7-.6M18.4 8.6l.6 3.6" />
    </>
  ),
};

type IconProps = {
  name: string;
  className?: string;
  size?: number;
  strokeWidth?: number;
  [key: string]: any;
};

export function Icon({ name, className, size, strokeWidth = 1.7, ...rest }: IconProps) {
  const shapes = SHAPES[name];
  if (!shapes) return null;

  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={strokeWidth}
      strokeLinecap="round"
      strokeLinejoin="round"
      className={className}
      width={size}
      height={size}
      aria-hidden="true"
      focusable="false"
      {...rest}
    >
      {shapes}
    </svg>
  );
}

export const LOGO_MARK = (
  <svg viewBox="0 0 48 48" fill="none" aria-hidden="true">
    <path d="M24 3 4 45h11.5L24 24.5 32.5 45H44L24 3Z" fill="#66e8ff" />
    <path d="M24 24.5 17.3 40.5h13.4L24 24.5Z" fill="#1f7be0" />
    <path d="M24 12.5 19.7 22h8.6L24 12.5Z" fill="#ffffff" fillOpacity="0.55" />
  </svg>
);
