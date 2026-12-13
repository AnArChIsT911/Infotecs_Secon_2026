// @ts-nocheck
/* Экран «Коллекции»: динамический список content.groups без захардкоженных id. */

import { useMemo, useState } from "react";
import schema from "@/entities/content/model/schema";
import {
  collectionsOf,
  countLabel,
  pagesLabel,
  templateLabel,
  truncate,
} from "@/admin/shared/lib/utils";
import { TEMPLATE_ICONS } from "@/admin/shared/lib/screens";
import { useAdmin } from "@/admin/app/context";
import AdminIcon from "@/admin/widgets/AdminIcon";
import { EmptyState } from "@/admin/widgets/List";

export default function CollectionsScreen() {
  const admin = useAdmin();
  const {
    content,
    openCollectionEditor,
    openCollectionRecords,
    toggleCollection,
    deleteCollection,
  } = admin;
  const [filter, setFilter] = useState("");

  const groups = collectionsOf(content);
  const normalized = filter.trim().toLowerCase();
  const shown = useMemo(() => {
    if (!normalized) return groups;
    return groups.filter((group) =>
      `${group.title || ""} ${group.id || ""} ${group.template || ""}`
        .toLowerCase()
        .includes(normalized)
    );
  }, [groups, normalized]);

  const totalItems = groups.reduce(
    (sum, group) => sum + (Array.isArray(group.items) ? group.items.length : 0),
    0
  );

  return (
    <div>
      <div className="screen-head">
        <div className="screen-head__text">
          <p className="eyebrow">Наборы карточек</p>
          <h2>Коллекции записей</h2>
          <p>
            {countLabel(groups.length, ["коллекция", "коллекции", "коллекций"])} и{" "}
            {countLabel(totalItems, ["запись", "записи", "записей"])}. Коллекция — это набор карточек
            одного шаблона; на страницы она выводится блоком «Коллекция записей».
          </p>
        </div>
        <div className="screen-head__actions">
          <button
            className="btn btn--brand"
            type="button"
            onClick={() => openCollectionEditor(null)}
          >
            <AdminIcon name="plus" />
            Создать коллекцию
          </button>
        </div>
      </div>

      <div className="toolbar">
        <div className="search">
          <AdminIcon name="search" />
          <input
            className="input"
            type="search"
            placeholder="Поиск по названию, id или шаблону…"
            value={filter}
            aria-label="Поиск по коллекциям"
            onChange={(event) => setFilter(event.target.value)}
          />
        </div>
        <span className="toolbar__count">
          Показано: {shown.length} из {groups.length}
        </span>
      </div>

      {groups.length === 0 ? (
        <EmptyState
          title="Коллекций нет"
          text="Создайте первую коллекцию, выберите шаблон записей и добавьте карточки."
          actionLabel="Создать коллекцию"
          onAction={() => openCollectionEditor(null)}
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
          {shown.map((group) => {
            const hidden = group.visible === false;
            const items = Array.isArray(group.items) ? group.items : [];
            const usedBySite = schema.SITE_GROUP_IDS.indexOf(group.id) !== -1;
            const pages = Array.isArray(group.pages) ? group.pages : [];
            return (
              <div className={`row${hidden ? " is-hidden-item" : ""}`} key={group.id}>
                <div className="row__thumb">
                  <AdminIcon name={TEMPLATE_ICONS[group.template] || "cards"} />
                </div>
                <div className="row__main">
                  <div className="row__title">
                    <span className="row__title-text">{group.title || group.id}</span>
                    <span className="badge badge--brand">{templateLabel(group.template)}</span>
                    {usedBySite ? <span className="badge">встроенная страница</span> : null}
                    {hidden ? <span className="badge badge--muted">скрыта</span> : null}
                  </div>
                  <div className="row__meta">
                    <code className="row-path">{group.id}</code>
                    <span aria-hidden="true">·</span>
                    {countLabel(items.length, ["запись", "записи", "записей"])}
                    {group.description ? (
                      <>
                        <span aria-hidden="true">·</span>
                        {truncate(group.description, 90)}
                      </>
                    ) : null}
                    {pages.length ? (
                      <>
                        <span aria-hidden="true">·</span>
                        {pagesLabel(content, pages)}
                      </>
                    ) : null}
                  </div>
                </div>
                <div className="row__actions">
                  <button
                    className="btn btn--ghost btn--sm"
                    type="button"
                    onClick={() => openCollectionRecords(group.id)}
                  >
                    Записи
                  </button>
                  <button
                    className="icon-btn"
                    type="button"
                    aria-label={hidden ? "Показать коллекцию" : "Скрыть коллекцию"}
                    title={hidden ? "Показать коллекцию" : "Скрыть коллекцию"}
                    onClick={() => toggleCollection(group.id)}
                  >
                    <AdminIcon name={hidden ? "eyeOff" : "eye"} />
                  </button>
                  <button
                    className="icon-btn"
                    type="button"
                    aria-label="Настройки коллекции"
                    title="Настройки коллекции"
                    onClick={() => openCollectionEditor(group.id)}
                  >
                    <AdminIcon name="edit" />
                  </button>
                  <button
                    className="icon-btn icon-btn--danger"
                    type="button"
                    aria-label="Удалить коллекцию"
                    title="Удалить коллекцию"
                    onClick={() => deleteCollection(group.id)}
                  >
                    <AdminIcon name="trash" />
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}

      <p className="panel__note">
        Коллекции с пометкой «встроенная страница» читаются вёрсткой сайта. Если такую коллекцию
        удалить или скрыть, блок на странице останется пустым — об этом предупредит подтверждение.
        Список обновляется автоматически: новые коллекции появляются здесь сразу после создания.
      </p>
    </div>
  );
}
