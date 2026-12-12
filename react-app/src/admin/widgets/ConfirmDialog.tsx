// @ts-nocheck
import { useEffect, useRef } from "react";

/**
 * Promise-совместимый диалог подтверждения на нативном <dialog>.
 * App хранит options и resolve, диалог лишь сообщает результат.
 */
export default function ConfirmDialog({ state, onResolve }) {
  const dialogRef = useRef(null);
  const settledRef = useRef(true);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;
    if (state) {
      settledRef.current = false;
      dialog.returnValue = "";
      if (!dialog.open) {
        try {
          dialog.showModal();
        } catch (error) {
          /* уже открыт */
        }
      }
    } else if (dialog.open) {
      dialog.close();
    }
  }, [state]);

  function finish(value) {
    if (settledRef.current) return;
    settledRef.current = true;
    onResolve(value);
  }

  if (!state) {
    return <dialog ref={dialogRef} className="confirm" aria-labelledby="confirmTitle" />;
  }

  const options = state.options || {};
  const tone = options.tone === "brand" ? "btn--brand" : "btn--danger";

  return (
    <dialog
      ref={dialogRef}
      className="confirm"
      aria-labelledby="confirmTitle"
      onCancel={(event) => {
        event.preventDefault();
        finish(false);
      }}
      onClose={() => finish(false)}
    >
      <div className="confirm__form">
        <h2 className="confirm__title" id="confirmTitle">
          {options.title || "Подтвердите действие"}
        </h2>
        <p className="confirm__text">{options.text || ""}</p>
        <div className="confirm__actions">
          <button className="btn btn--ghost" type="button" onClick={() => finish(false)}>
            Отмена
          </button>
          <button className={`btn ${tone}`} type="button" onClick={() => finish(true)}>
            {options.okLabel || "Удалить"}
          </button>
        </div>
      </div>
    </dialog>
  );
}
