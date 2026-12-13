import test from "node:test";
import assert from "node:assert/strict";

import {
  employeesLabel,
  formatHours,
  formatMoney,
  formatNumber,
  formatPercent,
  hoursLabel,
  modulesLabel,
  plural,
  seatsLabel,
} from "../../src/entities/training-catalog/model/format.ts";

test("русские формы множественного числа", () => {
  const forms = ["место", "места", "мест"];

  assert.equal(plural(1, ...forms), "место");
  assert.equal(plural(2, ...forms), "места");
  assert.equal(plural(4, ...forms), "места");
  assert.equal(plural(5, ...forms), "мест");
  assert.equal(plural(11, ...forms), "мест");
  assert.equal(plural(21, ...forms), "место");
  assert.equal(plural(22, ...forms), "места");
  assert.equal(plural(0, ...forms), "мест");
});

test("деньги форматируются в рублях с разделителями", () => {
  assert.equal(formatMoney(1200), `${formatNumber(1200)} ₽`);
  assert.equal(formatMoney(0), "0 ₽");
  assert.ok(formatMoney(1260000).endsWith("₽"));
  assert.match(formatMoney(1260000), /^1\D?260\D?000\s₽$/u);
});

test("часы, проценты и подписи собираются из чисел", () => {
  assert.match(formatHours(320), /^320\s?ч$/);
  assert.equal(formatPercent(97.4), "97%");
  assert.equal(formatNumber(12345), (12345).toLocaleString("ru-RU"));
  assert.match(hoursLabel(1), /^1\sчас$/);
  assert.match(hoursLabel(2), /^2\sчаса$/);
  assert.match(hoursLabel(5), /^5\sчасов$/);
  assert.match(seatsLabel(21), /^21\sместо$/);
  assert.match(modulesLabel(3), /^3\sпрограммы$/);
  assert.match(employeesLabel(49), /^49\sсотрудников$/);
});
