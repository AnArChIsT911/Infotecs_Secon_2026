import test from "node:test";
import assert from "node:assert/strict";

import { CTF_TASKS } from "../../src/modules/cyber-sandbox/data.js";

/**
 * Контент правится контент-менеджером, поэтому проверяем не текст, а инварианты:
 * у каждой задачи есть валидный correctId, объяснение и навык.
 */
test("данные CTF согласованы: correctId существует в своей задаче", () => {
  for (const task of CTF_TASKS) {
    const ids = task.kind === "log" ? task.lines.map((line) => line.id) : task.options.map((option) => option.id);
    assert.ok(ids.includes(task.correctId), `${task.id}: correctId должен быть среди вариантов`);
    assert.ok(task.explain.length > 20, `${task.id}: нужно объяснение`);
    assert.equal(typeof task.skill, "string");
  }

  assert.equal(new Set(CTF_TASKS.map((task) => task.id)).size, CTF_TASKS.length);
});
