import { ROLE_BY_ID } from "@/entities/training-catalog/model/catalog";
import {
  employeesLabel,
  formatMoney,
  formatPercent,
  modulesLabel,
  plural,
} from "@/entities/training-catalog/model/format";
import type { RoleId, TrainingPlan } from "@/entities/training-catalog/model/types";
import { SectionHead } from "@/shared/ui/index";
import { Icon } from "@/shared/ui/icons";
import { BudgetTable } from "./BudgetTable";
import { CoveragePanel } from "./CoveragePanel";
import { PlanInsights } from "./PlanInsights";
import { RoadmapTimeline } from "./RoadmapTimeline";

interface Props {
  plan: TrainingPlan;
  onOpenBrief: () => void;
  onLead: () => void;
  onAddRole: (roleId: RoleId, seats: number) => void;
  onAddAllGaps: () => void;
}

export function PlanSection({ plan, onOpenBrief, onLead, onAddRole, onAddAllGaps }: Props) {
  const { totals, gaps } = plan;
  const missingRoles = Array.from(new Set(gaps.map((gap) => gap.roleId)));
  const gapSeats = missingRoles.reduce((sum, roleId) => {
    const seats = Math.max(
      ...gaps.filter((gap) => gap.roleId === roleId).map((gap) => gap.recommendedSeats)
    );
    return sum + seats;
  }, 0);

  return (
    <section className="section cnstr-plan" id="plan" aria-labelledby="plan-title">
      <div className="container">
        <div className="cnstr-plan__head">
          <SectionHead
            num="02"
            eyebrow="Результат"
            title="Дорожная карта обучения"
            titleId="plan-title"
            lead="План собран из программ Академии под выбранные требования. Каждый модуль привязан к роли, кварталу и статье бюджета — это готовый документ для защиты перед руководством."
          />
          <div className="cnstr-plan__actions">
            <button type="button" className="btn btn--accent" onClick={onOpenBrief}>
              <Icon name="doc" /> PDF-бриф для руководства
            </button>
            <button type="button" className="btn btn--outline" onClick={onLead}>
              Отправить в Академию
            </button>
          </div>
        </div>

        <div className="cnstr-kpis">
          <div className="cnstr-kpi">
            <span className="cnstr-kpi__value">{formatMoney(totals.total)}</span>
            <span className="cnstr-kpi__label">бюджет на 12 месяцев</span>
          </div>
          <div className="cnstr-kpi">
            <span className="cnstr-kpi__value">{employeesLabel(totals.headcount)}</span>
            <span className="cnstr-kpi__label">в программе обучения</span>
          </div>
          <div className="cnstr-kpi">
            <span className="cnstr-kpi__value">{modulesLabel(totals.modules)}</span>
            <span className="cnstr-kpi__label">в четырёх кварталах</span>
          </div>
          <div className="cnstr-kpi">
            <span className="cnstr-kpi__value">{formatPercent(plan.score)}</span>
            <span className="cnstr-kpi__label">готовность к проверке</span>
          </div>
        </div>

        {gaps.length ? (
          <div className="cnstr-gapbanner">
            <div className="cnstr-gapbanner__text">
              <p className="cnstr-gapbanner__title">
                <Icon name="info" /> {missingRoles.length}{" "}
                {plural(missingRoles.length, "роль не закрыта", "роли не закрыты", "ролей не закрыто")}
              </p>
              <p>
                Регуляторы обязывают обучать:{" "}
                {missingRoles.map((roleId) => ROLE_BY_ID[roleId].short).join(", ")}. Добавьте их в
                план, чтобы убрать разрывы и повысить готовность.
              </p>
            </div>
            <button type="button" className="btn btn--brand" onClick={onAddAllGaps}>
              Добавить {missingRoles.length} {plural(missingRoles.length, "роль", "роли", "ролей")} · +
              {gapSeats} {plural(gapSeats, "место", "места", "мест")}
            </button>
          </div>
        ) : null}

        <div className="cnstr-plan__grid">
          <div className="cnstr-plan__main">
            <RoadmapTimeline plan={plan} />
          </div>
          <div className="cnstr-plan__side">
            <CoveragePanel plan={plan} onAddRole={onAddRole} />
            <PlanInsights plan={plan} />
          </div>
        </div>

        <BudgetTable plan={plan} />

        <div className="cnstr-plan__cta">
          <div>
            <h3>Готовы защитить этот план перед руководством?</h3>
            <p>
              Скачайте бриф с исходными данными, дорожной картой, сметой и матрицей соответствия —
              или отправьте конфигурацию в Академию, и мы подготовим коммерческое предложение.
            </p>
          </div>
          <div className="cnstr-plan__cta-actions">
            <button type="button" className="btn btn--accent btn--lg" onClick={onOpenBrief}>
              <Icon name="doc" /> Скачать PDF-бриф
            </button>
            <button type="button" className="btn btn--ghost-light btn--lg" onClick={onLead}>
              Обсудить с экспертом
            </button>
          </div>
        </div>
      </div>
    </section>
  );
}
