import { Link } from "react-router-dom";
import { useContent, groupItems } from "@/entities/content/model/content";
import { useT } from "@/shared/i18n";
import { Icon } from "@/shared/ui/icons";
import { IconCard, PageBlocks, PageHero, Section, SectionHead } from "@/shared/ui/index";

export default function AboutPage() {
  const t = useT();
  const { content } = useContent();
  const what = groupItems(content, "aboutWhat");
  const audience = groupItems(content, "aboutAudience");

  return (
    <>
      <PageHero
        variant="about"
        breadcrumb={t("Об академии")}
        num="05"
        eyebrow={t("Об академии")}
        title={t("Центр экспертизы")}
        lead={t("«ИнфоТеКС Академия» — это программа развития компетенций сотрудников компании и сообщества информационной безопасности, основанная в 2011 году.")}
        actions={
          <>
            <Link className="btn btn--accent btn--lg" to="/auth/register">
              {t("Стать стажёром")}
            </Link>
            <Link className="btn btn--ghost-light btn--lg" to="/grants">
              {t("Подать заявку на грант")}
            </Link>
          </>
        }
        aside={
          <>
            <div className="stat">
              <span className="stat__value">2011</span>
              <span className="stat__label">{t("год основания программы")}</span>
            </div>
            <div className="stat">
              <span className="stat__value">5</span>
              <span className="stat__label">{t("городов присутствия")}</span>
            </div>
            <div className="stat">
              <span className="stat__value">3</span>
              <span className="stat__label">{t("формата участия")}</span>
            </div>
          </>
        }
        features={[
          { icon: "graduation", label: t("Образование и практика") },
          { icon: "briefcase", label: t("Поддержка разработок") },
          { icon: "rocket", label: t("Развитие карьеры") },
          { icon: "people", label: t("Сообщество ИБ") },
        ]}
      />

      <Section label="about-mission">
        <div className="split">
          <div className="stack reveal">
            <p className="eyebrow">
              <span className="eyebrow__num">01</span> {t("Миссия")}
            </p>
            <h2 id="about-mission">{t("Помогаем получать и применять знания")}</h2>
            <p>
              {t("Главная задача Академии — помогать разработчикам и научным коллективам получать и эффективно использовать знания и навыки, необходимые для успешной работы в сфере информационной безопасности.")}
            </p>
            <p>
              {t("В рамках программы обучения Академия организует площадки для обмена опытом, взаимодействует с вузами страны, проводит стажировки для студентов и оказывает грантовую и экспертную поддержку разработок.")}
            </p>
          </div>
          <div className="about-pillars reveal">
            <div className="about-pillar">
              <span className="card__icon">
                <Icon name="graduation" />
              </span>
              <div>
                <h3 className="about-pillar__title">{t("Образование и практика")}</h3>
                <p className="about-pillar__text">
                  {t("Академия соединяет академическую науку и задачи реальной разработки: студенты получают опыт коммерческих проектов, а исследователи — кураторов из индустрии.")}
                </p>
              </div>
            </div>
            <div className="about-pillar">
              <span className="card__icon">
                <Icon name="briefcase" />
              </span>
              <div>
                <h3 className="about-pillar__title">{t("Поддержка разработок")}</h3>
                <p className="about-pillar__text">
                  {t("Прикладные и фундаментальные исследования, патенты и опытные образцы — от идеи на бумаге до решения, которое можно внедрять.")}
                </p>
              </div>
            </div>
          </div>
        </div>
      </Section>

      <Section soft label="about-what">
        <SectionHead
          num="02"
          eyebrow={t("Чем занимается Академия")}
          title={t("Четыре направления работы")}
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
              <span className="eyebrow__num">03</span> {t("Кому мы помогаем")}
            </p>
            <h2 id="about-audience">{t("Сообщество информационной безопасности")}</h2>
            <p className="lead">
              {t("Мы ждём тех, кто хочет повышать квалификацию, делиться опытом и развивать технологии защиты информации — от первого курса до научной школы.")}
            </p>
            <p>
              <Link className="btn btn--brand" to="/contacts">
                {t("Задать вопрос Академии")}
              </Link>
            </p>
          </div>
          <div className="grid grid--2">
            {audience.map((item, index) => (
              <IconCard key={item.id} item={item} index={index} cardClass="card card--hover" />
            ))}
          </div>
        </div>
      </Section>

      <PageBlocks content={content} page="about.html" />

      <Section tight>
        <div className="cta-panel reveal">
          <div>
            <h2 className="cta-panel__title">{t("Хотите стать частью сообщества?")}</h2>
            <p className="cta-panel__text">
              {t("Выберите формат участия: заполните заявку на стажировку или подайте проект на грант.")}
            </p>
          </div>
          <div className="cta-panel__actions">
            <Link className="btn btn--accent btn--lg" to="/auth/register">
              {t("Стажировочная площадка")}
            </Link>
            <Link className="btn btn--ghost-light btn--lg" to="/grants">
              {t("Грантовая программа")}
            </Link>
          </div>
        </div>
      </Section>
    </>
  );
}
