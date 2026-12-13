import { useEffect, useMemo, useState } from "react";
import { Breadcrumbs, Eyebrow } from "@/shared/ui/index";
import { Icon } from "@/shared/ui/icons";
import {
  DEMO_PROFILE,
  DEMO_ROLE_ID,
  QUESTIONS,
  ROLE_BY_ID,
  TOTAL_QUESTIONS,
  TOTAL_ROLES,
  TOTAL_SKILLS,
  type RoleId,
} from "@/entities/career/model/career";
import {
  buildShareText,
  computeProfile,
  evaluateCareer,
  rankRoles,
  type CareerResult,
} from "@/entities/career/model/evaluate";
import { CAREER_DISCLAIMER } from "@/entities/career/model/catalog";
import {
  clearCareer,
  clearDraft,
  formatSavedAt,
  readCareer,
  readDraft,
  saveCareer,
  saveDraft,
  type Answers,
} from "@/features/career-assessment/model/storage";
import { Assessment } from "@/features/career-assessment/ui/Assessment";
import { RoleMap } from "@/features/career-assessment/ui/RoleMap";
import { Results } from "@/features/career-assessment/ui/Results";
import { trackCareerEvent } from "@/features/career-assessment/model/analytics";
import { saveCareerToAccount } from "@/features/auth/api";
import {
  CareerCta,
  CareerFaq,
  CoursesSection,
  InternshipsSection,
  ProgramsSection,
} from "@/features/career-assessment/ui/CareerCatalog";
import { SkillsRadar } from "@/widgets/skills-radar/SkillsRadar";
import { LocaleNotice } from "@/shared/i18n/LocaleNotice";
import "@/shared/styles/career.css";

type Stage = "intro" | "quiz" | "result";

function scrollToId(id: string) {
  const element = document.getElementById(id);
  if (!element) return;
  const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  element.scrollIntoView({ behavior: reduce ? "auto" : "smooth", block: "start" });
}

function CareerHero({ hasResult }: { hasResult: boolean }) {
  return (
    <section className="career-hero" aria-labelledby="career-hero-title">
      <div className="career-hero__glow" aria-hidden="true" />
      <div className="container career-hero__inner">
        <div className="career-hero__content">
          <Breadcrumbs current="Навигатор ролей" />
          <Eyebrow num="01">Навигатор ролей</Eyebrow>
          <h1 className="career-hero__title" id="career-hero-title">
            Найдите свою роль <em>в информационной безопасности</em>
          </h1>
          <p className="career-hero__lead">
            Пять профессий, восемь навыков и двенадцать ситуаций из практики. Пройдите чек-ап —
            увидите свой радар, сильные стороны и пробелы, а вместе с ними курсы Академии,
            программы вузов и стажировки ИнфоТеКС.
          </p>
          <div className="career-hero__actions">
            <a className="btn btn--accent btn--lg" href="#checkup">
              {hasResult ? "Открыть мой радар" : "Пройти чек-ап"} <Icon name="arrow" />
            </a>
            <a className="btn btn--ghost-light btn--lg" href="#roles">
              Карта ролей
            </a>
          </div>
          <ul className="career-hero__facts">
            <li>
              <b>{TOTAL_ROLES}</b>
              <span>ролей в ИБ</span>
            </li>
            <li>
              <b>{TOTAL_SKILLS}</b>
              <span>навыков на радаре</span>
            </li>
            <li>
              <b>{TOTAL_QUESTIONS}</b>
              <span>ситуаций</span>
            </li>
            <li>
              <b>2</b>
              <span>минуты</span>
            </li>
          </ul>
          <p className="career-hero__hint">
            <Icon name="shield" /> Без регистрации · результат остаётся в браузере
          </p>
        </div>

        <div className="career-hero__visual" role="group" aria-label="Радар навыков аналитика SOC">
          <div className="career-hero__orbit" aria-hidden="true" />
          <div className="career-hero__radar-card">
            <div className="career-hero__radar-head">
              <span>Радар навыков</span>
              <span className="career-pill career-pill--teal">аналитик SOC</span>
            </div>
            <SkillsRadar
              user={DEMO_PROFILE}
              target={ROLE_BY_ID[DEMO_ROLE_ID].target}
              theme="dark"
              showLegend={false}
              targetLabel="Цель: аналитик SOC"
              title="Радар навыков аналитика SOC"
            />
            <div className="career-hero__radar-foot">
              <span>
                <i className="radar__key radar__key--user" aria-hidden="true" /> профиль
              </span>
              <span>
                <i className="radar__key radar__key--target" aria-hidden="true" /> цель роли
              </span>
            </div>
          </div>
          <span className="career-hero__float career-hero__float--one">5 ролей</span>
          <span className="career-hero__float career-hero__float--two">8 навыков</span>
        </div>
      </div>

      <div className="career-hero__strip" aria-hidden="true">
        <div className="container career-hero__strip-inner">
          <span>ViPNet</span>
          <span>SOC</span>
          <span>Пентест</span>
          <span>КИИ</span>
          <span>Криптография</span>
          <span>12 ситуаций</span>
          <span>маршрут в ИнфоТеКС</span>
        </div>
      </div>
    </section>
  );
}

export default function ProfessionsPage() {
  const [stage, setStage] = useState<Stage>("intro");
  const [roleId, setRoleId] = useState<RoleId | "auto">("auto");
  const [answers, setAnswers] = useState<Answers>({});
  const [current, setCurrent] = useState(0);
  const [restoredAt, setRestoredAt] = useState<string | null>(null);
  const [notice, setNotice] = useState("");
  const [resumed, setResumed] = useState(false);

  useEffect(() => {
    const saved = readCareer();
    if (saved) {
      clearDraft();
      setRoleId(saved.roleId);
      setAnswers(saved.answers);
      setStage("result");
      setRestoredAt(formatSavedAt(saved.savedAt));
      const hash = window.location.hash;
      if (hash === "#result" || hash === "#checkup") {
        window.setTimeout(() => scrollToId(hash.slice(1)), 180);
      }
      return;
    }

    const draft = readDraft();
    if (!draft) return;
    setRoleId(draft.roleId);
    setAnswers(draft.answers);
    setCurrent(draft.current);
    setStage("quiz");
    setResumed(true);
    const hash = window.location.hash;
    if (hash === "#checkup") {
      window.setTimeout(() => scrollToId("checkup"), 180);
    }
  }, []);

  /* Черновик живёт в sessionStorage: перезагрузка не теряет ответы. */
  useEffect(() => {
    if (stage !== "quiz") return;
    saveDraft(roleId, answers, current);
  }, [stage, roleId, answers, current]);

  useEffect(() => {
    if (!notice) return undefined;
    const timer = window.setTimeout(() => setNotice(""), 3600);
    return () => window.clearTimeout(timer);
  }, [notice]);

  const result: CareerResult | null = useMemo(
    () => (stage === "result" && roleId !== "auto" ? evaluateCareer(roleId, answers) : null),
    [stage, roleId, answers]
  );
  const profile = useMemo(() => computeProfile(answers).percent, [answers]);

  const persist = (chosen: RoleId, nextAnswers: Answers) => {
    const saved = saveCareer(chosen, nextAnswers);
    setRestoredAt(null);
    /* Если пользователь вошёл — результат уедет в аккаунт; 401 просто игнорируем. */
    if (saved) {
      void saveCareerToAccount(saved).catch(() => {});
    }
  };

  const start = () => {
    const hasSaved = Boolean(readCareer() || readDraft());
    if (hasSaved && typeof window !== "undefined") {
      const confirmed = window.confirm(
        "Начать чек-ап заново? Сохранённый результат или черновик будет удалён."
      );
      if (!confirmed) return;
      trackCareerEvent("restart");
    }
    /* Выбор роли в интро не теряем; сброс к автоподбору — только при рестарте. */
    const nextRole = stage === "intro" && roleId !== "auto" ? roleId : "auto";
    trackCareerEvent("start", { role: nextRole });
    clearCareer();
    clearDraft();
    setAnswers({});
    setCurrent(0);
    setRoleId(nextRole);
    setRestoredAt(null);
    setResumed(false);
    setNotice("");
    setStage("quiz");
    window.requestAnimationFrame(() => scrollToId("checkup"));
  };

  const focusResult = () => {
    window.setTimeout(() => {
      document.getElementById("result-title")?.focus({ preventScroll: true });
    }, 120);
  };

  const finish = (nextAnswers: Answers = answers) => {
    const complete = QUESTIONS.every((question) => Number.isInteger(nextAnswers[question.id]));
    if (!complete) return;
    const chosen = roleId === "auto" ? rankRoles(nextAnswers)[0].role.id : roleId;
    const completed = evaluateCareer(chosen, nextAnswers);
    trackCareerEvent("complete", {
      role: chosen,
      readiness: completed.readiness,
      level: completed.level.id,
      fit: completed.fit,
    });
    setRoleId(chosen);
    setStage("result");
    setResumed(false);
    clearDraft();
    persist(chosen, nextAnswers);
    window.requestAnimationFrame(() => {
      scrollToId("result");
      focusResult();
    });
  };

  const answer = (index: number) => {
    const question = QUESTIONS[current];
    if (!question) return;
    if (resumed) setResumed(false);
    const nextAnswers = { ...answers, [question.id]: index };
    trackCareerEvent("answer", {
      question: question.id,
      option: index,
      answered: Object.keys(nextAnswers).length,
    });
    setAnswers(nextAnswers);
  };

  const chooseRole = (id: RoleId) => {
    trackCareerEvent("role_switch", { from: roleId, to: id, stage });
    setRoleId(id);
    if (stage === "result") {
      persist(id, answers);
      window.requestAnimationFrame(() => {
        scrollToId("result");
        focusResult();
      });
    } else {
      window.requestAnimationFrame(() => scrollToId("checkup"));
    }
  };

  const changeRoleInResult = (id: RoleId) => {
    if (id !== roleId) trackCareerEvent("role_switch", { from: roleId, to: id, stage: "result" });
    setRoleId(id);
    persist(id, answers);
    window.requestAnimationFrame(focusResult);
  };

  const print = () => {
    trackCareerEvent("print", { role: roleId });
    window.print();
  };

  const copy = async () => {
    if (!result) return;
    trackCareerEvent("copy", { role: result.role.id, readiness: result.readiness });
    const text = buildShareText(result);
    try {
      await navigator.clipboard.writeText(text);
      setNotice("Результат скопирован — можно вставить в чат или резюме.");
    } catch {
      try {
        const area = document.createElement("textarea");
        area.value = text;
        area.setAttribute("readonly", "");
        area.style.position = "fixed";
        area.style.opacity = "0";
        document.body.appendChild(area);
        area.select();
        document.execCommand("copy");
        document.body.removeChild(area);
        setNotice("Результат скопирован — можно вставить в чат или резюме.");
      } catch {
        setNotice("Не удалось скопировать. Выделите текст на странице вручную.");
      }
    }
  };

  return (
    <>
      <LocaleNotice />
      <CareerHero hasResult={stage === "result"} />

      <RoleMap activeRole={roleId} onChoose={chooseRole} onStart={start} />

      <section
        className={`section career-checkup-section${stage === "result" ? " career-checkup-section--result" : ""}`}
        id="checkup"
        aria-label="Чек-ап навыков и радар"
      >
        <div className="container">
          {stage === "quiz" && resumed ? (
            <p className="career-resume" role="status">
              Черновик восстановлен: продолжаем с вопроса {current + 1} из {TOTAL_QUESTIONS}.
            </p>
          ) : null}
          {stage === "result" && result ? (
            <Results
              result={result}
              restoredAt={restoredAt}
              onRoleChange={changeRoleInResult}
              onRestart={start}
              onPrint={print}
              onCopy={copy}
              notice={notice}
            />
          ) : stage !== "result" ? (
            <Assessment
              stage={stage}
              roleId={roleId}
              answers={answers}
              current={current}
              profile={profile}
              onRoleChange={setRoleId}
              onStart={start}
              onAnswer={answer}
              onBack={() => setCurrent((value) => Math.max(0, value - 1))}
              onNext={() => {
                if (current < TOTAL_QUESTIONS - 1) setCurrent((value) => value + 1);
                else finish();
              }}
              onFinish={() => finish()}
            />
          ) : null}
        </div>
      </section>

      <CoursesSection result={result} />
      <ProgramsSection result={result} />
      <InternshipsSection result={result} />
      <CareerFaq />
      <CareerCta />

      <div className="career-disclaimer-wrap">
        <div className="container">
          <p className="career-note career-note--center">{CAREER_DISCLAIMER}</p>
        </div>
      </div>
    </>
  );
}
