/**
 * Чистая логика песочницы — без DOM и React.
 * Покрыта тестами (node --test) и переиспользуется в любом UI.
 */
import { CTF_TASKS, HINT_COST, SKILL_LABELS, TASK_MAX_SCORE } from "./data.js";

export const TOTAL_MAX_SCORE = CTF_TASKS.length * TASK_MAX_SCORE;

/** Баллы за задачу: 100 за верный ответ, −20 за подсказку, 0 за ошибку. */
export function scoreTask(result) {
  if (!result || !result.correct) return 0;
  return Math.max(0, TASK_MAX_SCORE - (result.hintUsed ? HINT_COST : 0));
}

/** Проверка ответа на задачу. Возвращает правильный id для подсветки. */
export function evaluateTask(task, optionId) {
  if (!task) {
    return { answered: false, correct: false, correctId: null, explain: "" };
  }

  return {
    answered: Boolean(optionId),
    correct: optionId === task.correctId,
    correctId: task.correctId,
    explain: task.explain,
  };
}

/** Оценка навыка для радара: 100 — верно, 80 — верно с подсказкой, 30 — попытка, 0 — пропуск. */
export function skillValue(result) {
  if (!result) return 0;
  if (!result.correct) return result.timedOut ? 0 : 30;
  return result.hintUsed ? 80 : 100;
}

/** Итог: баллы, процент, уровень, навыки и рекомендованная программа. */
export function summarizeResults(results = []) {
  const score = results.reduce((sum, result) => sum + scoreTask(result), 0);
  const percent = Math.round((score / TOTAL_MAX_SCORE) * 100);
  const skills = CTF_TASKS.map((task, index) => ({
    id: task.skill,
    label: SKILL_LABELS[task.skill] || task.skill,
    value: skillValue(results[index]),
  }));

  const weakest = [...skills].sort((a, b) => a.value - b.value)[0] || skills[0];
  const recommended = weakest.id === "forensics" ? "forensics" : "vipnet";

  return {
    score,
    max: TOTAL_MAX_SCORE,
    percent,
    skills,
    weakest,
    recommended,
    level: levelFor(percent),
  };
}

function levelFor(percent) {
  if (percent >= 85) {
    return {
      id: "intern",
      title: "Уровень: стажёр-инженер",
      note: "Вы уверенно читаете правила и логи. Можно пробовать собеседование на стажировку — с такой базой вас доведут до задач.",
    };
  }
  if (percent >= 55) {
    return {
      id: "student",
      title: "Уровень: уверенный студент",
      note: "База есть, но детали пока проскакивают. Один профильный практикум закроет разрыв — и можно идти на стажировку.",
    };
  }
  return {
    id: "start",
    title: "Уровень: старт",
    note: "Это нормальная точка входа. Разберите объяснения к задачам и пройдите практикум — прогресс будет быстрым.",
  };
}

/** 125 → "02:05". */
export function formatClock(totalSeconds) {
  const seconds = Math.max(0, Math.round(totalSeconds));
  const mm = String(Math.floor(seconds / 60)).padStart(2, "0");
  const ss = String(seconds % 60).padStart(2, "0");
  return `${mm}:${ss}`;
}

/** Описание того, что произойдёт с пакетами в канале. */
export function buildChannelRun({ mitmEnabled }) {
  const intercepted = Boolean(mitmEnabled);
  return {
    insecure: {
      mode: intercepted ? "intercepted" : "open",
      intercepted,
      verdict: intercepted
        ? "Пароль и сессия утекли"
        : "Канал открыт: перехват возможен в любой момент",
    },
    secure: {
      mode: "encrypted",
      intercepted: false,
      verdict: "Данные защищены",
    },
  };
}
