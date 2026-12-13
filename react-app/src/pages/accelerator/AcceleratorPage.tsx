import { Link } from "react-router-dom";
import { useContent, groupItems } from "@/entities/content/model/content";
import { useT } from "@/shared/i18n";
import { Icon } from "@/shared/ui/icons";
import { FaqItem, IconCard, NumCard, PageBlocks, PageHero, Section, SectionHead, Step } from "@/shared/ui/index";

export default function AcceleratorPage() {
  const t = useT();
  const { content } = useContent();
  const conditions = groupItems(content, "accelConditions");
  const gains = groupItems(content, "accelGains");
  const steps = groupItems(content, "accelSteps");
  const apply = groupItems(content, "accelApply");
  const faq = groupItems(content, "faq");

  return (
    <>
      <PageHero
        variant="accelerator"
        breadcrumb={t("Акселератор")}
        num="03"
        eyebrow={t("Акселератор")}
        title={t("Акселератор заявок на конкурс грантов")}
        lead={t(
          "Комплекс мероприятий для проектных команд вузов: знакомство с современными технологиями ИБ, работа с менторами компании и подготовка заявки на конкурс грантов.",
        )}
        actions={
          <>
            <a className="btn btn--accent btn--lg" href="mailto:grants@infotecs.ru">
              {t("Узнать подробнее")}
            </a>
            <Link className="btn btn--ghost-light btn--lg" to="/grants">
              {t("Программа грантов")}
            </Link>
          </>
        }
        aside={
          <>
            <div className="stat">
              <span className="stat__value">{t("3 месяца")}</span>
              <span className="stat__label">{t("длительность программы")}</span>
            </div>
            <div className="stat">
              <span className="stat__value">{t("до 4")}</span>
              <span className="stat__label">{t("человек в проектной команде")}</span>
            </div>
            <span className="chip chip--accent">
              <Icon name="clock" /> {t("Приём заявок закрыт")}
            </span>
          </>
        }
        features={[
          { icon: "clock", label: t("Интенсив на 3 месяца") },
          { icon: "people", label: t("Команды до 4 человек") },
          { icon: "rocket", label: t("Конкурс заявок") },
          { icon: "target", label: t("Направления Академии") },
        ]}
      />

      <Section label="accel-conditions">
        <SectionHead
          num="01"
          eyebrow={t("Условия для участников")}
          title={t("Кто может участвовать")}
          titleId="accel-conditions"
          lead={t(
            "Акселератор рассчитан именно на вузовские команды — это отличает его от индивидуальной грантовой программы.",
          )}
        />
        <div className="grid grid--3">
          {conditions.map((item, index) => (
            <IconCard key={item.id} item={item} index={index} cardClass="card card--hover" />
          ))}
        </div>
      </Section>

      <Section soft label="accel-gains">
        <SectionHead
          num="02"
          eyebrow={t("Что тебя ждёт")}
          title={t("Не только конкурс")}
          titleId="accel-gains"
          lead={t(
            "Все участники получают сертификаты, доступ к библиотеке вебинаров и опыт работы с индустриальным партнёром.",
          )}
        />
        <div className="grid grid--4">
          {gains.map((item, index) => (
            <IconCard key={item.id} item={item} index={index} cardClass="card card--dark" />
          ))}
        </div>
      </Section>

      <Section label="accel-stages">
        <SectionHead
          num="03"
          eyebrow={t("Этапы")}
          title={t("Как устроен акселератор")}
          titleId="accel-stages"
        />
        <div className="steps steps--5">
          {steps.map((item, index) => (
            <Step key={item.id} item={item} index={index} />
          ))}
        </div>
      </Section>

      <Section soft label="accel-apply">
        <div className="split">
          <div className="stack reveal">
            <p className="eyebrow">
              <span className="eyebrow__num">04</span> {t("Заявка")}
            </p>
            <h2 id="accel-apply">{t("Как подать заявку на участие")}</h2>
            <p className="lead">
              {t(
                "Приём заявок на текущий поток закрыт. Следите за анонсами или напишите нам, чтобы узнать о следующем наборе.",
              )}
            </p>
            <p>
              <a className="btn btn--brand" href="mailto:grants@infotecs.ru">
                grants@infotecs.ru <Icon name="mail" />
              </a>
            </p>
          </div>
          <div className="grid grid--tight">
            {apply.map((item, index) => (
              <NumCard key={item.id} item={item} index={index} />
            ))}
          </div>
        </div>
      </Section>

      <Section label="accel-faq" narrow>
        <SectionHead
          num="05"
          eyebrow={t("FAQ")}
          title={t("Частые вопросы")}
          titleId="accel-faq"
        />
        <div className="accordion">
          {faq.map((item, index) => (
            <FaqItem key={item.id} item={item} index={index} />
          ))}
        </div>
      </Section>

      <PageBlocks content={content} page="accelerator.html" />
    </>
  );
}
