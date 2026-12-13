import { INDUSTRIES, mandatoryRegulations } from "@/entities/training-catalog/model/catalog";
import { plural } from "@/entities/training-catalog/model/format";
import type { IndustryId } from "@/entities/training-catalog/model/types";
import { Icon } from "@/shared/ui/icons";

interface Props {
  value: IndustryId;
  onChange: (id: IndustryId) => void;
  onNext: () => void;
}

export function IndustryStep({ value, onChange, onNext }: Props) {
  return (
    <div className="cnstr-panel">
      <div className="cnstr-panel__head">
        <p className="eyebrow">
          <span className="eyebrow__num">01</span> Отрасль
        </p>
        <h2 className="cnstr-panel__title">В какой отрасли работает компания?</h2>
        <p className="cnstr-panel__lead">
          От отрасли зависит набор обязательных регуляторов и отраслевых практик. Мы подставим
          требования автоматически — их можно скорректировать на следующем шаге.
        </p>
      </div>

      <fieldset className="cnstr-fieldset">
        <legend className="visually-hidden">Выбор отрасли</legend>
        <div className="cnstr-industry-grid">
          {INDUSTRIES.map((industry) => {
            const selected = industry.id === value;
            const mandatory = mandatoryRegulations(industry.id);
            return (
              <label
                key={industry.id}
                className={"cnstr-industry" + (selected ? " is-selected" : "")}
              >
                <input
                  className="visually-hidden"
                  type="radio"
                  name="industry"
                  value={industry.id}
                  checked={selected}
                  onChange={() => onChange(industry.id)}
                />
                <span className="cnstr-industry__top">
                  <span className="cnstr-industry__icon" aria-hidden="true">
                    <Icon name={industry.icon} />
                  </span>
                  <span className="cnstr-industry__check" aria-hidden="true">
                    <Icon name="check" />
                  </span>
                </span>
                <span className="cnstr-industry__title">{industry.title}</span>
                <span className="cnstr-industry__short">{industry.short}</span>
                <span className="cnstr-industry__desc">{industry.description}</span>
                <span className="cnstr-industry__meta">
                  {mandatory.length}{" "}
                  {plural(mandatory.length, "обязательный регулятор", "обязательных регулятора", "обязательных регуляторов")}
                </span>
              </label>
            );
          })}
        </div>
      </fieldset>

      <div className="cnstr-panel__foot">
        <p className="cnstr-hint">
          <Icon name="info" />
          Для КИИ по умолчанию выбраны 187-ФЗ, приказы ФСТЭК №235 и ФСБ №378.
        </p>
        <button type="button" className="btn btn--brand" onClick={onNext}>
          К требованиям <Icon name="arrow" />
        </button>
      </div>
    </div>
  );
}
