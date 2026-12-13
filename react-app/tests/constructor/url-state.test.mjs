import test from "node:test";
import assert from "node:assert/strict";

import { decodeInput, encodeInput } from "../../src/features/training-constructor/model/url-state.ts";

const INPUT = {
  industry: "finance",
  regulations: ["152fz", "cbr757"],
  team: {
    ciso: { seats: 1, level: "pro" },
    staff: { seats: 40, level: "base" },
  },
};

test("конфигурация переживает encode → decode без потерь", () => {
  const query = encodeInput(INPUT);
  assert.match(query, /(^|&)i=finance(&|$)/);
  assert.match(query, /r=152fz%2Ccbr757|r=152fz,cbr757/);

  const restored = decodeInput(`?${query}`);
  assert.deepEqual(restored, INPUT);
});

test("пустой или битый query не восстанавливается", () => {
  assert.equal(decodeInput(""), null);
  assert.equal(decodeInput("?r=152fz"), null);
  assert.equal(decodeInput("?i=unknown"), null);
});

test("неизвестные регуляторы и роли отбрасываются", () => {
  const restored = decodeInput("?i=cii&r=152fz,unknown,187fz&t=ciso-1-pro,ghost-3-base,staff-10-base");
  assert.ok(restored);
  assert.deepEqual(restored.regulations, ["152fz", "187fz"]);
  assert.deepEqual(restored.team.ciso, { seats: 1, level: "pro" });
  assert.deepEqual(restored.team.staff, { seats: 10, level: "base" });
  assert.equal(restored.team.ghost, undefined);
});

test("численность ограничена, нулевые места и неизвестный уровень нормализуются", () => {
  const restored = decodeInput("?i=it&r=152fz&t=staff-99999-base,admin-0-base,hr-3-unknown");
  assert.ok(restored);
  assert.equal(restored.team.staff.seats, 5000);
  assert.equal(restored.team.admin, undefined);
  assert.equal(restored.team.hr.level, "base");
});

test("encode не выводит роли без мест", () => {
  const query = encodeInput({
    industry: "cii",
    regulations: [],
    team: { ciso: { seats: 0, level: "pro" }, soc: { seats: 2, level: "base" } },
  });
  const params = new URLSearchParams(query);
  assert.equal(params.get("t"), "soc-2-base");
});
