import { Link } from "react-router-dom";
import { useContent, groupItems } from "@/entities/content/model/content";
import { Icon } from "@/shared/ui/icons";
import { DirectionCard, LinkArrow, PageHero, Section, SectionHead, Step } from "@/shared/ui/index";

export default function GrantsPage() {
  const { content } = useContent();
  const directions = groupItems(content, "directions");
  const steps = groupItems(content, "grantSteps");

  return (
    <>
      <PageHero
        variant="grants"
        breadcrumb="Гранты"
        num="02"
        eyebrow="Гранты"
        title="Грантовые программы"
        lead="Поддержка научных исследований и разработок в области информационной безопасности. Грантовая программа «ИнфоТеКС Академии» поддерживает молодых учёных и развивает научно-исследовательскую среду в криптографии, ИТ и ИБ."
        actions={
          <>
            <Link className="btn btn--accent btn--lg" to="/auth/register">
              Подать заявку
            </Link>
            <a className="btn btn--ghost-light btn--lg" href="#grants-docs">
              Положение о программе
            </a>
          </>
        }
        aside={
          <>
            <div className="stat">
              <span className="stat__value">до 1 000 000 ₽</span>
              <span className="stat__label">объём финансирования проекта</span>
            </div>
            <div className="stat">
              <span className="stat__value">до 6 месяцев</span>
              <span className="stat__label">срок выполнения работ</span>
            </div>
            <div className="stat">
              <span className="stat__value">до 4 недель</span>
              <span className="stat__label">оценка заявки экспертным советом</span>
            </div>
          </>
        }
        features={[
          { icon: "target", label: "Конкурсные гранты" },
          { icon: "graduation", label: "Поддержка в обучении" },
          { icon: "briefcase", label: "Возможности для карьеры" },
          { icon: "people", label: "Профессиональное сообщество" },
        ]}
      />

      <Section label="about-program">
        <div className="split">
          <div className="stack reveal">
            <p className="eyebrow">
              <span className="eyebrow__num">01</span> О программе
            </p>
            <h2 id="about-program">Грант на исследование, а не на отчёт</h2>
            <p>
              Проекты реализуются на договорной основе сроком до 6 месяцев. На протяжении всей работы
              с авторами взаимодействуют кураторы из числа экспертов АО «ИнфоТеКС», а максимальный
              объём финансирования составляет <strong>до 1 000 000 рублей</strong> и определяется
              индивидуально по каждой заявке.
            </p>
            <p>
              Заявки подаются круглый год через личный кабинет участника. Оценка занимает до 4
              недель: чем точнее сформулированы цели и заполнены блоки заявки, тем выше шансы на
              победу.
            </p>
            <div className="stack">
              <p className="label-mono">Кто может участвовать</p>
              <div className="format-card__meta">
                <span className="chip chip--brand">Студенты</span>
                <span className="chip chip--brand">Аспиранты</span>
                <span className="chip chip--brand">Научные сотрудники</span>
                <span className="chip chip--brand">Независимые исследователи</span>
                <span className="chip chip--brand">Проектные команды</span>
              </div>
            </div>
          </div>
          <div className="grid grid--facts">
            <div className="fact reveal">
              <span className="fact__value">до 6 мес.</span>
              <span className="fact__label">срок выполнения работ по договору</span>
            </div>
            <div className="fact reveal">
              <span className="fact__value">1 000 000 ₽</span>
              <span className="fact__label">максимальный объём финансирования</span>
            </div>
            <div className="fact reveal">
              <span className="fact__value">до 3</span>
              <span className="fact__label">рекомендуемый состав команды</span>
            </div>
            <div className="fact reveal">
              <span className="fact__value">1</span>
              <span className="fact__label">заявка на проект от команды</span>
            </div>
          </div>
        </div>
      </Section>

      <Section soft label="grants-directions">
        <SectionHead
          num="02"
          eyebrow="Направления"
          title="Направления исследований"
          titleId="grants-directions"
          lead="Перед подачей заявки убедитесь, что тема работы входит в одно из направлений программы."
        />
        <div className="directions">
          {directions.map((item, index) => (
            <DirectionCard key={item.id} item={item} index={index} />
          ))}
        </div>
      </Section>

      <Section label="grants-steps">
        <SectionHead num="03" eyebrow="Порядок подачи" title="Четыре шага до гранта" titleId="grants-steps" />
        <div className="steps">
          {steps.map((item, index) => (
            <Step key={item.id} item={item} index={index} />
          ))}
        </div>
      </Section>

      <Section soft label="grants-docs">
        <div className="split">
          <div className="stack reveal">
            <p className="eyebrow">
              <span className="eyebrow__num">04</span> Документы
            </p>
            <h2 id="grants-docs">Что прочитать перед подачей</h2>
            <p className="lead">
              Правила участия, формы и требования к оформлению доступны в личном кабинете участника
              после регистрации.
            </p>
          </div>
          <div className="card card--flat reveal">
            <p className="card__text">
              Создайте аккаунт — формы, правила и требования к оформлению появятся в личном кабинете.
            </p>
            <LinkArrow href="/auth/register" icon="doc">
              Зарегистрироваться
            </LinkArrow>
            <LinkArrow href="/contacts" icon="shield">
              Задать вопрос
            </LinkArrow>
          </div>
        </div>
      </Section>

      <div data-cms-custom="" />

      <Section tight>
        <div className="cta-panel reveal">
          <div>
            <h2 className="cta-panel__title">Готовы подать заявку?</h2>
            <p className="cta-panel__text">
              Заявки принимаются в любое время года. Вопросы по программе — на grants@infotecs.ru.
            </p>
          </div>
          <div className="cta-panel__actions">
            <a className="btn btn--accent btn--lg" href="mailto:grants@infotecs.ru">
              Написать в Академию
            </a>
            <Link className="btn btn--ghost-light btn--lg" to="/contacts">
              Контакты
            </Link>
          </div>
        </div>
      </Section>
    </>
  );
}
