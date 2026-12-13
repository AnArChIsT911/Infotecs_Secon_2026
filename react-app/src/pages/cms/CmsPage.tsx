import { useParams } from "react-router-dom";
import { getPage, useContent } from "@/entities/content/model/content";
import { PageBlocks, PageHero } from "@/shared/ui/index";
import NotFoundPage from "@/pages/not-found/NotFoundPage";

/**
 * Универсальная страница, созданная в админке (CMS v2).
 *
 * Заголовок, лид и блоки приходят из content.pages: адрес страницы — её slug,
 * поэтому достаточно одного маршрута ":slug". Встроенные страницы сайта
 * (главная, гранты и т.д.) рендерятся собственными компонентами, здесь они
 * не обрабатываются — для них ссылка ведёт на статический маршрут выше.
 *
 * Метаданные (title/description/canonical/noindex) выставляет usePageMeta,
 * он же ищет страницу в контенте по текущему адресу.
 */
export default function CmsPage() {
  const { slug } = useParams();
  const { content } = useContent();
  const page = getPage(content, slug);

  if (!page || page.builtIn || page.visible === false) return <NotFoundPage />;

  return (
    <div className="cms-page">
      <PageHero
        variant="doc"
        artIcon="doc"
        breadcrumb={page.title}
        eyebrow="Материалы"
        title={page.title}
        lead={page.description}
      />
      <PageBlocks content={content} page={page.id} />
    </div>
  );
}
