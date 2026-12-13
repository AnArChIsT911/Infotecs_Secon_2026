import { useMemo, useState } from "react";
import { useContent, visibleItems } from "@/entities/content/model/content";
import { useLocale, useT } from "@/shared/i18n";
import { Icon } from "@/shared/ui/icons";
import { NewsCard, PageBlocks, PageHero, Section, plural } from "@/shared/ui/index";

export default function NewsPage() {
  const t = useT();
  const locale = useLocale();
  const { content } = useContent();
  const [filter, setFilter] = useState("all");

  const news = useMemo(() => visibleItems(content.news), [content.news]);

  const categories = useMemo(() => {
    const used = new Set(news.map((item) => item.category).filter(Boolean));
    const configured = (content.newsCategories || []).filter((category) => used.has(category.id));
    if (configured.length) return configured;
    return Array.from(used).map((id) => ({ id, label: id }));
  }, [content.newsCategories, news]);

  const activeFilter = filter === "all" || categories.some((category) => category.id === filter) ? filter : "all";
  const shown = activeFilter === "all" ? news : news.filter((item) => item.category === activeFilter);
  const newsCount =
    locale === "ru"
      ? `${shown.length} ${plural(shown.length, "новость", "новости", "новостей")}`
      : `${shown.length} ${shown.length === 1 ? "news item" : "news items"}`;
  const status =
    shown.length === 0
      ? t("Новостей в этой категории нет")
      : locale === "ru"
        ? `Показано новостей: ${shown.length}`
        : `Showing ${shown.length} ${shown.length === 1 ? "news item" : "news items"}`;

  return (
    <>
      <PageHero
        variant="news"
        breadcrumb={t("Новости")}
        num="04"
        eyebrow={t("Новости")}
        title={t("Что происходит в Академии")}
        lead={t(
          "Конференции и чемпионаты, партнёрства с вузами и научные проекты — всё, что важно знать участникам программы.",
        )}
        solo
        artIcon="book"
        features={[
          { icon: "calendar", label: t("Анонсы мероприятий") },
          { icon: "people", label: t("Партнёрства с вузами") },
          { icon: "book", label: t("Научные проекты") },
          { icon: "chart", label: t("Результаты Академии") },
        ]}
      />

      <Section label="news-list" className="page-news">
        <div className="section-head">
          <p className="eyebrow">
            <span className="eyebrow__num">01</span> {t("Лента")}
          </p>
          <h2 id="news-list">{t("Все новости")}</h2>
          <p className="section-head__lead">
            {t(
              "Анонсы мероприятий, партнёрства с вузами и научные проекты — выбирайте тему или смотрите всю ленту целиком.",
            )}
          </p>
        </div>

        <div className="news-toolbar">
          <div className="filter-bar" role="group" aria-label={t("Фильтр новостей по теме")}>
            <button
              className="filter-bar__btn"
              type="button"
              aria-pressed={activeFilter === "all"}
              onClick={() => setFilter("all")}
            >
              {t("Все")}
            </button>
            {categories.map((category) => (
              <button
                key={category.id}
                className="filter-bar__btn"
                type="button"
                aria-pressed={activeFilter === category.id}
                onClick={() => setFilter(category.id)}
              >
                {t(category.label)}
              </button>
            ))}
          </div>
          <p className="news-count">{newsCount}</p>
        </div>

        <p className="visually-hidden" role="status" aria-live="polite">
          {status}
        </p>

        <div className="news-grid">
          {shown.map((item, index) => (
            <NewsCard key={item.id} item={item} index={index} content={content} />
          ))}
        </div>

        {shown.length === 0 ? (
          <div className="news-empty">
            <span className="news-empty__icon" aria-hidden="true">
              <Icon name="search" />
            </span>
            <p className="news-empty__title">{t("Новостей в этой категории пока нет")}</p>
            <p className="news-empty__text">
              {t("Выберите другую тему — или вернитесь ко всей ленте новостей Академии.")}
            </p>
            <button className="btn btn--outline btn--sm" type="button" onClick={() => setFilter("all")}>
              {t("Показать все новости")}
            </button>
          </div>
        ) : null}
      </Section>

      <PageBlocks content={content} page="news.html" />
    </>
  );
}
