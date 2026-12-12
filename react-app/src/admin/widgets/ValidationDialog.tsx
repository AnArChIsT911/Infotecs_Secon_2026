// @ts-nocheck
import { useEffect, useRef } from "react";
import { countLabel } from "@/admin/shared/lib/utils";

/* Панель ошибок публикации: показывает первые 20 проблем контента. */
export default function ValidationDialog({ report, onClose }) {
  const dialogRef = useRef(null);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;
    if (report) {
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
  }, [report]);

  const errors = report && Array.isArray(report.errors) ? report.errors : [];
  const warnings = report && Array.isArray(report.warnings) ? report.warnings : [];
  const shown = errors.slice(0, 20);

  return (
    <dialog
      ref={dialogRef}
      className="confirm confirm--wide"
      aria-labelledby="validationTitle"
      onCancel={(event) => {
        event.preventDefault();
        onClose();
      }}
      onClose={() => onClose()}
    >
      {report ? (
        <div className="confirm__form">
          <h2 className="confirm__title" id="validationTitle">
            Публикация остановлена
          </h2>
          <p className="confirm__text">
            В контенте {countLabel(errors.length, ["ошибка", "ошибки", "ошибок"])} и{" "}
            {countLabel(warnings.length, [
              "предупреждение",
              "предупреждения",
              "предупреждений",
            ])}
            . Исправьте ошибки и попробуйте снова — сайт не изменился.
          </p>
          <div className="validation-list">
            {shown.map((error, index) => (
              <div className="health-item health-item--bad" key={`${error.path || "error"}-${index}`}>
                {error.path ? <code className="validation-path">{error.path}</code> : null}
                <span>{error.message}</span>
              </div>
            ))}
            {errors.length > shown.length ? (
              <p className="panel__note">
                И ещё {countLabel(errors.length - shown.length, ["ошибка", "ошибки", "ошибок"])}…
              </p>
            ) : null}
            {!errors.length && warnings.length ? (
              <p className="panel__note">Ошибок нет, только предупреждения.</p>
            ) : null}
          </div>
          <div className="confirm__actions">
            <button className="btn btn--brand" type="button" onClick={onClose}>
              Понятно
            </button>
          </div>
        </div>
      ) : null}
    </dialog>
  );
}
