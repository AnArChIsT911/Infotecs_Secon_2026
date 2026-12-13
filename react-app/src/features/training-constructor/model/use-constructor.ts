import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { INDUSTRY_BY_ID } from "@/entities/training-catalog/model/catalog";
import { buildPlan, createDefaultInput } from "@/entities/training-catalog/model/build-plan";
import type {
  ConstructorInput,
  IndustryId,
  Level,
  RegulationId,
  RoleId,
} from "@/entities/training-catalog/model/types";
import { decodeInput, encodeInput } from "./url-state";

const STORAGE_KEY = "infotecs.constructor.v1";
const MAX_SEATS = 5000;

export type ConstructorStep = 1 | 2 | 3;

export interface ConstructorController {
  input: ConstructorInput;
  plan: ReturnType<typeof buildPlan>;
  step: ConstructorStep;
  setStep: (step: ConstructorStep) => void;
  nextStep: () => void;
  prevStep: () => void;
  setIndustry: (id: IndustryId) => void;
  toggleRegulation: (id: RegulationId) => void;
  selectMandatory: () => void;
  setRoleSeats: (roleId: RoleId, seats: number) => void;
  adjustSeats: (roleId: RoleId, delta: number) => void;
  setRoleLevel: (roleId: RoleId, level: Level) => void;
  addRole: (roleId: RoleId, seats?: number) => void;
  removeRole: (roleId: RoleId) => void;
  clearTeam: () => void;
  reset: () => void;
  share: () => Promise<void>;
  copyState: "idle" | "copied" | "error";
  restored: boolean;
  /** Готовность шагов: отрасль / требования / команда. */
  stepDone: Record<ConstructorStep, boolean>;
}

function clampSeats(value: number): number {
  return Math.max(0, Math.min(MAX_SEATS, Math.round(Number(value) || 0)));
}

/**
 * Состояние конструктора.
 *
 * Первый рендер всегда одинаковый (базовая конфигурация) — это важно для
 * гидратации статически сгенерированной страницы. Сохранённую конфигурацию
 * и query-параметры применяем в эффекте уже после монтирования.
 */
export function useConstructor(): ConstructorController {
  const [input, setInput] = useState<ConstructorInput>(createDefaultInput);
  const [step, setStepState] = useState<ConstructorStep>(1);
  const [restored, setRestored] = useState(false);
  const [copyState, setCopyState] = useState<"idle" | "copied" | "error">("idle");
  const copyTimer = useRef<number | null>(null);

  useEffect(() => {
    let next: ConstructorInput | null = null;
    try {
      next = decodeInput(window.location.search);
    } catch {
      next = null;
    }
    if (!next) {
      try {
        const raw = window.localStorage.getItem(STORAGE_KEY);
        if (raw) next = decodeInput(`?${raw}`) || null;
      } catch {
        next = null;
      }
    }
    if (next) setInput(next);
    setRestored(true);
  }, []);

  useEffect(() => {
    if (!restored) return undefined;
    const timer = window.setTimeout(() => {
      try {
        window.localStorage.setItem(STORAGE_KEY, encodeInput(input));
      } catch {
        /* приватный режим — не критично */
      }
    }, 250);
    return () => window.clearTimeout(timer);
  }, [input, restored]);

  useEffect(() => {
    if (!restored) return undefined;
    const timer = window.setTimeout(() => {
      try {
        const query = new URLSearchParams(encodeInput(input));
        /* UTM-метки не должны теряться при пересборке query. */
        const current = new URLSearchParams(window.location.search);
        ["utm_source", "utm_medium", "utm_campaign", "utm_term", "utm_content", "yclid"].forEach(
          (key) => {
            const value = current.get(key);
            if (value) query.set(key, value);
          }
        );
        const nextUrl = `${window.location.pathname}?${query.toString()}${window.location.hash}`;
        window.history.replaceState(window.history.state, "", nextUrl);
      } catch {
        /* history недоступен — план всё равно работает */
      }
    }, 350);
    return () => window.clearTimeout(timer);
  }, [input, restored]);

  useEffect(
    () => () => {
      if (copyTimer.current) window.clearTimeout(copyTimer.current);
    },
    []
  );

  const plan = useMemo(() => buildPlan(input), [input]);

  const setIndustry = useCallback((id: IndustryId) => {
    const industry = INDUSTRY_BY_ID[id];
    if (!industry) return;
    setInput((prev) => ({
      ...prev,
      industry: id,
      regulations: [...industry.presetRegulations],
    }));
  }, []);

  const toggleRegulation = useCallback((id: RegulationId) => {
    setInput((prev) => {
      const has = prev.regulations.includes(id);
      return {
        ...prev,
        regulations: has
          ? prev.regulations.filter((item) => item !== id)
          : [...prev.regulations, id],
      };
    });
  }, []);

  const selectMandatory = useCallback(() => {
    setInput((prev) => ({
      ...prev,
      regulations: [...INDUSTRY_BY_ID[prev.industry].presetRegulations],
    }));
  }, []);

  const setRoleSeats = useCallback((roleId: RoleId, seats: number) => {
    setInput((prev) => {
      const nextSeats = clampSeats(seats);
      const team = { ...prev.team };
      if (nextSeats === 0) {
        delete team[roleId];
      } else {
        team[roleId] = { seats: nextSeats, level: prev.team[roleId]?.level || "base" };
      }
      return { ...prev, team };
    });
  }, []);

  const adjustSeats = useCallback((roleId: RoleId, delta: number) => {
    setInput((prev) => {
      const current = prev.team[roleId]?.seats || 0;
      const nextSeats = clampSeats(current + delta);
      const team = { ...prev.team };
      if (nextSeats === 0) {
        delete team[roleId];
      } else {
        team[roleId] = { seats: nextSeats, level: prev.team[roleId]?.level || "base" };
      }
      return { ...prev, team };
    });
  }, []);

  const setRoleLevel = useCallback((roleId: RoleId, level: Level) => {
    setInput((prev) => {
      const current = prev.team[roleId];
      if (!current) return prev;
      return {
        ...prev,
        team: { ...prev.team, [roleId]: { ...current, level } },
      };
    });
  }, []);

  const addRole = useCallback((roleId: RoleId, seats?: number) => {
    setInput((prev) => {
      const current = prev.team[roleId]?.seats || 0;
      const nextSeats = clampSeats(Math.max(current, seats || 0));
      if (!nextSeats) return prev;
      return {
        ...prev,
        team: {
          ...prev.team,
          [roleId]: { seats: nextSeats, level: prev.team[roleId]?.level || "base" },
        },
      };
    });
  }, []);

  const removeRole = useCallback((roleId: RoleId) => {
    setInput((prev) => {
      const team = { ...prev.team };
      delete team[roleId];
      return { ...prev, team };
    });
  }, []);

  const clearTeam = useCallback(() => {
    setInput((prev) => ({ ...prev, team: {} }));
  }, []);

  const reset = useCallback(() => {
    setInput(createDefaultInput());
    setStepState(1);
  }, []);

  const setStep = useCallback((next: ConstructorStep) => {
    setStepState(next);
    if (typeof window !== "undefined") {
      const target = document.getElementById("constructor");
      if (target) target.scrollIntoView({ block: "start" });
    }
  }, []);

  const nextStep = useCallback(() => {
    setStepState((prev) => (prev < 3 ? ((prev + 1) as ConstructorStep) : prev));
  }, []);

  const prevStep = useCallback(() => {
    setStepState((prev) => (prev > 1 ? ((prev - 1) as ConstructorStep) : prev));
  }, []);

  const share = useCallback(async () => {
    if (typeof window === "undefined") return;
    const url = new URL(window.location.href);
    url.search = encodeInput(input);
    url.hash = "";
    const text = url.toString();
    let copied = false;
    try {
      if (navigator.clipboard && window.isSecureContext) {
        await navigator.clipboard.writeText(text);
        copied = true;
      }
    } catch {
      copied = false;
    }
    if (!copied) {
      try {
        const area = document.createElement("textarea");
        area.value = text;
        area.setAttribute("readonly", "true");
        area.style.position = "fixed";
        area.style.top = "0";
        area.style.opacity = "0";
        document.body.appendChild(area);
        area.select();
        copied = document.execCommand("copy");
        document.body.removeChild(area);
      } catch {
        copied = false;
      }
    }
    setCopyState(copied ? "copied" : "error");
    if (copyTimer.current) window.clearTimeout(copyTimer.current);
    copyTimer.current = window.setTimeout(() => setCopyState("idle"), 2600);
  }, [input]);

  const stepDone = useMemo(
    () => ({
      1: Boolean(input.industry),
      2: input.regulations.length > 0,
      3: plan.totals.headcount > 0,
    }),
    [input.industry, input.regulations.length, plan.totals.headcount]
  );

  return {
    input,
    plan,
    step,
    setStep,
    nextStep,
    prevStep,
    setIndustry,
    toggleRegulation,
    selectMandatory,
    setRoleSeats,
    adjustSeats,
    setRoleLevel,
    addRole,
    removeRole,
    clearTeam,
    reset,
    share,
    copyState,
    restored,
    stepDone,
  };
}
