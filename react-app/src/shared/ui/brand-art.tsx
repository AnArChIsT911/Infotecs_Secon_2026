/**
 * Фирменные 3D-подобные иллюстрации для hero-блоков.
 * Рисуются на прозрачном фоне: стеклянную плитку, дуги и пиксели добавляет CSS
 * (см. redesign.css). Палитра — брендбук: #1961ac, #009fc0, #36a9e1, #64c2c8,
 * #d2db5c, #8871b1.
 */

type ArtProps = { className?: string };

const VB = "0 0 200 200";

function Defs({ id }: { id: string }) {
  return (
    <defs>
      <linearGradient id={`${id}-face`} x1="40" y1="20" x2="160" y2="190" gradientUnits="userSpaceOnUse">
        <stop stopColor="#a9f2ff" />
        <stop offset="0.45" stopColor="#4cc4ec" />
        <stop offset="1" stopColor="#1961ac" />
      </linearGradient>
      <linearGradient id={`${id}-deep`} x1="60" y1="60" x2="150" y2="190" gradientUnits="userSpaceOnUse">
        <stop stopColor="#36a9e1" />
        <stop offset="1" stopColor="#0a3a80" />
      </linearGradient>
      <linearGradient id={`${id}-accent`} x1="60" y1="180" x2="170" y2="20" gradientUnits="userSpaceOnUse">
        <stop stopColor="#d2db5c" />
        <stop offset="0.5" stopColor="#64c2c8" />
        <stop offset="1" stopColor="#8871b1" />
      </linearGradient>
      <linearGradient id={`${id}-gloss`} x1="80" y1="40" x2="130" y2="120" gradientUnits="userSpaceOnUse">
        <stop stopColor="#ffffff" stopOpacity="0.9" />
        <stop offset="1" stopColor="#ffffff" stopOpacity="0" />
      </linearGradient>
    </defs>
  );
}

/** Академическая шапочка — гранты. */
export function CapArt({ className }: ArtProps) {
  return (
    <svg className={className} viewBox={VB} fill="none" aria-hidden="true" focusable="false">
      <Defs id="cap" />
      <ellipse cx="100" cy="168" rx="66" ry="12" fill="#0a3a80" opacity="0.22" />
      <path d="M100 42 22 78l78 36 78-36-78-36Z" fill="url(#cap-face)" />
      <path d="M100 42 22 78l78 36 78-36-78-36Z" fill="url(#cap-gloss)" opacity="0.55" />
      <path d="M56 96v34c0 12 20 22 44 22s44-10 44-22V96l-44 20-44-20Z" fill="url(#cap-deep)" />
      <path d="M100 78v34" stroke="#0a3a80" strokeOpacity="0.4" strokeWidth="2" />
      <path d="M178 78v44" stroke="#d2db5c" strokeWidth="4" strokeLinecap="round" />
      <circle cx="178" cy="130" r="9" fill="#d2db5c" />
      <path d="M40 70l58-26" stroke="#ffffff" strokeOpacity="0.6" strokeWidth="3" strokeLinecap="round" />
    </svg>
  );
}

/** Ракета — акселератор. */
export function RocketArt({ className }: ArtProps) {
  return (
    <svg className={className} viewBox={VB} fill="none" aria-hidden="true" focusable="false">
      <Defs id="rocket" />
      <ellipse cx="100" cy="174" rx="52" ry="10" fill="#0a3a80" opacity="0.22" />
      <path d="M100 22c26 16 38 44 38 78 0 20-48 46-48 46s-28-22-28-46c0-34 14-62 38-78Z" fill="url(#rocket-face)" />
      <path d="M100 22c26 16 38 44 38 78 0 20-48 46-48 46s-28-22-28-46c0-34 14-62 38-78Z" fill="url(#rocket-gloss)" opacity="0.6" />
      <circle cx="100" cy="78" r="18" fill="#0a3a80" opacity="0.55" />
      <circle cx="100" cy="78" r="12" fill="#a9f2ff" />
      <path d="M70 120 46 158l24-6 8-26-8-6Z" fill="url(#rocket-deep)" />
      <path d="M130 120l24 38-24-6-8-26 8-6Z" fill="url(#rocket-deep)" />
      <path d="M92 150c2 16 8 26 8 26s6-10 8-26c-5 3-11 3-16 0Z" fill="url(#rocket-accent)" />
    </svg>
  );
}

/** Диплом-свиток — карьера и образование. */
export function DiplomaArt({ className }: ArtProps) {
  return (
    <svg className={className} viewBox={VB} fill="none" aria-hidden="true" focusable="false">
      <Defs id="dip" />
      <ellipse cx="100" cy="172" rx="62" ry="11" fill="#0a3a80" opacity="0.2" />
      <g transform="rotate(-12 100 100)">
        <rect x="46" y="46" width="108" height="112" rx="14" fill="url(#dip-face)" />
        <rect x="46" y="46" width="108" height="112" rx="14" fill="url(#dip-gloss)" opacity="0.5" />
        <path d="M66 84h68M66 102h68M66 120h44" stroke="#ffffff" strokeOpacity="0.75" strokeWidth="6" strokeLinecap="round" />
        <circle cx="128" cy="128" r="16" fill="#d2db5c" />
        <path d="m121 128 5 5 9-10" stroke="#0a3a80" strokeWidth="3.5" strokeLinecap="round" strokeLinejoin="round" />
      </g>
    </svg>
  );
}

/** Щит с ключом — безопасность. */
export function ShieldArt({ className }: ArtProps) {
  return (
    <svg className={className} viewBox={VB} fill="none" aria-hidden="true" focusable="false">
      <Defs id="shield" />
      <ellipse cx="100" cy="174" rx="54" ry="10" fill="#0a3a80" opacity="0.2" />
      <path d="M100 26 34 52v54c0 32 28 56 66 68 38-12 66-36 66-68V52l-66-26Z" fill="url(#shield-face)" />
      <path d="M100 26 34 52v54c0 32 28 56 66 68 38-12 66-36 66-68V52l-66-26Z" fill="url(#shield-gloss)" opacity="0.45" />
      <circle cx="100" cy="96" r="17" fill="#0a3a80" opacity="0.5" />
      <path d="M100 112v30" stroke="#0a3a80" strokeOpacity="0.6" strokeWidth="9" strokeLinecap="round" />
      <circle cx="100" cy="96" r="7" fill="#d2db5c" />
    </svg>
  );
}

/** Радар — навигатор ролей. */
export function RadarArt({ className }: ArtProps) {
  return (
    <svg className={className} viewBox={VB} fill="none" aria-hidden="true" focusable="false">
      <Defs id="radar" />
      <circle cx="100" cy="104" r="78" fill="url(#radar-deep)" opacity="0.3" />
      <circle cx="100" cy="104" r="76" stroke="#c8f5ff" strokeOpacity="0.55" strokeWidth="2" />
      <circle cx="100" cy="104" r="52" stroke="#c8f5ff" strokeOpacity="0.4" strokeWidth="2" />
      <circle cx="100" cy="104" r="28" stroke="#c8f5ff" strokeOpacity="0.3" strokeWidth="2" />
      <path d="M100 104 160 52A76 76 0 0 1 176 104Z" fill="url(#radar-accent)" opacity="0.55" />
      <circle cx="134" cy="76" r="7" fill="#d2db5c" />
      <circle cx="72" cy="128" r="5" fill="#ffffff" />
      <circle cx="120" cy="138" r="4" fill="#ffffff" opacity="0.8" />
      <circle cx="100" cy="104" r="5" fill="#ffffff" />
    </svg>
  );
}

/** Календарь с галочкой — мероприятия. */
export function CalendarArt({ className }: ArtProps) {
  return (
    <svg className={className} viewBox={VB} fill="none" aria-hidden="true" focusable="false">
      <Defs id="cal" />
      <ellipse cx="100" cy="176" rx="58" ry="10" fill="#0a3a80" opacity="0.2" />
      <rect x="34" y="44" width="132" height="126" rx="18" fill="url(#cal-face)" />
      <rect x="34" y="44" width="132" height="126" rx="18" fill="url(#cal-gloss)" opacity="0.4" />
      <rect x="34" y="44" width="132" height="34" rx="18" fill="#0a3a80" opacity="0.5" />
      <path d="M62 34v22M138 34v22" stroke="#d2db5c" strokeWidth="7" strokeLinecap="round" />
      <g fill="#ffffff" opacity="0.85">
        <rect x="56" y="94" width="18" height="18" rx="5" />
        <rect x="86" y="94" width="18" height="18" rx="5" />
        <rect x="116" y="94" width="18" height="18" rx="5" />
        <rect x="56" y="122" width="18" height="18" rx="5" />
        <rect x="86" y="122" width="18" height="18" rx="5" />
      </g>
      <circle cx="132" cy="136" r="26" fill="#d2db5c" />
      <path d="m120 136 8 8 16-17" stroke="#0a3a80" strokeWidth="5" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

/** Документ с печатью — новости. */
export function NewsArt({ className }: ArtProps) {
  return (
    <svg className={className} viewBox={VB} fill="none" aria-hidden="true" focusable="false">
      <Defs id="news" />
      <ellipse cx="100" cy="174" rx="58" ry="10" fill="#0a3a80" opacity="0.2" />
      <rect x="44" y="34" width="112" height="136" rx="14" fill="url(#news-deep)" opacity="0.7" transform="rotate(7 100 102)" />
      <rect x="40" y="32" width="112" height="136" rx="14" fill="url(#news-face)" />
      <rect x="40" y="32" width="112" height="136" rx="14" fill="url(#news-gloss)" opacity="0.45" />
      <rect x="58" y="58" width="76" height="12" rx="6" fill="#0a3a80" opacity="0.6" />
      <path d="M58 86h76M58 106h76M58 126h46" stroke="#ffffff" strokeOpacity="0.75" strokeWidth="7" strokeLinecap="round" />
    </svg>
  );
}

/** Геометка — контакты. */
export function PinArt({ className }: ArtProps) {
  return (
    <svg className={className} viewBox={VB} fill="none" aria-hidden="true" focusable="false">
      <Defs id="pin" />
      <ellipse cx="100" cy="172" rx="42" ry="9" fill="#0a3a80" opacity="0.22" />
      <path d="M100 26c-28 0-50 22-50 50 0 36 50 84 50 84s50-48 50-84c0-28-22-50-50-50Z" fill="url(#pin-face)" />
      <path d="M100 26c-28 0-50 22-50 50 0 36 50 84 50 84s50-48 50-84c0-28-22-50-50-50Z" fill="url(#pin-gloss)" opacity="0.5" />
      <circle cx="100" cy="76" r="20" fill="#0a3a80" opacity="0.55" />
      <circle cx="100" cy="76" r="10" fill="#a9f2ff" />
    </svg>
  );
}

/** Кодовый замок — доступ и приватность. */
export function LockArt({ className }: ArtProps) {
  return (
    <svg className={className} viewBox={VB} fill="none" aria-hidden="true" focusable="false">
      <Defs id="lock" />
      <ellipse cx="100" cy="172" rx="52" ry="10" fill="#0a3a80" opacity="0.2" />
      <path d="M68 92V74a32 32 0 0 1 64 0v18" stroke="#a9f2ff" strokeWidth="14" strokeLinecap="round" />
      <rect x="40" y="88" width="120" height="82" rx="20" fill="url(#lock-face)" />
      <rect x="40" y="88" width="120" height="82" rx="20" fill="url(#lock-gloss)" opacity="0.45" />
      <circle cx="100" cy="122" r="11" fill="#0a3a80" opacity="0.6" />
      <path d="M100 132v20" stroke="#0a3a80" strokeOpacity="0.6" strokeWidth="8" strokeLinecap="round" />
      <circle cx="100" cy="122" r="5" fill="#d2db5c" />
    </svg>
  );
}

/** Кубок — чемпионаты и достижения. */
export function TrophyArt({ className }: ArtProps) {
  return (
    <svg className={className} viewBox={VB} fill="none" aria-hidden="true" focusable="false">
      <Defs id="cup" />
      <ellipse cx="100" cy="176" rx="56" ry="10" fill="#0a3a80" opacity="0.22" />
      <path d="M58 40h84v30c0 28-18 48-42 48S58 98 58 70V40Z" fill="url(#cup-face)" />
      <path d="M58 40h84v30c0 28-18 48-42 48S58 98 58 70V40Z" fill="url(#cup-gloss)" opacity="0.5" />
      <path d="M58 52H40c0 26 8 38 24 40M142 52h18c0 26-8 38-24 40" stroke="#a9f2ff" strokeWidth="8" strokeLinecap="round" />
      <path d="M100 118v26" stroke="url(#cup-deep)" strokeWidth="14" strokeLinecap="round" />
      <path d="M74 162h52l8-18H66l8 18Z" fill="url(#cup-deep)" />
      <path d="M100 62v34" stroke="#ffffff" strokeOpacity="0.7" strokeWidth="4" strokeLinecap="round" />
    </svg>
  );
}

/** Галочка в стеклянной плитке — учебные комплексы. */
export function CheckArt({ className }: ArtProps) {
  return (
    <svg className={className} viewBox={VB} fill="none" aria-hidden="true" focusable="false">
      <Defs id="check" />
      <ellipse cx="100" cy="176" rx="52" ry="9" fill="#0a3a80" opacity="0.2" />
      <rect x="38" y="42" width="124" height="124" rx="34" fill="url(#check-face)" />
      <rect x="38" y="42" width="124" height="124" rx="34" fill="url(#check-gloss)" opacity="0.45" />
      <path d="m66 106 26 26 46-56" stroke="#ffffff" strokeWidth="16" strokeLinecap="round" strokeLinejoin="round" />
      <path d="m66 106 26 26 46-56" stroke="url(#check-accent)" strokeOpacity="0.55" strokeWidth="5" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

/** Люди — сообщество и команда. */
export function PeopleArt({ className }: ArtProps) {
  return (
    <svg className={className} viewBox={VB} fill="none" aria-hidden="true" focusable="false">
      <Defs id="ppl" />
      <ellipse cx="100" cy="172" rx="62" ry="10" fill="#0a3a80" opacity="0.2" />
      <circle cx="72" cy="86" r="24" fill="url(#ppl-face)" />
      <path d="M30 150c0-24 19-42 42-42s42 18 42 42" fill="url(#ppl-deep)" />
      <circle cx="134" cy="96" r="20" fill="url(#ppl-face)" opacity="0.85" />
      <path d="M104 152c0-20 14-34 34-34s32 14 32 34" fill="url(#ppl-deep)" opacity="0.85" />
      <path d="M52 72c4-14 20-20 32-12" stroke="#ffffff" strokeOpacity="0.65" strokeWidth="4" strokeLinecap="round" />
    </svg>
  );
}

/** Портфель — стажировки. */
export function BriefcaseArt({ className }: ArtProps) {
  return (
    <svg className={className} viewBox={VB} fill="none" aria-hidden="true" focusable="false">
      <Defs id="case" />
      <ellipse cx="100" cy="172" rx="58" ry="10" fill="#0a3a80" opacity="0.2" />
      <rect x="34" y="72" width="132" height="90" rx="20" fill="url(#case-face)" />
      <rect x="34" y="72" width="132" height="90" rx="20" fill="url(#case-gloss)" opacity="0.4" />
      <path d="M76 72V58a10 10 0 0 1 10-10h28a10 10 0 0 1 10 10v14" stroke="#a9f2ff" strokeWidth="10" strokeLinecap="round" />
      <rect x="34" y="104" width="132" height="10" fill="#0a3a80" opacity="0.35" />
      <rect x="88" y="98" width="24" height="24" rx="6" fill="#d2db5c" />
    </svg>
  );
}

/** Схема/конструктор — сборка программы. */
export function BlueprintArt({ className }: ArtProps) {
  return (
    <svg className={className} viewBox={VB} fill="none" aria-hidden="true" focusable="false">
      <Defs id="blue" />
      <ellipse cx="100" cy="172" rx="58" ry="10" fill="#0a3a80" opacity="0.2" />
      <rect x="34" y="44" width="132" height="112" rx="18" fill="url(#blue-face)" />
      <rect x="34" y="44" width="132" height="112" rx="18" fill="url(#blue-gloss)" opacity="0.4" />
      <path d="M34 78h132M78 44v112M122 78v78" stroke="#ffffff" strokeOpacity="0.55" strokeWidth="2.5" />
      <rect x="52" y="90" width="18" height="18" rx="5" fill="#d2db5c" />
      <rect x="96" y="90" width="18" height="18" rx="5" fill="#ffffff" opacity="0.85" />
      <rect x="96" y="120" width="18" height="18" rx="5" fill="#ffffff" opacity="0.55" />
      <rect x="136" y="90" width="14" height="14" rx="4" fill="#8871b1" />
    </svg>
  );
}

/** Лампочка-искра — универсальный вариант. */
export function SparkArt({ className }: ArtProps) {
  return (
    <svg className={className} viewBox={VB} fill="none" aria-hidden="true" focusable="false">
      <Defs id="spark" />
      <ellipse cx="100" cy="176" rx="48" ry="9" fill="#0a3a80" opacity="0.2" />
      <circle cx="100" cy="96" r="52" fill="url(#spark-face)" />
      <circle cx="100" cy="96" r="52" fill="url(#spark-gloss)" opacity="0.45" />
      <path d="m100 62 10 22 24 3-18 17 5 24-21-12-21 12 5-24-18-17 24-3 10-22Z" fill="#ffffff" />
      <path d="M84 148h32v10a8 8 0 0 1-8 8h-16a8 8 0 0 1-8-8v-10Z" fill="url(#spark-deep)" />
    </svg>
  );
}

const ART_BY_NAME: Record<string, (props: ArtProps) => JSX.Element> = {
  grants: CapArt,
  cap: CapArt,
  graduation: CapArt,
  accelerator: RocketArt,
  rocket: RocketArt,
  about: DiplomaArt,
  diploma: DiplomaArt,
  news: NewsArt,
  book: NewsArt,
  doc: NewsArt,
  contacts: PinArt,
  pin: PinArt,
  mail: PinArt,
  privacy: LockArt,
  lock: LockArt,
  shield: ShieldArt,
  trophy: TrophyArt,
  check: CheckArt,
  people: PeopleArt,
  briefcase: BriefcaseArt,
  blueprint: BlueprintArt,
  constructor: BlueprintArt,
  radar: RadarArt,
  calendar: CalendarArt,
  spark: SparkArt,
};

export type BrandArtName =
  | "grants"
  | "accelerator"
  | "about"
  | "news"
  | "contacts"
  | "privacy"
  | "trophy"
  | "check"
  | "people"
  | "briefcase"
  | "blueprint"
  | "radar"
  | "calendar"
  | "spark";

export function BrandArt({ name = "spark", className }: { name?: string; className?: string }) {
  const Cmp = ART_BY_NAME[name] || SparkArt;
  return <Cmp className={className} />;
}
