// @ts-nocheck
import { useEffect, useMemo, useRef, useState } from "react";
import schema from "@/entities/content/model/schema";
import { imageToDataUrl } from "@/admin/shared/lib/image";
import { buildPreviewDocument, renderPreviewHtml } from "@/admin/shared/lib/preview";
import { groupMeta, plural } from "@/admin/shared/lib/utils";
import AdminIcon from "@/admin/widgets/AdminIcon";

const WIDE_TYPES = ["textarea", "list", "image", "url"];

function optionsFor(field, content) {
  if (field.optionsFrom === "newsCategories") {
    const categories = content && Array.isArray(content.newsCategories) ? content.newsCategories : [];
    return categories.map((category) => ({ value: category.id, label: category.label }));
  }
  return field.options || [];
}

function ListField({ field, value, onChange }) {
  const rows = Array.isArray(value) ? value : [];
  const max = field.max || 50;
  const itemLabel = field.itemLabel || "Элемент";

  function updateRow(index, nextValue) {
    const next = rows.slice();
    next[index] = nextValue;
    onChange(next);
  }

  function moveRow(index, direction) {
    const target = index + direction;
    if (target < 0 || target >= rows.length) return;
    const next = rows.slice();
    const [entry] = next.splice(index, 1);
    next.splice(target, 0, entry);
    onChange(next);
  }

  function removeRow(index) {
    const next = rows.slice();
    next.splice(index, 1);
    onChange(next);
  }

  return (
    <>
      {rows.length ? (
        <div className="list-editor">
          {rows.map((entry, index) => (
            <div className="list-editor__row" key={index}>
              <input
                className="input"
                type="text"
                value={entry}
                aria-label={`${itemLabel} ${index + 1}`}
                onChange={(event) => updateRow(index, event.target.value)}
              />
              <button
                className="list-editor__move"
                type="button"
                aria-label="Выше"
                title="Выше"
                disabled={index === 0}
                onClick={() => moveRow(index, -1)}
              >
                <AdminIcon name="up" />
              </button>
              <button
                className="list-editor__move"
                type="button"
                aria-label="Ниже"
                title="Ниже"
                disabled={index === rows.length - 1}
                onClick={() => moveRow(index, 1)}
              >
                <AdminIcon name="down" />
              </button>
              <button
                className="list-editor__remove"
                type="button"
                aria-label="Удалить пункт"
                title="Удалить"
                onClick={() => removeRow(index)}
              >
                <AdminIcon name="trash" />
              </button>
            </div>
          ))}
        </div>
      ) : (
        <p className="field__hint">Список пуст — добавьте первый пункт.</p>
      )}
      <div className="list-editor__foot">
        <button
          className="btn btn--ghost btn--sm"
          type="button"
          disabled={rows.length >= max}
          onClick={() => onChange([...rows, ""])}
        >
          <AdminIcon name="plus" />
          Добавить
        </button>
        <span className="list-editor__hint">
          {rows.length} из {max}
          {field.min ? ` · минимум ${field.min}` : ""}
        </span>
      </div>
    </>
  );
}

function ImageField({ field, value, onChange, notify, invalid }) {
  const inputRef = useRef(null);
  const [busy, setBusy] = useState(false);

  async function handleFile(event) {
    const file = event.target.files && event.target.files[0];
    event.target.value = "";
    if (!file) return;
    setBusy(true);
    try {
      const dataUrl = await imageToDataUrl(file);
      onChange(dataUrl);
      if (dataUrl.length > 500000) {
        notify({
          type: "warn",
          title: "Тяжёлая обложка",
          text: "Файл больше ~370 КБ. Для локального сервера это нормально, для публикации лучше ссылка на картинку.",
        });
      }
    } catch (error) {
      notify({
        type: "error",
        title: "Не удалось загрузить картинку",
        text: error.message,
      });
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="image-field">
      <input
        className="input"
        type="text"
        id={`f-${field.key}`}
        data-control={field.key}
        aria-invalid={invalid ? "true" : undefined}
        aria-describedby={invalid ? `err-${field.key}` : undefined}
        placeholder="https://… или загрузите файл"
        value={value || ""}
        onChange={(event) => onChange(event.target.value)}
      />
      <div className="image-field__preview">
        {value ? <img src={value} alt="" /> : "Обложка не выбрана"}
      </div>
      <div className="image-field__actions">
        <input
          ref={inputRef}
          type="file"
          accept="image/*"
          hidden
          onChange={handleFile}
        />
        <button
          className="btn btn--ghost btn--sm"
          type="button"
          disabled={busy}
          onClick={() => inputRef.current && inputRef.current.click()}
        >
          <AdminIcon name="upload" />
          {busy ? "Загружаю…" : "Загрузить файл"}
        </button>
        {value ? (
          <button className="btn btn--ghost btn--sm" type="button" onClick={() => onChange("")}>
            Убрать
          </button>
        ) : null}
      </div>
    </div>
  );
}

export default function ItemEditor({ editor, content, onSave, onRequestClose, notify }) {
  const template = schema.TEMPLATES[editor.template];
  const group = useMemo(
    () => groupMeta(content, editor.groupId),
    [content, editor.groupId]
  );
  const [item, setItem] = useState(() => schema.clone(editor.item));
  const [errors, setErrors] = useState({});
  const [status, setStatus] = useState("");
  const [dirty, setDirty] = useState(false);
  const [preview, setPreview] = useState("");
  const dialogRef = useRef(null);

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
      setPreview(
        buildPreviewDocument(renderPreviewHtml(editor.template, item, group, content))
      );
    }, 180);
    return () => window.clearTimeout(timer);
  }, [item, editor.template, group, content]);

  function setField(key, value) {
    setDirty(true);
    setStatus("");
    setItem((previous) => ({ ...previous, [key]: value }));
    setErrors((previous) => {
      if (!previous[key]) return previous;
      const next = { ...previous };
      delete next[key];
      return next;
    });
  }

  function handleSubmit(event) {
    event.preventDefault();
    const normalized = schema.clone(item);
    template.fields.forEach((field) => {
      const value = normalized[field.key];
      if (field.type === "list") {
        normalized[field.key] = (Array.isArray(value) ? value : []).map((entry) =>
          String(entry).trim()
        );
      } else if (field.type === "boolean") {
        normalized[field.key] = Boolean(value);
      } else if (typeof value === "string") {
        normalized[field.key] = value.trim();
      }
    });

    const found = schema.validateItem(editor.template, normalized, content);
    if (found.length) {
      const nextErrors = {};
      found.forEach((error) => {
        const key = error.field || "_";
        if (!nextErrors[key]) nextErrors[key] = [];
        nextErrors[key].push(error.message);
      });
      setErrors(nextErrors);
      setStatus(`Исправьте ${found.length} ${plural(found.length, "поле", "поля", "полей")}.`);
      window.setTimeout(() => {
        const root = dialogRef.current;
        if (!root) return;
        const first = root.querySelector(
          ".field.has-error input, .field.has-error textarea, .field.has-error select"
        );
        if (first) first.focus({ preventScroll: false });
      }, 40);
      return;
    }

    setErrors({});
    onSave(normalized);
  }

  function controlFor(field) {
    const value = item[field.key];
    const hasError = Boolean(errors[field.key]);
    const common = {
      id: `f-${field.key}`,
      "data-control": field.key,
      "aria-invalid": hasError ? "true" : undefined,
      "aria-describedby": hasError ? `err-${field.key}` : undefined,
    };

    if (field.type === "textarea") {
      return (
        <textarea
          className="textarea"
          rows={5}
          {...common}
          value={value || ""}
          onChange={(event) => setField(field.key, event.target.value)}
        />
      );
    }
    if (field.type === "boolean") {
      return (
        <label className="check">
          <input
            type="checkbox"
            {...common}
            checked={Boolean(value)}
            onChange={(event) => setField(field.key, event.target.checked)}
          />
          {field.label}
        </label>
      );
    }
    if (field.type === "select") {
      return (
        <select
          className="select"
          {...common}
          value={value || ""}
          onChange={(event) => setField(field.key, event.target.value)}
        >
          {optionsFor(field, content).map((option) => (
            <option key={option.value} value={option.value}>
              {option.label}
            </option>
          ))}
        </select>
      );
    }
    if (field.type === "icon") {
      return (
        <select
          className="select"
          {...common}
          value={value || ""}
          onChange={(event) => setField(field.key, event.target.value)}
        >
          {field.allowEmpty ? <option value="">Без иконки</option> : null}
          {schema.ICONS.map((iconOption) => (
            <option key={iconOption.id} value={iconOption.id}>
              {iconOption.label}
            </option>
          ))}
        </select>
      );
    }
    if (field.type === "list") {
      return <ListField field={field} value={value} onChange={(next) => setField(field.key, next)} />;
    }
    if (field.type === "image") {
      return (
        <ImageField
          field={field}
          value={value}
          notify={notify}
          invalid={hasError}
          onChange={(next) => setField(field.key, next)}
        />
      );
    }
    if (field.type === "date") {
      return (
        <input
          className="input"
          type="date"
          {...common}
          value={value || ""}
          onChange={(event) => setField(field.key, event.target.value)}
        />
      );
    }
    return (
      <input
        className="input"
        type={field.type === "url" ? "text" : "text"}
        placeholder={field.type === "url" ? "https://… или news.html" : undefined}
        {...common}
        value={value || ""}
        onChange={(event) => setField(field.key, event.target.value)}
      />
    );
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
            <p className="editor__kicker">{template.label}</p>
            <h2 className="editor__title" id="editorTitle">
              {editor.mode === "edit" ? "Редактирование" : "Новая запись"}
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
              {template.fields.map((field) => {
                const wide = WIDE_TYPES.indexOf(field.type) !== -1 || field.key === "title";
                const hasError = Boolean(errors[field.key]);
                const errorText = hasError ? errors[field.key].join(" ") : "";
                return (
                  <div
                    key={field.key}
                    className={`field${wide ? " field--wide" : ""}${hasError ? " has-error" : ""}`}
                    data-field={field.key}
                  >
                    {field.type !== "boolean" ? (
                      field.type === "list" ? (
                        <span className="field__label">
                          {field.label}
                          {field.required ? " *" : ""}
                        </span>
                      ) : (
                        <label className="field__label" htmlFor={`f-${field.key}`}>
                          {field.label}
                          {field.required ? " *" : ""}
                        </label>
                      )
                    ) : null}
                    {controlFor(field)}
                    {field.hint ? <p className="field__hint">{field.hint}</p> : null}
                    <p className="field__error" id={`err-${field.key}`} data-error>
                      {errorText}
                    </p>
                  </div>
                );
              })}
            </div>
          </div>

          <aside className="editor__preview" aria-label="Предпросмотр">
            <p className="editor__preview-label">Как это выглядит на сайте</p>
            <iframe
              className="preview-frame"
              title="Предпросмотр карточки"
              sandbox="allow-same-origin"
              srcDoc={preview}
            />
            <p className="editor__preview-note">
              Предпросмотр приблизительный: на сайте карточка стоит в сетке и может занимать другую
              ширину.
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
