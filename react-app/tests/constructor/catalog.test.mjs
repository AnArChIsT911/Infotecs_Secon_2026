import test from "node:test";
import assert from "node:assert/strict";

import { COURSES, INDUSTRIES, REGULATIONS, ROLE_BY_ID, ROLES } from "../../src/entities/training-catalog/model/catalog.ts";
import { INDUSTRY_BY_ID, REGULATION_BY_ID } from "../../src/entities/training-catalog/model/catalog.ts";

test("каталог не содержит дублей идентификаторов", () => {
  const unique = (items) => new Set(items.map((item) => item.id)).size === items.length;

  assert.ok(unique(INDUSTRIES), "отрасли");
  assert.ok(unique(REGULATIONS), "регуляторы");
  assert.ok(unique(ROLES), "роли");
  assert.ok(unique(COURSES), "программы");
  assert.equal(INDUSTRIES.length, 4);
  assert.equal(REGULATIONS.length, 11);
  assert.equal(ROLES.length, 7);
  assert.equal(COURSES.length, 26);
});

test("отрасли ссылаются на существующие регуляторы", () => {
  for (const industry of INDUSTRIES) {
    assert.ok(industry.presetRegulations.length > 0, `${industry.id}: пустой пресет`);
    industry.presetRegulations.forEach((id) => {
      assert.ok(REGULATION_BY_ID[id], `${industry.id}: неизвестный регулятор ${id}`);
    });
    /* Пресет может включать рекомендации сверх обязательных требований,
       но хотя бы один регулятор должен быть обязательным именно для отрасли. */
    assert.ok(
      industry.presetRegulations.some((id) => REGULATION_BY_ID[id].mandatoryFor.includes(industry.id)),
      `${industry.id}: в пресете нет обязательного регулятора`
    );
  }
});

test("регуляторы ссылаются на существующие роли и отрасли", () => {
  for (const regulation of REGULATIONS) {
    assert.ok(regulation.roles.length > 0, `${regulation.code}: нет ролей`);
    regulation.roles.forEach((roleId) => assert.ok(ROLE_BY_ID[roleId], `${regulation.code}: ${roleId}`));
    regulation.mandatoryFor.forEach((industryId) => {
      assert.ok(INDUSTRY_BY_ID[industryId], `${regulation.code}: неизвестная отрасль ${industryId}`);
    });
    assert.ok(["high", "medium"].includes(regulation.severity));
  }
});

test("программы корректны: роли, регуляторы, часы, цены, фазы", () => {
  for (const course of COURSES) {
    assert.ok(course.roles.length > 0, `${course.id}: нет ролей`);
    course.roles.forEach((roleId) => assert.ok(ROLE_BY_ID[roleId], `${course.id}: ${roleId}`));
    assert.ok(course.regulations.length > 0, `${course.id}: нет регуляторов`);
    course.regulations.forEach((id) => assert.ok(REGULATION_BY_ID[id], `${course.id}: ${id}`));
    (course.industries || []).forEach((id) => assert.ok(INDUSTRY_BY_ID[id], `${course.id}: ${id}`));
    assert.ok(course.hours > 0, `${course.id}: часы`);
    assert.ok(course.pricePerSeat > 0, `${course.id}: цена`);
    assert.ok([1, 2, 3, 4].includes(course.phase), `${course.id}: фаза`);
    assert.ok(["base", "pro"].includes(course.level), `${course.id}: уровень`);
  }
});
