// @ts-nocheck
import { useState } from "react";
import { ADD_LABELS, GROUP_FALLBACK_TITLES } from "@/admin/shared/lib/screens";
import { itemsOf, groupMeta, pagesLabel, siteHref, templateOf } from "@/admin/shared/lib/utils";
import { useAdmin } from "@/admin/app/context";
import AdminIcon from "@/admin/widgets/AdminIcon";
import {
  EmptyState,
  ListRow,
  VisibilityTabs,
} from "@/admin/widgets/List";
import schema from "@/entities/content/model/schema";

function CategoryRow({ category, used, onRename, onDelete }) {
  const [value, setValue] = useState(category.label);

  function commit() {
    const next = value.trim();
    if (!next) {
      setValue(category.label);
      return;
    }
    if (next !== category.label) onRename(category.id, next);
  }

  return (
    <div className="category-row">
      <div className="category-row__field">
        <input
          className="input input--compact"
          type="text"
          value={value}
          aria-label="Название категории"
          title={used ? "Категория используется новостями" : ""}
          onChange={(event) => setValue(event.target.value)}
          onBlur={commit}
          onKeyDown={(event) => {
            if (event.key === "Enter") {
              event.preventDefault();
              event.currentTarget.blur();
            }
          }}
        />
        <span className="category-row__id">{category.id}</span>
      </div>
      <button
        className="icon-btn icon-btn--danger"
        type="button"
        aria-label="Удалить категорию"
        title={used ? "Используется новостями — при удалении они перейдут в другую категорию" : "Удалить категорию"}
        onClick={() => onDelete(category.id)}
      >
        <AdminIcon name="trash" />
      </button>
    </div>
  );
}

function CategoriesPanel() {
  const admin = useAdmin();
  const { content, addCategory, renameCategory, deleteCategory } = admin;
  const [label, setLabel] = useState("");

  function handleSubmit(event) {
    event.preventDefault();
    const value = label.trim();
    if (!value) return;
    addCategory(value);
    setLabel("");
  }

  return (
    <div className="panel">
      <div className="panel__head">
        <span className="panel__title">Категории новостей</span>
        <span className="badge">{content.newsCategories.length}</span>
      </div>
      <div className="category-list">
        {content.newsCategories.map((category) => {
          const used = content.news.some((item) => item.category === category.id);
          return (
            <CategoryRow
              key={category.id}
              category={category}
              used={used}
              onRename={renameCategory}
              onDelete={deleteCategory}
            />
          );
        })}
      </div>
      <form className="category-add" onSubmit={handleSubmit}>
        <input
          className="input input--compact"
          type="text"
          name="label"
          placeholder="Новая категория"
          maxLength={40}
          value={label}
          onChange={(event) => setLabel(event.target.value)}
        />
        <button className="btn btn--ghost btn--sm" type="submit" disabled={!label.trim()}>
          <AdminIcon name="plus" />
          Добавить
        </button>
      </form>
      <p className="panel__note">
        Категория связывает новости с фильтром на странице новостей. Удалить можно только категорию,
        которая не используется, или перенести её новости в другую.
      </p>
    </div>
  );
}

export default function CollectionScreen({ screenKey, groupIds }) {
  const admin = useAdmin();
  const { content, query, setQuery, tabs, setTab, openItemEditor, duplicateItem, deleteItem, moveItem, toggleItem } =
    admin;
  const [filter, setFilter] = useState("all");

  const storedTab = tabs[screenKey];
  const active = groupIds.indexOf(storedTab) !== -1 ? storedTab : groupIds[0];
  const meta = groupMeta(content, active);
  const templateId = templateOf(content, active);
  const template = schema.TEMPLATES[templateId];
  const allItems = itemsOf(content, active);

  const visibleCount = allItems.filter((item) => item.visible !== false).length;
  const hiddenCount = allItems.length - visibleCount;

  const normalizedQuery = query.trim().toLowerCase();
  let shown = allItems;
  if (normalizedQuery) {
    shown = shown.filter((item) => JSON.stringify(item).toLowerCase().indexOf(normalizedQuery) !== -1);
  }
  if (filter === "visible") shown = shown.filter((item) => item.visible !== false);
  if (filter === "hidden") shown = shown.filter((item) => item.visible === false);

  function changeTab(groupId) {
    setTab(screenKey, groupId);
    setQuery("");
    setFilter("all");
  }

  function handleAction(action, group, id, direction) {
    if (action === "edit") openItemEditor(group, id);
    else if (action === "duplicate") duplicateItem(group, id);
    else if (action === "delete") deleteItem(group, id);
    else if (action === "move") moveItem(group, id, direction);
    else if (action === "toggle") toggleItem(group, id);
  }

  const sitePage = active === "news" ? "news.html" : (meta.pages && meta.pages[0]) || "index.html";
  const addLabel = ADD_LABELS[templateId] || (template ? template.label.toLowerCase() : "запись");
  const fallbackTitle = GROUP_FALLBACK_TITLES[active];
  const groupTitle = meta.title || fallbackTitle || active;
  const title = active === "news" ? "Новости" : groupTitle;

  return (
    <div>
      {groupIds.length > 1 ? (
        <div className="tabs" role="tablist" aria-label="Группы карточек">
          {groupIds.map((groupId) => {
            const group = groupMeta(content, groupId);
            return (
              <button
                key={groupId}
                className="tabs__btn"
                type="button"
                role="tab"
                aria-selected={groupId === active}
                onClick={() => changeTab(groupId)}
              >
                {GROUP_FALLBACK_TITLES[groupId] || group.title || groupId}
              </button>
            );
          })}
        </div>
      ) : null}

      <div className="screen-head">
        <div className="screen-head__text">
          <h2>{title}</h2>
          <p>{meta.description || ""}</p>
        </div>
        <div className="screen-head__actions">
          <a className="btn btn--ghost" href={siteHref(sitePage)} target="_blank" rel="noopener">
            <AdminIcon name="external" />
            Посмотреть на сайте
          </a>
          <button
            className="btn btn--brand"
            type="button"
            onClick={() => openItemEditor(active, null)}
          >
            <AdminIcon name="plus" />
            Добавить {addLabel}
          </button>
        </div>
      </div>

      {active === "news" ? <CategoriesPanel /> : null}

      <div className="toolbar">
        <div className="search">
          <AdminIcon name="search" />
          <input
            className="input"
            type="search"
            placeholder={
              active === "news" ? "Поиск по заголовку, ссылке, источнику…" : "Поиск по записям…"
            }
            value={query}
            aria-label="Поиск по записям"
            onChange={(event) => setQuery(event.target.value)}
          />
        </div>
        <VisibilityTabs
          value={filter}
          onChange={setFilter}
          all={allItems.length}
          visible={visibleCount}
          hidden={hiddenCount}
        />
        <span className="toolbar__count">
          Показано: {shown.length} из {allItems.length}
        </span>
      </div>

      {allItems.length === 0 ? (
        <EmptyState
          title="Пока пусто"
          text="Добавьте первую запись — она появится на сайте после публикации."
          actionLabel={`Добавить ${addLabel}`}
          onAction={() => openItemEditor(active, null)}
        />
      ) : shown.length === 0 ? (
        <EmptyState
          title="Ничего не найдено"
          text="Попробуйте другой запрос или сбросьте фильтр."
          actionLabel="Сбросить фильтр"
          actionIcon="refresh"
          onAction={() => {
            setFilter("all");
            setQuery("");
          }}
        />
      ) : (
        <div className="list">
          {shown.map((item) => {
            const actualIndex = allItems.indexOf(item);
            return (
              <ListRow
                key={item.id || actualIndex}
                group={active}
                item={item}
                index={actualIndex}
                total={allItems.length}
                content={content}
                onAction={handleAction}
              />
            );
          })}
        </div>
      )}

      {active === "news" ? (
        <p className="panel__note">
          На главной показываются первые три новости из списка. Порядок меняется стрелками у каждой
          записи.
        </p>
      ) : null}
      <p className="panel__note">
        Тип записи: {template ? template.label.toLowerCase() : templateId}
        {meta.pages && meta.pages.length ? ` · Страницы: ${pagesLabel(meta.pages)}` : ""}
      </p>
    </div>
  );
}
