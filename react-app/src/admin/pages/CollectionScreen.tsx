// @ts-nocheck
/* Экран записей коллекции. Работает для любой коллекции (динамический groupId)
   и для ленты новостей. */

import { useState } from "react";
import {
  groupMeta,
  itemsOf,
  pagesLabel,
  pageHrefById,
  templateAddLabel,
  templateLabel,
  templateOf,
} from "@/admin/shared/lib/utils";
import { useAdmin } from "@/admin/app/context";
import AdminIcon from "@/admin/widgets/AdminIcon";
import { EmptyState, ListRow, VisibilityTabs } from "@/admin/widgets/List";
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
        title={
          used
            ? "Используется новостями — при удалении они перейдут в другую категорию"
            : "Удалить категорию"
        }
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
        Категория связывает новости с фильтром на странице новостей. При удалении категории её
        новости переходят в другую категорию.
      </p>
    </div>
  );
}

export default function CollectionScreen({ groupId, onBack }) {
  const admin = useAdmin();
  const {
    content,
    query,
    setQuery,
    openItemEditor,
    duplicateItem,
    deleteItem,
    moveItem,
    toggleItem,
    toggleCollection,
    openCollectionEditor,
  } = admin;
  const [filter, setFilter] = useState("all");

  const isNews = groupId === "news";
  const meta = groupMeta(content, groupId);
  const group = isNews ? null : content.groups ? content.groups[groupId] : null;
  const templateId = templateOf(content, groupId);
  const template = schema.TEMPLATES[templateId];
  const allItems = itemsOf(content, groupId);
  const addLabel = templateAddLabel(templateId);

  const visibleCount = allItems.filter((item) => item.visible !== false).length;
  const hiddenCount = allItems.length - visibleCount;

  const normalizedQuery = query.trim().toLowerCase();
  let shown = allItems;
  if (normalizedQuery) {
    shown = shown.filter(
      (item) => JSON.stringify(item).toLowerCase().indexOf(normalizedQuery) !== -1
    );
  }
  if (filter === "visible") shown = shown.filter((item) => item.visible !== false);
  if (filter === "hidden") shown = shown.filter((item) => item.visible === false);

  function handleAction(action, groupKey, id, direction) {
    if (action === "edit") openItemEditor(groupKey, id);
    else if (action === "duplicate") duplicateItem(groupKey, id);
    else if (action === "delete") deleteItem(groupKey, id);
    else if (action === "move") moveItem(groupKey, id, direction);
    else if (action === "toggle") toggleItem(groupKey, id);
  }

  const pages = Array.isArray(meta.pages) ? meta.pages : [];
  const sitePage = isNews ? "news.html" : pages[0];
  const hidden = group ? group.visible === false : false;
  const title = isNews ? "Новости" : meta.title || meta.id;

  if (!isNews && !group) {
    return (
      <div>
        {onBack ? (
          <div className="screen-back">
            <button className="btn btn--ghost btn--sm" type="button" onClick={onBack}>
              <AdminIcon name="up" />
              Все коллекции
            </button>
          </div>
        ) : null}
        <EmptyState
          title="Коллекция не найдена"
          text={`Коллекции «${groupId}» больше нет в контенте. Возможно, её удалили — вернитесь к списку коллекций.`}
          actionLabel={onBack ? "К списку коллекций" : "К коллекциям"}
          onAction={onBack}
        />
      </div>
    );
  }

  return (
    <div>
      {onBack ? (
        <div className="screen-back">
          <button className="btn btn--ghost btn--sm" type="button" onClick={onBack}>
            <AdminIcon name="up" />
            Все коллекции
          </button>
        </div>
      ) : null}

      <div className="screen-head">
        <div className="screen-head__text">
          <p className="eyebrow">{isNews ? "Лента новостей" : "Записи коллекции"}</p>
          <h2>{title}</h2>
          <p>
            {isNews
              ? "Лента на главной и странице новостей: порядок записей меняется стрелками."
              : meta.description ||
                "Записи коллекции. На страницы сайта они выводятся блоком «Коллекция записей»."}
          </p>
        </div>
        <div className="screen-head__actions">
          {!isNews ? (
            <button
              className="btn btn--ghost"
              type="button"
              onClick={() => openCollectionEditor(groupId)}
            >
              <AdminIcon name="settings" />
              Настройки коллекции
            </button>
          ) : null}
          {!isNews && group ? (
            <button
              className="btn btn--ghost"
              type="button"
              onClick={() => toggleCollection(groupId)}
              title={hidden ? "Показать коллекцию" : "Скрыть коллекцию"}
            >
              <AdminIcon name={hidden ? "eyeOff" : "eye"} />
              {hidden ? "Показать" : "Скрыть"}
            </button>
          ) : null}
          {sitePage ? (
            <a
              className="btn btn--ghost"
              href={pageHrefById(content, sitePage)}
              target="_blank"
              rel="noopener"
            >
              <AdminIcon name="external" />
              Посмотреть на сайте
            </a>
          ) : null}
          <button className="btn btn--brand" type="button" onClick={() => openItemEditor(groupId, null)}>
            <AdminIcon name="plus" />
            Добавить {addLabel}
          </button>
        </div>
      </div>

      {isNews ? <CategoriesPanel /> : null}

      {hidden ? (
        <div className="health-list">
          <div className="health-item health-item--warn">
            Коллекция скрыта с сайта: её записи не выводятся на страницах, но остаются здесь. Включите
            показ, чтобы вернуть её.
          </div>
        </div>
      ) : null}

      <div className="toolbar">
        <div className="search">
          <AdminIcon name="search" />
          <input
            className="input"
            type="search"
            placeholder={
              isNews ? "Поиск по заголовку, ссылке, источнику…" : "Поиск по записям…"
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
          onAction={() => openItemEditor(groupId, null)}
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
                group={groupId}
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

      {isNews ? (
        <p className="panel__note">
          Новости выводятся блоками «Лента новостей», где задаётся количество карточек. Порядок
          записей здесь совпадает с порядком в блоках.
        </p>
      ) : null}
      <p className="panel__note">
        Тип записей: {templateLabel(templateId)}
        {template ? ` · ${template.label}` : ""}
        {pages.length ? ` · Страницы: ${pagesLabel(content, pages)}` : ""}
        {!isNews ? ` · id коллекции: ${groupId}` : ""}
      </p>
    </div>
  );
}
