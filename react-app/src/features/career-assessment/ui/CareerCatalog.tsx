import { useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { Icon } from "@/shared/ui/icons";
import { CtaPanel, SectionHead, plural } from "@/shared/ui/index";
import { ROLES, SKILL_BY_ID, type RoleId } from "@/entities/career/model/career";
import {
  CAREER_FAQ,
  COURSES,
  INTERNSHIPS,
  PROGRAMS,
} from "@/entities/career/model/catalog";
import {
  matchCourses,
  matchInternships,
  matchPrograms,
  routeCourses,
  type CareerResult,
  type CourseMatch,
  type InternshipMatch,
  type ProgramMatch,
} from "@/entities/career/model/evaluate";
import { CourseCard, InternshipCard, ProgramCard } from "@/features/career-assessment/ui/CatalogCards";

const EMPTY_COURSES: CourseMatch[] = COURSES.map((course) => ({
  ...course,
  match: 0,
  coverage: 0,
  matchedSkills: [],
  recommended: false,
}));

export function CoursesSection({ result }: { result: CareerResult | null }) {
  const [filter, setFilter] = useState<RoleId | "all">("all");
  const [query, setQuery] = useState("");
  const [expanded, setExpanded] = useState(false);
  const matches = useMemo(
    () =>
      result
        ? matchCourses(result.role, result.profile.percent, COURSES.length)
        : EMPTY_COURSES,
    [result]
  );
  const recommended = useMemo(
    () => new Set(result ? routeCourses(result, 3).map((course) => course.id) : []),
    [result]
  );

  const visible = useMemo(() => {
    const needle = query.trim().toLowerCase();
    const filtered = (filter === "all" ? matches : matches.filter((course) => course.roles.includes(filter))).filter(
      (course) =>
        !needle ||
        [course.title, course.subtitle, course.summary, course.outcome, course.skills.map((id) => SKILL_BY_ID[id].label).join(" ")]
          .join(" ")
          .toLowerCase()
          .includes(needle)
    );
    return [...filtered].sort((a, b) => {
      const rank = Number(recommended.has(b.id)) - Number(recommended.has(a.id));
      if (rank) return rank;
      if (result) return b.match - a.match || a.title.localeCompare(b.title, "ru");
      return a.title.localeCompare(b.title, "ru");
    });
  }, [filter, matches, recommended, result, query]);

  /* После результата показываем все курсы: ссылки из «зон роста» должны найти якорь. */
  const showAll = expanded || Boolean(query.trim()) || Boolean(result);
  const shown = showAll ? visible : visible.slice(0, 6);
  const hiddenCount = Math.max(0, visible.length - shown.length);

  /* Ссылка из «зоны роста» должна сбросить фильтр и найти карточку в каталоге. */
  useEffect(() => {
    const onFocusCourse = (event: Event) => {
      const id = (event as CustomEvent<{ id?: string }>).detail?.id;
      setFilter("all");
      setQuery("");
      setExpanded(true);
      window.setTimeout(() => {
        const target = id ? document.getElementById(`course-${id}`) : null;
        const fallback = document.getElementById("courses");
        const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
        (target || fallback)?.scrollIntoView({
          behavior: reduce ? "auto" : "smooth",
          block: "start",
        });
      }, 120);
    };

    window.addEventListener("career:focus-course", onFocusCourse);
    return () => window.removeEventListener("career:focus-course", onFocusCourse);
  }, []);

  return (
    <section className="section section--soft career-catalog" id="courses" aria-labelledby="courses-title">
      <div className="container">
        <SectionHead
          num="04"
          eyebrow="Курсы Академии"
          title="Чему учиться дальше"
          titleId="courses-title"
          lead="Курсы собраны вокруг практических задач ИнфоТеКС. Если чек-ап пройден, первыми стоят те, что закрывают ваши пробелы."
        />

        <div className="career-filters" role="group" aria-label="Фильтр курсов по роли">
          <button
            type="button"
            className={`career-filter${filter === "all" ? " is-active" : ""}`}
            onClick={() => setFilter("all")}
            aria-pressed={filter === "all"}
          >
            Все курсы
          </button>
          {ROLES.map((role) => (
            <button
              key={role.id}
              type="button"
              className={`career-filter${filter === role.id ? " is-active" : ""}`}
              onClick={() => setFilter(role.id)}
              aria-pressed={filter === role.id}
            >
              <Icon name={role.icon} />
              {role.chipLabel}
            </button>
          ))}
        </div>

        <label className="career-search">
          <Icon name="search" />
          <span className="visually-hidden">Поиск по курсам</span>
          <input
            type="search"
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            placeholder="Найти курс: криптография, ViPNet, SOC…"
          />
        </label>

        <p className="career-filter__status" role="status" aria-live="polite">
          {visible.length} {plural(visible.length, "курс", "курса", "курсов")}
          {result && filter === "all" ? " · сначала рекомендации" : ""}
          {query.trim() ? " · поиск" : ""}
        </p>

        {shown.length ? (
          <div className="career-course-grid">
            {shown.map((course) => (
              <CourseCard
                key={course.id}
                course={course}
                recommended={recommended.has(course.id)}
                roleId={result?.role.id}
              />
            ))}
          </div>
        ) : (
          <p className="career-search__empty" role="status">
            По запросу ничего не нашлось. Попробуйте «крипто», «SOC» или «ViPNet».
          </p>
        )}

        {hiddenCount > 0 ? (
          <div className="career-catalog__more">
            <button type="button" className="btn btn--outline" onClick={() => setExpanded(true)}>
              Показать все {visible.length} {plural(visible.length, "курс", "курса", "курсов")}
            </button>
          </div>
        ) : null}

        <p className="career-note">
          Форматы и сроки — ориентир. Запись идёт через заявку: куратор подтвердит поток и условия.
        </p>
      </div>
    </section>
  );
}

export function ProgramsSection({ result }: { result: CareerResult | null }) {
  const programs = useMemo(
    () =>
      result
        ? matchPrograms(result.role, result.profile.percent, PROGRAMS.length)
        : PROGRAMS.map((program) => ({ ...program, match: 0 })),
    [result]
  );
  const recommended = useMemo(
    () => new Set(result ? matchPrograms(result.role, result.profile.percent, 2).map((item) => item.id) : []),
    [result]
  );

  return (
    <section className="section career-catalog" id="programs" aria-labelledby="programs-title">
      <div className="container">
        <SectionHead
          num="05"
          eyebrow="Вузовские программы"
          title="Где получить фундамент"
          titleId="programs-title"
          lead="Направления в городах присутствия Академии. Поступление — через приёмную комиссию вуза, Академия помогает с практикой и наставниками."
        />

        <div className="career-program-grid">
          {programs.map((program: ProgramMatch) => (
            <ProgramCard key={program.id} program={program} recommended={recommended.has(program.id)} />
          ))}
        </div>

        <p className="career-note">
          Программы и партнёрства указаны как ориентир. Актуальный перечень направлений уточняйте у
          Академии.
        </p>
      </div>
    </section>
  );
}

export function InternshipsSection({ result }: { result: CareerResult | null }) {
  const internships = useMemo(
    () =>
      result
        ? matchInternships(result.role, result.profile.percent, INTERNSHIPS.length)
        : INTERNSHIPS.map((internship) => ({ ...internship, match: 0 })),
    [result]
  );
  const recommended = useMemo(
    () => new Set(result ? matchInternships(result.role, result.profile.percent, 1).map((item) => item.id) : []),
    [result]
  );

  return (
    <section className="section section--dark career-internships" id="internships" aria-labelledby="internships-title">
      <div className="container">
        <SectionHead
          num="06"
          eyebrow="Стажировки ИнфоТеКС"
          title="Первый проект в профессии"
          titleId="internships-title"
          lead="Оплачиваемые стажировки с наставником, реальными задачами и понятным треком в команду. Наборы открыты в пяти городах."
        />

        <div className="career-internship-grid">
          {internships.map((internship: InternshipMatch) => (
            <InternshipCard
              key={internship.id}
              internship={internship}
              recommended={recommended.has(internship.id)}
            />
          ))}
          <article className="career-internship career-card career-internship--cta">
            <div className="career-card__top">
              <span className="career-pill career-pill--teal">Гибкий трек</span>
            </div>
            <h3 className="career-card__title">Не нашли точное совпадение?</h3>
            <p className="career-internship__summary">
              Напишите в Академию — подберём команду под ваш профиль, уровень и город.
            </p>
            <div className="career-card__foot">
              <Link className="link-arrow" to="/contacts">
                Связаться с Академией <Icon name="arrow" />
              </Link>
            </div>
          </article>
        </div>
      </div>
    </section>
  );
}

export function CareerFaq() {
  return (
    <section className="section career-faq" id="faq" aria-labelledby="career-faq-title">
      <div className="container container--narrow">
        <SectionHead
          num="07"
          eyebrow="Вопросы"
          title="Коротко о чек-апе"
          titleId="career-faq-title"
        />
        <div className="accordion">
          {CAREER_FAQ.map((item, index) => (
            <details
              key={item.question}
              className={`accordion__item reveal${index % 4 ? ` reveal--d${index % 4}` : ""}`}
            >
              <summary className="accordion__summary">{item.question}</summary>
              <div className="accordion__body">
                <p>{item.answer}</p>
              </div>
            </details>
          ))}
        </div>
      </div>
    </section>
  );
}

export function CareerCta() {
  return (
    <section className="section section--tight career-cta" aria-labelledby="career-cta-title">
      <div className="container">
        <CtaPanel
          id="career-cta-title"
          title="Начните с радара, продолжите в команде"
          text={
            <p className="cta-panel__text">
              Чек-ап занимает две минуты и не требует регистрации. А если хотите обсудить маршрут
              с человеком — напишите куратору Академии.
            </p>
          }
          actions={
            <>
              <a className="btn btn--accent btn--lg" href="#checkup">
                Пройти чек-ап
              </a>
              <a className="btn btn--ghost-light btn--lg" href="mailto:academy@infotecs.ru">
                academy@infotecs.ru
              </a>
            </>
          }
        />
      </div>
    </section>
  );
}
