import test from "node:test";
import assert from "node:assert/strict";

import {
  MAX_BY_SKILL,
  QUESTIONS,
  ROLES,
  SKILLS,
  TOTAL_QUESTIONS,
  TOTAL_ROLES,
  TOTAL_SKILLS,
} from "../../src/entities/career/model/career.ts";
import {
  buildShareText,
  computeProfile,
  evaluateCareer,
  matchCourses,
  matchInternships,
  matchPrograms,
  rankRoles,
  routeCourses,
} from "../../src/entities/career/model/evaluate.ts";
import { COURSES, INTERNSHIPS, PROGRAMS } from "../../src/entities/career/model/catalog.ts";

const zeroAnswers = Object.fromEntries(QUESTIONS.map((question) => [question.id, 0]));
const threeAnswers = Object.fromEntries(QUESTIONS.map((question) => [question.id, 3]));

test("8 навыков, 5 ролей и 12 ситуаций", () => {
  assert.equal(SKILLS.length, 8);
  assert.equal(ROLES.length, 5);
  assert.equal(QUESTIONS.length, 12);
  assert.equal(TOTAL_SKILLS, 8);
  assert.equal(TOTAL_ROLES, 5);
  assert.equal(TOTAL_QUESTIONS, 12);
});

test("у каждой роли заполнен целевой профиль", () => {
  for (const role of ROLES) {
    for (const skill of SKILLS) {
      const value = role.target[skill.id];
      assert.equal(typeof value, "number", `${role.id}.${skill.id}`);
      assert.ok(value >= 0 && value <= 100, `${role.id}.${skill.id}=${value}`);
    }
  }
});

test("максимумы навыков положительные и сбалансированные", () => {
  const values = SKILLS.map((skill) => MAX_BY_SKILL[skill.id]);
  assert.ok(values.every((value) => value > 0));
  assert.ok(Math.max(...values) / Math.min(...values) <= 1.6, `разброс: ${values.join(", ")}`);
});

test("профиль всегда в диапазоне 0–100", () => {
  for (const answers of [zeroAnswers, threeAnswers]) {
    const profile = computeProfile(answers);
    for (const skill of SKILLS) {
      const value = profile.percent[skill.id];
      assert.ok(Number.isFinite(value) && value >= 0 && value <= 100, `${skill.id}=${value}`);
    }
  }
});

test("все роли считаются, пробелы и сильные стороны не пересекаются", () => {
  for (const answers of [zeroAnswers, threeAnswers]) {
    for (const role of ROLES) {
      const result = evaluateCareer(role.id, answers);
      assert.ok(result.readiness >= 0 && result.readiness <= 100);
      assert.ok(result.fit >= 0 && result.fit <= 100);
      assert.equal(result.skills.length, 8);
      assert.equal(result.topRoles.length, 3);
      assert.equal(result.rankedRoles.length, 5);

      const strengthIds = new Set(result.strengths.map((skill) => skill.id));
      for (const gap of result.gaps) assert.ok(!strengthIds.has(gap.id), `${role.id}: ${gap.id}`);
    }
  }
});

test("автоподбор возвращает одну из пяти ролей", () => {
  const ranked = rankRoles(threeAnswers);
  assert.equal(ranked.length, 5);
  assert.ok(ROLES.some((role) => role.id === ranked[0].role.id));
  assert.equal(new Set(ranked.map((item) => item.role.id)).size, 5);
});

test("курсы, программы и стажировки уникальны, маршрут не дублируется", () => {
  const profile = computeProfile(threeAnswers).percent;
  for (const role of ROLES) {
    const courses = matchCourses(role, profile, COURSES.length);
    assert.equal(courses.length, COURSES.length);
    assert.equal(new Set(courses.map((course) => course.id)).size, courses.length);

    const route = routeCourses(evaluateCareer(role.id, threeAnswers), 3);
    assert.ok(route.length > 0 && route.length <= 3);
    assert.equal(new Set(route.map((course) => course.id)).size, route.length);

    const programs = matchPrograms(role, profile, PROGRAMS.length);
    assert.equal(new Set(programs.map((program) => program.id)).size, programs.length);

    const internships = matchInternships(role, profile, INTERNSHIPS.length);
    assert.equal(new Set(internships.map((internship) => internship.id)).size, internships.length);
  }
});

test("текст результата содержит ссылку на навигатор и готовность", () => {
  const text = buildShareText(evaluateCareer("kii", threeAnswers));
  assert.match(text, /\/professions\//);
  assert.match(text, /Готовность: \d+%/);
});
