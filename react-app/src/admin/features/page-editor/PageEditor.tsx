// @ts-nocheck
/* ----------------------------------------------------------------------------
   Редактор страницы CMS v2: метаданные страницы (включая SEO и адрес) и
   блоки, которые выводятся на странице сайта. Блоки создаются, переставляются
   и редактируются прямо здесь.
   -------------------------------------------------------------------------- */

import { useEffect, useRef, useState } from "react";
import schema from "@/entities/content/model/schema";
import { buildPreviewDocument, renderPagePreview } from "@/admin/shared/lib/preview";
import { clone, countLabel, pagesOf } from "@/admin/shared/lib/utils";
import { useAdmin } from "@/admin/app/context";
import AdminIcon from "@/admin/widgets/AdminIcon";
import { Toggle } from "@/admin/widgets/Fields";
import BlockEditor, { createBlockDraft } from "@/admin/features/page-editor/BlockEditor";

function trimStrings(value) {
  if (typeof value === "string") return value.trim();
  if (Array.isArray(value)) return value.map((entry) => trimStrings(entry));
  return value;
}

function normalizeDraft(page) {
  const next = clone(page);
  ["title", "description", "seoTitle", "seoDescription"].forEach((key) => {
    next[key] = String(next[key] || "").trim();
  });
  next.noindex = Boolean(next.noindex);
  next.visible = next.visible !== false;
  next.blocks = (Array.isArray(next.blocks) ? next.blocks : []).map((block) => {
    const copy = clone(block);
    copy.title = String(copy.title || "").trim();
    copy.lead = String(copy.lead || "").trim();
    copy.visible = copy.visible !== false;
    copy.items = (Array.isArray(copy.items) ? copy.items : []).map((item) => trimStrings(item));
    return copy;
  });
  if (!next.builtIn) {
    next.slug = String(next.slug || "")
      .trim()
      .replace(/^\/+|\/+$/g, "");
    next.path = `/${next.slug}`;
  }
  return next;
}

export default function PageEditor({ editor, content, onSave, onRequestClose }) {
  const admin = useAdmin();
  const { confirm } = admin;
  const [page, setPage] = useState(() => clone(editor.page));
  const [dirty, setDirty] = useState(false);
  const [status, setStatus] = useState("");
  const [pageErrors, setPageErrors] = useState({});
  const [blockErrors, setBlockErrors] = useState({});
  const [listErrors, setListErrors] = useState([]);
  const [preview, setPreview] = useState("");
  const [newBlockType, setNewBlockType] = useState("cards");
  /* Только что добавленный блок сразу раскрыт — иначе поле не найти. */
  const [openBlockId, setOpenBlockId] = useState(null);
  const dialogRef = useRef(null);
  const slugTouched = useRef(false);

  const isNew = editor.mode === "new";
  const builtIn = Boolean(page.builtIn);
  const blocks = Array.isArray(page.blocks) ? page.blocks : [];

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
      setPreview(buildPreviewDocument(renderPagePreview({ ...page, visible: true }, content)));
    }, 180);
    return () => window.clearTimeout(timer);
  }, [page, content]);

  function touch(next) {
    setDirty(true);
    setStatus("");
    setPageErrors({});
    setBlockErrors({});
    setListErrors([]);
    setPage(next);
  }

  function setField(key, value) {
    let next = { ...page, [key]: value };
    if (key === "slug") slugTouched.current = true;
    if (key === "title" && isNew && !slugTouched.current) {
      next = { ...next, slug: schema.slugify(value) };
    }
    touch(next);
  }

  function updateBlock(index, nextBlock) {
    const next = blocks.slice();
    next[index] = nextBlock;
    touch({ ...page, blocks: next });
  }

  function addBlock() {
    const block = createBlockDraft(newBlockType, content);
    setOpenBlockId(block.id);
    touch({ ...page, blocks: [...blocks, block] });
  }

  function moveBlock(index, direction) {
    const target = index + direction;
    if (target < 0 || target >= blocks.length) return;
    const next = blocks.slice();
    const [entry] = next.splice(index, 1);
    next.splice(target, 0, entry);
    touch({ ...page, blocks: next });
  }

  async function deleteBlock(index) {
    const block = blocks[index];
    if (!block) return;
    if (block.title || (block.items && block.items.length) || block.type === "collection") {
      const ok = await confirm({
        title: "Удалить блок?",
        text: `Блок «${block.title || schema.blockTitle(block)}» будет удалён из страницы. Это можно отменить сразу после удаления.`,
        okLabel: "Удалить",
        tone: "danger",
      });
      if (!ok) return;
    }
    const next = blocks.slice();
    next.splice(index, 1);
    touch({ ...page, blocks: next });
    admin.toast({
      type: "ok",
      title: "Блок удалён",
      text: "Не забудьте опубликовать изменения.",
      actionLabel: "Отменить",
      duration: 6000,
      onAction: () => {
        const restored = blocks.slice();
        restored.splice(index, 0, block);
        setDirty(true);
        setPage((previous) => ({ ...previous, blocks: restored }));
      },
    });
  }

  function collectErrors(candidate) {
    const nextPageErrors = {};
    const nextBlockErrors = {};
    const nextListErrors = [];

    function pushBlockError(index, message) {
      if (!nextBlockErrors[index]) nextBlockErrors[index] = [];
      nextBlockErrors[index].push(message);
    }

    if (!candidate.builtIn) {
      if (!candidate.title) nextPageErrors.title = "Укажите заголовок страницы.";
      if (!schema.isValidSlug(candidate.slug)) {
        nextPageErrors.slug = "Адрес: латиница, цифры и дефис, до 60 символов.";
      } else if (schema.isReservedSlug(candidate.slug)) {
        nextPageErrors.slug = "Этот адрес уже занят страницей сайта — выберите другой.";
      } else {
        const duplicate = pagesOf(content).find(
          (entry) =>
            entry.id !== candidate.id && (entry.slug === candidate.slug || entry.path === candidate.path)
        );
        if (duplicate) {
          nextPageErrors.slug = `Адрес уже используется страницей «${duplicate.title || duplicate.id}».`;
        }
      }
    }

    const temp = clone(content);
    temp.pages = (Array.isArray(temp.pages) ? temp.pages : []).slice();
    const existing = temp.pages.findIndex((entry) => entry.id === candidate.id);
    const index = existing === -1 ? temp.pages.length : existing;
    if (existing === -1) temp.pages.push(clone(candidate));
    else temp.pages[existing] = clone(candidate);

    const prefix = `pages[${index}]`;
    const report = schema.validateContent(temp);
    report.errors.forEach((error) => {
      const path = String(error.path || "");
      if (path && path !== prefix && path.indexOf(`${prefix}.`) !== 0) return;
      const blockMatch = /\.blocks\[(\d+)\]/.exec(path);
      if (blockMatch) {
        pushBlockError(Number(blockMatch[1]), error.message);
        return;
      }
      if (/\.title$/.test(path) && !nextPageErrors.title) {
        nextPageErrors.title = error.message;
        return;
      }
      if (/\.slug$/.test(path) && !nextPageErrors.slug) {
        nextPageErrors.slug = error.message;
        return;
      }
      nextListErrors.push({ path, message: error.message });
    });

    return { pageErrors: nextPageErrors, blockErrors: nextBlockErrors, listErrors: nextListErrors };
  }

  function handleSubmit(event) {
    event.preventDefault();
    const candidate = normalizeDraft(page);
    const found = collectErrors(candidate);
    const totalErrors =
      Object.keys(found.pageErrors).length +
      Object.keys(found.blockErrors).reduce(
        (sum, key) => sum + found.blockErrors[key].length,
        0
      ) +
      found.listErrors.length;

    if (totalErrors) {
      setPageErrors(found.pageErrors);
      setBlockErrors(found.blockErrors);
      setListErrors(found.listErrors);
      setStatus(
        `Исправьте ${countLabel(totalErrors, ["ошибку", "ошибки", "ошибок"])} — иначе страница не сохранится.`
      );
      window.setTimeout(() => {
        const root = dialogRef.current;
        if (!root) return;
        const field = root.querySelector(".field.has-error .input, .field.has-error .textarea");
        if (field) field.focus({ preventScroll: false });
      }, 40);
      return;
    }

    setPageErrors({});
    setBlockErrors({});
    setListErrors([]);
    onSave(candidate);
  }

  const pathLabel = builtIn ? page.path || "/" : `/${page.slug || ""}`;

  return (
    <dialog
      ref={dialogRef}
      className="editor editor--page"
      aria-labelledby="pageEditorTitle"
      onCancel={(event) => {
        event.preventDefault();
        onRequestClose(dirty);
      }}
    >
      <form className="editor__form" onSubmit={handleSubmit} noValidate>
        <header className="editor__head">
          <div>
            <p className="editor__kicker">
              {builtIn ? "Встроенная страница сайта" : "Страница CMS"}
            </p>
            <h2 className="editor__title" id="pageEditorTitle">
              {isNew ? "Новая страница" : page.title || "Страница"}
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
            {listErrors.length ? (
              <div className="health-list">
                {listErrors.map((error, index) => (
                  <div className="health-item health-item--bad" key={index}>
                    {error.message}
                  </div>
                ))}
              </div>
            ) : null}

            <div className="form-grid">
              <div
                className={`field field--wide${pageErrors.title ? " has-error" : ""}`}
                data-field="title"
              >
                <label className="field__label" htmlFor="page-title">
                  Заголовок{builtIn ? "" : " *"}
                </label>
                <input
                  className="input"
                  id="page-title"
                  data-control="title"
                  type="text"
                  value={page.title || ""}
                  onChange={(event) => setField("title", event.target.value)}
                />
                <p className="field__error">{pageErrors.title || ""}</p>
              </div>

              {!builtIn ? (
                <div
                  className={`field field--wide${pageErrors.slug ? " has-error" : ""}`}
                  data-field="slug"
                >
                  <label className="field__label" htmlFor="page-slug">
                    Адрес страницы *
                  </label>
                  <div className="slug-field">
                    <span className="slug-field__prefix">/</span>
                    <input
                      className="input"
                      id="page-slug"
                      data-control="slug"
                      type="text"
                      inputMode="latin"
                      placeholder="about-academy"
                      value={page.slug || ""}
                      onChange={(event) => setField("slug", event.target.value)}
                    />
                  </div>
                  <p className="field__hint">
                    Латиница, цифры и дефис. Страница будет доступна по адресу{" "}
                    <code>{pathLabel}</code>.
                  </p>
                  <p className="field__error">{pageErrors.slug || ""}</p>
                </div>
              ) : (
                <div className="field field--wide">
                  <span className="field__label">Адрес и файл</span>
                  <p className="field__hint" style={{ marginTop: 4 }}>
                    <code>{page.path || "/"}</code>
                    {page.file ? ` · ${page.file}` : ""} · вёрстка встроенной страницы живёт в
                    React-коде, а блоки ниже добавляются в конец страницы.
                  </p>
                </div>
              )}

              <div className="field field--wide">
                <label className="field__label" htmlFor="page-description">
                  Описание
                </label>
                <textarea
                  className="textarea"
                  id="page-description"
                  rows={2}
                  value={page.description || ""}
                  onChange={(event) => setField("description", event.target.value)}
                />
                <p className="field__hint">Короткое описание страницы для админки и превью.</p>
              </div>

              <div className="field">
                <label className="field__label" htmlFor="page-seo-title">
                  SEO-заголовок
                </label>
                <input
                  className="input"
                  id="page-seo-title"
                  type="text"
                  value={page.seoTitle || ""}
                  onChange={(event) => setField("seoTitle", event.target.value)}
                />
              </div>

              <div className="field">
                <label className="field__label" htmlFor="page-seo-description">
                  SEO-описание
                </label>
                <textarea
                  className="textarea"
                  id="page-seo-description"
                  rows={2}
                  value={page.seoDescription || ""}
                  onChange={(event) => setField("seoDescription", event.target.value)}
                />
              </div>

              <div className="field field--wide">
                <Toggle
                  checked={page.visible !== false}
                  onChange={(value) => setField("visible", value)}
                  label="Показывать страницу на сайте"
                  hint="Снятая галочка скрывает страницу (для встроенных — её CMS-блоки), не удаляя контент."
                />
              </div>

              <div className="field field--wide">
                <Toggle
                  checked={Boolean(page.noindex)}
                  onChange={(value) => setField("noindex", value)}
                  label="Закрыть от поисковых систем (noindex)"
                  hint="Для служебных и внутренних страниц."
                />
              </div>
            </div>

            <div className="panel blocks-panel">
              <div className="panel__head">
                <span className="panel__title">
                  Блоки страницы
                  <span className="badge">{blocks.length}</span>
                </span>
                <div className="block-add">
                  <select
                    className="select select--compact"
                    aria-label="Тип нового блока"
                    value={newBlockType}
                    onChange={(event) => setNewBlockType(event.target.value)}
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
                  <button className="btn btn--brand btn--sm" type="button" onClick={addBlock}>
                    <AdminIcon name="plus" />
                    Добавить блок
                  </button>
                </div>
              </div>

              {blocks.length ? (
                <div className="block-list">
                  {blocks.map((block, index) => (
                    <BlockEditor
                      key={block.id || index}
                      block={block}
                      content={content}
                      index={index}
                      total={blocks.length}
                      errors={blockErrors[index] || []}
                      forceOpen={block.id === openBlockId}
                      onChange={(nextBlock) => updateBlock(index, nextBlock)}
                      onMove={(direction) => moveBlock(index, direction)}
                      onDelete={() => deleteBlock(index)}
                    />
                  ))}
                </div>
              ) : (
                <p className="field__hint">
                  Блоков пока нет. Добавьте первый — например, коллекцию карточек или ленту новостей.
                </p>
              )}
              <p className="panel__note">
                {builtIn
                  ? "Блоки встроенной страницы выводятся после её основного содержимого."
                  : "Блоки — это содержимое страницы. Порядок блоков совпадает с порядком на сайте."}
              </p>
            </div>
          </div>

          <aside className="editor__preview" aria-label="Предпросмотр">
            <p className="editor__preview-label">Так блоки выглядят на сайте</p>
            <iframe
              className="preview-frame preview-frame--tall"
              title="Предпросмотр страницы"
              sandbox="allow-same-origin"
              srcDoc={preview}
            />
            <p className="editor__preview-note">
              Показаны только блоки из CMS. Вёрстка и окружение страницы на сайте могут отличаться —
              предпросмотр приблизительный.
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
            Сохранить страницу
          </button>
        </footer>
      </form>
    </dialog>
  );
}
