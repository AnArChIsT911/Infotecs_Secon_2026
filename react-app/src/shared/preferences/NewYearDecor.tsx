import { useEffect, useState } from "react";
import { usePreferences } from "./index";

type Flake = {
  id: number;
  left: number;
  size: number;
  duration: number;
  delay: number;
  opacity: number;
  drift: number;
  glyph: string;
};

const GLYPHS = ["\u2744\uFE0E", "\u2745\uFE0E", "\u2746\uFE0E"];

function makeFlakes(count: number): Flake[] {
  return Array.from({ length: count }, (_, index) => ({
    id: index,
    left: Math.random() * 100,
    size: 9 + Math.round(Math.random() * 12),
    duration: 9 + Math.random() * 14,
    delay: -Math.random() * 24,
    opacity: 0.2 + Math.random() * 0.35,
    drift: Math.round((Math.random() - 0.5) * 120),
    glyph: GLYPHS[index % GLYPHS.length],
  }));
}

/**
 * Новогодняя тема: снегопад по всему сайту и праздничные акценты в CSS
 * (`html.new-year`). Рендерится только на клиенте, чтобы статический HTML
 * не зависел от сезона и не было рассинхрона гидратации.
 *
 * При `prefers-reduced-motion` снежинки не летят, а стоят редкими точками:
 * оформление остаётся, но без анимации.
 */
export function NewYearDecor() {
  const { newYear, mounted } = usePreferences();
  const [flakes, setFlakes] = useState<Flake[]>([]);

  useEffect(() => {
    if (!newYear) {
      setFlakes([]);
      return;
    }
    const reduce =
      typeof window.matchMedia === "function" &&
      window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    setFlakes(makeFlakes(reduce ? 12 : 40));
  }, [newYear]);

  if (!mounted || !newYear) return null;

  return (
    <div className="new-year-decor" aria-hidden="true" data-new-year-decor="">
      <div className="new-year-decor__snow" aria-hidden="true">
        {flakes.map((flake) => (
          <span
            key={flake.id}
            className="snowflake"
            style={{
              left: `${flake.left}%`,
              fontSize: `${flake.size}px`,
              opacity: flake.opacity,
              animationDuration: `${flake.duration}s`,
              animationDelay: `${flake.delay}s`,
              ["--snow-drift" as any]: `${flake.drift}px`,
            }}
          >
            {flake.glyph}
          </span>
        ))}
      </div>
    </div>
  );
}
