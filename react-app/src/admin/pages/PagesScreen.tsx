// @ts-nocheck
/* Экран «Страницы»: все страницы content.pages (встроенные и созданные в CMS). */

import { useMemo, useState } from "react";
import schema from "@/entities/content/model/schema";
import { countLabel, pagesOf, pageHref, truncate } from "@/admin/shared/lib/utils";
import { useAdmin } from "@/admin/app/context";
import AdminIcon from "@/admin/widgets/AdminIcon";
import { EmptyState } from "@/admin/widgets/List";

export default function PagesScreen() {
  const admin = useAdmin();
  const { content, openPageEditor, togglePage, deletePage } = admin;
  const [filter, setFilter] = useState("");

  const pages = pagesOf(content);
  const normalized = filter.trim().toLowerCase();
  const shown = useMemo(() => {
    if (!normalized) return pages;
    return pages.filter((page) =>
      `${page.title || ""} ${page.path || ""} ${page.id || ""}`.toLowerCase().includes(normalized)
    );
  }, [pages, normalized]);

  const builtInCount = pages.filter((page) => page.builtIn).length;
  const customCount = pages.length - builtInCount;
  const blocksCount = pages.reduce(
    (sum, page) => sum + (Array.isArray(page.blocks) ? page.blocks.length : 0),
    0
  );

  return (
    <div>
      <div className="screen-head">
        <div className="screen-head__text">
          <p className="eyebrow">Структура сайта</p>
          <h2>Страницы сайта</h2>
          <p>
            {countLabel(builtInCount, ["встроенная страница", "встроенные страницы", "встроенных страниц"])}{" "}
            и {countLabel(customCount, ["своя", "своих", "своих"])} в CMS ·{" "}
            {countLabel(blocksCount, ["блок", "блока", "блоков"])}. Блоки встроенных страниц выводятся
            в конце страницы, свои страницы состоят только из блоков.
          </p>
        </div>
        <div className="screen-head__actions">
          <button className="btn btn--brand" type="button" onClick={() => openPageEditor(null)}>
            <AdminIcon name="plus" />
            Создать страницу
          </button>
        </div>
      </div>

      <div className="toolbar">
        <div className="search">
          <AdminIcon name="search" />
          <input
            className="input"
            type="search"
            placeholder="Поиск по названию или адресу…"
            value={filter}
            aria-label="Поиск по страницам"
            onChange={(event) => setFilter(event.target.value)}
          />
        </div>
        <span className="toolbar__count">
          Показано: {shown.length} из {pages.length}
        </span>
      </div>

      {pages.length === 0 ? (
        <EmptyState
          title="Страниц нет"
          text="Создайте первую страницу — она появится на сайте по своему адресу."
          actionLabel="Создать страницу"
          onAction={() => openPageEditor(null)}
        />
      ) : shown.length === 0 ? (
        <EmptyState
          title="Ничего не найдено"
          text="Попробуйте другой запрос."
          actionLabel="Сбросить поиск"
          actionIcon="refresh"
          onAction={() => setFilter("")}
        />
      ) : (
        <div className="list">
          {shown.map((page) => {
            const hidden = page.visible === false;
            const blockCount = Array.isArray(page.blocks) ? page.blocks.length : 0;
            const collectionBlocks = (page.blocks || []).filter(
              (block) => block.type === "collection"
            ).length;
            const newsBlocks = (page.blocks || []).filter((block) => block.type === "news").length;
            return (
              <div className={`row${hidden ? " is-hidden-item" : ""}`} key={page.id}>
                <div className="row__thumb">
                  <AdminIcon name={page.builtIn ? "layout" : "star"} />
                </div>
                <div className="row__main">
                  <div className="row__title">
                    <span className="row__title-text">{page.title || page.path || page.id}</span>
                    {page.builtIn ? (
                      <span className="badge badge--brand">встроенная</span>
                    ) : (
                      <span className="badge">своя</span>
                    )}
                    {hidden ? <span className="badge badge--muted">скрыта</span> : null}
                    {page.noindex ? <span className="badge badge--muted">noindex</span> : null}
                  </div>
                  <div className="row__meta">
                    <code className="row-path">{page.path || "/"}</code>
                    <span aria-hidden="true">·</span>
                    {countLabel(blockCount, ["блок", "блока", "блоков"])}
                    {collectionBlocks ? (
                      <>
                        <span aria-hidden="true">·</span>
                        {collectionBlocks} с коллекциями
                      </>
                    ) : null}
                    {newsBlocks ? (
                      <>
                        <span aria-hidden="true">·</span>
                        {newsBlocks} с новостями
                      </>
                    ) : null}
                    {page.description ? (
                      <>
                        <span aria-hidden="true">·</span>
                        {truncate(page.description, 90)}
                      </>
                    ) : null}
                  </div>
                </div>
                <div className="row__actions">
                  <a
                    className="icon-btn"
                    href={pageHref(page)}
                    target="_blank"
                    rel="noopener"
                    aria-label="Открыть на сайте"
                    title="Открыть на сайте"
                  >
                    <AdminIcon name="external" />
                  </a>
                  <button
                    className="icon-btn"
                    type="button"
                    aria-label={hidden ? "Показать страницу" : "Скрыть страницу"}
                    title={hidden ? "Показать страницу" : "Скрыть страницу"}
                    onClick={() => togglePage(page.id)}
                  >
                    <AdminIcon name={hidden ? "eyeOff" : "eye"} />
                  </button>
                  <button
                    className="icon-btn"
                    type="button"
                    aria-label="Редактировать страницу"
                    title="Редактировать"
                    onClick={() => openPageEditor(page.id)}
                  >
                    <AdminIcon name="edit" />
                  </button>
                  {!page.builtIn ? (
                    <button
                      className="icon-btn icon-btn--danger"
                      type="button"
                      aria-label="Удалить страницу"
                      title="Удалить страницу"
                      onClick={() => deletePage(page.id)}
                    >
                      <AdminIcon name="trash" />
                    </button>
                  ) : null}
                </div>
              </div>
            );
          })}
        </div>
      )}

      <p className="panel__note">
        Новые страницы получают собственный адрес вида <code>/slug</code>; встроенные страницы
        ({schema.PAGES.map((entry) => entry.path).join(", ")}) остаются в вёрстке сайта, и их блоки
        выводятся после основного содержимого. Удалять можно только свои страницы.
      </p>
    </div>
  );
}
