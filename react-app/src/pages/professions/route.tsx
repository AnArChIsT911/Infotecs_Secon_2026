/**
 * Ленивая загрузка страницы «Навигатор ролей».
 *
 * Тяжёлый домен (каталог, оценка, радар) не должен попадать в основной бандл:
 * страница подгружается отдельным чанком. Чтобы гидратация статической
 * страницы не мигала запасным состоянием, main.tsx заранее вызывает loadProfessionsPage()
 * для прямого захода на /professions — тогда первый рендер сразу отдаёт страницу.
 */

import { useEffect, useState } from "react";
import type { ComponentType } from "react";

let loadedPage: ComponentType | null = null;
let pending: Promise<ComponentType> | null = null;

export function loadProfessionsPage(): Promise<ComponentType> {
  if (loadedPage) return Promise.resolve(loadedPage);
  if (!pending) {
    pending = import("./ProfessionsPage").then((module) => {
      loadedPage = module.default;
      return loadedPage;
    });
  }
  return pending;
}

export function getLoadedProfessionsPage(): ComponentType | null {
  return loadedPage;
}

function Loading() {
  return (
    <section className="section" aria-busy="true" aria-live="polite">
      <div className="container">
        <p className="eyebrow">Навигатор ролей</p>
        <p>Загружаем радар навыков…</p>
      </div>
    </section>
  );
}

/** Маршрут /professions: страница из чанка, пока грузится — компактное состояние загрузки. */
export function ProfessionsRoute() {
  /* Важно: initializer-функция, иначе useState вызовет компонент как ленивый
     инициализатор и сохранит в состоянии React-элемент вместо компонента. */
  const [Page, setPage] = useState<ComponentType | null>(() => loadedPage);

  useEffect(() => {
    if (Page) return undefined;
    let cancelled = false;
    loadProfessionsPage()
      .then((component) => {
        if (!cancelled) setPage(() => component);
      })
      .catch(() => {
        /* сеть подвела — останется состояние загрузки, повторный переход попробует снова */
      });
    return () => {
      cancelled = true;
    };
  }, [Page]);

  return Page ? <Page /> : <Loading />;
}
