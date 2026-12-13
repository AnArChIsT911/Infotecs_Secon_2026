import { INDUSTRY_BY_ID } from "@/entities/training-catalog/model/catalog";
import type { TrainingPlan } from "@/entities/training-catalog/model/types";
import { Icon } from "@/shared/ui/icons";

interface Props {
  plan: TrainingPlan;
}

export function PlanInsights({ plan }: Props) {
  const industry = INDUSTRY_BY_ID[plan.input.industry];
  return (
    <div className="cnstr-insights">
      <h3 className="cnstr-insights__title">Что это значит для бюджета</h3>
      <ul className="cnstr-insights__list">
        {plan.insights.map((insight) => (
          <li key={insight}>
            <Icon name="check" />
            <span>{insight}</span>
          </li>
        ))}
      </ul>
      <p className="cnstr-insights__risk">
        <Icon name="shield" />
        <span>
          <strong>{industry.title}:</strong> {industry.riskNote}
        </span>
      </p>
    </div>
  );
}
