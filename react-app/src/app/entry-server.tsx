import { renderToString } from "react-dom/server";
import { StaticRouter } from "react-router-dom/server";
import App from "@/app/App";
import ProfessionsPage from "@/pages/professions/ProfessionsPage";
import { ContentProvider } from "@/entities/content/model/content";
import { PreferencesProvider } from "@/shared/preferences";

/**
 * Рендер маршрута в HTML для статической генерации.
 * Вызывается из scripts/build.mjs после клиентской и SSR-сборки.
 * Страницу навигатора передаём статически: renderToString не умеет Suspense.
 */
export function render(url, initialContent, basename) {
  const html = renderToString(
    <StaticRouter location={url} basename={basename || undefined}>
      <PreferencesProvider>
        <ContentProvider initialContent={initialContent}>
          <App professionsPage={ProfessionsPage} />
        </ContentProvider>
      </PreferencesProvider>
    </StaticRouter>
  );

  return { html };
}
