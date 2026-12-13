/**
 * Доменные типы конструктора обучения.
 *
 * Слой entities намеренно не знает ничего о React: каталог и расчёты — это
 * чистые данные и функции. Их использует фича конструктора, страница и
 * печатный бриф.
 */

export type IndustryId = "cii" | "finance" | "gov" | "it";

export type RegulationId =
  | "152fz"
  | "187fz"
  | "fstec17"
  | "fstec21"
  | "fstec235"
  | "fsb378"
  | "fsb66"
  | "cbr757"
  | "gost57580"
  | "149fz"
  | "63fz";

export type RoleId = "ciso" | "engineer" | "admin" | "soc" | "dev" | "hr" | "staff";

/** Базовый трек — обязательный минимум, продвинутый — практика и углубление. */
export type Level = "base" | "pro";

export type PhaseIndex = 1 | 2 | 3 | 4;

export type Severity = "high" | "medium";

export interface Industry {
  id: IndustryId;
  title: string;
  short: string;
  description: string;
  icon: string;
  /** Регуляторы, которые подставляются при выборе отрасли. */
  presetRegulations: RegulationId[];
  /** Ключевые последствия несоответствия — для блока рисков. */
  riskNote: string;
}

export interface Regulation {
  id: RegulationId;
  /** Как ссылаться в интерфейсе: «152-ФЗ», «Приказ ФСТЭК №21». */
  code: string;
  title: string;
  authority: string;
  summary: string;
  /** Кого регулятор обязывает обучать. */
  roles: RoleId[];
  /** Отрасли, для которых требование обязательное. */
  mandatoryFor: IndustryId[];
  severity: Severity;
  /** Что проверяет регулятор — короткая формулировка для матрицы. */
  scope: string;
}

export interface Role {
  id: RoleId;
  title: string;
  short: string;
  description: string;
  icon: string;
  /** Типичный размер группы при добавлении роли в план. */
  defaultSeats: number;
}

export interface Course {
  id: string;
  title: string;
  summary: string;
  /** Академические часы на одного слушателя. */
  hours: number;
  /** Стоимость одного места, ₽. */
  pricePerSeat: number;
  roles: RoleId[];
  regulations: RegulationId[];
  /** Если не задано — курс подходит любой отрасли. */
  industries?: IndustryId[];
  level: Level;
  phase: PhaseIndex;
  format: string;
  /** Компетенция, которую закрывает курс. */
  competency: string;
}

export interface RoleAllocation {
  seats: number;
  level: Level;
}

export interface ConstructorInput {
  industry: IndustryId;
  regulations: RegulationId[];
  team: Partial<Record<RoleId, RoleAllocation>>;
}

export interface PlannedCourse {
  /** Уникальный ключ строки плана: курс + роль. */
  key: string;
  courseId: string;
  title: string;
  summary: string;
  roleId: RoleId;
  seats: number;
  hoursPerSeat: number;
  hoursTotal: number;
  pricePerSeat: number;
  subtotal: number;
  phase: PhaseIndex;
  level: Level;
  format: string;
  competency: string;
  regulationIds: RegulationId[];
}

export interface PlanPhase {
  index: PhaseIndex;
  title: string;
  window: string;
  goal: string;
  modules: PlannedCourse[];
  seats: number;
  hours: number;
  subtotal: number;
  cost: number;
}

export type CoverageStatus = "full" | "partial" | "gap";

export interface RegulationCoverage {
  regulationId: RegulationId;
  coverage: number;
  status: CoverageStatus;
  requiredRoles: RoleId[];
  coveredRoles: RoleId[];
  missingRoles: RoleId[];
  hours: number;
  seats: number;
}

export interface PlanGap {
  regulationId: RegulationId;
  roleId: RoleId;
  /** Минимальное число мест, которое закроет разрыв. */
  recommendedSeats: number;
}

export interface PlanTotals {
  headcount: number;
  modules: number;
  seats: number;
  hours: number;
  hoursPerSeat: number;
  subtotal: number;
  discountRate: number;
  discount: number;
  total: number;
  perSeat: number;
  quarterlyPayment: number;
  firstPhaseCost: number;
}

export interface TrainingPlan {
  input: ConstructorInput;
  phases: PlanPhase[];
  modules: PlannedCourse[];
  totals: PlanTotals;
  coverage: RegulationCoverage[];
  gaps: PlanGap[];
  /** 0–100: взвешенная готовность к проверке регуляторов. */
  score: number;
  /** Короткие выводы для брифа и блока «Что это значит». */
  insights: string[];
}

export interface LeadPayload {
  name: string;
  company: string;
  position?: string;
  email: string;
  phone?: string;
  consent: boolean;
  comment?: string;
  input: ConstructorInput;
  totals: Pick<
    PlanTotals,
    "headcount" | "modules" | "hours" | "total" | "perSeat" | "discountRate"
  >;
  coverage: Array<{ regulationId: RegulationId; coverage: number; status: CoverageStatus }>;
  /** Идентификатор конфигурации, чтобы связать заявку и бриф. */
  planId: string;
}
