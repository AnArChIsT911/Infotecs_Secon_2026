import { Link } from "react-router-dom";
import { useContent, groupItems } from "@/entities/content/model/content";
import { Icon } from "@/shared/ui/icons";
import { FaqItem, IconCard, NumCard, PageHero, Section, SectionHead, Step } from "@/shared/ui/index";

export default function AcceleratorPage() {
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
        breadcrumb="Акселератор"
        num="03"
        eyebrow="Акселератор"
        title="Акселератор заявок на конкурс грантов"
        lead="Комплекс мероприятий для проектных команд вузов: знакомство с современными технологиями ИБ, работа с менторами компании и подготовка заявки на конкурс грантов."
        actions={
          <>
            <a className="btn btn--accent btn--lg" href="mailto:grants@infotecs.ru">
              Узнать подробнее
            </a>
            <Link className="btn btn--ghost-light btn--lg" to="/grants">
              Программа грантов
            </Link>
          </>
        }
        aside={
          <>
            <div className="stat">
              <span className="stat__value">3 месяца</span>
              <span className="stat__label">длительность программы</span>
            </div>
            <div className="stat">
              <span className="stat__value">до 4</span>
              <span className="stat__label">человек в проектной команде</span>
            </div>
            <span className="chip chip--accent">
              <Icon name="clock" /> Приём заявок закрыт
            </span>
          </>
        }
        features={[
          { icon: "clock", label: "Интенсив на 3 месяца" },
          { icon: "people", label: "Команды до 4 человек" },
          { icon: "rocket", label: "Конкурс заявок" },
          { icon: "target", label: "Направления Академии" },
        ]}
      />

      <Section label="accel-conditions">
        <SectionHead
          num="01"
          eyebrow="Условия для участников"
          title="Кто может участвовать"
          titleId="accel-conditions"
          lead="Акселератор рассчитан именно на вузовские команды — это отличает его от индивидуальной грантовой программы."
        />
        <div className="grid grid--3">
          {conditions.map((item, index) => (
            <IconCard key={item.id} item={item} index={index} cardClass="card" />
          ))}
        </div>
      </Section>

      <Section soft label="accel-gains">
        <SectionHead
          num="02"
          eyebrow="Что тебя ждёт"
          title="Не только конкурс"
          titleId="accel-gains"
          lead="Все участники получают сертификаты, доступ к библиотеке вебинаров и опыт работы с индустриальным партнёром."
        />
        <div className="grid grid--4">
          {gains.map((item, index) => (
            <IconCard key={item.id} item={item} index={index} cardClass="card card--dark" />
          ))}
        </div>
      </Section>

      <Section label="accel-stages">
        <SectionHead num="03" eyebrow="Этапы" title="Как устроен акселератор" titleId="accel-stages" />
        <div className="steps">
          {steps.map((item, index) => (
            <Step key={item.id} item={item} index={index} />
          ))}
        </div>
      </Section>

      <Section soft label="accel-apply">
        <div className="split">
          <div className="stack reveal">
            <p className="eyebrow">
              <span className="eyebrow__num">04</span> Заявка
            </p>
            <h2 id="accel-apply">Как подать заявку на участие</h2>
            <p className="lead">
              Приём заявок на текущий поток закрыт. Следите за анонсами или напишите нам, чтобы узнать
              о следующем наборе.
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
        <SectionHead num="05" eyebrow="FAQ" title="Частые вопросы" titleId="accel-faq" />
        <div className="accordion">
          {faq.map((item, index) => (
            <FaqItem key={item.id} item={item} index={index} />
          ))}
        </div>
      </Section>

      <div data-cms-custom="" />
    </>
  );
}
