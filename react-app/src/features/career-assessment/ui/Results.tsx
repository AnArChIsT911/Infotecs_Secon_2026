import { Icon } from "@/shared/ui/icons";
import { plural } from "@/shared/ui/index";
import {
  ROLES,
  type RoleId,
} from "@/entities/career/model/career";
import {
  matchCourses,
  matchInternships,
  matchPrograms,
  routeCourses,
  type CareerResult,
} from "@/entities/career/model/evaluate";
import { ReadinessRing, SkillsRadar } from "@/widgets/skills-radar/SkillsRadar";
import { CourseCard } from "@/features/career-assessment/ui/CatalogCards";

export function Results({
  result,
  restoredAt,
  onRoleChange,
  onRestart,
  onPrint,
  onCopy,
  notice,
}: {
  result: CareerResult;
  restoredAt?: string | null;
  onRoleChange: (id: RoleId) => void;
  onRestart: () => void;
  onPrint: () => void;
  onCopy: () => void;
  notice: string;
}) {
  const courses = routeCourses(result, 3);
  const allCourses = matchCourses(result.role, result.profile.percent);
  const programs = matchPrograms(result.role, result.profile.percent, 2);
  const internships = matchInternships(result.role, result.profile.percent, 2);
  const otherRoles = result.rankedRoles
    .filter((item) => item.role.id !== result.role.id)
    .slice(0, 4);
  const gapCourses = new Map<string, (typeof allCourses)[number]>();
  const usedGapCourses = new Set<string>();
  result.gaps.slice(0, 3).forEach((gap) => {
    const course =
      allCourses.find((item) => item.skills.includes(gap.id) && !usedGapCourses.has(item.id)) ||
      allCourses.find((item) => item.skills.includes(gap.id));
    if (course) {
      usedGapCourses.add(course.id);
      gapCourses.set(gap.id, course);
    }
  });
  const primaryProgram = programs[0];
  const primaryInternship = internships[0];

  return (
    <div className="career-result" id="result" role="region" aria-labelledby="result-title">
      <header className="career-result__head">
          <div className="career-result__intro">
            <p className="eyebrow">
              <span className="eyebrow__num">03</span> Ваш результат
            </p>
            <h2 id="result-title" tabIndex={-1}>
              Радар навыков: <span>{result.role.title}</span>
            </h2>
            <p className="career-result__lead">{result.level.description}</p>
            {restoredAt ? (
              <p className="career-result__saved">
                <Icon name="clock" /> Сохранённый результат от {restoredAt} · ответы остаются в этом
                браузере.
              </p>
            ) : null}
            <div className="career-result__roles" role="group" aria-label="Сменить роль">
              {ROLES.map((role) => (
                <button
                  key={role.id}
                  type="button"
                  className={`career-role-switch${result.role.id === role.id ? " is-active" : ""}`}
                  onClick={() => onRoleChange(role.id)}
                  aria-pressed={result.role.id === role.id}
                >
                  <Icon name={role.icon} />
                  {role.chipLabel}
                </button>
              ))}
            </div>
          </div>

          <div className="career-result__score">
            <ReadinessRing value={result.readiness} label="готовность" size="lg" />
            <div className="career-result__score-copy">
              <span className="career-level-badge">{result.level.label}</span>
              <p>
                Совпадение профиля <b>{result.fit}%</b>
              </p>
              <small>Целевой профиль — уверенный старт, а не senior-уровень.</small>
            </div>
          </div>
        </header>

        <div className="career-result__grid">
          <div className="career-result__radar career-card career-result__radar--light">
            <div className="career-result__radar-head">
              <h3>Ваш профиль и цель роли</h3>
              <span>8 навыков · шкала 0–100</span>
            </div>
            <SkillsRadar
              user={result.profile.percent}
              target={result.role.target}
              theme="light"
              showTable
              title={`Радар навыков для роли «${result.role.title}»`}
              targetLabel="Цель роли"
            />
            <p className="career-result__radar-note">
              Чем ближе ваш контур к пунктирному, тем меньше разрыв с профилем роли. Верх радара —
              архитектура, далее по часовой стрелке: инфраструктура, сети, код, мониторинг,
              коммуникация, криптография и требования.
            </p>
          </div>

          <div className="career-result__analysis">
            <section className="career-result__block" aria-labelledby="strengths-title">
              <div className="career-result__block-head">
                <h3 id="strengths-title">Сильные стороны</h3>
                <span>{result.strengths.length} из 8</span>
              </div>
              {result.strengths.length ? (
                <ul className="career-strengths">
                  {result.strengths.map((skill) => (
                    <li key={skill.id}>
                      <div>
                        <b>{skill.label}</b>
                        <span>{skill.value}%</span>
                      </div>
                      <span className="career-strengths__bar">
                        <i style={{ width: `${skill.value}%` }} />
                      </span>
                    </li>
                  ))}
                </ul>
              ) : (
                <p className="career-result__muted">
                  Пока профиль только формируется. Начните с базовых курсов — и радар станет
                  выразительнее.
                </p>
              )}
            </section>

            <section className="career-result__block" aria-labelledby="gaps-title">
              <div className="career-result__block-head">
                <h3 id="gaps-title">Зоны роста</h3>
                <span>
                  {result.gaps.length
                    ? `${Math.min(3, result.gaps.length)} из ${result.gaps.length}`
                    : "всё закрыто"}
                </span>
              </div>
              {result.gaps.length ? (
                <ol className="career-gaps">
                  {result.gaps.slice(0, 3).map((gap) => {
                    const course = gapCourses.get(gap.id);
                    return (
                      <li key={gap.id}>
                        <div className="career-gap__head">
                          <b>{gap.label}</b>
                          <span>
                            {gap.value}% / цель {gap.target}%
                          </span>
                        </div>
                        <div className="career-gap__bar" aria-hidden="true">
                          <span style={{ width: `${gap.value}%` }} />
                          <i style={{ left: `${gap.target}%` }} />
                        </div>
                        {course ? (
                          <a
                            href="#courses"
                            className="career-gap__course"
                            data-course-id={course.id}
                            onClick={() => {
                              window.dispatchEvent(
                                new CustomEvent("career:focus-course", {
                                  detail: { id: course.id },
                                })
                              );
                            }}
                          >
                            Курс: {course.title} <Icon name="arrow" />
                          </a>
                        ) : null}
                      </li>
                    );
                  })}
                </ol>
              ) : (
                <p className="career-result__muted">
                  Ключевые зоны закрыты. Переходите к практике: проекту, стажировке или
                  продвинутому курсу.
                </p>
              )}
            </section>

            <div className="career-result__note">
              <Icon name="info" />
              <p>
                Радар — ориентир, а не приговор. Он показывает, какие задачи вам ближе и что стоит
                подтянуть, чтобы уверенно начать в роли.
              </p>
            </div>
          </div>
        </div>

        <section className="career-route" aria-labelledby="route-title">
          <div className="career-route__head">
            <div>
              <p className="eyebrow">Маршрут</p>
              <h3 id="route-title">Три шага в роль «{result.role.title}»</h3>
            </div>
            <a className="link-arrow" href="#courses">
              Все курсы <Icon name="arrow" />
            </a>
          </div>

          <div className="career-route__grid">
            <div className="career-route__step">
              <div className="career-route__step-head">
                <span>01</span>
                <div>
                  <h4>Закрыть базу</h4>
                  <p>Курсы Академии под ваши главные пробелы.</p>
                </div>
              </div>
              <div className="career-route__stack">
                {courses.slice(0, 1).map((course) => (
                  <CourseCard
                    key={course.id}
                    course={course}
                    recommended
                    compact
                    anchorId={null}
                    roleId={result.role.id}
                  />
                ))}
              </div>
              {courses.length > 1 ? (
                <a className="link-arrow" href="#courses">
                  Ещё {courses.length - 1}{" "}
                  {plural(courses.length - 1, "курс", "курса", "курсов")} <Icon name="arrow" />
                </a>
              ) : null}
            </div>

            <div className="career-route__step">
              <div className="career-route__step-head">
                <span>02</span>
                <div>
                  <h4>Подтвердить практикой</h4>
                  <p>Вузовская программа с лабораториями и проектами.</p>
                </div>
              </div>
              {primaryProgram ? (
                <div className="career-route__pick">
                  <span className="career-route__pick-abbr">{primaryProgram.abbreviation}</span>
                  <div>
                    <b>{primaryProgram.program}</b>
                    <p>
                      {primaryProgram.university} · {primaryProgram.city}
                    </p>
                    <small>
                      {primaryProgram.level}, {primaryProgram.duration}, {primaryProgram.format}
                    </small>
                  </div>
                </div>
              ) : null}
              <a className="link-arrow" href="#programs">
                Программы вузов <Icon name="arrow" />
              </a>
            </div>

            <div className="career-route__step">
              <div className="career-route__step-head">
                <span>03</span>
                <div>
                  <h4>Войти в ИнфоТеКС</h4>
                  <p>Стажировка с наставником и реальными задачами.</p>
                </div>
              </div>
              {primaryInternship ? (
                <div className="career-route__pick">
                  <span className="career-route__pick-icon">
                    <Icon name={result.role.icon} />
                  </span>
                  <div>
                    <b>{primaryInternship.title}</b>
                    <p>{primaryInternship.cities}</p>
                    <small>
                      {primaryInternship.format} · {primaryInternship.duration} ·{" "}
                      {primaryInternship.start}
                    </small>
                  </div>
                </div>
              ) : null}
              <a className="link-arrow" href="#internships">
                Все стажировки <Icon name="arrow" />
              </a>
            </div>
          </div>
        </section>

        {otherRoles.length ? (
          <section className="career-other" aria-labelledby="other-title">
            <div className="career-route__head">
              <div>
                <p className="eyebrow">Альтернативы</p>
                <h3 id="other-title">Другие роли, которые вам подходят</h3>
              </div>
              <p className="career-other__hint">Нажмите, чтобы сравнить радар с другой ролью.</p>
            </div>
            <div className="career-other__grid">
              {otherRoles.map((fit) => (
                <button
                  key={fit.role.id}
                  type="button"
                  className="career-other__card"
                  onClick={() => onRoleChange(fit.role.id)}
                >
                  <span className="career-other__icon">
                    <Icon name={fit.role.icon} />
                  </span>
                  <span className="career-other__copy">
                    <b>{fit.role.title}</b>
                    <small>{fit.role.chipLabel}</small>
                  </span>
                  <ReadinessRing value={fit.readiness} label="готовность" size="sm" />
                </button>
              ))}
            </div>
          </section>
        ) : null}

        <div className="career-result__actions">
          <button type="button" className="btn btn--accent" onClick={onPrint}>
            <Icon name="doc" /> Сохранить PDF
          </button>
          <button type="button" className="btn btn--outline" onClick={onCopy}>
            <Icon name="check" /> Скопировать результат
          </button>
          <button type="button" className="btn btn--outline" onClick={onRestart}>
            <Icon name="arrowLeft" /> Пройти заново
          </button>
        </div>
        {notice ? (
          <p className="career-toast" role="status" aria-live="polite">
            {notice}
          </p>
        ) : null}
        <p className="career-result__disclaimer">
          Без входа результат хранится в этом браузере. Если вы вошли в аккаунт, копия сохраняется
          в зашифрованном профиле и доступна на другом устройстве. Профили ролей — ориентир, а не
          формальные требования.
        </p>
    </div>
  );
}
