const RUB = new Intl.NumberFormat("ru-RU", { maximumFractionDigits: 0 });
const NUM = new Intl.NumberFormat("ru-RU");

export function formatMoney(value: number): string {
  return `${RUB.format(Math.round(Number(value) || 0))} ₽`;
}

export function formatNumber(value: number): string {
  return NUM.format(Math.round(Number(value) || 0));
}

export function formatPercent(value: number): string {
  return `${Math.round(Number(value) || 0)}%`;
}

export function formatHours(value: number): string {
  return `${formatNumber(value)} ч`;
}

/** Русская форма множественного числа: 1 место / 2 места / 5 мест. */
export function plural(count: number, one: string, few: string, many: string): string {
  const n = Math.abs(Math.round(Number(count) || 0)) % 100;
  const n1 = n % 10;
  if (n > 10 && n < 20) return many;
  if (n1 > 1 && n1 < 5) return few;
  if (n1 === 1) return one;
  return many;
}

export function seatsLabel(count: number): string {
  return `${formatNumber(count)} ${plural(count, "место", "места", "мест")}`;
}

export function hoursLabel(count: number): string {
  return `${formatNumber(count)} ${plural(count, "час", "часа", "часов")}`;
}

export function modulesLabel(count: number): string {
  return `${formatNumber(count)} ${plural(count, "программа", "программы", "программ")}`;
}

export function employeesLabel(count: number): string {
  return `${formatNumber(count)} ${plural(count, "сотрудник", "сотрудника", "сотрудников")}`;
}
