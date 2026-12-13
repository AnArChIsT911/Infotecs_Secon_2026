import { Icon } from "@/shared/ui/icons";
import type { ConstructorStep } from "../model/use-constructor";

const STEPS: Array<{ index: ConstructorStep; title: string; hint: string }> = [
  { index: 1, title: "Отрасль", hint: "КИИ, финансы, госсектор или ИТ" },
  { index: 2, title: "Требования", hint: "152-ФЗ, 187-ФЗ, ФСТЭК, ФСБ, ЦБ" },
  { index: 3, title: "Команда", hint: "Роли, численность и уровень" },
];

interface Props {
  step: ConstructorStep;
  done: Record<ConstructorStep, boolean>;
  onSelect: (step: ConstructorStep) => void;
}

export function ConstructorStepper({ step, done, onSelect }: Props) {
  return (
    <nav className="cnstr-steps" aria-label="Шаги конструктора">
      <ol className="cnstr-steps__list">
        {STEPS.map((item) => {
          const isCurrent = item.index === step;
          const isDone = done[item.index] && item.index < step;
          return (
            <li key={item.index} className="cnstr-steps__item">
              <button
                type="button"
                className={
                  "cnstr-step" +
                  (isCurrent ? " is-current" : "") +
                  (isDone ? " is-done" : "")
                }
                aria-current={isCurrent ? "step" : undefined}
                onClick={() => onSelect(item.index)}
              >
                <span className="cnstr-step__num" aria-hidden="true">
                  {isDone ? <Icon name="check" /> : String(item.index).padStart(2, "0")}
                </span>
                <span className="cnstr-step__text">
                  <span className="cnstr-step__title">{item.title}</span>
                  <span className="cnstr-step__hint">{item.hint}</span>
                </span>
              </button>
              {item.index < 3 ? <span className="cnstr-steps__line" aria-hidden="true" /> : null}
            </li>
          );
        })}
      </ol>
      <p className="cnstr-steps__progress" aria-live="polite">
        Шаг {step} из 3
      </p>
    </nav>
  );
}
