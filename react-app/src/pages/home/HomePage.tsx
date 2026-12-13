import { Link } from "react-router-dom";
import {
  useContent,
  groupItems,
  featureEnabled,
  moduleContent,
  visibleItems,
} from "@/entities/content/model/content";
import { Icon } from "@/shared/ui/icons";
import { SmartLink } from "@/shared/lib/links";
import { Advantages, HeroVisual } from "@/widgets/hero/ReferenceVisuals";
import { SkillsRadar } from "@/widgets/skills-radar/SkillsRadar";
import { DEMO_PROFILE, DEMO_ROLE_ID, ROLE_BY_ID, ROLES } from "@/entities/career/model/career";
import { CyberSandboxSection } from "@/modules/cyber-sandbox";
import { useT } from "@/shared/i18n";
import {
  CtaPanel,
  DirectionCard,
  Eyebrow,
  FormatCard,
  NewsCard,
  PageBlocks,
  Section,
  SectionHead,
  Stat,
} from "@/shared/ui/index";

const ADVANTAGES = [
  { icon: "graduation", title: "Актуальные программы", text: "Стажировки, гранты и акселератор" },
  { icon: "people", title: "Эксперты отрасли", text: "Наставники и кураторы из ИнфоТеКС" },
  { icon: "calendar", title: "Гибкий формат", text: "Онлайн-вебинары и работа с менторами" },
  { icon: "briefcase", title: "Практические навыки", text: "Реальные проекты и кейсы в портфолио" },
];

/** Тексты промо-блока конструктора, если в контенте их ещё нет. */
const CONSTRUCTOR_FALLBACK = {
  eyebrow: "Конструктор обучения",
  title: "Соберите программу под штат и регуляторов",
  lead: "Отрасль, требования 152-ФЗ и 187-ФЗ, приказы ФСТЭК и ФСБ, роли и численность — и через две минуты готовы дорожная карта на год, смета и PDF-бриф для защиты бюджета.",
  chips: ["152-ФЗ", "187-ФЗ", "ФСТЭК №17/21/235", "ФСБ №378/66"],
  ctaLabel: "Собрать план за 2 минуты",
  ctaHref: "/constructor",
  ctaSecondLabel: "Дорожная карта и смета",
  ctaSecondHref: "/constructor#plan",
};

export default function HomePage() {
  const { content } = useContent();
  const t = useT();
  const formats = groupItems(content, "formats");
  const directions = groupItems(content, "directions");
  const stats = groupItems(content, "stats");
  const sandboxCourses = groupItems(content, "sandboxCourses");
  const news = visibleItems(content.news).slice(0, 3);

  /* Флаги функций: контент из админки главнее фиксированного конфига. */
  const sandboxEnabled = featureEnabled(content, "cyberSandbox");
  const constructorEnabled = featureEnabled(content, "constructor");
  const careerEnabled = featureEnabled(content, "careerRadar");

  /* Нумерация секций не должна «прыгать» при выключенных функциях. */
  let sectionNumber = 4;
  const careerNum = careerEnabled ? String((sectionNumber += 1)).padStart(2, "0") : null;
  const sandboxNum = sandboxEnabled ? String((sectionNumber += 1)).padStart(2, "0") : null;
  const constructorNum = constructorEnabled ? String((sectionNumber += 1)).padStart(2, "0") : null;
  const newsNum = String((sectionNumber += 1)).padStart(2, "0");

  const constructorModule = moduleContent(content, "constructor");
  const constructor = {
    eyebrow: constructorModule.eyebrow || CONSTRUCTOR_FALLBACK.eyebrow,
    title: constructorModule.title || CONSTRUCTOR_FALLBACK.title,
    lead: constructorModule.lead || CONSTRUCTOR_FALLBACK.lead,
    chips:
      Array.isArray(constructorModule.chips) && constructorModule.chips.length
        ? constructorModule.chips
        : CONSTRUCTOR_FALLBACK.chips,
    ctaLabel: constructorModule.ctaLabel || CONSTRUCTOR_FALLBACK.ctaLabel,
    ctaHref: constructorModule.ctaHref || CONSTRUCTOR_FALLBACK.ctaHref,
    ctaSecondLabel: constructorModule.ctaSecondLabel || CONSTRUCTOR_FALLBACK.ctaSecondLabel,
    ctaSecondHref: constructorModule.ctaSecondHref || CONSTRUCTOR_FALLBACK.ctaSecondHref,
  };

  return (
    <>
      <section className="hero" aria-labelledby="hero-title">
        <div className="hero__decor" aria-hidden="true">
          <span />
          <span />
          <span />
          <span />
          <span />
        </div>
        <div className="container hero__inner">
          <div className="hero__content">
            <Eyebrow num="01">{t("Образование. Развитие. Карьера.")}</Eyebrow>
            <h1 className="hero__title" id="hero-title">
              {t("Академия")} <em>{t("ИнфоТеКС")}</em>
            </h1>
            <p className="hero__lead">
              {t(
                "Наука, практика и карьера в информационной безопасности. Оплачиваемые стажировки в АО «ИнфоТеКС», гранты до 1 000 000 ₽ на прикладные и фундаментальные работы, акселератор для команд вузов."
              )}
            </p>
            <div className="hero__actions">
              <Link className="btn btn--light btn--lg" to="/grants">
                {t("Начать обучение")} <Icon name="arrow" />
              </Link>
              <Link className="btn btn--ghost-light btn--lg" to="/accelerator">
                {t("Как устроен акселератор")}
              </Link>
            </div>
            {careerEnabled ? (
              <Link className="link-arrow link-arrow--light hero__career-link" to="/professions">
                {t("Не знаете, с чего начать? Пройдите радар навыков")} <Icon name="arrow" />
              </Link>
            ) : null}
            <dl className="hero__meta">
              <div>
                <dt>2011</dt>
                <dd>{t("год основания программы")}</dd>
              </div>
              <div>
                <dt>5</dt>
                <dd>{t("городов присутствия")}</dd>
              </div>
              <div>
                <dt>49</dt>
                <dd>{t("реализованных проектов")}</dd>
              </div>
            </dl>
          </div>

          <HeroVisual />
        </div>
      </section>

      <Advantages items={ADVANTAGES} />

      <Section label="formats-title">
        <SectionHead
          num="02"
          eyebrow={t("Форматы участия")}
          title={t("Три способа войти в Академию")}
          titleId="formats-title"
          lead={t(
            "Начать можно со стажировки, прийти со своей исследовательской идеей на грант или собрать команду вуза и пройти путь акселератора до финансирования."
          )}
          action={
            <Link className="btn btn--outline" to="/grants">
              {t("Все программы и условия")}
            </Link>
          }
        />
        <div className="grid grid--3">
          {formats.map((item, index) => (
            <FormatCard key={item.id} item={item} index={index} />
          ))}
        </div>
      </Section>

      <Section soft label="directions-title">
        <SectionHead
          num="03"
          eyebrow={t("Направления исследований")}
          title={t("Где Академия ждёт вашу идею")}
          titleId="directions-title"
          lead={t(
            "Тема работы должна попадать в одно из направлений программы — так заявку оценивают профильные эксперты компании."
          )}
        />
        <div className="directions">
          {directions.map((item, index) => (
            <DirectionCard key={item.id} item={item} index={index} />
          ))}
        </div>
        <div className="section__foot">
          <Link className="btn btn--outline" to="/grants">
            {t("Подробнее о направлениях и правилах")} <Icon name="arrow" />
          </Link>
        </div>
      </Section>

      <Section soft statsSplit label="stats-title">
        <SectionHead
          num="04"
          eyebrow={t("Академия в цифрах")}
          title={t("Поддерживаем исследования с 2011 года")}
          titleId="stats-title"
          lead={t(
            "Программа развивает человеческий капитал и научные разработки в области информационной безопасности вместе с ведущими вузами страны."
          )}
        />
        <div className="stats">
          {stats.map((item, index) => (
            <Stat key={item.id} item={item} index={index} />
          ))}
        </div>
      </Section>

      {/* Навигатор ролей: тёмный тизер с радаром навыков. */}
      {careerEnabled ? (
        <Section dark label="career-title" className="section--career-teaser">
          <div className="career-teaser">
            <div className="career-teaser__copy">
              <Eyebrow num={careerNum}>{t("Навигатор ролей")}</Eyebrow>
              <h2 id="career-title">{t("Не знаете, какая роль в ИБ ваша?")}</h2>
              <p>
                {t(
                  "Инженер ViPNet, аналитик SOC, пентестер, специалист по защите КИИ или криптограф — пять разных профессий и пять разных профилей навыков. Пройдите чек-ап и увидьте свой радар: сильные стороны, пробелы и маршрут до первой стажировки."
                )}
              </p>
              <ul className="career-teaser__roles" aria-label={t("Роли в навигаторе")}>
                {ROLES.map((role) => (
                  <li key={role.id}>
                    <Icon name={role.icon} /> {t(role.chipLabel)}
                  </li>
                ))}
              </ul>
              <div className="career-teaser__actions">
                <Link className="btn btn--accent btn--lg" to="/professions">
                  {t("Пройти радар навыков")} <Icon name="arrow" />
                </Link>
                <Link className="btn btn--ghost-light btn--lg" to="/professions#roles">
                  {t("Смотреть карту ролей")}
                </Link>
              </div>
              <p className="career-teaser__note">
                {t("2 минуты · без регистрации · результат остаётся в браузере")}
              </p>
            </div>

            <div className="career-teaser__visual" aria-hidden="true">
              <div className="career-teaser__radar">
                <div className="career-teaser__radar-head">
                  <span>{t("Аналитик SOC")}</span>
                  <span className="career-pill career-pill--teal">{t("радар")}</span>
                </div>
                <SkillsRadar
                  user={DEMO_PROFILE}
                  target={ROLE_BY_ID[DEMO_ROLE_ID].target}
                  theme="dark"
                  compact
                  showLegend={false}
                  title={t("Радар навыков аналитика SOC")}
                />
                <div className="career-teaser__radar-foot">
                  <span>
                    <i className="radar__key radar__key--user" /> {t("профиль")}
                  </span>
                  <span>
                    <i className="radar__key radar__key--target" /> {t("цель роли")}
                  </span>
                </div>
              </div>
            </div>
          </div>
        </Section>
      ) : null}

      {/* Киллер-фича: песочница. Флаг из контента проверяется до рендера секции. */}
      {sandboxEnabled ? (
        <CyberSandboxSection
          num={sandboxNum}
          enabled={sandboxEnabled}
          courses={sandboxCourses}
        />
      ) : null}

      {/* Конструктор обучения: промо-блок и точка входа на главной. */}
      {constructorEnabled ? (
        <section className="section cnstr-promo" aria-labelledby="constructor-promo-title">
          <div className="container cnstr-promo__inner">
            <div className="cnstr-promo__copy">
              <Eyebrow num={constructorNum}>{t(constructor.eyebrow)}</Eyebrow>
              <h2 id="constructor-promo-title">{t(constructor.title)}</h2>
              <p>{t(constructor.lead)}</p>
              <div className="cnstr-promo__chips">
                {constructor.chips.map((chip) => (
                  <span className="chip" key={chip}>
                    {t(chip)}
                  </span>
                ))}
              </div>
              <div className="cnstr-promo__actions">
                <SmartLink className="btn btn--accent btn--lg" href={constructor.ctaHref}>
                  {t(constructor.ctaLabel)} <Icon name="arrow" />
                </SmartLink>
                <SmartLink className="btn btn--ghost-light btn--lg" href={constructor.ctaSecondHref}>
                  {t(constructor.ctaSecondLabel)}
                </SmartLink>
              </div>
            </div>
            <div className="cnstr-promo__visual" aria-hidden="true">
              <div className="cnstr-promo__card">
                <div className="cnstr-promo__card-head">
                  <span className="label-mono">{t("Черновик плана")}</span>
                  <span className="cnstr-promo__id">ITX-4C1A9F</span>
                </div>
                <div className="cnstr-promo__rows">
                  {[
                    ["Q1", 72, "28%"],
                    ["Q2", 58, "23%"],
                    ["Q3", 64, "25%"],
                    ["Q4", 61, "24%"],
                  ].map(([quarter, width, share]) => (
                    <div key={quarter}>
                      <span>{quarter}</span>
                      <span className="cnstr-promo__bar">
                        <i style={{ width: `${width}%` }} />
                      </span>
                      <b>{share}</b>
                    </div>
                  ))}
                </div>
                <div className="cnstr-promo__total">
                  <span>{t("Смета на 12 месяцев")}</span>
                  <strong>{t("4 260 000 ₽")}</strong>
                </div>
                <p className="cnstr-promo__meta">{t("11 регуляторов · 7 ролей · PDF-бриф")}</p>
              </div>
            </div>
          </div>
        </section>
      ) : null}

      <Section newsSplit label="news-title">
        <SectionHead
          num={newsNum}
          eyebrow={t("Новости")}
          title={t("Что происходит в Академии")}
          titleId="news-title"
          lead={t("Конференции, чемпионаты и партнёрства с вузами — коротко о главном.")}
          action={
            <Link className="btn btn--outline" to="/news">
              {t("Все новости")} <Icon name="arrow" />
            </Link>
          }
        />
        <div className="news-grid">
          {news.map((item, index) => (
            <NewsCard key={item.id} item={item} index={index} content={content} />
          ))}
        </div>
      </Section>

      <PageBlocks content={content} page="index.html" />

      <Section tight>
        <CtaPanel
          id="cta-title"
          title={t("Как стать участником программы?")}
          text={
            <>
              <p className="cta-panel__text">
                {t(
                  "Заполните заявку на сайте, выбрав формат участия. Если сомневаетесь, с чего начать, — напишите нам, подскажем подходящий трек."
                )}
              </p>
              <p className="cta-panel__text">
                <a className="link-arrow link-arrow--light" href="mailto:academy@infotecs.ru">
                  academy@infotecs.ru <Icon name="arrow" />
                </a>
              </p>
            </>
          }
          actions={
            <>
              <Link className="btn btn--accent btn--lg" to="/auth/register">
                {t("Стажировочная площадка")}
              </Link>
              <Link className="btn btn--ghost-light btn--lg" to="/grants">
                {t("Грантовая программа")}
              </Link>
            </>
          }
        />
      </Section>
    </>
  );
}
