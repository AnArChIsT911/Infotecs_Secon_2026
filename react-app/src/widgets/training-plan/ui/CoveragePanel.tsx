import { REGULATION_BY_ID, ROLE_BY_ID } from "@/entities/training-catalog/model/catalog";
import { formatPercent, hoursLabel, plural } from "@/entities/training-catalog/model/format";
import type { RoleId, TrainingPlan } from "@/entities/training-catalog/model/types";
import { Icon } from "@/shared/ui/icons";

interface Props {
  plan: TrainingPlan;
  onAddRole: (roleId: RoleId, seats: number) => void;
}

const STATUS_LABEL = {
  full: "Закрыто",
  partial: "Частично",
  gap: "Разрыв",
} as const;

export function CoveragePanel({ plan, onAddRole }: Props) {
  const fullCount = plan.coverage.filter((item) => item.status === "full").length;

  return (
    <div className="cnstr-coverage">
      <div className="cnstr-coverage__head">
        <h3 className="cnstr-coverage__title">Соответствие требованиям</h3>
        <p className="cnstr-coverage__lead">
          {plan.coverage.length
            ? `${fullCount} из ${plan.coverage.length} ${plural(
                plan.coverage.length,
                "требования",
                "требований",
                "требований"
              )} закрыто полностью`
            : "Выберите хотя бы один регулятор"}
        </p>
      </div>

      <ul className="cnstr-coverage__list">
        {plan.coverage.map((item) => {
          const regulation = REGULATION_BY_ID[item.regulationId];
          return (
            <li key={item.regulationId} className={`cnstr-cov is-${item.status}`}>
              <div className="cnstr-cov__top">
                <span className="cnstr-cov__code">{regulation.code}</span>
                <span className={`cnstr-cov__status is-${item.status}`}>
                  {item.status === "full" ? <Icon name="check" /> : null}
                  {STATUS_LABEL[item.status]}
                </span>
              </div>
              <p className="cnstr-cov__title">{regulation.title}</p>
              <div className="cnstr-cov__bar" aria-hidden="true">
                <span style={{ width: `${item.coverage}%` }} />
              </div>
              <div className="cnstr-cov__meta">
                <span>
                  {item.coveredRoles.length} из {item.requiredRoles.length}{" "}
                  {plural(item.requiredRoles.length, "роли", "ролей", "ролей")} ·{" "}
                  {formatPercent(item.coverage)}
                </span>
                <span>{hoursLabel(item.hours)}</span>
              </div>
              {item.missingRoles.length ? (
                <div className="cnstr-cov__gaps">
                  <span className="cnstr-cov__gaps-label">Нет в плане:</span>
                  {item.missingRoles.map((roleId) => (
                    <button
                      key={roleId}
                      type="button"
                      className="cnstr-gap-chip"
                      onClick={() => onAddRole(roleId, ROLE_BY_ID[roleId].defaultSeats)}
                    >
                      + {ROLE_BY_ID[roleId].short}
                    </button>
                  ))}
                </div>
              ) : (
                <p className="cnstr-cov__ok">
                  <Icon name="check" /> Все обязательные роли в плане
                </p>
              )}
            </li>
          );
        })}
      </ul>
      <p className="cnstr-coverage__hint">
        Охват считаем по ролям, которые регулятор обязывает обучать. Нажмите на роль, чтобы
        добавить её в план.
      </p>
    </div>
  );
}
