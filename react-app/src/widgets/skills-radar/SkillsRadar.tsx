/**
 * Радар навыков: SVG-диаграмма без внешних зависимостей.
 * Умеет плавно перестраиваться между состояниями (чек-ап идёт — профиль растёт),
 * показывает целевой профиль роли и дублирует данные таблицей для скринридеров.
 */

import { useEffect, useId, useRef, useState } from "react";
import { SKILL_BY_ID, type Role, type SkillId } from "@/entities/career/model/career";
import { useLocale, useT } from "@/shared/i18n";

type Theme = "light" | "dark";

const SIZE = 520;
const CENTER = SIZE / 2;
const RADIUS = 140;
const LABEL_RADIUS = 164;

/**
 * Порядок осей радара по часовой стрелке от верхней оси.
 * Подобран под длину подписей: две самые длинные («Архитектура и
 * проектирование», «Мониторинг и реагирование») стоят сверху и снизу, где текст
 * центрирован и места достаточно, а на левой и правой оси — короткие «Сети»
 * и «Криптография». Иначе подписи вылезают за карточку (особенно на мобильных).
 */
const RADAR_ORDER: SkillId[] = [
  "architecture",
  "systems",
  "networks",
  "code",
  "soc",
  "communication",
  "crypto",
  "compliance",
];

const RADAR_SKILLS = RADAR_ORDER.map((id) => SKILL_BY_ID[id]).filter(Boolean);

function clamp(value: number): number {
  if (!Number.isFinite(value)) return 0;
  return Math.max(0, Math.min(100, value));
}

function polar(index: number, value: number): [number, number] {
  const angle = ((-90 + index * 45) * Math.PI) / 180;
  const radius = (RADIUS * clamp(value)) / 100;
  return [CENTER + Math.cos(angle) * radius, CENTER + Math.sin(angle) * radius];
}

function polygon(values: Record<SkillId, number>): string {
  return RADAR_SKILLS.map((skill, index) =>
    polar(index, values[skill.id] || 0)
      .map((n) => n.toFixed(2))
      .join(",")
  ).join(" ");
}

function ringPolygon(percent: number): string {
  const values = Object.fromEntries(
    RADAR_SKILLS.map((skill) => [skill.id, percent])
  ) as Record<SkillId, number>;
  return polygon(values);
}

/** Плавная интерполяция значений радара; при reduced-motion — мгновенно. */
function useAnimatedValues(values: number[], duration = 520): number[] {
  const [display, setDisplay] = useState(values);
  const displayRef = useRef(values);
  const frameRef = useRef(0);
  const lastPaintRef = useRef(0);
  const key = values.join(",");

  useEffect(() => {
    if (typeof window === "undefined") return undefined;
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const target = key.split(",").map(Number);
    if (reduce) {
      displayRef.current = target;
      setDisplay(target);
      return undefined;
    }

    const from = displayRef.current;
    const started = performance.now();
    const tick = (now: number) => {
      const progress = Math.min(1, (now - started) / duration);
      const eased = 1 - Math.pow(1 - progress, 3);
      const next = target.map((value, index) => {
        const start = from[index] ?? value;
        return start + (value - start) * eased;
      });
      displayRef.current = next;
      /* Не перерисовываем React 60 раз в секунду: 30 fps достаточно для морфинга. */
      if (now - lastPaintRef.current >= 32 || progress >= 1) {
        lastPaintRef.current = now;
        setDisplay(next);
      }
      if (progress < 1) frameRef.current = requestAnimationFrame(tick);
    };

    frameRef.current = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frameRef.current);
  }, [key, duration]);

  return display;
}

function labelLayout(index: number) {
  const angle = ((-90 + index * 45) * Math.PI) / 180;
  const x = CENTER + Math.cos(angle) * LABEL_RADIUS;
  const y = CENTER + Math.sin(angle) * LABEL_RADIUS;
  const cos = Math.cos(angle);
  const sin = Math.sin(angle);
  const anchor = cos > 0.3 ? "start" : cos < -0.3 ? "end" : "middle";
  const offset = sin < -0.75 ? -4 : sin > 0.75 ? 8 : -3;
  return { x, y, anchor, offset };
}

export interface SkillsRadarProps {
  user: Record<SkillId, number>;
  target?: Record<SkillId, number> | null;
  theme?: Theme;
  compact?: boolean;
  showLegend?: boolean;
  showTable?: boolean;
  title?: string;
  className?: string;
  targetLabel?: string;
}

export function SkillsRadar({
  user,
  target = null,
  theme = "light",
  compact = false,
  showLegend = true,
  showTable = false,
  title = "Радар навыков",
  className = "",
  targetLabel = "Цель роли",
}: SkillsRadarProps) {
  const t = useT();
  const locale = useLocale();
  const rawId = useId();
  const uid = rawId.replace(/[^a-zA-Z0-9_-]/g, "");
  const gradientId = `radar-gradient-${uid}`;
  const glowId = `radar-glow-${uid}`;

  const ordered = RADAR_SKILLS.map((skill) => clamp(user[skill.id] || 0));
  const animated = useAnimatedValues(ordered);
  const animatedMap = Object.fromEntries(
    RADAR_SKILLS.map((skill, index) => [skill.id, animated[index] ?? 0])
  ) as Record<SkillId, number>;

  const userPoints = polygon(animatedMap);
  const targetPoints = target ? polygon(target) : null;

  const translatedTitle = t(title);
  const translatedTargetLabel = t(targetLabel);
  const ariaLabel = showTable
    ? undefined
    : target
      ? locale === "en"
        ? `${translatedTitle}: your profile and ${translatedTargetLabel.toLowerCase()} across eight skills`
        : `${translatedTitle}: ваш профиль и ${translatedTargetLabel.toLowerCase()} по восьми навыкам`
      : locale === "en"
        ? `${translatedTitle}: your profile across eight skills`
        : `${translatedTitle}: ваш профиль по восьми навыкам`;

  return (
    <figure className={`radar radar--${theme}${compact ? " radar--compact" : ""} ${className}`.trim()}>
      <svg
        className="radar__svg"
        viewBox={`0 0 ${SIZE} ${SIZE}`}
        role={showTable ? undefined : "img"}
        aria-hidden={showTable ? "true" : undefined}
        aria-label={ariaLabel}
      >
        <defs>
          <linearGradient id={gradientId} x1="0" y1="0" x2="1" y2="1">
            <stop
              offset="0%"
              stopColor={theme === "dark" ? "#7fe6fa" : "#2f8ade"}
              stopOpacity="0.82"
            />
            <stop offset="100%" stopColor="#1053ad" stopOpacity="0.42" />
          </linearGradient>
          <filter id={glowId} x="-40%" y="-40%" width="180%" height="180%">
            <feGaussianBlur stdDeviation="4" result="blur" />
            <feMerge>
              <feMergeNode in="blur" />
              <feMergeNode in="SourceGraphic" />
            </feMerge>
          </filter>
        </defs>

        <g className="radar__grid">
          {[25, 50, 75, 100].map((level) => (
            <polygon
              key={level}
              className={`radar__ring${level === 100 ? " radar__ring--outer" : ""}`}
              points={ringPolygon(level)}
            />
          ))}
          {RADAR_SKILLS.map((skill, index) => {
            const [x, y] = polar(index, 100);
            return <line key={skill.id} className="radar__axis" x1={CENTER} y1={CENTER} x2={x} y2={y} />;
          })}
        </g>

        {targetPoints ? (
          <polygon className="radar__target" points={targetPoints} />
        ) : null}

        <polygon className="radar__user" points={userPoints} fill={`url(#${gradientId})`} filter={`url(#${glowId})`} />

        <g className="radar__dots">
          {RADAR_SKILLS.map((skill, index) => {
            const [x, y] = polar(index, animatedMap[skill.id] || 0);
            return <circle key={skill.id} cx={x} cy={y} r={3.2} />;
          })}
        </g>

        <circle className="radar__center" cx={CENTER} cy={CENTER} r={3.5} />

        <g className="radar__labels">
          {RADAR_SKILLS.map((skill, index) => {
            const layout = labelLayout(index);
            const [line1, line2] = skill.radar;
            return (
              <text
                key={skill.id}
                className="radar__label"
                x={layout.x}
                y={layout.y + layout.offset}
                textAnchor={layout.anchor}
              >
                <tspan x={layout.x}>{t(line1)}</tspan>
                {line2 ? (
                  <tspan x={layout.x} dy="13">
                    {t(line2)}
                  </tspan>
                ) : null}
              </text>
            );
          })}
        </g>
      </svg>

      {showLegend ? (
        <figcaption className="radar__legend">
          <span>
            <i className="radar__key radar__key--user" aria-hidden="true" />
            {t("Ваш профиль")}
          </span>
          {target ? (
            <span>
              <i className="radar__key radar__key--target" aria-hidden="true" />
              {translatedTargetLabel}
            </span>
          ) : null}
        </figcaption>
      ) : null}

      {showTable ? (
        <table className="visually-hidden">
          <caption>{translatedTitle}</caption>
          <thead>
            <tr>
              <th scope="col">{t("Навык")}</th>
              <th scope="col">{t("Ваш уровень")}</th>
              {target ? <th scope="col">{translatedTargetLabel}</th> : null}
            </tr>
          </thead>
          <tbody>
            {RADAR_SKILLS.map((skill) => (
              <tr key={skill.id}>
                <th scope="row">{t(skill.label)}</th>
                <td>{`${Math.round(user[skill.id] || 0)} ${t("из 100")}`}</td>
                {target ? <td>{`${target[skill.id]} ${t("из 100")}`}</td> : null}
              </tr>
            ))}
          </tbody>
        </table>
      ) : null}
    </figure>
  );
}

export function ReadinessRing({
  value,
  label = "готовность",
  size = "md",
  tone = "light",
}: {
  value: number;
  label?: string;
  size?: "sm" | "md" | "lg";
  tone?: "light" | "dark";
}) {
  const t = useT();
  const safe = clamp(Math.round(value));
  const radius = 52;
  const circumference = 2 * Math.PI * radius;
  const offset = circumference * (1 - safe / 100);

  return (
    <div
      className={`career-ring career-ring--${size} career-ring--${tone}`}
      role="img"
      aria-label={`${t(label)}: ${safe}%`}
    >
      <svg viewBox="0 0 120 120" aria-hidden="true">
        <circle className="career-ring__track" cx="60" cy="60" r={radius} />
        <circle
          className="career-ring__value"
          cx="60"
          cy="60"
          r={radius}
          strokeDasharray={circumference}
          strokeDashoffset={offset}
          transform="rotate(-90 60 60)"
        />
      </svg>
      <span className="career-ring__label" aria-hidden="true">
        <b>{safe}%</b>
        <small>{t(label)}</small>
      </span>
    </div>
  );
}

/** Мини-профиль роли: восемь вертикальных полос, без интерактива. */
export function SkillBars({
  role,
  values,
  tone = "light",
}: {
  role: Role;
  values?: Record<SkillId, number>;
  tone?: "light" | "dark";
}) {
  const t = useT();
  return (
    <div className={`career-bars career-bars--${tone}`} aria-hidden="true">
      {RADAR_SKILLS.map((skill) => (
        <span className="career-bars__item" key={skill.id} title={t(skill.label)}>
          <span className="career-bars__track">
            <span
              className="career-bars__fill"
              style={{ height: `${Math.max(8, role.target[skill.id])}%` }}
            />
            {values ? (
              <span
                className="career-bars__user"
                style={{ height: `${Math.max(4, values[skill.id] || 0)}%` }}
              />
            ) : null}
          </span>
          <span className="career-bars__label">{t(skill.bar)}</span>
        </span>
      ))}
    </div>
  );
}
