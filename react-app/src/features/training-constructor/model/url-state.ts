import { REGULATION_BY_ID, ROLE_BY_ID } from "@/entities/training-catalog/model/catalog";
import { sanitizeInput } from "@/entities/training-catalog/model/build-plan";
import type { ConstructorInput, Level, RegulationId, RoleId } from "@/entities/training-catalog/model/types";

const ROLE_ORDER: RoleId[] = ["ciso", "engineer", "admin", "soc", "dev", "hr", "staff"];

/**
 * Конфигурация живёт в query-параметрах: ссылку можно отправить HR или
 * руководителю, и он увидит ровно тот же план и смету.
 *
 *   /constructor/?i=cii&r=187fz,152fz&t=ciso-1-pro,staff-40-base
 */
export function encodeInput(input: ConstructorInput): string {
  const params = new URLSearchParams();
  params.set("i", input.industry);
  params.set("r", input.regulations.join(","));
  const team = ROLE_ORDER.map((roleId) => {
    const entry = input.team[roleId];
    if (!entry || !entry.seats) return null;
    return `${roleId}-${entry.seats}-${entry.level}`;
  })
    .filter(Boolean)
    .join(",");
  if (team) params.set("t", team);
  return params.toString();
}

export function decodeInput(search: string): ConstructorInput | null {
  const params = new URLSearchParams(search);
  const industry = params.get("i");
  if (!industry) return null;

  const regulations = (params.get("r") || "")
    .split(",")
    .map((id) => id.trim())
    .filter((id): id is RegulationId => Boolean(REGULATION_BY_ID[id as RegulationId]));

  const team: ConstructorInput["team"] = {};
  (params.get("t") || "")
    .split(",")
    .forEach((chunk) => {
      const [roleId, seatsRaw, levelRaw] = chunk.split("-");
      if (!ROLE_BY_ID[roleId as RoleId]) return;
      const seats = Math.max(0, Math.min(5000, Math.round(Number(seatsRaw) || 0)));
      if (!seats) return;
      team[roleId as RoleId] = {
        seats,
        level: (levelRaw === "pro" ? "pro" : "base") as Level,
      };
    });

  return sanitizeInput({ industry, regulations, team });
}
