import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import type { TrainingPlan } from "@/entities/training-catalog/model/types";
import { Icon } from "@/shared/ui/icons";
import { BriefDocument } from "./BriefDocument";

interface Props {
  plan: TrainingPlan;
  planId: string;
  company?: string;
  onClose: () => void;
  autoPrint?: boolean;
}

export function BriefOverlay({ plan, planId, company, onClose, autoPrint }: Props) {
  const [createdAt] = useState(() => new Date());
  const closeRef = useRef<HTMLButtonElement | null>(null);
  const printed = useRef(false);

  useEffect(() => {
    const previous = document.activeElement as HTMLElement | null;
    document.body.classList.add("is-locked");
    closeRef.current?.focus({ preventScroll: true });

    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") onClose();
    };
    document.addEventListener("keydown", onKey);

    return () => {
      document.body.classList.remove("is-locked");
      document.removeEventListener("keydown", onKey);
      previous?.focus?.({ preventScroll: true });
    };
  }, [onClose]);

  useEffect(() => {
    if (!autoPrint || printed.current) return undefined;
    const timer = window.setTimeout(() => {
      printed.current = true;
      try {
        window.print();
      } catch {
        /* печать недоступна — остаётся кнопка в тулбаре */
      }
    }, 650);
    return () => window.clearTimeout(timer);
  }, [autoPrint]);

  return createPortal(
    <div className="brief-overlay" role="dialog" aria-modal="true" aria-label="PDF-бриф на обучение">
      <div className="brief-overlay__toolbar">
        <div className="brief-overlay__title">
          <Icon name="doc" />
          <div>
            <strong>Бриф на обучение · {planId}</strong>
            <span>В диалоге печати выберите «Сохранить как PDF»</span>
          </div>
        </div>
        <div className="brief-overlay__actions">
          <button type="button" className="btn btn--accent btn--sm" onClick={() => window.print()}>
            <Icon name="doc" /> Печать / PDF
          </button>
          <button
            type="button"
            className="btn btn--outline btn--sm"
            onClick={onClose}
            ref={closeRef}
          >
            Закрыть
          </button>
        </div>
      </div>
      <div className="brief-overlay__scroll">
        <BriefDocument plan={plan} planId={planId} company={company} createdAt={createdAt} />
      </div>
    </div>,
    document.body
  );
}
