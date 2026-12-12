import { useMemo, useState } from "react";
import { useContent, visibleItems } from "@/entities/content/model/content";
import { NewsCard, PageHero, Section } from "@/shared/ui/index";

export default function NewsPage() {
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
  const status =
    shown.length === 0 ? "Новостей в этой категории нет" : `Показано новостей: ${shown.length}`;

  return (
    <>
      <PageHero
        variant="news"
        breadcrumb="Новости"
        num="04"
        eyebrow="Новости"
        title="Что происходит в Академии"
        lead="Конференции и чемпионаты, партнёрства с вузами и научные проекты — всё, что важно знать участникам программы."
        solo
        artIcon="book"
        features={[
          { icon: "calendar", label: "Анонсы мероприятий" },
          { icon: "people", label: "Партнёрства с вузами" },
          { icon: "book", label: "Научные проекты" },
          { icon: "chart", label: "Результаты Академии" },
        ]}
      />

      <Section label="news-list">
        <div className="section-head">
          <p className="eyebrow">
            <span className="eyebrow__num">01</span> Лента
          </p>
          <h2 id="news-list">Все новости</h2>
        </div>

        <div className="filter-bar" role="group" aria-label="Фильтр новостей по теме">
          <button
            className="filter-bar__btn"
            type="button"
            aria-pressed={activeFilter === "all"}
            onClick={() => setFilter("all")}
          >
            Все
          </button>
          {categories.map((category) => (
            <button
              key={category.id}
              className="filter-bar__btn"
              type="button"
              aria-pressed={activeFilter === category.id}
              onClick={() => setFilter(category.id)}
            >
              {category.label}
            </button>
          ))}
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
          <div className="news-empty">Новостей в этой категории пока нет — выберите другую тему.</div>
        ) : null}
      </Section>

      <div data-cms-custom="" />
    </>
  );
}
