import { Link } from "react-router-dom";
import { useContent, groupItems, visibleItems } from "@/entities/content/model/content";
import { Icon } from "@/shared/ui/icons";
import { Advantages, HeroDecor, HeroVisual } from "@/widgets/hero/ReferenceVisuals";
import {
  CtaPanel,
  CustomSections,
  DirectionCard,
  Eyebrow,
  FormatCard,
  NewsCard,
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

export default function HomePage() {
  const { content } = useContent();
  const formats = groupItems(content, "formats");
  const directions = groupItems(content, "directions");
  const stats = groupItems(content, "stats");
  const news = visibleItems(content.news).slice(0, 3);

  return (
    <>
      <section className="hero" aria-labelledby="hero-title">
        <HeroDecor />
        <div className="container hero__inner">
          <div className="hero__content">
            <Eyebrow num="01">Образование. Развитие. Карьера.</Eyebrow>
            <h1 className="hero__title" id="hero-title">
              Академия <em>ИнфоТеКС</em>
            </h1>
            <p className="hero__lead">
              Наука, практика и карьера в информационной безопасности. Оплачиваемые стажировки в АО
              «ИнфоТеКС», гранты до 1 000 000 ₽ на прикладные и фундаментальные работы, акселератор
              для команд вузов.
            </p>
            <div className="hero__actions">
              <Link className="btn btn--accent btn--lg" to="/grants">
                Подать заявку на грант <Icon name="arrow" />
              </Link>
              <Link className="btn btn--ghost-light btn--lg" to="/accelerator">
                Как устроен акселератор
              </Link>
            </div>
            <dl className="hero__meta">
              <div>
                <dt>2011</dt>
                <dd>год основания программы</dd>
              </div>
              <div>
                <dt>5</dt>
                <dd>городов присутствия</dd>
              </div>
              <div>
                <dt>49</dt>
                <dd>реализованных проектов</dd>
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
          eyebrow="Форматы участия"
          title="Три способа войти в Академию"
          titleId="formats-title"
          lead="Начать можно со стажировки, прийти со своей исследовательской идеей на грант или собрать команду вуза и пройти путь акселератора до финансирования."
          action={
            <Link className="btn btn--outline" to="/grants">
              Все программы и условия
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
          eyebrow="Направления исследований"
          title="Где Академия ждёт вашу идею"
          titleId="directions-title"
          lead="Тема работы должна попадать в одно из направлений программы — так заявку оценивают профильные эксперты компании."
        />
        <div className="directions">
          {directions.map((item, index) => (
            <DirectionCard key={item.id} item={item} index={index} />
          ))}
        </div>
        <div className="section__foot">
          <Link className="btn btn--outline" to="/grants">
            Подробнее о направлениях и правилах <Icon name="arrow" />
          </Link>
        </div>
      </Section>

      <Section soft statsSplit label="stats-title">
        <SectionHead
          num="04"
          eyebrow="Академия в цифрах"
          title="Поддерживаем исследования с 2011 года"
          titleId="stats-title"
          lead="Программа развивает человеческий капитал и научные разработки в области информационной безопасности вместе с ведущими вузами страны."
        />
        <div className="stats">
          {stats.map((item, index) => (
            <Stat key={item.id} item={item} index={index} />
          ))}
        </div>
      </Section>

      <Section newsSplit label="news-title">
        <SectionHead
          num="05"
          eyebrow="Новости"
          title="Что происходит в Академии"
          titleId="news-title"
          lead="Конференции, чемпионаты и партнёрства с вузами — коротко о главном."
          action={
            <Link className="btn btn--outline" to="/news">
              Все новости <Icon name="arrow" />
            </Link>
          }
        />
        <div className="news-grid">
          {news.map((item, index) => (
            <NewsCard key={item.id} item={item} index={index} content={content} />
          ))}
        </div>
      </Section>

      <CustomSections content={content} page="index.html" />

      <Section tight>
        <CtaPanel
          id="cta-title"
          title="Как стать участником программы?"
          text={
            <>
              <p className="cta-panel__text">
                Заполните заявку на сайте, выбрав формат участия. Если сомневаетесь, с чего начать,
                — напишите нам, подскажем подходящий трек.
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
                Стажировочная площадка
              </Link>
              <Link className="btn btn--ghost-light btn--lg" to="/grants">
                Грантовая программа
              </Link>
            </>
          }
        />
      </Section>
    </>
  );
}
