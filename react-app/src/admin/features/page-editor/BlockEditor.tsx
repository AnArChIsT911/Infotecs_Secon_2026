// @ts-nocheck
/* Редактор одного блока страницы CMS v2. */

import { useEffect, useState } from "react";
import schema from "@/entities/content/model/schema";
import { themeLabel } from "@/admin/shared/lib/utils";
import AdminIcon from "@/admin/widgets/AdminIcon";

function emptyItem(type) {
  return schema.createCustomItem(type);
}

function ItemFields({ kind, item, index, update }) {
  if (kind === "cards") {
    return (
      <>
        <div className="field field--wide">
          <label className="field__label">Заголовок</label>
          <input
            className="input"
            type="text"
            value={item.title || ""}
            onChange={(event) => update({ title: event.target.value })}
          />
        </div>
        <div className="field field--wide">
          <label className="field__label">Текст</label>
          <textarea
            className="textarea"
            rows={2}
            value={item.text || ""}
            onChange={(event) => update({ text: event.target.value })}
          />
        </div>
        <div className="field">
          <label className="field__label">Иконка</label>
          <select
            className="select"
            value={item.icon || ""}
            onChange={(event) => update({ icon: event.target.value })}
          >
            <option value="">Без иконки</option>
            {schema.ICONS.map((icon) => (
              <option key={icon.id} value={icon.id}>
                {icon.label}
              </option>
            ))}
          </select>
        </div>
        <div className="field">
          <label className="field__label">Текст ссылки</label>
          <input
            className="input"
            type="text"
            value={item.linkLabel || ""}
            onChange={(event) => update({ linkLabel: event.target.value })}
          />
        </div>
        <div className="field field--wide">
          <label className="field__label">Адрес ссылки</label>
          <input
            className="input"
            type="text"
            placeholder="https://… или news.html"
            value={item.linkHref || ""}
            onChange={(event) => update({ linkHref: event.target.value })}
          />
        </div>
        <div className="field field--wide">
          <label className="check">
            <input
              type="checkbox"
              checked={Boolean(item.linkExternal)}
              onChange={(event) => update({ linkExternal: event.target.checked })}
            />
            Открывать ссылку в новой вкладке
          </label>
        </div>
      </>
    );
  }

  if (kind === "faq") {
    return (
      <>
        <div className="field field--wide">
          <label className="field__label">Вопрос</label>
          <input
            className="input"
            type="text"
            value={item.question || ""}
            onChange={(event) => update({ question: event.target.value })}
          />
        </div>
        <div className="field field--wide">
          <label className="field__label">Ответ</label>
          <textarea
            className="textarea"
            rows={3}
            value={item.answer || ""}
            onChange={(event) => update({ answer: event.target.value })}
          />
        </div>
      </>
    );
  }

  if (kind === "stats") {
    return (
      <>
        <div className="field">
          <label className="field__label">Значение</label>
          <input
            className="input"
            type="text"
            value={item.value || ""}
            onChange={(event) => update({ value: event.target.value })}
          />
        </div>
        <div className="field">
          <label className="field__label">Подпись</label>
          <input
            className="input"
            type="text"
            value={item.label || ""}
            onChange={(event) => update({ label: event.target.value })}
          />
        </div>
      </>
    );
  }

  return (
    <div className="field field--wide">
      <label className="field__label">{kind === "paragraphs" ? "Абзац" : "Текст пункта"}</label>
      <textarea
        className="textarea"
        rows={kind === "paragraphs" ? 3 : 2}
        value={item.text || ""}
        aria-label={`Элемент ${index + 1}`}
        onChange={(event) => update({ text: event.target.value })}
      />
    </div>
  );
}

export default function BlockEditor({
  block,
  content,
  index,
  total,
  errors,
  forceOpen,
  onChange,
  onMove,
  onDelete,
}) {
  const [collapsed, setCollapsed] = useState(() => (forceOpen ? false : !(errors && errors.length)));

  useEffect(() => {
    if (errors && errors.length) setCollapsed(false);
  }, [errors]);

  useEffect(() => {
    if (forceOpen) setCollapsed(false);
  }, [forceOpen]);

  const meta = schema.BLOCK_TYPES[block.type] || schema.BLOCK_TYPES.cards;
  const groups = content && content.groups ? Object.values(content.groups) : [];
  const hidden = block.visible === false;
  const itemErrors = errors || [];

  function setField(key, value) {
    onChange({ ...block, [key]: value });
  }

  function changeType(nextType) {
    const nextMeta = schema.BLOCK_TYPES[nextType] || schema.BLOCK_TYPES.cards;
    const next = { ...block, type: nextMeta.id };
    next.theme = nextMeta.supportsTheme ? block.theme || "light" : "light";
    next.items = [];
    delete next.collectionId;
    delete next.limit;
    if (nextMeta.itemsKind === "collection") {
      next.collectionId = block.collectionId || (groups.length ? groups[0].id : "");
      next.theme = block.theme || "soft";
    } else if (nextMeta.itemsKind === "news") {
      next.limit = Number(block.limit) || 3;
    } else {
      next.items = [emptyItem(nextMeta.id)];
    }
    onChange(next);
  }

  function updateItem(itemIndex, patch) {
    const items = (Array.isArray(block.items) ? block.items : []).map((item, position) =>
      position === itemIndex ? { ...item, ...patch } : item
    );
    onChange({ ...block, items });
  }

  function addItem() {
    const items = Array.isArray(block.items) ? block.items : [];
    onChange({ ...block, items: [...items, emptyItem(block.type)] });
  }

  function removeItem(itemIndex) {
    const items = (Array.isArray(block.items) ? block.items : []).slice();
    items.splice(itemIndex, 1);
    onChange({ ...block, items });
  }

  function moveItem(itemIndex, direction) {
    const items = (Array.isArray(block.items) ? block.items : []).slice();
    const target = itemIndex + direction;
    if (target < 0 || target >= items.length) return;
    const [entry] = items.splice(itemIndex, 1);
    items.splice(target, 0, entry);
    onChange({ ...block, items });
  }

  const title = block.title || meta.label;

  return (
    <section
      className={`section-item block-card${collapsed ? " block-card--collapsed" : ""}${
        hidden ? " is-hidden-item" : ""
      }`}
    >
      <div className="block-card__head">
        <div className="block-card__title">
          <span className="badge badge--brand">{index + 1}</span>
          <span className="block-card__title-text">{title}</span>
          <span className="badge">{meta.label}</span>
          {hidden ? <span className="badge badge--muted">скрыт</span> : null}
        </div>
        <div className="block-card__actions">
          <button
            className="icon-btn"
            type="button"
            aria-label="Выше"
            title="Выше"
            disabled={index === 0}
            onClick={() => onMove(-1)}
          >
            <AdminIcon name="up" />
          </button>
          <button
            className="icon-btn"
            type="button"
            aria-label="Ниже"
            title="Ниже"
            disabled={index >= total - 1}
            onClick={() => onMove(1)}
          >
            <AdminIcon name="down" />
          </button>
          <button
            className="icon-btn"
            type="button"
            aria-label={hidden ? "Показать блок" : "Скрыть блок"}
            title={hidden ? "Показать блок" : "Скрыть блок"}
            onClick={() => setField("visible", hidden)}
          >
            <AdminIcon name={hidden ? "eyeOff" : "eye"} />
          </button>
          <button
            className="icon-btn"
            type="button"
            aria-label={collapsed ? "Развернуть блок" : "Свернуть блок"}
            title={collapsed ? "Развернуть" : "Свернуть"}
            onClick={() => setCollapsed((value) => !value)}
          >
            <AdminIcon name={collapsed ? "down" : "up"} />
          </button>
          <button
            className="icon-btn icon-btn--danger"
            type="button"
            aria-label="Удалить блок"
            title="Удалить блок"
            onClick={onDelete}
          >
            <AdminIcon name="trash" />
          </button>
        </div>
      </div>

      {!collapsed ? (
        <div className="block-card__body">
          <div className="form-grid">
            <div className="field">
              <label className="field__label">Тип блока</label>
              <select
                className="select"
                value={block.type}
                onChange={(event) => changeType(event.target.value)}
              >
                {schema.BLOCK_TYPE_IDS.map((typeId) => {
                  const option = schema.BLOCK_TYPES[typeId];
                  return (
                    <option key={typeId} value={typeId}>
                      {option.label}
                    </option>
                  );
                })}
              </select>
            </div>

            <div className="field">
              <label className="field__label">Фон секции</label>
              <select
                className="select"
                value={block.theme || "light"}
                disabled={!meta.supportsTheme}
                onChange={(event) => setField("theme", event.target.value)}
              >
                {schema.THEMES.map((theme) => (
                  <option key={theme.value} value={theme.value}>
                    {theme.label}
                  </option>
                ))}
              </select>
              {!meta.supportsTheme ? (
                <p className="field__hint">У этого блока фон всегда тёмный.</p>
              ) : null}
            </div>

            <div className="field field--wide">
              <label className="field__label">
                Заголовок{meta.itemsKind === "news" || meta.itemsKind === "collection" ? "" : " *"}
              </label>
              <input
                className="input"
                type="text"
                value={block.title || ""}
                placeholder={meta.itemsKind === "collection" ? "Можно оставить пустым" : ""}
                onChange={(event) => setField("title", event.target.value)}
              />
            </div>

            <div className="field field--wide">
              <label className="field__label">Подзаголовок</label>
              <textarea
                className="textarea"
                rows={2}
                value={block.lead || ""}
                onChange={(event) => setField("lead", event.target.value)}
              />
            </div>

            {meta.itemsKind === "collection" ? (
              <div className="field field--wide">
                <label className="field__label">Коллекция *</label>
                {groups.length ? (
                  <select
                    className="select"
                    value={block.collectionId || ""}
                    onChange={(event) => setField("collectionId", event.target.value)}
                  >
                    <option value="">— выберите коллекцию —</option>
                    {groups.map((group) => (
                      <option key={group.id} value={group.id}>
                        {group.title || group.id} · {group.id}
                      </option>
                    ))}
                  </select>
                ) : (
                  <p className="field__hint">
                    Коллекций пока нет — создайте её на экране «Коллекции» и вернитесь к блоку.
                  </p>
                )}
                <p className="field__hint">
                  Блок выведет видимые записи выбранной коллекции в её шаблоне ({meta.description}).
                </p>
              </div>
            ) : null}

            {meta.itemsKind === "news" ? (
              <div className="field">
                <label className="field__label">Сколько новостей показать</label>
                <input
                  className="input"
                  type="number"
                  min={1}
                  max={12}
                  value={Number(block.limit) || 3}
                  onChange={(event) => {
                    const next = Number(event.target.value);
                    setField("limit", Number.isFinite(next) ? Math.min(12, Math.max(1, next)) : 3);
                  }}
                />
                <p className="field__hint">
                  Выводятся последние новости из списка. Приблизительно: {themeLabel(block.theme)}.
                </p>
              </div>
            ) : null}
          </div>

          {meta.itemsKind !== "collection" && meta.itemsKind !== "news" ? (
            <div className="panel section-items-panel">
              <div className="panel__head">
                <span className="panel__title">
                  {meta.itemLabel} · элементы
                  {Array.isArray(block.items) && block.items.length ? (
                    <span className="badge">{(block.items || []).length}</span>
                  ) : null}
                </span>
                <button className="btn btn--ghost btn--sm" type="button" onClick={addItem}>
                  <AdminIcon name="plus" />
                  Добавить
                </button>
              </div>
              <div className="section-items">
                {(Array.isArray(block.items) ? block.items : []).map((item, itemIndex) => (
                  <div className="section-item" key={item.id || itemIndex}>
                    <div className="panel__head">
                      <span className="badge">
                        {meta.itemLabel} {itemIndex + 1}
                      </span>
                      <div className="section-item__actions">
                        <button
                          className="icon-btn"
                          type="button"
                          aria-label="Выше"
                          title="Выше"
                          disabled={itemIndex === 0}
                          onClick={() => moveItem(itemIndex, -1)}
                        >
                          <AdminIcon name="up" />
                        </button>
                        <button
                          className="icon-btn"
                          type="button"
                          aria-label="Ниже"
                          title="Ниже"
                          disabled={itemIndex === block.items.length - 1}
                          onClick={() => moveItem(itemIndex, 1)}
                        >
                          <AdminIcon name="down" />
                        </button>
                        <button
                          className="icon-btn icon-btn--danger"
                          type="button"
                          aria-label="Удалить элемент"
                          title="Удалить"
                          onClick={() => removeItem(itemIndex)}
                        >
                          <AdminIcon name="trash" />
                        </button>
                      </div>
                    </div>
                    <div className="form-grid">
                      <ItemFields
                        kind={meta.itemsKind}
                        item={item}
                        index={itemIndex}
                        update={(patch) => updateItem(itemIndex, patch)}
                      />
                    </div>
                  </div>
                ))}
                {!block.items || !block.items.length ? (
                  <p className="field__hint">Пока нет элементов — добавьте первый.</p>
                ) : null}
              </div>
            </div>
          ) : null}

          <p className="panel__note">{meta.description}</p>

          {itemErrors.length ? (
            <div className="health-list">
              {itemErrors.map((message, errorIndex) => (
                <div className="health-item health-item--bad" key={errorIndex}>
                  {message}
                </div>
              ))}
            </div>
          ) : null}
        </div>
      ) : null}
    </section>
  );
}

/** Создаёт новый блок нужного типа для страницы. */
export function createBlockDraft(type, content) {
  return schema.createBlock(type, content);
}

/** Заголовок блока для списка страниц/блоков (учитывает коллекцию). */
export function describeBlock(block, content) {
  const meta = schema.BLOCK_TYPES[block.type] || schema.BLOCK_TYPES.cards;
  if (meta.itemsKind === "collection") {
    const group = content && content.groups ? content.groups[block.collectionId] : null;
    const title = group ? group.title || group.id : block.collectionId || "коллекция не выбрана";
    return `${meta.label}: ${title}`;
  }
  return schema.blockTitle(block);
}
