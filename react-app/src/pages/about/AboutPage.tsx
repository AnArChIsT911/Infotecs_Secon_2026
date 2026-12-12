import { Link } from "react-router-dom";
import { useContent, groupItems } from "@/entities/content/model/content";
import { Icon } from "@/shared/ui/icons";
import { IconCard, PageHero, Section, SectionHead } from "@/shared/ui/index";

export default function AboutPage() {
  const { content } = useContent();
  const what = groupItems(content, "aboutWhat");
  const audience = groupItems(content, "aboutAudience");

  return (
    <>
      <PageHero
        variant="about"
        breadcrumb="Об академии"
        num="05"
        eyebrow="Об академии"
        title="Центр экспертизы"
        lead="«ИнфоТеКС Академия» — это программа развития компетенций сотрудников компании и сообщества информационной безопасности, основанная в 2011 году."
        actions={
          <>
            <Link className="btn btn--accent btn--lg" to="/auth/register">
              Стать стажёром
            </Link>
            <Link className="btn btn--ghost-light btn--lg" to="/grants">
              Подать заявку на грант
            </Link>
          </>
        }
        aside={
          <>
            <div className="stat">
              <span className="stat__value">2011</span>
              <span className="stat__label">год основания программы</span>
            </div>
            <div className="stat">
              <span className="stat__value">5</span>
              <span className="stat__label">городов присутствия</span>
            </div>
            <div className="stat">
              <span className="stat__value">3</span>
              <span className="stat__label">формата участия</span>
            </div>
          </>
        }
        features={[
          { icon: "graduation", label: "Образование и практика" },
          { icon: "briefcase", label: "Поддержка разработок" },
          { icon: "rocket", label: "Развитие карьеры" },
          { icon: "people", label: "Сообщество ИБ" },
        ]}
      />

      <Section label="about-mission">
        <div className="split">
          <div className="stack reveal">
            <p className="eyebrow">
              <span className="eyebrow__num">01</span> Миссия
            </p>
            <h2 id="about-mission">Помогаем получать и применять знания</h2>
            <p>
              Главная задача Академии — помогать разработчикам и научным коллективам получать и
              эффективно использовать знания и навыки, необходимые для успешной работы в сфере
              информационной безопасности.
            </p>
            <p>
              В рамках программы обучения Академия организует площадки для обмена опытом,
              взаимодействует с вузами страны, проводит стажировки для студентов и оказывает
              грантовую и экспертную поддержку разработок.
            </p>
          </div>
          <div className="card card--flat reveal">
            <span className="card__icon">
              <Icon name="graduation" />
            </span>
            <h3 className="card__title">Образование и практика</h3>
            <p className="card__text">
              Академия соединяет академическую науку и задачи реальной разработки: студенты получают
              опыт коммерческих проектов, а исследователи — кураторов из индустрии.
            </p>
            <hr />
            <h3 className="card__title">Поддержка разработок</h3>
            <p className="card__text">
              Прикладные и фундаментальные исследования, патенты и прототипы — от идеи на бумаге до
              решения, которое можно внедрять.
            </p>
          </div>
        </div>
      </Section>

      <Section soft label="about-what">
        <SectionHead
          num="02"
          eyebrow="Чем занимается Академия"
          title="Четыре направления работы"
          titleId="about-what"
        />
        <div className="grid grid--4">
          {what.map((item, index) => (
            <IconCard key={item.id} item={item} index={index} cardClass="card card--hover" />
          ))}
        </div>
      </Section>

      <Section label="about-audience">
        <div className="split">
          <div className="stack reveal">
            <p className="eyebrow">
              <span className="eyebrow__num">03</span> Кому мы помогаем
            </p>
            <h2 id="about-audience">Сообщество информационной безопасности</h2>
            <p className="lead">
              Мы ждём тех, кто хочет повышать квалификацию, делиться опытом и развивать технологии
              защиты информации — от первого курса до научной школы.
            </p>
            <p>
              <Link className="btn btn--brand" to="/contacts">
                Задать вопрос Академии
              </Link>
            </p>
          </div>
          <div className="grid grid--2">
            {audience.map((item, index) => (
              <IconCard key={item.id} item={item} index={index} cardClass="card card--flat" />
            ))}
          </div>
        </div>
      </Section>

      <div data-cms-custom="" />

      <Section tight>
        <div className="cta-panel reveal">
          <div>
            <h2 className="cta-panel__title">Хотите стать частью сообщества?</h2>
            <p className="cta-panel__text">
              Выберите формат участия: заполните заявку на стажировку или подайте проект на грант.
            </p>
          </div>
          <div className="cta-panel__actions">
            <Link className="btn btn--accent btn--lg" to="/auth/register">
              Стажировочная площадка
            </Link>
            <Link className="btn btn--ghost-light btn--lg" to="/grants">
              Грантовая программа
            </Link>
          </div>
        </div>
      </Section>
    </>
  );
}
