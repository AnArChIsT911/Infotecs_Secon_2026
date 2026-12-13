import { Link } from "react-router-dom";
import type { ReactNode } from "react";
import { Icon } from "@/shared/ui/icons";
import { ROLE_BY_ID, type RoleId } from "@/entities/career/model/career";
import {
  courseLevelTone,
  skillNames,
  type CourseMatch,
  type InternshipMatch,
  type ProgramMatch,
} from "@/entities/career/model/evaluate";

export function Pill({
  children,
  tone = "teal",
}: {
  children: ReactNode;
  tone?: "teal" | "blue" | "coral" | "neutral";
}) {
  return <span className={`career-pill career-pill--${tone}`}>{children}</span>;
}

export function RoleTags({ roles }: { roles: RoleId[] }) {
  return (
    <ul className="career-tags" aria-label="Подходящие роли">
      {roles.map((roleId) => (
        <li key={roleId}>{ROLE_BY_ID[roleId].chipLabel}</li>
      ))}
    </ul>
  );
}

export function CourseCard({
  course,
  recommended = false,
  compact = false,
  anchorId,
  roleId,
}: {
  course: CourseMatch;
  recommended?: boolean;
  compact?: boolean;
  /** null — не создавать якорь (карточка в маршруте, чтобы не дублировать id каталога). */
  anchorId?: string | null;
  roleId?: RoleId;
}) {
  const domId = anchorId === null ? undefined : anchorId || `course-${course.id}`;
  const targetRole = roleId || course.roles[0];
  const registerHref = `/auth/register?intent=${encodeURIComponent(`Курс: ${course.title}`)}&role=${targetRole}`;

  return (
    <article
      id={domId}
      className={`career-course career-card${recommended ? " is-recommended" : ""}${compact ? " career-card--compact" : ""}`}
    >
      <div className="career-card__top">
        <span className={courseLevelTone(course.level)}>{course.level}</span>
        {recommended ? <Pill tone="coral">Рекомендуем</Pill> : null}
      </div>
      <h3 className="career-card__title">{course.title}</h3>
      {!compact ? <p className="career-course__subtitle">{course.subtitle}</p> : null}
      <p className="career-course__summary">{compact ? course.outcome : course.summary}</p>
      <div className="career-course__meta">
        <span>{course.format}</span>
        <span>{course.duration}</span>
      </div>
      {course.matchedSkills.length ? (
        <p className="career-course__match">
          Закрывает: <b>{skillNames(course.matchedSkills)}</b>
        </p>
      ) : null}
      <div className="career-card__foot">
        <Link className="link-arrow" to={registerHref}>
          Записаться <Icon name="arrow" />
        </Link>
        {course.coverage > 0 ? <span className="career-course__coverage">{course.coverage}% разрыва</span> : null}
      </div>
    </article>
  );
}

export function ProgramCard({
  program,
  recommended = false,
}: {
  program: ProgramMatch;
  recommended?: boolean;
}) {
  return (
    <article className={`career-program career-card${recommended ? " is-recommended" : ""}`}>
      <div className="career-card__top">
        <span className="career-program__abbr">{program.abbreviation}</span>
        <Pill tone="neutral">{program.city}</Pill>
      </div>
      <h3 className="career-card__title">{program.program}</h3>
      <p className="career-program__university">{program.university}</p>
      <dl className="career-program__facts">
        <div>
          <dt>Уровень</dt>
          <dd>{program.level}</dd>
        </div>
        <div>
          <dt>Срок</dt>
          <dd>{program.duration}</dd>
        </div>
        <div>
          <dt>Формат</dt>
          <dd>{program.format}</dd>
        </div>
      </dl>
      <p className="career-program__note">{program.note}</p>
      <div className="career-program__foot">
        <RoleTags roles={program.roles} />
        <Link className="link-arrow" to="/contacts">
          Уточнить программу <Icon name="arrow" />
        </Link>
      </div>
      {recommended ? <span className="career-card__flag">Подходит вашему профилю</span> : null}
    </article>
  );
}

export function InternshipCard({
  internship,
  recommended = false,
  compact = false,
  roleId,
}: {
  internship: InternshipMatch;
  recommended?: boolean;
  compact?: boolean;
  roleId?: RoleId;
}) {
  const targetRole = roleId || internship.roleId;
  const registerHref = `/auth/register?intent=${encodeURIComponent(
    `Стажировка: ${internship.title}`
  )}&role=${targetRole}`;

  return (
    <article
      className={`career-internship career-card${recommended ? " is-recommended" : ""}${compact ? " career-card--compact" : ""}`}
    >
      <div className="career-card__top">
        <Pill tone="teal">{internship.status}</Pill>
        <span className="career-internship__start">{internship.start}</span>
      </div>
      <h3 className="career-card__title">{internship.title}</h3>
      <p className="career-internship__team">{internship.team}</p>
      <p className="career-internship__summary">{internship.summary}</p>
      <div className="career-course__meta">
        <span>{internship.cities}</span>
        <span>{internship.format}</span>
        <span>{internship.duration}</span>
      </div>
      {!compact ? (
        <ul className="career-internship__requirements">
          {internship.requirements.map((item) => (
            <li key={item}>{item}</li>
          ))}
        </ul>
      ) : null}
      <div className="career-card__foot">
        <Link className="link-arrow" to={registerHref}>
          Подать заявку <Icon name="arrow" />
        </Link>
        {recommended ? <span className="career-card__match">Подходит под роль</span> : null}
      </div>
    </article>
  );
}
