import test from "node:test";
import assert from "node:assert/strict";

import { CTF_TASKS, CTF_TIME_LIMIT, HINT_COST, TASK_MAX_SCORE } from "../../src/modules/cyber-sandbox/data.js";
import {
  buildChannelRun,
  evaluateTask,
  formatClock,
  scoreTask,
  skillValue,
  summarizeResults,
} from "../../src/modules/cyber-sandbox/logic.js";

/**
 * Чистая логика песочницы: баллы, проверка ответов, уровни, рекомендации, таймер.
 * Ни DOM, ни React — поэтому тесты идут обычным `node --test`.
 */
test("верный ответ без подсказки даёт 100, с подсказкой — 100 − HINT_COST", () => {
  assert.equal(scoreTask({ correct: true, hintUsed: false }), TASK_MAX_SCORE);
  assert.equal(scoreTask({ correct: true, hintUsed: true }), TASK_MAX_SCORE - HINT_COST);
  assert.equal(scoreTask({ correct: false, hintUsed: false }), 0);
  assert.equal(scoreTask(null), 0);
});

test("evaluateTask подсвечивает правильный вариант", () => {
  const task = CTF_TASKS[0];
  assert.deepEqual(evaluateTask(task, task.correctId), {
    answered: true,
    correct: true,
    correctId: task.correctId,
    explain: task.explain,
  });
  assert.equal(evaluateTask(task, "r1").correct, false);
  assert.equal(evaluateTask(task, "r1").correctId, task.correctId);
});

test("три верных ответа дают 300/300 и уровень стажёра", () => {
  const results = CTF_TASKS.map(() => ({ correct: true, hintUsed: false }));
  const summary = summarizeResults(results);

  assert.equal(summary.score, 300);
  assert.equal(summary.percent, 100);
  assert.equal(summary.level.id, "intern");
  assert.deepEqual(summary.skills.map((skill) => skill.value), [100, 100, 100]);
});

test("подсказки снижают итог, но не обнуляют его", () => {
  const results = CTF_TASKS.map(() => ({ correct: true, hintUsed: true }));
  const summary = summarizeResults(results);

  assert.equal(summary.score, 3 * (TASK_MAX_SCORE - HINT_COST));
  assert.ok(summary.percent >= 70 && summary.percent < 100);
  assert.equal(summary.level.id, "student");
});

test("слабый навык определяет рекомендацию", () => {
  const summary = summarizeResults([
    { correct: true, hintUsed: false },
    { correct: false, hintUsed: false },
    { correct: true, hintUsed: false },
  ]);

  assert.equal(summary.weakest.id, "forensics");
  assert.equal(summary.recommended, "forensics");
  assert.equal(skillValue({ correct: false, hintUsed: false }), 30);
  assert.equal(skillValue({ correct: true, hintUsed: true }), 80);
});

test("пропущенные задачи дают 0 процентов и стартовый уровень", () => {
  const results = CTF_TASKS.map(() => ({ correct: false, hintUsed: false, timedOut: true }));
  const summary = summarizeResults(results);

  assert.equal(summary.score, 0);
  assert.equal(summary.percent, 0);
  assert.equal(summary.level.id, "start");
});

test("формат таймера: 180 секунд → 03:00", () => {
  assert.equal(CTF_TIME_LIMIT, 180);
  assert.equal(formatClock(180), "03:00");
  assert.equal(formatClock(65), "01:05");
  assert.equal(formatClock(9), "00:09");
  assert.equal(formatClock(-5), "00:00");
});

test("MITM влияет только на открытый канал", () => {
  const withMitm = buildChannelRun({ mitmEnabled: true });
  assert.equal(withMitm.insecure.intercepted, true);
  assert.equal(withMitm.secure.intercepted, false);

  const withoutMitm = buildChannelRun({ mitmEnabled: false });
  assert.equal(withoutMitm.insecure.intercepted, false);
  assert.equal(withoutMitm.insecure.mode, "open");
  assert.equal(withoutMitm.secure.mode, "encrypted");
});
