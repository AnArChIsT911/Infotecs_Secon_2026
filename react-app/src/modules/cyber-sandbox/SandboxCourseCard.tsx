import { SmartLink, isExternalHref } from "@/shared/lib/links";
import { isCyberSandboxEnabled } from "./flag";
import { useT } from "@/shared/i18n";

type Course = {
  id?: string;
  tag?: string;
  title?: string;
  text?: string;
  meta?: string;
  /** Коллекция sandboxCourses хранит адрес в linkHref, data.js — в href. */
  linkHref?: string;
  href?: string;
};

type Props = {
  course: Course;
  /** Порядковый номер для аккуратной нумерации карточек (01, 02…). */
  index?: number;
  /** Флаг из контента: не передан — карточка смотрит в features.config.js. */
  enabled?: boolean;
};

/**
 * Карточка курса. По умолчанию проверяет флаг сама — требование
 * «карточки тоже гейтятся»: если фичу выключают, карточки исчезают даже
 * при прямом переиспользовании. Если флаг передали явно (контент главнее
 * конфига), доверяем ему.
 */
export default function SandboxCourseCard({ course, index, enabled }: Props) {
  const t = useT();
  if (enabled === false) return null;
  if (enabled === undefined && !isCyberSandboxEnabled()) return null;

  const href = course.linkHref || course.href || "";
  const external = isExternalHref(href);
  const number =
    typeof index === "number" ? String(index + 1).padStart(2, "0") : "";

  return (
    <article className="cs-course">
      <div className="cs-course__top">
        {course.tag ? <span className="cs-course__tag">{t(course.tag)}</span> : <span />}
        {number ? (
          <span className="cs-course__num" aria-hidden="true">
            {number}
          </span>
        ) : null}
      </div>
      <h3 className="cs-course__title">{t(course.title || "")}</h3>
      <p className="cs-course__text">{t(course.text || "")}</p>
      <div className="cs-course__foot">
        <span className="cs-course__meta">{t(course.meta || "")}</span>
        {href ? (
          external ? (
            <a className="cs-course__link" href={href} target="_blank" rel="noopener">
              {t("Подробнее →")}
            </a>
          ) : (
            <SmartLink className="cs-course__link" href={href}>
              {t("Подробнее →")}
            </SmartLink>
          )
        ) : null}
      </div>
    </article>
  );
}
