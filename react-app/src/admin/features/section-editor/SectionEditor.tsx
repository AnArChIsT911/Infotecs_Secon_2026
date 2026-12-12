// @ts-nocheck
import { useEffect, useMemo, useRef, useState } from "react";
import schema from "@/entities/content/model/schema";
import { buildPreviewDocument, renderCustomPreview } from "@/admin/shared/lib/preview";
import { clone } from "@/admin/shared/lib/utils";
import AdminIcon from "@/admin/widgets/AdminIcon";

function emptyItemFor(type) {
  return schema.createCustomItem(type);
}

function itemFields(kind, item, update) {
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

  if (kind === "paragraphs") {
    return (
      <div className="field field--wide">
        <label className="field__label">Абзац</label>
        <textarea
          className="textarea"
          rows={3}
          value={item.text || ""}
          onChange={(event) => update({ text: event.target.value })}
        />
      </div>
    );
  }

  return null;
}

export default function SectionEditor({ block: initialBlock, content, onSave, onRequestClose }) {
  const [block, setBlock] = useState(() => clone(initialBlock));
  const [errors, setErrors] = useState({ title: "", items: [] });
  const [status, setStatus] = useState("");
  const [dirty, setDirty] = useState(false);
  const [preview, setPreview] = useState("");
  const dialogRef = useRef(null);

  const type = schema.CUSTOM_TYPES[block.type] || schema.CUSTOM_TYPES.cards;
  const pageChoices = useMemo(() => schema.PAGES, []);
  const typeChoices = useMemo(() => Object.values(schema.CUSTOM_TYPES), []);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (dialog && !dialog.open) {
      try {
        dialog.showModal();
      } catch (error) {
        /* уже открыт */
      }
    }
    const timer = window.setTimeout(() => {
      const first = dialogRef.current && dialogRef.current.querySelector("[data-control]");
      if (first) first.focus({ preventScroll: true });
    }, 60);
    return () => window.clearTimeout(timer);
  }, []);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      setPreview(buildPreviewDocument(renderCustomPreview({ ...block, visible: true })));
    }, 180);
    return () => window.clearTimeout(timer);
  }, [block]);

  function touch(next) {
    setDirty(true);
    setStatus("");
    setErrors({ title: "", items: [] });
    setBlock(next);
  }

  function setField(key, value) {
    touch({ ...block, [key]: value });
  }

  function changeType(nextType) {
    const meta = schema.CUSTOM_TYPES[nextType];
    touch({
      ...block,
      type: nextType,
      theme: meta && meta.supportsTheme ? block.theme : "light",
      items: [emptyItemFor(nextType)],
    });
  }

  function updateItem(index, patch) {
    const items = block.items.map((item, position) =>
      position === index ? { ...item, ...patch } : item
    );
    touch({ ...block, items });
  }

  function addItem() {
    touch({ ...block, items: [...block.items, emptyItemFor(block.type)] });
  }

  function removeItem(index) {
    const items = block.items.slice();
    items.splice(index, 1);
    touch({ ...block, items });
  }

  function moveItem(index, direction) {
    const target = index + direction;
    if (target < 0 || target >= block.items.length) return;
    const items = block.items.slice();
    const [entry] = items.splice(index, 1);
    items.splice(target, 0, entry);
    touch({ ...block, items });
  }

  function collectErrors(candidate) {
    const result = [];
    const meta = schema.CUSTOM_TYPES[candidate.type];
    if (!candidate.title || !String(candidate.title).trim()) {
      result.push({ field: "title", message: "Укажите заголовок раздела." });
    }
    if (!Array.isArray(candidate.items) || !candidate.items.length) {
      result.push({ field: "items", message: "Добавьте хотя бы один элемент." });
    }
    (candidate.items || []).forEach((item, index) => {
      if (meta.itemsKind === "cards" && !String(item.title || "").trim()) {
        result.push({ field: "items", message: `Карточка ${index + 1}: нет заголовка.` });
      }
      if (meta.itemsKind === "faq" && !String(item.question || "").trim()) {
        result.push({ field: "items", message: `Вопрос ${index + 1}: пустой текст.` });
      }
      if (meta.itemsKind === "stats" && !String(item.value || "").trim()) {
        result.push({ field: "items", message: `Показатель ${index + 1}: нет значения.` });
      }
      if (
        (meta.itemsKind === "lines" || meta.itemsKind === "paragraphs") &&
        !String(item.text || "").trim()
      ) {
        result.push({ field: "items", message: `Элемент ${index + 1}: пустой текст.` });
      }
      if (item.linkHref && !schema.isSafeUrl(item.linkHref)) {
        result.push({ field: "items", message: `Элемент ${index + 1}: некорректная ссылка.` });
      }
    });
    return result;
  }

  function handleSubmit(event) {
    event.preventDefault();
    const normalized = clone(block);
    normalized.page = block.page;
    normalized.title = String(block.title || "").trim();
    normalized.lead = String(block.lead || "").trim();
    normalized.items = block.items.map((item) => {
      const copy = { ...item };
      Object.keys(copy).forEach((key) => {
        if (typeof copy[key] === "string") copy[key] = copy[key].trim();
      });
      return copy;
    });

    let found = collectErrors(normalized);
    if (!found.length) {
      const temp = clone(content);
      const index = temp.customSections.findIndex((section) => section.id === normalized.id);
      if (index === -1) temp.customSections.push(normalized);
      else temp.customSections[index] = normalized;
      const report = schema.validateContent(temp);
      report.errors
        .filter((error) => String(error.path || "").indexOf("customSections") === 0)
        .forEach((error) => {
          found.push({ field: "items", message: error.message });
        });
    }

    if (found.length) {
      const nextErrors = { title: "", items: [] };
      found.forEach((error) => {
        if (error.field === "title") nextErrors.title = error.message;
        else nextErrors.items.push(error.message);
      });
      setErrors(nextErrors);
      setStatus(found.map((error) => error.message).join(" "));
      window.setTimeout(() => {
        const root = dialogRef.current;
        if (!root) return;
        const target =
          nextErrors.title && root.querySelector(".section-title-field .input")
            ? root.querySelector(".section-title-field .input")
            : root.querySelector(".section-items");
        if (target && target.focus) target.focus();
      }, 40);
      return;
    }

    setErrors({ title: "", items: [] });
    onSave(normalized);
  }

  return (
    <dialog
      ref={dialogRef}
      className="editor"
      aria-labelledby="editorTitle"
      onCancel={(event) => {
        event.preventDefault();
        onRequestClose(dirty);
      }}
    >
      <form className="editor__form" onSubmit={handleSubmit} noValidate>
        <header className="editor__head">
          <div>
            <p className="editor__kicker">Дополнительный раздел</p>
            <h2 className="editor__title" id="editorTitle">
              {initialBlock && content.customSections.some((section) => section.id === block.id)
                ? "Редактирование раздела"
                : "Новый раздел"}
            </h2>
          </div>
          <button
            className="icon-btn"
            type="button"
            aria-label="Закрыть"
            onClick={() => onRequestClose(dirty)}
          >
            <AdminIcon name="close" />
          </button>
        </header>

        <div className="editor__body">
          <div className="editor__fields">
            <div className="form-grid">
              <div className="field">
                <label className="field__label" htmlFor="section-page">
                  Страница
                </label>
                <select
                  className="select"
                  id="section-page"
                  data-control="page"
                  value={block.page}
                  onChange={(event) => setField("page", event.target.value)}
                >
                  {pageChoices.map((page) => (
                    <option key={page.id} value={page.id}>
                      {page.label}
                    </option>
                  ))}
                </select>
              </div>

              <div className="field">
                <label className="field__label" htmlFor="section-type">
                  Тип раздела
                </label>
                <select
                  className="select"
                  id="section-type"
                  value={block.type}
                  onChange={(event) => changeType(event.target.value)}
                >
                  {typeChoices.map((option) => (
                    <option key={option.id} value={option.id}>
                      {option.label}
                    </option>
                  ))}
                </select>
              </div>

              {type.supportsTheme ? (
                <div className="field">
                  <label className="field__label" htmlFor="section-theme">
                    Фон
                  </label>
                  <select
                    className="select"
                    id="section-theme"
                    value={block.theme}
                    onChange={(event) => setField("theme", event.target.value)}
                  >
                    {schema.THEMES.map((theme) => (
                      <option key={theme.value} value={theme.value}>
                        {theme.label}
                      </option>
                    ))}
                  </select>
                </div>
              ) : (
                <div className="field">
                  <span className="field__label">Фон</span>
                  <p className="field__hint" style={{ marginTop: 10 }}>
                    У блока цифр всегда тёмный фон.
                  </p>
                </div>
              )}

              <div
                className={`field field--wide section-title-field${
                  errors.title ? " has-error" : ""
                }`}
              >
                <label className="field__label" htmlFor="section-title">
                  Заголовок *
                </label>
                <input
                  className="input"
                  id="section-title"
                  data-control="title"
                  type="text"
                  value={block.title || ""}
                  onChange={(event) => setField("title", event.target.value)}
                />
                <p className="field__error">{errors.title}</p>
              </div>

              <div className="field field--wide">
                <label className="field__label" htmlFor="section-lead">
                  Подзаголовок
                </label>
                <textarea
                  className="textarea"
                  id="section-lead"
                  rows={2}
                  value={block.lead || ""}
                  onChange={(event) => setField("lead", event.target.value)}
                />
              </div>
            </div>

            <div className="panel section-items-panel">
              <div className="panel__head">
                <span className="panel__title">
                  {type.itemLabel} · элементы
                  {errors.items.length ? (
                    <span className="badge badge--accent">{errors.items.length}</span>
                  ) : null}
                </span>
                <button className="btn btn--ghost btn--sm" type="button" onClick={addItem}>
                  <AdminIcon name="plus" />
                  Добавить
                </button>
              </div>

              <div className="section-items">
                {block.items.map((item, index) => (
                  <div className="section-item" key={item.id || index}>
                    <div className="panel__head">
                      <span className="badge">
                        {type.itemLabel} {index + 1}
                      </span>
                      <div className="section-item__actions">
                        <button
                          className="icon-btn"
                          type="button"
                          aria-label="Выше"
                          title="Выше"
                          disabled={index === 0}
                          onClick={() => moveItem(index, -1)}
                        >
                          <AdminIcon name="up" />
                        </button>
                        <button
                          className="icon-btn"
                          type="button"
                          aria-label="Ниже"
                          title="Ниже"
                          disabled={index === block.items.length - 1}
                          onClick={() => moveItem(index, 1)}
                        >
                          <AdminIcon name="down" />
                        </button>
                        <button
                          className="icon-btn icon-btn--danger"
                          type="button"
                          aria-label="Удалить элемент"
                          title="Удалить"
                          onClick={() => removeItem(index)}
                        >
                          <AdminIcon name="trash" />
                        </button>
                      </div>
                    </div>

                    {type.itemsKind === "lines" ? (
                      <div className="section-item--line">
                        <input
                          className="input"
                          type="text"
                          value={item.text || ""}
                          aria-label={`${type.itemLabel} ${index + 1}`}
                          onChange={(event) => updateItem(index, { text: event.target.value })}
                        />
                      </div>
                    ) : (
                      <div className="form-grid">
                        {itemFields(type.itemsKind, item, (patch) => updateItem(index, patch))}
                      </div>
                    )}
                  </div>
                ))}
                {!block.items.length ? (
                  <p className="field__hint">Пока нет элементов — добавьте первый.</p>
                ) : null}
              </div>
              {errors.items.length ? (
                <div className="health-list">
                  {errors.items.map((message, index) => (
                    <div className="health-item health-item--bad" key={index}>
                      {message}
                    </div>
                  ))}
                </div>
              ) : null}
            </div>

            <p className="panel__note">{type.description}</p>
          </div>

          <aside className="editor__preview" aria-label="Предпросмотр">
            <p className="editor__preview-label">Как это выглядит на сайте</p>
            <iframe
              className="preview-frame preview-frame--tall"
              title="Предпросмотр раздела"
              sandbox="allow-same-origin"
              srcDoc={preview}
            />
            <p className="editor__preview-note">
              Секция встанет после основного содержимого страницы. Отступы и ширина на сайте могут
              отличаться.
            </p>
          </aside>
        </div>

        <footer className="editor__foot">
          <p className="editor__status" role="alert">
            {status}
          </p>
          <button className="btn btn--ghost" type="button" onClick={() => onRequestClose(dirty)}>
            Отмена
          </button>
          <button className="btn btn--brand" type="submit">
            Сохранить
          </button>
        </footer>
      </form>
    </dialog>
  );
}
