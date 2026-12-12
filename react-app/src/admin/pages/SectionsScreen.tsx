// @ts-nocheck
import { useAdmin } from "@/admin/app/context";
import AdminIcon from "@/admin/widgets/AdminIcon";
import { EmptyState } from "@/admin/widgets/List";
import { countLabel, pageLabel, themeLabel } from "@/admin/shared/lib/utils";
import schema from "@/entities/content/model/schema";

export default function SectionsScreen() {
  const admin = useAdmin();
  const { content, openSectionEditor, moveSection, toggleSection, deleteSection } = admin;
  const sections = content.customSections;

  return (
    <div>
      <div className="screen-head">
        <div className="screen-head__text">
          <h2>Дополнительные разделы</h2>
          <p>
            Добавляйте новые секции в конец выбранной страницы — вёрстка и стили сайта применяются
            автоматически. Блоки выводятся после основного содержимого.
          </p>
        </div>
        <div className="screen-head__actions">
          <button className="btn btn--brand" type="button" onClick={() => openSectionEditor(null)}>
            <AdminIcon name="plus" />
            Создать раздел
          </button>
        </div>
      </div>

      {sections.length === 0 ? (
        <EmptyState
          title="Дополнительных разделов нет"
          text="Раздел — это новая секция на одной из страниц: карточки, чек-лист, текст, цифры или FAQ."
          actionLabel="Создать раздел"
          onAction={() => openSectionEditor(null)}
        />
      ) : (
        <div className="list">
          {sections.map((block) => {
            const type = schema.CUSTOM_TYPES[block.type] || { label: block.type, supportsTheme: false };
            const siblings = sections.filter((section) => section.page === block.page);
            const position = siblings.indexOf(block);
            const hidden = block.visible === false;
            return (
              <div className={`row${hidden ? " is-hidden-item" : ""}`} key={block.id}>
                <div className="row__thumb">
                  <AdminIcon name="layout" />
                </div>
                <div className="row__main">
                  <div className="row__title">
                    <span className="row__title-text">{block.title || "Без названия"}</span>
                    {hidden ? <span className="badge badge--muted">скрыт</span> : null}
                  </div>
                  <div className="row__meta">
                    {pageLabel(block.page)}
                    <span aria-hidden="true">·</span>
                    {type.label}
                    <span aria-hidden="true">·</span>
                    {themeLabel(block.type === "stats" ? "dark" : block.theme)}
                    <span aria-hidden="true">·</span>
                    {countLabel((block.items || []).length, ["элемент", "элемента", "элементов"])}
                  </div>
                </div>
                <div className="row__actions">
                  <button
                    className="icon-btn"
                    type="button"
                    aria-label="Выше"
                    title="Выше"
                    disabled={position <= 0}
                    onClick={() => moveSection(block.id, -1)}
                  >
                    <AdminIcon name="up" />
                  </button>
                  <button
                    className="icon-btn"
                    type="button"
                    aria-label="Ниже"
                    title="Ниже"
                    disabled={position === -1 || position >= siblings.length - 1}
                    onClick={() => moveSection(block.id, 1)}
                  >
                    <AdminIcon name="down" />
                  </button>
                  <button
                    className="icon-btn"
                    type="button"
                    aria-label={hidden ? "Показать" : "Скрыть"}
                    title={hidden ? "Показать раздел" : "Скрыть раздел"}
                    onClick={() => toggleSection(block.id)}
                  >
                    <AdminIcon name={hidden ? "eyeOff" : "eye"} />
                  </button>
                  <button
                    className="icon-btn"
                    type="button"
                    aria-label="Редактировать"
                    title="Редактировать"
                    onClick={() => openSectionEditor(block.id)}
                  >
                    <AdminIcon name="edit" />
                  </button>
                  <button
                    className="icon-btn icon-btn--danger"
                    type="button"
                    aria-label="Удалить"
                    title="Удалить"
                    onClick={() => deleteSection(block.id)}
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
        Порядок разделов задаётся отдельно для каждой страницы. Раздел с типом «Блок цифр» всегда
        выводится на тёмном фоне.
      </p>
    </div>
  );
}
