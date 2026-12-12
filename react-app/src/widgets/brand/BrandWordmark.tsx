/**
 * Словесный логотип «Академия ИнфоТеКС»: крупная «Академия» с
 * графической A и надпись «инфотекс» над правой частью.
 */
export default function BrandWordmark({ className = "" }) {
  return (
    <span className={`brand-wordmark ${className}`.trim()} aria-hidden="true">
      <span className="brand-wordmark__main">
        <svg className="brand-wordmark__a" viewBox="0 0 70 92" fill="none" aria-hidden="true">
          <path d="M1 88 26 4h10l-7 23-14 61H1Z" fill="currentColor" />
          <path d="M37 4h10l22 84H56L43 27 37 4Z" fill="currentColor" />
          <path d="M20 55h25l3 12H17l3-12Z" fill="#7beaff" />
        </svg>
        <span className="brand-wordmark__academy">кадемия</span>
      </span>
      <span className="brand-wordmark__infotecs">инфотекс</span>
    </span>
  );
}
