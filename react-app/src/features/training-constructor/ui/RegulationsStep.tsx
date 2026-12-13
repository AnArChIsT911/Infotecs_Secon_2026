import {
  COURSES,
  INDUSTRY_BY_ID,
  mandatoryRegulations,
  optionalRegulations,
} from "@/entities/training-catalog/model/catalog";
import { plural } from "@/entities/training-catalog/model/format";
import type { IndustryId, Regulation, RegulationId } from "@/entities/training-catalog/model/types";
import { Icon } from "@/shared/ui/icons";

interface Props {
  industry: IndustryId;
  selected: RegulationId[];
  onToggle: (id: RegulationId) => void;
  onSelectMandatory: () => void;
  onNext: () => void;
  onBack: () => void;
}

function coursesCount(regulation: Regulation): number {
  return COURSES.filter((course) => course.regulations.includes(regulation.id)).length;
}

function RegulationCard({
  regulation,
  selected,
  mandatory,
  onToggle,
}: {
  regulation: Regulation;
  selected: boolean;
  mandatory: boolean;
  onToggle: (id: RegulationId) => void;
}) {
  const programs = coursesCount(regulation);
  return (
    <label className={"cnstr-reg" + (selected ? " is-selected" : "")}>
      <input
        className="visually-hidden"
        type="checkbox"
        checked={selected}
        onChange={() => onToggle(regulation.id)}
      />
      <span className="cnstr-reg__check" aria-hidden="true">
        <Icon name="check" />
      </span>
      <span className="cnstr-reg__body">
        <span className="cnstr-reg__top">
          <span className="cnstr-reg__code">{regulation.code}</span>
          {mandatory ? <span className="chip chip--brand">Обязательно</span> : null}
          {regulation.severity === "high" ? (
            <span className="cnstr-reg__severity">Высокий приоритет</span>
          ) : null}
        </span>
        <span className="cnstr-reg__title">{regulation.title}</span>
        <span className="cnstr-reg__summary">{regulation.summary}</span>
        <span className="cnstr-reg__meta">
          {regulation.authority} · {regulation.roles.length}{" "}
          {plural(regulation.roles.length, "роль", "роли", "ролей")} · {programs}{" "}
          {plural(programs, "программа", "программы", "программ")}
        </span>
      </span>
    </label>
  );
}

export function RegulationsStep({
  industry,
  selected,
  onToggle,
  onSelectMandatory,
  onNext,
  onBack,
}: Props) {
  const mandatory = mandatoryRegulations(industry);
  const optional = optionalRegulations(industry);
  const selectedCount = selected.length;

  return (
    <div className="cnstr-panel">
      <div className="cnstr-panel__head">
        <p className="eyebrow">
          <span className="eyebrow__num">02</span> Требования
        </p>
        <h2 className="cnstr-panel__title">Какие требования нужно закрыть?</h2>
        <p className="cnstr-panel__lead">
          Для отрасли «{INDUSTRY_BY_ID[industry].title}» обязательны {mandatory.length}{" "}
          {plural(mandatory.length, "регулятор", "регулятора", "регуляторов")}. Отметьте
          дополнительные, если они применимы к вашей организации.
        </p>
      </div>

      <fieldset className="cnstr-fieldset">
        <legend className="cnstr-group-title">
          Обязательные для отрасли
          <span className="cnstr-group-title__count">{mandatory.length}</span>
        </legend>
        <div className="cnstr-reg-list">
          {mandatory.map((regulation) => (
            <RegulationCard
              key={regulation.id}
              regulation={regulation}
              mandatory
              selected={selected.includes(regulation.id)}
              onToggle={onToggle}
            />
          ))}
        </div>
      </fieldset>

      <fieldset className="cnstr-fieldset">
        <legend className="cnstr-group-title">
          Дополнительно
          <span className="cnstr-group-title__count">{optional.length}</span>
        </legend>
        <div className="cnstr-reg-list">
          {optional.map((regulation) => (
            <RegulationCard
              key={regulation.id}
              regulation={regulation}
              mandatory={false}
              selected={selected.includes(regulation.id)}
              onToggle={onToggle}
            />
          ))}
        </div>
      </fieldset>

      <div className="cnstr-panel__foot cnstr-panel__foot--split">
        <div className="cnstr-foot-actions">
          <button type="button" className="btn btn--outline btn--sm" onClick={onBack}>
            <Icon name="arrowLeft" /> Назад
          </button>
          <button type="button" className="cnstr-linkbtn" onClick={onSelectMandatory}>
            Вернуть обязательные
          </button>
        </div>
        <div className="cnstr-foot-actions">
          <span className="cnstr-hint cnstr-hint--compact" aria-live="polite">
            Выбрано {selectedCount} из {mandatory.length + optional.length}
          </span>
          <button type="button" className="btn btn--brand" onClick={onNext}>
            К команде <Icon name="arrow" />
          </button>
        </div>
      </div>
    </div>
  );
}
