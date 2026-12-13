import { useCallback, useState } from "react";
import { planId } from "@/entities/training-catalog/model/build-plan";
import type { RoleId } from "@/entities/training-catalog/model/types";
import { featureEnabled, groupItems, useContent } from "@/entities/content/model/content";
import { ConstructorStepper } from "@/features/training-constructor/ui/ConstructorStepper";
import { IndustryStep } from "@/features/training-constructor/ui/IndustryStep";
import { RegulationsStep } from "@/features/training-constructor/ui/RegulationsStep";
import { SummaryCard } from "@/features/training-constructor/ui/SummaryCard";
import { TeamStep } from "@/features/training-constructor/ui/TeamStep";
import { useConstructor } from "@/features/training-constructor/model/use-constructor";
import { LeadForm } from "@/features/lead-request/ui/LeadForm";
import { PageBlocks, PageHero, CtaPanel, Section, SectionHead } from "@/shared/ui/index";
import { Icon } from "@/shared/ui/icons";
import { BriefOverlay } from "@/widgets/training-plan/ui/BriefOverlay";
import { PlanSection } from "@/widgets/training-plan/ui/PlanSection";
import NotFoundPage from "@/pages/not-found/NotFoundPage";
import { LocaleNotice } from "@/shared/i18n/LocaleNotice";

/** Запасной список вопросов, если коллекция constructorFaq ещё пуста. */
const FAQ_FALLBACK = [
  {
    question: "Как формируется дорожная карта?",
    answer:
      "Конструктор сопоставляет выбранные регуляторы с ролями и подбирает программы Академии, которые закрывают требования. Каждая программа получает квартал, число мест и стоимость — получается план на 12 месяцев из четырёх этапов.",
  },
  {
    question: "Насколько точен предварительный расчёт?",
    answer:
      "Цены и часы — витринные ориентиры Академии на 2026 год. Итоговая смета фиксируется в договоре после согласования состава групп, формата и дат. Скидка за объём уже учтена в расчёте.",
  },
  {
    question: "Можно ли оплатить обучение по кварталам?",
    answer:
      "Да. Бюджет делится на четыре платежа по 25% — по одному на каждый квартал. Это удобно, если бюджет закладывается на год и требует защиты перед финансовым блоком.",
  },
  {
    question: "Что делать, если сотрудников больше, чем в расчёте?",
    answer:
      "Измените численность на шаге «Команда»: смета пересчитается мгновенно. При штате от 25 человек действует скидка 3%, от 50 — 7%, от 100 — 12%. Дополнительные роли добавляются в один клик.",
  },
  {
    question: "Куда попадает заявка и что будет с данными?",
    answer:
      "Заявка уходит в Академию вместе с конфигурацией и идентификатором брифа. Персональные данные обрабатываются по 152-ФЗ и не публикуются. PDF-бриф можно скачать сразу, не отправляя заявку.",
  },
];

export default function ConstructorPage() {
  const { content } = useContent();
  const controller = useConstructor();
  const { plan, input, step, setStep, stepDone, setIndustry, toggleRegulation, selectMandatory,
    setRoleSeats, adjustSeats, setRoleLevel, addRole, clearTeam, reset, share, copyState } = controller;

  /* Коллекция вопросов редактируется в админке; массив в коде — запасной. */
  const faqItems = groupItems(content, "constructorFaq");
  const faq = faqItems.length ? faqItems : FAQ_FALLBACK;

  const [brief, setBrief] = useState<{ open: boolean; autoPrint: boolean }>({
    open: false,
    autoPrint: false,
  });
  const [company, setCompany] = useState("");

  const openBrief = useCallback((autoPrint: boolean) => {
    setBrief({ open: true, autoPrint });
    document.body.classList.add("is-locked");
  }, []);

  const closeBrief = useCallback(() => {
    setBrief({ open: false, autoPrint: false });
    document.body.classList.remove("is-locked");
  }, []);

  const scrollTo = useCallback((id: string) => {
    const target = document.getElementById(id);
    if (target) target.scrollIntoView({ block: "start" });
  }, []);

  const handleShowPlan = useCallback(() => {
    scrollTo("plan");
  }, [scrollTo]);

  const handleAddRole = useCallback(
    (roleId: RoleId, seats: number) => {
      addRole(roleId, seats);
    },
    [addRole]
  );

  const handleAddAllGaps = useCallback(() => {
    const perRole = new Map<RoleId, number>();
    plan.gaps.forEach((gap) => {
      perRole.set(gap.roleId, Math.max(perRole.get(gap.roleId) || 0, gap.recommendedSeats));
    });
    perRole.forEach((seats, roleId) => addRole(roleId, seats));
  }, [plan.gaps, addRole]);

  const briefId = planId(input);
  const empty = plan.totals.modules === 0;

  /* Функция выключена в админке — страница конструктора недоступна. */
  if (!featureEnabled(content, "constructor")) return <NotFoundPage />;

  return (
    <>
      <LocaleNotice />
      <PageHero
        variant="constructor"
        num="B2B"
        eyebrow="Конструктор обучения"
        title="Соберите обучение под штат и регуляторов"
        lead="Выберите отрасль, требования 152-ФЗ и 187-ФЗ, приказы ФСТЭК и ФСБ, роли и численность. Получите дорожную карту на год, предварительную смету и готовый PDF-бриф для защиты бюджета."
        actions={
          <>
            <a className="btn btn--accent btn--lg" href="#constructor">
              Собрать план за 2 минуты <Icon name="arrow" />
            </a>
            <button
              type="button"
              className="btn btn--ghost-light btn--lg"
              onClick={() => openBrief(false)}
              disabled={empty}
            >
              Посмотреть бриф
            </button>
          </>
        }
        aside={
          <>
            <div className="stat">
              <span className="stat__value">3 шага</span>
              <span className="stat__label">отрасль → требования → команда</span>
            </div>
            <div className="stat">
              <span className="stat__value">11 регуляторов</span>
              <span className="stat__label">в базе: 152-ФЗ, 187-ФЗ, ФСТЭК, ФСБ, ЦБ</span>
            </div>
            <div className="stat">
              <span className="stat__value">PDF за 1 клик</span>
              <span className="stat__label">бриф со сметой и матрицей соответствия</span>
            </div>
          </>
        }
        features={[
          { icon: "shield", label: "152-ФЗ и 187-ФЗ" },
          { icon: "target", label: "Приказы ФСТЭК и ФСБ" },
          { icon: "people", label: "Под штат и роли" },
          { icon: "doc", label: "Готовое ТЗ и бюджет" },
        ]}
      />

      <section className="section cnstr-section" id="constructor" aria-labelledby="constructor-title">
        <div className="container">
          <div className="cnstr-workspace__top">
            <div>
              <p className="eyebrow">
                <span className="eyebrow__num">01</span> Конфигуратор
              </p>
              <h2 className="cnstr-workspace__title" id="constructor-title">
                Настройте план под свою организацию
              </h2>
            </div>
            <div className="cnstr-workspace__top-actions">
              <button type="button" className="cnstr-linkbtn" onClick={reset}>
                Сбросить
              </button>
            </div>
          </div>

          <div className="cnstr-workspace">
            <div className="cnstr-workspace__main">
              <ConstructorStepper step={step} done={stepDone} onSelect={setStep} />
              <div className="cnstr-stage" key={step}>
                {step === 1 ? (
                  <IndustryStep
                    value={input.industry}
                    onChange={setIndustry}
                    onNext={() => setStep(2)}
                  />
                ) : null}
                {step === 2 ? (
                  <RegulationsStep
                    industry={input.industry}
                    selected={input.regulations}
                    onToggle={toggleRegulation}
                    onSelectMandatory={selectMandatory}
                    onNext={() => setStep(3)}
                    onBack={() => setStep(1)}
                  />
                ) : null}
                {step === 3 ? (
                  <TeamStep
                    plan={plan}
                    industry={input.industry}
                    team={input.team}
                    onSeats={setRoleSeats}
                    onAdjust={adjustSeats}
                    onLevel={setRoleLevel}
                    onAddRole={(roleId) => addRole(roleId)}
                    onClear={clearTeam}
                    onBack={() => setStep(2)}
                    onShowPlan={handleShowPlan}
                  />
                ) : null}
              </div>
            </div>

            <div className="cnstr-workspace__aside">
              <SummaryCard
                plan={plan}
                onOpenBrief={() => openBrief(true)}
                onShare={share}
                onLead={() => scrollTo("lead")}
                copyState={copyState}
              />
            </div>
          </div>
        </div>
      </section>

      <PlanSection
        plan={plan}
        onOpenBrief={() => openBrief(true)}
        onLead={() => scrollTo("lead")}
        onAddRole={handleAddRole}
        onAddAllGaps={handleAddAllGaps}
      />

      <section className="section section--soft cnstr-lead" id="lead" aria-labelledby="lead-title">
        <div className="container">
          <div className="cnstr-lead__grid">
            <div className="cnstr-lead__aside">
              <p className="eyebrow">
                <span className="eyebrow__num">03</span> Заявка
              </p>
              <h2 id="lead-title">Получите точную смету и программу</h2>
              <p className="lead">
                Отправьте конфигурацию в Академию: эксперт проверит состав групп, предложит формат
                под ваш график и подготовит коммерческое предложение с договором.
              </p>
              <ul className="cnstr-lead__benefits">
                <li>
                  <Icon name="clock" /> Ответ в течение рабочего дня
                </li>
                <li>
                  <Icon name="doc" /> Программа, смета и проект договора
                </li>
                <li>
                  <Icon name="shield" /> Данные — по 152-ФЗ, без рассылок
                </li>
              </ul>
              <div className="cnstr-lead__contact">
                <p className="label-mono">Или напрямую</p>
                <a href="mailto:academy@infotecs.ru">academy@infotecs.ru</a>
                <a href="tel:+74957376192">+7 (495) 737-6192</a>
              </div>
              <div className="cnstr-lead__id">
                <span>ID конфигурации</span>
                <strong>{briefId}</strong>
              </div>
            </div>

            <LeadForm
              plan={plan}
              planId={briefId}
              onOpenBrief={() => openBrief(true)}
              onSubmitted={setCompany}
            />
          </div>
        </div>
      </section>

      <Section label="constructor-faq">
        <SectionHead
          num="04"
          eyebrow="Вопросы"
          title="Как работает конструктор"
          titleId="constructor-faq"
          lead="Коротко о методике расчёта, точности сметы и форматах оплаты."
        />
        <div className="accordion cnstr-faq">
          {faq.map((item) => (
            <details className="accordion__item" key={item.id || item.question}>
              <summary className="accordion__summary">{item.question}</summary>
              <div className="accordion__body">
                <p>{item.answer}</p>
              </div>
            </details>
          ))}
        </div>
      </Section>

      <PageBlocks content={content} page="constructor" />

      <Section tight>
        <CtaPanel
          title="Нужен план под конкретную проверку?"
          text="Пришлите вводные — отрасль, регуляторы и состав команды. Соберём программу и поможем защитить бюджет перед руководством."
          actions={
            <>
              <a className="btn btn--accent btn--lg" href="mailto:academy@infotecs.ru">
                Написать в Академию
              </a>
              <a
                className="btn btn--ghost-light btn--lg"
                href="https://academy.infotecs.ru/contacts"
                target="_blank"
                rel="noopener"
              >
                Контакты
              </a>
            </>
          }
        />
      </Section>

      {brief.open ? (
        <BriefOverlay
          plan={plan}
          planId={briefId}
          company={company}
          autoPrint={brief.autoPrint}
          onClose={closeBrief}
        />
      ) : null}
    </>
  );
}
