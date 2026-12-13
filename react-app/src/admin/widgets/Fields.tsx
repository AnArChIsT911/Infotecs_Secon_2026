// @ts-nocheck
/* Переиспользуемые поля форм админки: список строк и переключатель. */

import AdminIcon from "@/admin/widgets/AdminIcon";

/** Редактор списка строк (поле типа "list" из схемы). */
export function ListField({ field, value, onChange }) {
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

/** Тумблер-переключатель (функции сайта, видимость страниц/коллекций). */
export function Toggle({ checked, onChange, label, hint, disabled, id }) {
  const inputId = id || `toggle-${Math.random().toString(36).slice(2, 9)}`;
  return (
    <div className={`toggle${disabled ? " is-disabled" : ""}`}>
      <label className="toggle__control" htmlFor={inputId}>
        <input
          id={inputId}
          className="toggle__input"
          type="checkbox"
          checked={Boolean(checked)}
          disabled={disabled}
          onChange={(event) => onChange(event.target.checked)}
        />
        <span className="toggle__track" aria-hidden="true">
          <span className="toggle__thumb" />
        </span>
        {label ? <span className="toggle__label">{label}</span> : null}
      </label>
      {hint ? <p className="toggle__hint">{hint}</p> : null}
    </div>
  );
}
