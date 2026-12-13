import { phaseGroups } from "@/entities/training-catalog/model/build-plan";
import { ROLE_BY_ID } from "@/entities/training-catalog/model/catalog";
import { formatMoney, hoursLabel, plural } from "@/entities/training-catalog/model/format";
import type { TrainingPlan } from "@/entities/training-catalog/model/types";

interface Props {
  plan: TrainingPlan;
}

export function RoadmapTimeline({ plan }: Props) {
  return (
    <div className="cnstr-timeline">
      {plan.phases.map((phase) => {
        const groups = phaseGroups(phase);
        return (
          <article
            key={phase.index}
            className={"cnstr-quarter" + (groups.length ? "" : " is-empty")}
          >
            <header className="cnstr-quarter__head">
              <div className="cnstr-quarter__marker" aria-hidden="true">
                <span>{phase.index}</span>
              </div>
              <div className="cnstr-quarter__titles">
                <p className="cnstr-quarter__window">{phase.window}</p>
                <h3 className="cnstr-quarter__title">{phase.title}</h3>
                <p className="cnstr-quarter__goal">{phase.goal}</p>
              </div>
              <div className="cnstr-quarter__stats">
                <span>
                  {groups.length}{" "}
                  {plural(groups.length, "программа", "программы", "программ")}
                </span>
                <span>{hoursLabel(phase.hours)}</span>
                <strong>{formatMoney(phase.cost)}</strong>
                {plan.totals.discountRate > 0 ? (
                  <span className="cnstr-quarter__note">с учётом скидки</span>
                ) : null}
              </div>
            </header>

            {groups.length ? (
              <ul className="cnstr-modules">
                {groups.map((group) => (
                  <li key={group.courseId} className="cnstr-module">
                    <span className="cnstr-module__dot" aria-hidden="true" />
                    <div className="cnstr-module__body">
                      <p className="cnstr-module__title">{group.title}</p>
                      <p className="cnstr-module__meta">
                        {group.members.map((member) => (
                          <span key={member.roleId} className="cnstr-module__role">
                            {ROLE_BY_ID[member.roleId].short} ×{member.seats}
                          </span>
                        ))}
                        <span>{group.hoursPerSeat} ч на человека</span>
                        <span>{group.format}</span>
                      </p>
                    </div>
                    <span className="cnstr-module__price">{formatMoney(group.subtotal)}</span>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="cnstr-quarter__empty">
                В этом квартале программ нет — добавьте роли или требования, чтобы заполнить план.
              </p>
            )}
          </article>
        );
      })}
    </div>
  );
}
