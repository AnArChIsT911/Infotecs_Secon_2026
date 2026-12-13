import { Link } from "react-router-dom";
import { useContent, groupItems } from "@/entities/content/model/content";
import { useT } from "@/shared/i18n";
import { Icon } from "@/shared/ui/icons";
import {
  DirectionCard,
  LinkArrow,
  PageBlocks,
  PageHero,
  Section,
  SectionHead,
  Step,
} from "@/shared/ui/index";

export default function GrantsPage() {
  const t = useT();
  const { content } = useContent();
  const directions = groupItems(content, "directions");
  const steps = groupItems(content, "grantSteps");

  return (
    <>
      <PageHero
        variant="grants"
        breadcrumb={t("Гранты")}
        num="02"
        eyebrow={t("Гранты")}
        title={t("Грантовые программы")}
        lead={t(
          "Поддержка научных исследований и разработок в области информационной безопасности. Грантовая программа «ИнфоТеКС Академии» поддерживает молодых учёных и развивает научно-исследовательскую среду в криптографии, ИТ и ИБ.",
        )}
        actions={
          <>
            <Link className="btn btn--accent btn--lg" to="/auth/register">
              {t("Подать заявку")}
            </Link>
            <a className="btn btn--ghost-light btn--lg" href="#grants-docs">
              {t("Положение о программе")}
            </a>
          </>
        }
        aside={
          <>
            <div className="stat">
              <span className="stat__value">{t("до 1 000 000 ₽")}</span>
              <span className="stat__label">{t("объём финансирования проекта")}</span>
            </div>
            <div className="stat">
              <span className="stat__value">{t("до 6 месяцев")}</span>
              <span className="stat__label">{t("срок выполнения работ")}</span>
            </div>
            <div className="stat">
              <span className="stat__value">{t("до 4 недель")}</span>
              <span className="stat__label">{t("оценка заявки экспертным советом")}</span>
            </div>
          </>
        }
        features={[
          { icon: "target", label: t("Конкурсные гранты") },
          { icon: "graduation", label: t("Поддержка в обучении") },
          { icon: "briefcase", label: t("Возможности для карьеры") },
          { icon: "people", label: t("Профессиональное сообщество") },
        ]}
      />

      <Section label="about-program">
        <div className="split">
          <div className="stack reveal">
            <p className="eyebrow">
              <span className="eyebrow__num">01</span> {t("О программе")}
            </p>
            <h2 id="about-program">{t("Грант на исследование, а не на отчёт")}</h2>
            <p>
              {t(
                "Проекты реализуются на договорной основе сроком до 6 месяцев. На протяжении всей работы с авторами взаимодействуют кураторы из числа экспертов АО «ИнфоТеКС», а максимальный объём финансирования составляет",
              )}{" "}
              <strong>{t("до 1 000 000 рублей")}</strong>{" "}
              {t("и определяется индивидуально по каждой заявке.")}
            </p>
            <p>
              {t(
                "Заявки подаются круглый год через личный кабинет участника. Оценка занимает до 4 недель: чем точнее сформулированы цели и заполнены блоки заявки, тем выше шансы на победу.",
              )}
            </p>
            <div className="chip-panel">
              <p className="chip-panel__label">{t("Кто может участвовать")}</p>
              <div className="chip-row">
                <span className="chip chip--brand">{t("Студенты")}</span>
                <span className="chip chip--brand">{t("Аспиранты")}</span>
                <span className="chip chip--brand">{t("Научные сотрудники")}</span>
                <span className="chip chip--brand">{t("Независимые исследователи")}</span>
                <span className="chip chip--brand">{t("Проектные команды")}</span>
              </div>
            </div>
          </div>
          <div className="grid grid--facts">
            <div className="fact reveal">
              <span className="fact__value">{t("до 6 мес.")}</span>
              <span className="fact__label">{t("срок выполнения работ по договору")}</span>
            </div>
            <div className="fact reveal">
              <span className="fact__value">{t("1 000 000 ₽")}</span>
              <span className="fact__label">{t("максимальный объём финансирования")}</span>
            </div>
            <div className="fact reveal">
              <span className="fact__value">{t("до 3")}</span>
              <span className="fact__label">{t("рекомендуемый состав команды")}</span>
            </div>
            <div className="fact reveal">
              <span className="fact__value">1</span>
              <span className="fact__label">{t("заявка на проект от команды")}</span>
            </div>
          </div>
        </div>
      </Section>

      <Section soft label="grants-directions">
        <SectionHead
          num="02"
          eyebrow={t("Направления")}
          title={t("Направления исследований")}
          titleId="grants-directions"
          lead={t("Перед подачей заявки убедитесь, что тема работы входит в одно из направлений программы.")}
        />
        <div className="directions">
          {directions.map((item, index) => (
            <DirectionCard key={item.id} item={item} index={index} />
          ))}
        </div>
      </Section>

      <Section label="grants-steps">
        <SectionHead
          num="03"
          eyebrow={t("Порядок подачи")}
          title={t("Четыре шага до гранта")}
          titleId="grants-steps"
        />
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
              <span className="eyebrow__num">04</span> {t("Документы")}
            </p>
            <h2 id="grants-docs">{t("Что прочитать перед подачей")}</h2>
            <p className="lead">
              {t(
                "Правила участия, формы и требования к оформлению доступны в личном кабинете участника после регистрации.",
              )}
            </p>
          </div>
          <div className="card docs-card reveal">
            <span className="card__icon">
              <Icon name="doc" />
            </span>
            <h3 className="card__title">{t("Документы участника")}</h3>
            <p className="card__text">
              {t("Создайте аккаунт — формы, правила и требования к оформлению появятся в личном кабинете.")}
            </p>
            <ul className="docs-card__list">
              <li>
                <LinkArrow href="/auth/register" icon="arrow">
                  {t("Зарегистрироваться")}
                </LinkArrow>
              </li>
              <li>
                <LinkArrow href="/contacts" icon="shield">
                  {t("Задать вопрос")}
                </LinkArrow>
              </li>
            </ul>
          </div>
        </div>
      </Section>

      <PageBlocks content={content} page="grants.html" />

      <Section tight>
        <div className="cta-panel reveal">
          <div>
            <h2 className="cta-panel__title">{t("Готовы подать заявку?")}</h2>
            <p className="cta-panel__text">
              {t("Заявки принимаются в любое время года. Вопросы по программе — на grants@infotecs.ru.")}
            </p>
          </div>
          <div className="cta-panel__actions">
            <a className="btn btn--accent btn--lg" href="mailto:grants@infotecs.ru">
              {t("Написать в Академию")}
            </a>
            <Link className="btn btn--ghost-light btn--lg" to="/contacts">
              {t("Контакты")}
            </Link>
          </div>
        </div>
      </Section>
    </>
  );
}
