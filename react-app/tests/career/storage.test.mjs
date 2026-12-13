import test from "node:test";
import assert from "node:assert/strict";

import { QUESTIONS } from "../../src/entities/career/model/career.ts";
import {
  clearCareer,
  clearDraft,
  formatSavedAt,
  isValidAnswers,
  isValidPartialAnswers,
  readCareer,
  readDraft,
  saveCareer,
  saveDraft,
} from "../../src/features/career-assessment/model/storage.ts";

class MemoryStorage {
  constructor() {
    this.map = new Map();
  }
  getItem(key) {
    return this.map.has(key) ? this.map.get(key) : null;
  }
  setItem(key, value) {
    this.map.set(key, String(value));
  }
  removeItem(key) {
    this.map.delete(key);
  }
}

const answers = Object.fromEntries(QUESTIONS.map((question, index) => [question.id, index % 4]));
const partial = { [QUESTIONS[0].id]: 1, [QUESTIONS[1].id]: 2 };

function withWindow() {
  globalThis.window = { localStorage: new MemoryStorage(), sessionStorage: new MemoryStorage() };
  return globalThis.window;
}

test("валидатор принимает полные и частичные ответы и режет мусор", () => {
  assert.equal(isValidAnswers(answers), true);
  assert.equal(isValidAnswers({}), false);
  assert.equal(isValidAnswers({ ...answers, [QUESTIONS[0].id]: 9 }), false);
  assert.equal(isValidPartialAnswers(partial), true);
  assert.equal(isValidPartialAnswers({ unknown: 1 }), false);
  assert.equal(isValidPartialAnswers({ [QUESTIONS[0].id]: -1 }), false);
  assert.equal(isValidPartialAnswers(null), false);
});

test("результат и черновик сохраняются и читаются", () => {
  withWindow();

  const saved = saveCareer("soc", answers);
  assert.ok(saved);
  assert.equal(saved.roleId, "soc");
  assert.deepEqual(readCareer().answers, answers);

  const draft = saveDraft("auto", partial, 2);
  assert.ok(draft);
  assert.equal(readDraft().current, 2);
  assert.equal(readDraft().roleId, "auto");

  clearCareer();
  clearDraft();
  assert.equal(readCareer(), null);
  assert.equal(readDraft(), null);
});

test("битая версия и неизвестная роль игнорируются", () => {
  const window = withWindow();
  window.localStorage.setItem(
    "infotecs.career.v1",
    JSON.stringify({ version: 2, roleId: "soc", answers, savedAt: new Date().toISOString() })
  );
  assert.equal(readCareer(), null);

  window.localStorage.setItem(
    "infotecs.career.v1",
    JSON.stringify({ version: 1, roleId: "unknown", answers, savedAt: new Date().toISOString() })
  );
  assert.equal(readCareer(), null);

  assert.equal(saveCareer("unknown", answers), null);
  assert.equal(saveDraft("soc", partial, 99), null);
});

test("дата результата форматируется по-русски", () => {
  assert.match(formatSavedAt("2026-12-12T10:00:00.000Z"), /декабря 2026/);
  assert.equal(formatSavedAt("not-a-date"), "");
});
