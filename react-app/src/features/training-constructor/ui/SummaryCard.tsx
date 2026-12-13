import { REGULATION_BY_ID } from "@/entities/training-catalog/model/catalog";
import { formatMoney, formatPercent, hoursLabel, plural } from "@/entities/training-catalog/model/format";
import type { TrainingPlan } from "@/entities/training-catalog/model/types";
import { Icon } from "@/shared/ui/icons";

interface Props {
  plan: TrainingPlan;
  onOpenBrief: () => void;
  onShare: () => void;
  onLead: () => void;
  copyState: "idle" | "copied" | "error";
}

const RING_RADIUS = 34;
const RING_LENGTH = 2 * Math.PI * RING_RADIUS;

export function SummaryCard({ plan, onOpenBrief, onShare, onLead, copyState }: Props) {
  const { totals, coverage, score } = plan;
  const empty = totals.modules === 0;
  const topCoverage = coverage.slice(0, 3);
  const ringOffset = RING_LENGTH - (Math.min(100, Math.max(0, score)) / 100) * RING_LENGTH;

  return (
    <aside className="cnstr-summary" aria-label="Предварительный расчёт">
      <div className="cnstr-summary__head">
        <p className="cnstr-summary__eyebrow">Предварительный расчёт</p>
        <p className="cnstr-summary__total" aria-live="polite">
          {formatMoney(totals.total)}
        </p>
        <p className="cnstr-summary__per">
          {empty
            ? "Добавьте роли и требования"
            : `${formatMoney(totals.perSeat)} на сотрудника · ${totals.headcount} ${plural(
                totals.headcount,
                "человек",
                "человека",
                "человек"
              )}`}
        </p>
        {totals.discountRate > 0 ? (
          <p className="cnstr-summary__discount">
            Скидка за объём {Math.round(totals.discountRate * 100)}% · экономия{" "}
            {formatMoney(totals.discount)}
          </p>
        ) : null}
      </div>

      <dl className="cnstr-summary__rows">
        <div>
          <dt>Программ в плане</dt>
          <dd>{totals.modules}</dd>
        </div>
        <div>
          <dt>Нагрузка</dt>
          <dd>{hoursLabel(totals.hours)}</dd>
        </div>
        <div>
          <dt>Срок</dt>
          <dd>12 месяцев · 4 квартала</dd>
        </div>
        <div>
          <dt>Первый квартал</dt>
          <dd>{formatMoney(totals.firstPhaseCost)}</dd>
        </div>
      </dl>

      <div className="cnstr-summary__coverage">
        <div className="cnstr-score">
          <svg viewBox="0 0 84 84" width="84" height="84" aria-hidden="true">
            <circle className="cnstr-score__track" cx="42" cy="42" r={RING_RADIUS} />
            <circle
              className="cnstr-score__value"
              cx="42"
              cy="42"
              r={RING_RADIUS}
              strokeDasharray={RING_LENGTH}
              strokeDashoffset={ringOffset}
            />
          </svg>
          <span className="cnstr-score__label">
            <strong>{formatPercent(score)}</strong>
            <span>готовность</span>
          </span>
        </div>
        <ul className="cnstr-coverage-list">
          {topCoverage.map((item) => {
            const regulation = REGULATION_BY_ID[item.regulationId];
            return (
              <li key={item.regulationId}>
                <span className="cnstr-coverage-list__code">{regulation.code}</span>
                <span className="cnstr-coverage-list__bar" aria-hidden="true">
                  <span style={{ width: `${item.coverage}%` }} />
                </span>
                <span className="cnstr-coverage-list__value">{formatPercent(item.coverage)}</span>
              </li>
            );
          })}
          {!topCoverage.length ? (
            <li className="cnstr-coverage-list__empty">Выберите требования регуляторов</li>
          ) : null}
        </ul>
      </div>

      <div className="cnstr-summary__actions">
        <button
          type="button"
          className="btn btn--accent btn--block"
          onClick={onOpenBrief}
          disabled={empty}
        >
          <Icon name="doc" /> Скачать PDF-бриф
        </button>
        <button
          type="button"
          className="btn btn--ghost-light btn--block"
          onClick={onLead}
          disabled={empty}
        >
          Отправить в Академию
        </button>
        <button type="button" className="cnstr-share" onClick={onShare}>
          <Icon name="external" />
          {copyState === "copied"
            ? "Ссылка скопирована"
            : copyState === "error"
              ? "Не удалось скопировать"
              : "Поделиться конфигурацией"}
        </button>
      </div>

      <p className="cnstr-summary__note">
        Расчёт предварительный: финальную смету и график зафиксируем после согласования состава
        групп. Цены — ориентиры Академии на 2026 год.
      </p>
    </aside>
  );
}
