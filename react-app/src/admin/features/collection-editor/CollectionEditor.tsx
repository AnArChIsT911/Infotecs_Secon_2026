// @ts-nocheck
/* Редактор коллекции CMS v2: название, шаблон записей, страницы и видимость. */

import { useEffect, useRef, useState } from "react";
import schema from "@/entities/content/model/schema";
import {
  countLabel,
  pageHref,
  pagesOf,
  templateLabel,
} from "@/admin/shared/lib/utils";
import AdminIcon from "@/admin/widgets/AdminIcon";
import { Toggle } from "@/admin/widgets/Fields";

export default function CollectionEditor({ editor, content, onSave, onRequestClose }) {
  const [form, setForm] = useState(() => schema.clone(editor.draft));
  const [dirty, setDirty] = useState(false);
  const [status, setStatus] = useState("");
  const [errors, setErrors] = useState({});
  const dialogRef = useRef(null);

  const isNew = editor.mode === "new";
  const items = Array.isArray(form.items) ? form.items : [];
  const pages = pagesOf(content);
  const templateLocked = !isNew && items.length > 0;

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

  function setField(key, value) {
    setDirty(true);
    setStatus("");
    setErrors((previous) => {
      if (!previous[key]) return previous;
      const next = { ...previous };
      delete next[key];
      return next;
    });
    setForm((previous) => ({ ...previous, [key]: value }));
  }

  function togglePage(pageId) {
    const current = Array.isArray(form.pages) ? form.pages.slice() : [];
    const position = current.indexOf(pageId);
    if (position === -1) current.push(pageId);
    else current.splice(position, 1);
    setField("pages", current);
  }

  function handleSubmit(event) {
    event.preventDefault();
    const found = {};
    const title = String(form.title || "").trim();
    if (!title) found.title = "Укажите название коллекции.";
    if (!schema.TEMPLATES[form.template] || form.template === "news") {
      found.template = "Выберите шаблон записей.";
    }
    if (templateLocked && form.template !== editor.draft.template) {
      found.template = "Шаблон можно сменить, только пока в коллекции нет записей.";
    }
    if (Object.keys(found).length) {
      setErrors(found);
      setStatus("Проверьте выделенные поля.");
      return;
    }

    onSave({
      id: editor.collectionId || form.id || "",
      title,
      description: String(form.description || "").trim(),
      template: form.template,
      pages: Array.isArray(form.pages) ? form.pages.slice() : [],
      visible: form.visible !== false,
      mode: editor.mode,
    });
  }

  const firstPage = pages.find((page) => (form.pages || []).indexOf(page.id) !== -1);
  const idUsedBySite = Boolean(
    form.id && schema.SITE_GROUP_IDS.indexOf(String(form.id)) !== -1
  );

  return (
    <dialog
      ref={dialogRef}
      className="editor editor--narrow"
      aria-labelledby="collectionEditorTitle"
      onCancel={(event) => {
        event.preventDefault();
        onRequestClose(dirty);
      }}
    >
      <form className="editor__form" onSubmit={handleSubmit} noValidate>
        <header className="editor__head">
          <div>
            <p className="editor__kicker">
              {isNew ? "Новая коллекция записей" : `Коллекция · ${form.id || editor.collectionId}`}
            </p>
            <h2 className="editor__title" id="collectionEditorTitle">
              {isNew ? "Создание коллекции" : form.title || "Коллекция"}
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

        <div className="editor__body editor__body--single">
          <div className="editor__fields">
            {status ? (
              <div className="health-list">
                <div className="health-item health-item--bad">{status}</div>
              </div>
            ) : null}

            <div className="form-grid">
              <div
                className={`field field--wide${errors.title ? " has-error" : ""}`}
                data-field="title"
              >
                <label className="field__label" htmlFor="collection-title">
                  Название *
                </label>
                <input
                  className="input"
                  id="collection-title"
                  data-control="title"
                  type="text"
                  value={form.title || ""}
                  onChange={(event) => setField("title", event.target.value)}
                />
                <p className="field__hint">
                  Название видно в админке и в подсказках к блокам. Id коллекции:{" "}
                  <code>{form.id || (isNew ? "сгенерируется по названию" : "—")}</code>
                </p>
                <p className="field__error">{errors.title || ""}</p>
              </div>

              <div className="field field--wide">
                <label className="field__label" htmlFor="collection-description">
                  Описание
                </label>
                <textarea
                  className="textarea"
                  id="collection-description"
                  rows={2}
                  value={form.description || ""}
                  onChange={(event) => setField("description", event.target.value)}
                />
              </div>

              <div className={`field field--wide${errors.template ? " has-error" : ""}`}>
                <label className="field__label" htmlFor="collection-template">
                  Шаблон записей *
                </label>
                <select
                  className="select"
                  id="collection-template"
                  value={form.template}
                  disabled={templateLocked}
                  onChange={(event) => setField("template", event.target.value)}
                >
                  {schema.COLLECTION_TEMPLATE_IDS.map((templateId) => (
                    <option key={templateId} value={templateId}>
                      {templateLabel(templateId)}
                    </option>
                  ))}
                </select>
                <p className="field__hint">
                  {templateLocked
                    ? `Шаблон нельзя сменить: в коллекции уже ${countLabel(items.length, [
                        "запись",
                        "записи",
                        "записей",
                      ])}. Удалите записи, чтобы выбрать другой шаблон.`
                    : "Шаблон задаёт вид записей на сайте и поля редактора записей."}
                </p>
                <p className="field__error">{errors.template || ""}</p>
              </div>

              <div className="field field--wide">
                <span className="field__label">Страницы, на которых выводится коллекция</span>
                <div className="page-choice">
                  {pages.map((page) => {
                    const checked = (form.pages || []).indexOf(page.id) !== -1;
                    return (
                      <label className="page-choice__item" key={page.id}>
                        <input
                          type="checkbox"
                          checked={checked}
                          onChange={() => togglePage(page.id)}
                        />
                        <span className="page-choice__text">
                          <b>{page.title || page.id}</b>
                          <span className="page-choice__path">
                            {page.path || "/"}
                            {page.builtIn ? " · встроенная" : ""}
                          </span>
                        </span>
                      </label>
                    );
                  })}
                </div>
                <p className="field__hint">
                  Это подсказка для редактора: коллекции на страницах выводятся блоками «Коллекция
                  записей». Пустой список — коллекция используется только блоками.
                </p>
              </div>

              <div className="field field--wide">
                <Toggle
                  checked={form.visible !== false}
                  onChange={(value) => setField("visible", value)}
                  label="Показывать коллекцию на сайте"
                  hint="Скрытая коллекция не выводится на страницах, но её записи остаются в контенте."
                />
              </div>

              {idUsedBySite ? (
                <div className="field field--wide">
                  <div className="health-item health-item--warn">
                    Эта коллекция используется встроенной страницей сайта. Если удалить или скрыть её,
                    соответствующий блок на странице останется пустым.
                  </div>
                </div>
              ) : null}

              {firstPage ? (
                <div className="field field--wide">
                  <span className="field__label">Посмотреть на сайте</span>
                  <div className="settings-actions" style={{ marginTop: 4 }}>
                    <a
                      className="btn btn--ghost btn--sm"
                      href={pageHref(firstPage)}
                      target="_blank"
                      rel="noopener"
                    >
                      <AdminIcon name="external" />
                      {firstPage.title || firstPage.path}
                    </a>
                  </div>
                </div>
              ) : null}
            </div>
          </div>
        </div>

        <footer className="editor__foot">
          <p className="editor__status" role="alert">
            {isNew
              ? "После сохранения добавьте записи: экран → «Коллекции» → «Записи»."
              : `${countLabel(items.length, ["запись", "записи", "записей"])} в коллекции.`}
          </p>
          <button className="btn btn--ghost" type="button" onClick={() => onRequestClose(dirty)}>
            Отмена
          </button>
          <button className="btn btn--brand" type="submit">
            {isNew ? "Создать коллекцию" : "Сохранить"}
          </button>
        </footer>
      </form>
    </dialog>
  );
}
