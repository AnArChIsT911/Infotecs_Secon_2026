import {
  COURSES,
  INDUSTRY_BY_ID,
  INDUSTRIES,
  REGULATION_BY_ID,
  REGULATIONS,
  ROLE_BY_ID,
} from "./catalog";
import { formatMoney, formatNumber, hoursLabel, plural } from "./format";
import type {
  ConstructorInput,
  Course,
  CoverageStatus,
  IndustryId,
  Level,
  PlanGap,
  PlanPhase,
  PlannedCourse,
  RegulationCoverage,
  RegulationId,
  RoleId,
  TrainingPlan,
} from "./types";

/** Скидка за объём: считается по уникальному штату, а не по числу мест в модулях. */
export const DISCOUNT_TIERS = [
  { min: 100, rate: 0.12 },
  { min: 50, rate: 0.07 },
  { min: 25, rate: 0.03 },
];

export const PHASE_META = [
  {
    index: 1 as const,
    title: "Фундамент и обязательный минимум",
    window: "Месяцы 1–3",
    goal: "Закрыть базовые требования и снять первичные риски проверки.",
  },
  {
    index: 2 as const,
    title: "Отраслевые требования",
    window: "Месяцы 4–6",
    goal: "Привести процессы и защиту в соответствие профильным приказам.",
  },
  {
    index: 3 as const,
    title: "Технологии и практика",
    window: "Месяцы 7–9",
    goal: "Отработать технологии, инциденты и безопасную разработку.",
  },
  {
    index: 4 as const,
    title: "Поддержка и аудит",
    window: "Месяцы 10–12",
    goal: "Проверить готовность, обучить новичков и зафиксировать результат.",
  },
];

const ROLE_ORDER: RoleId[] = ["ciso", "engineer", "admin", "soc", "dev", "hr", "staff"];

export function createDefaultInput(): ConstructorInput {
  return {
    industry: "cii",
    regulations: [...INDUSTRY_BY_ID.cii.presetRegulations],
    team: {
      ciso: { seats: 1, level: "pro" },
      engineer: { seats: 3, level: "pro" },
      admin: { seats: 2, level: "base" },
      soc: { seats: 2, level: "pro" },
      hr: { seats: 1, level: "base" },
      staff: { seats: 40, level: "base" },
    },
  };
}

function discountRateFor(headcount: number): number {
  for (const tier of DISCOUNT_TIERS) {
    if (headcount >= tier.min) return tier.rate;
  }
  return 0;
}

function planCoursesForRole(
  roleId: RoleId,
  allocation: { seats: number; level: Level },
  selected: Set<RegulationId>,
  industry: IndustryId
): PlannedCourse[] {
  return COURSES.filter((course) => {
    if (!course.roles.includes(roleId)) return false;
    if (course.industries && !course.industries.includes(industry)) return false;
    if (!course.regulations.some((id) => selected.has(id))) return false;
    if (allocation.level === "base" && course.level !== "base") return false;
    return true;
  }).map((course) => {
    const hoursTotal = course.hours * allocation.seats;
    return {
      key: `${course.id}:${roleId}`,
      courseId: course.id,
      title: course.title,
      summary: course.summary,
      roleId,
      seats: allocation.seats,
      hoursPerSeat: course.hours,
      hoursTotal,
      pricePerSeat: course.pricePerSeat,
      subtotal: course.pricePerSeat * allocation.seats,
      phase: course.phase,
      level: course.level,
      format: course.format,
      competency: course.competency,
      regulationIds: course.regulations.filter((id) => selected.has(id)),
    } satisfies PlannedCourse;
  });
}

/**
 * Главная чистая функция фичи: по конфигурации собирает дорожную карту,
 * смету и матрицу соответствия. Используется и в браузере, и в тестах.
 */
export function buildPlan(input: ConstructorInput): TrainingPlan {
  const industry = INDUSTRY_BY_ID[input.industry] || INDUSTRIES[0];
  const selected = new Set<RegulationId>(
    (input.regulations || []).filter((id) => Boolean(REGULATION_BY_ID[id]))
  );

  const allocations = ROLE_ORDER.map((roleId) => {
    const allocation = input.team?.[roleId];
    const seats = Math.max(0, Math.min(5000, Math.round(Number(allocation?.seats) || 0)));
    return {
      roleId,
      seats,
      level: (allocation?.level === "pro" ? "pro" : "base") as Level,
    };
  }).filter((item) => item.seats > 0);

  const modules: PlannedCourse[] = [];
  allocations.forEach((allocation) => {
    modules.push(...planCoursesForRole(allocation.roleId, allocation, selected, industry.id));
  });

  modules.sort((a, b) => {
    if (a.phase !== b.phase) return a.phase - b.phase;
    const roleDelta = ROLE_ORDER.indexOf(a.roleId) - ROLE_ORDER.indexOf(b.roleId);
    if (roleDelta !== 0) return roleDelta;
    return a.title.localeCompare(b.title, "ru");
  });

  const headcount = allocations.reduce((sum, item) => sum + item.seats, 0);
  const seatModules = modules.reduce((sum, item) => sum + item.seats, 0);
  const hours = modules.reduce((sum, item) => sum + item.hoursTotal, 0);
  const subtotal = modules.reduce((sum, item) => sum + item.subtotal, 0);
  const discountRate = discountRateFor(headcount);
  const discount = Math.round(subtotal * discountRate);
  const total = subtotal - discount;
  const perSeat = headcount ? Math.round(total / headcount) : 0;

  const phases: PlanPhase[] = PHASE_META.map((meta) => {
    const phaseModules = modules.filter((item) => item.phase === meta.index);
    const phaseSubtotal = phaseModules.reduce((sum, item) => sum + item.subtotal, 0);
    return {
      index: meta.index,
      title: meta.title,
      window: meta.window,
      goal: meta.goal,
      modules: phaseModules,
      seats: phaseModules.reduce((sum, item) => sum + item.seats, 0),
      hours: phaseModules.reduce((sum, item) => sum + item.hoursTotal, 0),
      subtotal: phaseSubtotal,
      cost: Math.round(phaseSubtotal * (1 - discountRate)),
    };
  });

  const coverage: RegulationCoverage[] = (Array.from(selected) as RegulationId[])
    .map((regulationId) => {
      const regulation = REGULATION_BY_ID[regulationId];
      const requiredRoles = regulation.roles;
      const coveredRoles = requiredRoles.filter((roleId) =>
        modules.some((item) => item.roleId === roleId && item.regulationIds.includes(regulationId))
      );
      const missingRoles = requiredRoles.filter((roleId) => !coveredRoles.includes(roleId));
      const coveragePercent = requiredRoles.length
        ? Math.round((coveredRoles.length / requiredRoles.length) * 100)
        : 0;
      const status: CoverageStatus =
        missingRoles.length === 0 ? "full" : coveragePercent >= 50 ? "partial" : "gap";
      const related = modules.filter((item) => item.regulationIds.includes(regulationId));
      return {
        regulationId,
        coverage: coveragePercent,
        status,
        requiredRoles,
        coveredRoles,
        missingRoles,
        hours: related.reduce((sum, item) => sum + item.hoursTotal, 0),
        seats: related.reduce((sum, item) => sum + item.seats, 0),
      };
    })
    .sort((a, b) => {
      if (a.coverage !== b.coverage) return a.coverage - b.coverage;
      const aHigh = REGULATION_BY_ID[a.regulationId].severity === "high" ? 1 : 0;
      const bHigh = REGULATION_BY_ID[b.regulationId].severity === "high" ? 1 : 0;
      if (aHigh !== bHigh) return bHigh - aHigh;
      return REGULATION_BY_ID[a.regulationId].code.localeCompare(
        REGULATION_BY_ID[b.regulationId].code,
        "ru"
      );
    });

  const gaps: PlanGap[] = [];
  coverage.forEach((item) => {
    item.missingRoles.forEach((roleId) => {
      gaps.push({
        regulationId: item.regulationId,
        roleId,
        recommendedSeats: ROLE_BY_ID[roleId].defaultSeats,
      });
    });
  });

  const weightSum = coverage.reduce(
    (sum, item) => sum + (REGULATION_BY_ID[item.regulationId].severity === "high" ? 1.4 : 1),
    0
  );
  const score = weightSum
    ? Math.round(
        coverage.reduce(
          (sum, item) =>
            sum +
            item.coverage * (REGULATION_BY_ID[item.regulationId].severity === "high" ? 1.4 : 1),
          0
        ) / weightSum
      )
    : 0;

  const insightParts: string[] = [];
  const missingRoleCount = new Set(gaps.map((gap) => gap.roleId)).size;
  if (!modules.length) {
    insightParts.push(
      "Добавьте роли и требования — план и смета соберутся автоматически."
    );
  } else {
    insightParts.push(
      score >= 90
        ? `План закрывает ${score}% требований выбранных регуляторов — этого достаточно для базовой проверки.`
        : `План закрывает ${score}% требований: остались разрывы по ${missingRoleCount} ${plural(
            missingRoleCount,
            "роли",
            "ролям",
            "ролям"
          )}.`
    );
    insightParts.push(
      `Нагрузка — ${formatNumber(hours / Math.max(1, headcount))} ч на сотрудника в год, ${hoursLabel(hours)} суммарно.`
    );
    insightParts.push(
      `Первый квартал потребует ${formatMoney(phases[0]?.cost || 0)} — это 25% бюджета при поквартальной оплате.`
    );
    if (discountRate > 0) {
      insightParts.push(
        `Скидка за объём ${Math.round(discountRate * 100)}% — ${formatMoney(discount)} экономии.`
      );
    }
  }

  return {
    input: {
      industry: industry.id,
      regulations: Array.from(selected),
      team: input.team,
    },
    phases,
    modules,
    totals: {
      headcount,
      modules: modules.length,
      seats: seatModules,
      hours,
      hoursPerSeat: headcount ? Math.round((hours / headcount) * 10) / 10 : 0,
      subtotal,
      discountRate,
      discount,
      total,
      perSeat,
      quarterlyPayment: Math.round(total / 4),
      firstPhaseCost: phases[0]?.cost || 0,
    },
    coverage,
    gaps,
    score,
    insights: insightParts,
  };
}

/** Безопасно приводит внешние данные (URL, localStorage, API) к конфигурации. */
export function sanitizeInput(candidate: unknown): ConstructorInput | null {
  if (!candidate || typeof candidate !== "object") return null;
  const raw = candidate as Record<string, unknown>;
  const industry = raw.industry as IndustryId;
  if (!INDUSTRY_BY_ID[industry]) return null;

  const regulations = Array.isArray(raw.regulations)
    ? (raw.regulations as unknown[])
        .filter((id): id is RegulationId => typeof id === "string" && Boolean(REGULATION_BY_ID[id as RegulationId]))
        .filter((id, index, list) => list.indexOf(id) === index)
    : [];

  const team: ConstructorInput["team"] = {};
  if (raw.team && typeof raw.team === "object") {
    for (const [roleId, value] of Object.entries(raw.team as Record<string, unknown>)) {
      if (!ROLE_BY_ID[roleId as RoleId] || !value || typeof value !== "object") continue;
      const entry = value as Record<string, unknown>;
      const seats = Math.max(0, Math.min(5000, Math.round(Number(entry.seats) || 0)));
      if (!seats) continue;
      team[roleId as RoleId] = {
        seats,
        level: entry.level === "pro" ? "pro" : "base",
      };
    }
  }

  return { industry, regulations, team };
}

/** Идентификатор конфигурации для брифа и заявки: стабильный, без PII. */
export function planId(input: ConstructorInput): string {
  const canonical = JSON.stringify({
    i: input.industry,
    r: [...input.regulations].sort(),
    t: Object.keys(input.team || {})
      .sort()
      .map((roleId) => {
        const entry = input.team[roleId as RoleId];
        return [roleId, entry?.seats || 0, entry?.level || "base"];
      }),
  });
  let hash = 2166136261;
  for (let index = 0; index < canonical.length; index += 1) {
    hash ^= canonical.charCodeAt(index);
    hash = Math.imul(hash, 16777619);
  }
  return `ITX-${(hash >>> 0).toString(36).toUpperCase().padStart(6, "0").slice(-6)}`;
}

export interface BudgetLine {
  courseId: string;
  title: string;
  phase: number;
  seats: number;
  hours: number;
  pricePerSeat: number;
  subtotal: number;
  roles: string[];
}

/** Агрегирует строки плана по программам — для сметы в интерфейсе и PDF. */
export function budgetLines(plan: TrainingPlan): BudgetLine[] {
  const map = new Map<string, BudgetLine>();
  plan.modules.forEach((module) => {
    const line = map.get(module.courseId);
    const role = ROLE_BY_ID[module.roleId].short;
    if (line) {
      line.seats += module.seats;
      line.hours += module.hoursTotal;
      line.subtotal += module.subtotal;
      if (!line.roles.includes(role)) line.roles.push(role);
    } else {
      map.set(module.courseId, {
        courseId: module.courseId,
        title: module.title,
        phase: module.phase,
        seats: module.seats,
        hours: module.hoursTotal,
        pricePerSeat: module.pricePerSeat,
        subtotal: module.subtotal,
        roles: [role],
      });
    }
  });
  return Array.from(map.values()).sort((a, b) => {
    if (a.phase !== b.phase) return a.phase - b.phase;
    return b.subtotal - a.subtotal;
  });
}

export interface PhaseGroupMember {
  roleId: RoleId;
  seats: number;
  subtotal: number;
}

export interface PhaseGroup {
  courseId: string;
  title: string;
  format: string;
  hoursPerSeat: number;
  seats: number;
  hours: number;
  subtotal: number;
  members: PhaseGroupMember[];
}

/** Схлопывает модули квартала по программам: одна строка — один курс. */
export function phaseGroups(phase: PlanPhase): PhaseGroup[] {
  const map = new Map<string, PhaseGroup>();
  phase.modules.forEach((module) => {
    const group = map.get(module.courseId);
    if (group) {
      group.seats += module.seats;
      group.hours += module.hoursTotal;
      group.subtotal += module.subtotal;
      group.members.push({
        roleId: module.roleId,
        seats: module.seats,
        subtotal: module.subtotal,
      });
    } else {
      map.set(module.courseId, {
        courseId: module.courseId,
        title: module.title,
        format: module.format,
        hoursPerSeat: module.hoursPerSeat,
        seats: module.seats,
        hours: module.hoursTotal,
        subtotal: module.subtotal,
        members: [
          {
            roleId: module.roleId,
            seats: module.seats,
            subtotal: module.subtotal,
          },
        ],
      });
    }
  });
  return Array.from(map.values());
}

/** Сколько уникальных ролей ещё не закрыто — для подсказок в интерфейсе. */
export function uncoveredRoles(plan: TrainingPlan): RoleId[] {
  const set = new Set<RoleId>();
  plan.gaps.forEach((gap) => set.add(gap.roleId));
  return Array.from(set);
}

export function coursesForRole(roleId: RoleId): Course[] {
  return COURSES.filter((course) => course.roles.includes(roleId));
}

export function selectedRegulationList(input: ConstructorInput) {
  return REGULATIONS.filter((item) => input.regulations.includes(item.id));
}
