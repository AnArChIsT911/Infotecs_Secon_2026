import test from "node:test";
import assert from "node:assert/strict";

import {
  COURSES,
  INDUSTRIES,
  REGULATIONS,
  REGULATION_BY_ID,
  ROLE_BY_ID,
} from "../../src/entities/training-catalog/model/catalog.ts";
import {
  buildPlan,
  budgetLines,
  createDefaultInput,
  phaseGroups,
  planId,
  sanitizeInput,
  uncoveredRoles,
} from "../../src/entities/training-catalog/model/build-plan.ts";

const DEFAULT = createDefaultInput();

test("демо-конфигурация собирает согласованный план и смету", () => {
  const plan = buildPlan(DEFAULT);
  const { totals } = plan;

  assert.equal(totals.headcount, 49);
  assert.ok(totals.modules > 0, "в демо-конфигурации должны быть программы");
  assert.equal(plan.phases.length, 4);

  const subtotal = plan.modules.reduce((sum, item) => sum + item.subtotal, 0);
  assert.equal(totals.subtotal, subtotal);
  assert.equal(totals.discount, Math.round(subtotal * totals.discountRate));
  assert.equal(totals.total, totals.subtotal - totals.discount);
  assert.equal(totals.perSeat, Math.round(totals.total / totals.headcount));
  assert.equal(totals.quarterlyPayment, Math.round(totals.total / 4));
  assert.equal(
    totals.hoursPerSeat,
    Math.round((totals.hours / totals.headcount) * 10) / 10
  );
  assert.ok(totals.total > 0 && totals.total < totals.subtotal);
});

test("каждый модуль плана согласован с каталогом и сметой", () => {
  const plan = buildPlan(DEFAULT);
  const selected = new Set(plan.input.regulations);

  for (const module of plan.modules) {
    const course = COURSES.find((item) => item.id === module.courseId);
    assert.ok(course, `${module.courseId}: курс должен существовать`);
    assert.ok(course.roles.includes(module.roleId), `${module.key}: роль должна подходить курсу`);
    assert.equal(module.pricePerSeat, course.pricePerSeat);
    assert.equal(module.hoursPerSeat, course.hours);
    assert.equal(module.hoursTotal, module.hoursPerSeat * module.seats);
    assert.equal(module.subtotal, module.pricePerSeat * module.seats);
    assert.ok(module.regulationIds.length > 0);
    module.regulationIds.forEach((id) => assert.ok(selected.has(id), `${module.key}: ${id} вне выбора`));
    assert.ok([1, 2, 3, 4].includes(module.phase));
  }

  for (let index = 1; index < plan.modules.length; index += 1) {
    assert.ok(
      plan.modules[index - 1].phase <= plan.modules[index].phase,
      "модули должны идти по кварталам"
    );
  }
});

test("скидка за объём зависит от уникального штата", () => {
  const rateFor = (seats) => {
    const plan = buildPlan({
      industry: "it",
      regulations: ["152fz"],
      team: { staff: { seats, level: "base" } },
    });
    return plan.totals.discountRate;
  };

  assert.equal(rateFor(24), 0);
  assert.equal(rateFor(25), 0.03);
  assert.equal(rateFor(50), 0.07);
  assert.equal(rateFor(100), 0.12);
});

test("разрыв по регулятору закрывается добавлением роли", () => {
  const before = buildPlan(DEFAULT);
  const gap = before.gaps.find((item) => item.regulationId === "152fz");
  assert.ok(gap, "в демо-конфигурации должен быть разрыв по 152-ФЗ");
  assert.ok(before.coverage.some((item) => item.regulationId === "152fz" && item.status !== "full"));

  const team = { ...DEFAULT.team, [gap.roleId]: { seats: 4, level: "base" } };
  const after = buildPlan({ ...DEFAULT, team });
  const coverage = after.coverage.find((item) => item.regulationId === "152fz");

  assert.ok(coverage);
  assert.ok(!coverage.missingRoles.includes(gap.roleId), "роль должна закрыть разрыв");
  assert.ok(!after.gaps.some((item) => item.regulationId === "152fz" && item.roleId === gap.roleId));
  assert.ok(after.score >= before.score);
  assert.ok(uncoveredRoles(before).includes(gap.roleId));
});

test("id конфигурации стабилен, зависит от состава и не содержит PII", () => {
  const first = planId(DEFAULT);
  const second = planId(createDefaultInput());
  const changed = planId({ ...DEFAULT, team: { ...DEFAULT.team, staff: { seats: 41, level: "base" } } });

  assert.match(first, /^ITX-[A-Z0-9]{6}$/);
  assert.equal(first, second);
  assert.notEqual(first, changed);
});

test("sanitizeInput отбрасывает мусор и нормализует внешние данные", () => {
  assert.equal(sanitizeInput(null), null);
  assert.equal(sanitizeInput({ industry: "unknown" }), null);

  const input = sanitizeInput({
    industry: "cii",
    regulations: ["152fz", "152fz", "unknown", 42],
    team: {
      ciso: { seats: 2, level: "pro" },
      staff: { seats: 99999, level: "unknown" },
      unknownRole: { seats: 5, level: "base" },
      admin: { seats: 0, level: "base" },
    },
  });

  assert.ok(input);
  assert.deepEqual(input.regulations, ["152fz"]);
  assert.deepEqual(input.team.ciso, { seats: 2, level: "pro" });
  assert.deepEqual(input.team.staff, { seats: 5000, level: "base" });
  assert.equal(input.team.unknownRole, undefined);
  assert.equal(input.team.admin, undefined);
});

test("смета и кварталы сходятся с итогом плана", () => {
  const plan = buildPlan(DEFAULT);
  const lines = budgetLines(plan);

  assert.equal(new Set(lines.map((line) => line.courseId)).size, lines.length);
  assert.equal(
    lines.reduce((sum, line) => sum + line.subtotal, 0),
    plan.totals.subtotal
  );

  const phaseTotal = plan.phases.reduce(
    (sum, phase) => sum + phaseGroups(phase).reduce((inner, group) => inner + group.subtotal, 0),
    0
  );
  assert.equal(phaseTotal, plan.totals.subtotal);
});

test("каталог полон: у каждой обязательной пары есть программы", () => {
  for (const regulation of REGULATIONS) {
    for (const roleId of regulation.roles) {
      assert.ok(ROLE_BY_ID[roleId], `${regulation.code}: неизвестная роль ${roleId}`);
      const covered = COURSES.some(
        (course) => course.roles.includes(roleId) && course.regulations.includes(regulation.id)
      );
      assert.ok(covered, `${regulation.code} × ${roleId}: нет ни одной программы`);
    }
  }
});
