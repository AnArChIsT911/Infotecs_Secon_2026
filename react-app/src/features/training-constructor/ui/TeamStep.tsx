import { useEffect, useState } from "react";
import { ROLES, hasProCourses } from "@/entities/training-catalog/model/catalog";
import { formatMoney, hoursLabel, plural } from "@/entities/training-catalog/model/format";
import type { Level, RoleId, TrainingPlan } from "@/entities/training-catalog/model/types";
import { Icon } from "@/shared/ui/icons";

interface Props {
  plan: TrainingPlan;
  industry: ConstructorInputIndustry;
  team: TrainingPlan["input"]["team"];
  onSeats: (roleId: RoleId, seats: number) => void;
  onAdjust: (roleId: RoleId, delta: number) => void;
  onLevel: (roleId: RoleId, level: Level) => void;
  onAddRole: (roleId: RoleId) => void;
  onClear: () => void;
  onBack: () => void;
  onShowPlan: () => void;
}

type ConstructorInputIndustry = TrainingPlan["input"]["industry"];

function SeatStepper({
  title,
  seats,
  onChange,
  onAdjust,
}: {
  title: string;
  seats: number;
  onChange: (value: number) => void;
  onAdjust: (delta: number) => void;
}) {
  const [draft, setDraft] = useState(String(seats));

  useEffect(() => {
    setDraft(String(seats));
  }, [seats]);

  return (
    <div className="cnstr-seats">
      <button
        type="button"
        className="cnstr-seats__btn"
        aria-label={`Уменьшить число мест: ${title}`}
        onClick={() => onAdjust(-1)}
        disabled={seats <= 0}
      >
        −
      </button>
      <input
        className="cnstr-seats__input"
        type="number"
        min={0}
        max={5000}
        inputMode="numeric"
        value={draft}
        aria-label={`Число сотрудников: ${title}`}
        onChange={(event) => {
          const value = event.target.value;
          setDraft(value);
          if (value === "") return;
          const next = Number(value);
          if (Number.isFinite(next)) onChange(Math.max(0, Math.min(5000, Math.round(next))));
        }}
        onBlur={() => {
          if (draft === "" || Number(draft) === 0) onChange(0);
        }}
      />
      <button
        type="button"
        className="cnstr-seats__btn"
        aria-label={`Увеличить число мест: ${title}`}
        onClick={() => onAdjust(1)}
      >
        +
      </button>
    </div>
  );
}

export function TeamStep({
  plan,
  industry,
  team,
  onSeats,
  onAdjust,
  onLevel,
  onAddRole,
  onClear,
  onBack,
  onShowPlan,
}: Props) {
  const active = ROLES.filter((role) => (team[role.id]?.seats || 0) > 0);
  const inactive = ROLES.filter((role) => !(team[role.id]?.seats || 0));
  const headcount = plan.totals.headcount;

  return (
    <div className="cnstr-panel">
      <div className="cnstr-panel__head">
        <p className="eyebrow">
          <span className="eyebrow__num">03</span> Команда
        </p>
        <h2 className="cnstr-panel__title">Кого и сколько будем учить?</h2>
        <p className="cnstr-panel__lead">
          Укажите численность по ролям. «База» — обязательный минимум под требования,
          «Практика» — добавляет продвинутые программы и киберполигон.
        </p>
      </div>

      <div className="cnstr-team-summary" aria-live="polite">
        <div>
          <span className="cnstr-team-summary__value">{headcount}</span>
          <span className="cnstr-team-summary__label">
            {plural(headcount, "сотрудник", "сотрудника", "сотрудников")} в плане
          </span>
        </div>
        <div>
          <span className="cnstr-team-summary__value">{plan.totals.modules}</span>
          <span className="cnstr-team-summary__label">
            {plural(plan.totals.modules, "программа", "программы", "программ")}
          </span>
        </div>
        <div>
          <span className="cnstr-team-summary__value">{hoursLabel(plan.totals.hours)}</span>
          <span className="cnstr-team-summary__label">суммарная нагрузка</span>
        </div>
        <div>
          <span className="cnstr-team-summary__value">{formatMoney(plan.totals.total)}</span>
          <span className="cnstr-team-summary__label">предварительный бюджет</span>
        </div>
      </div>

      {active.length ? (
        <div className="cnstr-role-group">
          <div className="cnstr-role-group__head">
            <h3 className="cnstr-role-group__title">
              В плане <span>{active.length}</span>
            </h3>
            <button type="button" className="cnstr-linkbtn" onClick={onClear}>
              Очистить команду
            </button>
          </div>
          <ul className="cnstr-roles">
            {active.map((role) => {
              const allocation = team[role.id];
              if (!allocation) return null;
              const roleModules = plan.modules.filter((item) => item.roleId === role.id);
              const subtotal = roleModules.reduce((sum, item) => sum + item.subtotal, 0);
              const perSeatHours = roleModules.reduce((sum, item) => sum + item.hoursPerSeat, 0);
              const proAvailable = hasProCourses(role.id, industry);
              return (
                <li key={role.id} className="cnstr-role is-active">
                  <span className="cnstr-role__icon" aria-hidden="true">
                    <Icon name={role.icon} />
                  </span>
                  <div className="cnstr-role__info">
                    <p className="cnstr-role__title">{role.title}</p>
                    <p className="cnstr-role__meta">
                      {roleModules.length}{" "}
                      {plural(roleModules.length, "программа", "программы", "программ")} ·{" "}
                      {perSeatHours ? `${perSeatHours} ч на человека` : "нет программ под требования"}
                    </p>
                  </div>
                  {proAvailable ? (
                    <div className="cnstr-level" role="group" aria-label={`Уровень обучения: ${role.short}`}>
                      <button
                        type="button"
                        className={"cnstr-level__btn" + (allocation.level === "base" ? " is-active" : "")}
                        aria-pressed={allocation.level === "base"}
                        onClick={() => onLevel(role.id, "base")}
                      >
                        База
                      </button>
                      <button
                        type="button"
                        className={"cnstr-level__btn" + (allocation.level === "pro" ? " is-active" : "")}
                        aria-pressed={allocation.level === "pro"}
                        onClick={() => onLevel(role.id, "pro")}
                      >
                        Практика
                      </button>
                    </div>
                  ) : null}
                  <SeatStepper
                    title={role.short}
                    seats={allocation.seats}
                    onChange={(value) => onSeats(role.id, value)}
                    onAdjust={(delta) => onAdjust(role.id, delta)}
                  />
                  <span className="cnstr-role__cost">{formatMoney(subtotal)}</span>
                  <button
                    type="button"
                    className="cnstr-role__remove"
                    aria-label={`Убрать роль: ${role.short}`}
                    onClick={() => onSeats(role.id, 0)}
                  >
                    <Icon name="close" />
                  </button>
                </li>
              );
            })}
          </ul>
        </div>
      ) : (
        <div className="cnstr-empty">
          <Icon name="people" />
          <p>В плане пока никого. Добавьте роли ниже — смета пересчитается сразу.</p>
        </div>
      )}

      {inactive.length ? (
        <div className="cnstr-role-group">
          <div className="cnstr-role-group__head">
            <h3 className="cnstr-role-group__title">
              Добавить в план <span>{inactive.length}</span>
            </h3>
          </div>
          <ul className="cnstr-roles cnstr-roles--add">
            {inactive.map((role) => (
              <li key={role.id} className="cnstr-role">
                <span className="cnstr-role__icon" aria-hidden="true">
                  <Icon name={role.icon} />
                </span>
                <div className="cnstr-role__info">
                  <p className="cnstr-role__title">{role.title}</p>
                  <p className="cnstr-role__meta">{role.description}</p>
                </div>
                <button
                  type="button"
                  className="btn btn--outline btn--sm"
                  onClick={() => onAddRole(role.id)}
                >
                  + {role.defaultSeats} {plural(role.defaultSeats, "место", "места", "мест")}
                </button>
              </li>
            ))}
          </ul>
        </div>
      ) : null}

      <div className="cnstr-panel__foot cnstr-panel__foot--split">
        <button type="button" className="btn btn--outline btn--sm" onClick={onBack}>
          <Icon name="arrowLeft" /> Назад
        </button>
        <button type="button" className="btn btn--brand" onClick={onShowPlan}>
          Смотреть дорожную карту <Icon name="arrow" />
        </button>
      </div>
    </div>
  );
}
