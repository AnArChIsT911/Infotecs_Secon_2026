import { useEffect, useRef } from "react";
import { Icon } from "@/shared/ui/icons";
import {
  DEMO_PROFILE,
  DEMO_ROLE_ID,
  QUESTIONS,
  ROLE_BY_ID,
  ROLES,
  SKILL_BY_ID,
  TOTAL_QUESTIONS,
  type RoleId,
  type SkillId,
} from "@/entities/career/model/career";
import { evaluateCareer } from "@/entities/career/model/evaluate";
import { ReadinessRing, SkillsRadar } from "@/widgets/skills-radar/SkillsRadar";
import type { Answers } from "@/features/career-assessment/model/storage";

const LETTERS = ["A", "B", "C", "D"];

export function Assessment({
  stage,
  roleId,
  answers,
  current,
  profile,
  onRoleChange,
  onStart,
  onAnswer,
  onBack,
  onNext,
  onFinish,
}: {
  stage: "intro" | "quiz";
  roleId: RoleId | "auto";
  answers: Answers;
  current: number;
  profile: Record<SkillId, number>;
  onRoleChange: (id: RoleId | "auto") => void;
  onStart: () => void;
  onAnswer: (index: number) => void;
  onBack: () => void;
  onNext: () => void;
  onFinish: () => void;
}) {
  const headingRef = useRef<HTMLHeadingElement | null>(null);
  const question = QUESTIONS[current];
  const activeRole = roleId === "auto" ? null : ROLE_BY_ID[roleId];
  const liveResult = activeRole ? evaluateCareer(activeRole.id, answers) : null;
  const answeredCount = QUESTIONS.filter((item) => Number.isInteger(answers[item.id])).length;

  useEffect(() => {
    if (stage === "quiz") {
      headingRef.current?.focus({ preventScroll: true });
    }
  }, [current, stage]);

  const choose = (index: number) => {
    onAnswer(index);
  };

  if (stage === "intro") {
    return (
      <div className="career-checkup">
        <div className="career-checkup__main career-panel">
          <div className="career-panel__head">
            <p className="eyebrow">
              <span className="eyebrow__num">03</span> Чек-ап
            </p>
            <h2 id="checkup-title">Соберите свой радар за 2 минуты</h2>
            <p>
              Двенадцать ситуаций из практики. Выбирайте первое действие, которое кажется вам
              естественным, — правильных ответов здесь нет.
            </p>
          </div>

          <ol className="career-how">
            <li>
              <span>01</span>
              <div>
                <b>Выберите роль</b>
                <small>Или доверьте подбор алгоритму — он сравнит ваш профиль со всеми пятью.</small>
              </div>
            </li>
            <li>
              <span>02</span>
              <div>
                <b>Ответьте на 12 ситуаций</b>
                <small>Радар перестраивается сразу: видно, как профиль набирает форму.</small>
              </div>
            </li>
            <li>
              <span>03</span>
              <div>
                <b>Получите маршрут</b>
                <small>Сильные стороны, пробелы, курсы Академии, вузовские программы и стажировки.</small>
              </div>
            </li>
          </ol>

          <fieldset className="career-choice">
            <legend>С какой ролью сверить профиль?</legend>
            <div className="career-choice__grid">
              <label
                className={`career-choice__option career-choice__option--auto${roleId === "auto" ? " is-active" : ""}`}
              >
                <input
                  type="radio"
                  name="career-role"
                  value="auto"
                  checked={roleId === "auto"}
                  onChange={() => onRoleChange("auto")}
                />
                <span className="career-choice__icon">
                  <Icon name="compass" />
                </span>
                <span>
                  <b>Подберите автоматически</b>
                  <small>Рекомендуем, если сомневаетесь</small>
                </span>
                <span className="career-choice__check" aria-hidden="true">
                  <Icon name="check" />
                </span>
              </label>
              {ROLES.map((role) => (
                <label
                  key={role.id}
                  className={`career-choice__option${roleId === role.id ? " is-active" : ""}`}
                >
                  <input
                    type="radio"
                    name="career-role"
                    value={role.id}
                    checked={roleId === role.id}
                    onChange={() => onRoleChange(role.id)}
                  />
                  <span className="career-choice__icon">
                    <Icon name={role.icon} />
                  </span>
                  <span>
                    <b>{role.title}</b>
                    <small>{role.chipLabel}</small>
                  </span>
                  <span className="career-choice__check" aria-hidden="true">
                    <Icon name="check" />
                  </span>
                </label>
              ))}
            </div>
          </fieldset>

          <div className="career-panel__actions">
            <button type="button" className="btn btn--accent btn--lg" onClick={onStart}>
              Начать чек-ап <Icon name="arrow" />
            </button>
            <span className="career-panel__hint">12 ситуаций · без регистрации · результат в браузере</span>
          </div>
        </div>

        <aside className="career-live" aria-label="Радар навыков аналитика SOC">
          <div className="career-live__head">
            <span className="career-live__title">
              <span className="career-live__dot" aria-hidden="true" /> Живой радар
            </span>
            <span className="career-pill career-pill--teal">аналитик SOC</span>
          </div>
          <div className="career-live__radar">
            <SkillsRadar
              user={DEMO_PROFILE}
              target={ROLE_BY_ID[DEMO_ROLE_ID].target}
              theme="dark"
              compact
              targetLabel="Цель: аналитик SOC"
              title="Радар навыков аналитика SOC"
            />
          </div>
          <p className="career-live__text">
            Так выглядит профиль аналитика SOC. На чек-апе радар будет вашим — и изменится с каждым
            ответом.
          </p>
          <div className="career-live__legend">
            <span>
              <i className="radar__key radar__key--user" aria-hidden="true" /> ваш профиль
            </span>
            <span>
              <i className="radar__key radar__key--target" aria-hidden="true" /> цель роли
            </span>
          </div>
        </aside>
      </div>
    );
  }

  if (!question) return null;

  const selected = Number.isInteger(answers[question.id]) ? answers[question.id] : null;
  const shown = selected;
  const allAnswered = answeredCount === TOTAL_QUESTIONS;
  const progress = Math.round(((current + 1) / TOTAL_QUESTIONS) * 100);

  return (
    <div className="career-checkup career-checkup--quiz">
      <div className="career-quiz career-panel">
        <div className="career-quiz__meta">
          <span className="career-quiz__count">
            Вопрос <b>{String(current + 1).padStart(2, "0")}</b> / {TOTAL_QUESTIONS}
          </span>
          <div
            className="career-progress"
            role="progressbar"
            aria-label="Прогресс чек-апа"
            aria-valuemin={1}
            aria-valuemax={TOTAL_QUESTIONS}
            aria-valuenow={current + 1}
          >
            <span style={{ width: `${progress}%` }} />
          </div>
          <span className="career-quiz__answered">{answeredCount} из {TOTAL_QUESTIONS} отвечено</span>
        </div>

        <div className="career-quiz__card">
          <p className="career-quiz__scenario">
            <Icon name={SKILL_BY_ID[question.focus].icon} />
            {question.scenario}
          </p>
          <h3 className="career-quiz__question" id="quiz-question" ref={headingRef} tabIndex={-1}>
            {question.question}
          </h3>

          <div className="career-options" role="radiogroup" aria-labelledby="quiz-question">
            {question.options.map((option, index) => {
              const checked = shown === index;
              return (
                <label
                  key={option.label}
                  className={`career-option${checked ? " is-checked" : ""}`}
                >
                  <input
                    type="radio"
                    name={`question-${question.id}`}
                    value={index}
                    checked={checked}
                    onChange={() => choose(index)}
                  />
                  <span className="career-option__letter" aria-hidden="true">
                    {LETTERS[index]}
                  </span>
                  <span className="career-option__body">
                    <b>{option.label}</b>
                    <small>{option.detail}</small>
                  </span>
                  <span className="career-option__check" aria-hidden="true">
                    <Icon name="check" />
                  </span>
                </label>
              );
            })}
          </div>

          <div className="career-quiz__foot">
            <button
              type="button"
              className="btn btn--outline btn--sm"
              onClick={onBack}
              disabled={current === 0}
            >
              <Icon name="arrowLeft" /> Назад
            </button>
            <span className="career-quiz__tip" aria-live="polite">
              {selected !== null ? "Ответ сохранён — можно переходить дальше" : "Выберите один вариант"}
            </span>
            {current < TOTAL_QUESTIONS - 1 ? (
              <button
                type="button"
                className="btn btn--brand btn--sm"
                onClick={onNext}
                disabled={selected === null}
              >
                Далее <Icon name="arrow" />
              </button>
            ) : null}
            {allAnswered ? (
              <button type="button" className="btn btn--accent btn--sm" onClick={onFinish}>
                Показать результат <Icon name="arrow" />
              </button>
            ) : null}
          </div>
        </div>
      </div>

      <aside className="career-live career-live--quiz" aria-label="Ваш радар в процессе">
        <div className="career-live__head">
          <span className="career-live__title">
            <span className="career-live__dot" aria-hidden="true" /> Ваш профиль
          </span>
          <span className="career-pill career-pill--blue">{answeredCount}/{TOTAL_QUESTIONS}</span>
        </div>
        <div className="career-live__radar">
          <SkillsRadar
            user={profile}
            target={activeRole ? activeRole.target : null}
            theme="dark"
            compact
            targetLabel={activeRole ? `Цель: ${activeRole.chipLabel}` : "Цель роли"}
            title="Ваш радар навыков"
          />
        </div>
        {activeRole ? (
          <div className="career-live__score">
            <ReadinessRing value={liveResult?.readiness || 0} label="готовность" size="sm" tone="dark" />
            <div>
              <b>Сверяем с ролью «{activeRole.title}»</b>
              <p>{liveResult?.level.description || "Отвечайте дальше — профиль уточняется."}</p>
            </div>
          </div>
        ) : (
          <p className="career-live__text">
            Роль подберём по результатам. Отвечайте честно — алгоритм сравнит профиль со всеми пятью
            ролями.
          </p>
        )}
        <p className="career-live__note">Предварительная оценка, не финальный результат.</p>
      </aside>
    </div>
  );
}
