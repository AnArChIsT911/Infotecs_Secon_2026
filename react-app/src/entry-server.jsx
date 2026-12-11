import { renderToString } from "react-dom/server";
import { StaticRouter } from "react-router-dom/server";
import App from "./App.jsx";
import { ContentProvider } from "./lib/content.jsx";

/**
 * Рендер маршрута в HTML для статической генерации.
 * Вызывается из scripts/build.mjs после клиентской и SSR-сборки.
 */
export function render(url, initialContent, basename) {
  const html = renderToString(
    <StaticRouter location={url} basename={basename || undefined}>
      <ContentProvider initialContent={initialContent}>
        <App />
      </ContentProvider>
    </StaticRouter>
  );

  return { html };
}
