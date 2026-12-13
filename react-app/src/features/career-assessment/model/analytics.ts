/**
 * Лёгкие события навигатора. Не подключают внешнюю аналитику: складывают
 * событие в window.dataLayer (если он есть) и в CustomEvent career:event.
 * Так фичу можно связать с любым трекером без правок компонентов.
 */

export type CareerEventName =
  | "start"
  | "answer"
  | "complete"
  | "role_switch"
  | "copy"
  | "print"
  | "restart";

export function trackCareerEvent(
  name: CareerEventName,
  payload: Record<string, unknown> = {}
): void {
  if (typeof window === "undefined") return;
  const detail = { event: `career_${name}`, ...payload, at: new Date().toISOString() };
  try {
    window.dispatchEvent(new CustomEvent("career:event", { detail }));
    const dataLayer = (window as any).dataLayer;
    if (Array.isArray(dataLayer)) dataLayer.push(detail);
  } catch {
    /* аналитика не должна ломать сценарий */
  }
}
