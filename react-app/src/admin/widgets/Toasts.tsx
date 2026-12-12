// @ts-nocheck
export default function Toasts({ toasts, onDismiss }) {
  if (!toasts.length) return null;
  return (
    <div className="toasts" aria-live="polite" aria-atomic="false">
      {toasts.map((toast) => (
        <div
          key={toast.id}
          className={`toast toast--${toast.type || "ok"}`}
          role={toast.type === "error" ? "alert" : "status"}
        >
          <div className="toast__body">
            {toast.title ? <p className="toast__title">{toast.title}</p> : null}
            {toast.text ? <p className="toast__text">{toast.text}</p> : null}
          </div>
          {toast.actionLabel && typeof toast.onAction === "function" ? (
            <button
              className="toast__action"
              type="button"
              onClick={() => {
                onDismiss(toast.id);
                toast.onAction();
              }}
            >
              {toast.actionLabel}
            </button>
          ) : null}
        </div>
      ))}
    </div>
  );
}
