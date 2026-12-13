/**
 * Чистая логика радара: считает профиль, готовность к роли, пробелы и
 * подбирает курсы, программы и стажировки. Без React и побочных эффектов —
 * так результат легко проверить и переиспользовать.
 */

import {
  MAX_BY_SKILL,
  MAX_ROLE_INTEREST,
  QUESTIONS,
  ROLES,
  SKILLS,
  SKILL_BY_ID,
  type Role,
  type RoleId,
  type SkillId,
} from "@/entities/career/model/career";
import {
  COURSES,
  INTERNSHIPS,
  PROGRAMS,
  type Course,
  type CourseLevel,
  type Internship,
  type UniversityProgram,
} from "@/entities/career/model/catalog";
import { SITE_URL } from "@/shared/config/routes-meta.js";

export type Answers = Record<string, number>;

export interface SkillScore {
  id: SkillId;
  label: string;
  short: string;
  value: number;
  target: number;
  gap: number;
  status: "strong" | "close" | "zone";
}

export interface CareerLevel {
  id: string;
  label: string;
  description: string;
}

const LEVELS: Array<CareerLevel & { min: number }> = [
  {
    id: "start",
    min: 0,
    label: "Старт",
    description:
      "Пока это старт: есть интерес и общие представления. Маршрут начнётся с базы и первой практики.",
  },
  {
    id: "base",
    min: 35,
    label: "База",
    description:
      "База складывается: вы понимаете ключевые темы, но практике пока не хватает системы.",
  },
  {
    id: "practice",
    min: 55,
    label: "Практика",
    description:
      "Вы уверенно двигаетесь в роли. Закройте оставшиеся зоны роста и закрепите навык проектом.",
  },
  {
    id: "internship",
    min: 75,
    label: "Готов к стажировке",
    description:
      "Профиль близок к роли. Осталось подтвердить навыки реальной задачей — например, на стажировке.",
  },
  {
    id: "confident",
    min: 90,
    label: "Уверенный старт",
    description:
      "Вы закрываете ключевые требования роли. Можно претендовать на junior-позицию и углублять экспертизу.",
  },
];

export function levelFor(readiness: number): CareerLevel {
  let current = LEVELS[0];
  for (const level of LEVELS) {
    if (readiness >= level.min) current = level;
  }
  return current;
}

export interface Profile {
  raw: Record<SkillId, number>;
  percent: Record<SkillId, number>;
  answered: number;
}

export function computeProfile(answers: Answers): Profile {
  const raw = Object.fromEntries(SKILLS.map((skill) => [skill.id, 0])) as Record<SkillId, number>;

  QUESTIONS.forEach((question) => {
    const index = answers[question.id];
    if (!Number.isInteger(index) || index < 0 || index >= question.options.length) return;
    const option = question.options[index];
    Object.entries(option.points).forEach(([skillId, value]) => {
      raw[skillId as SkillId] += value || 0;
    });
  });

  const percent = Object.fromEntries(
    SKILLS.map((skill) => [
      skill.id,
      Math.min(100, Math.round((100 * raw[skill.id]) / Math.max(1, MAX_BY_SKILL[skill.id]))),
    ])
  ) as Record<SkillId, number>;

  const answered = QUESTIONS.filter((question) => Number.isInteger(answers[question.id])).length;

  return { raw, percent, answered };
}

function roleInterest(answers: Answers, roleId: RoleId): number {
  let raw = 0;
  QUESTIONS.forEach((question) => {
    const index = answers[question.id];
    if (!Number.isInteger(index)) return;
    raw += question.options[index]?.rolePoints?.[roleId] || 0;
  });
  return Math.min(100, Math.round((100 * raw) / Math.max(1, MAX_ROLE_INTEREST[roleId])));
}

export interface SkillView {
  skills: SkillScore[];
  strengths: SkillScore[];
  gaps: SkillScore[];
}

export function buildSkillView(role: Role, percent: Record<SkillId, number>): SkillView {
  const skills = SKILLS.map((skill) => {
    const value = percent[skill.id];
    const target = role.target[skill.id];
    const gap = Math.max(0, target - value);
    const status: SkillScore["status"] =
      value >= target ? "strong" : gap > 18 ? "zone" : "close";
    return {
      id: skill.id,
      label: skill.label,
      short: skill.short,
      value,
      target,
      gap,
      status,
    };
  });

  const gapCandidates = skills.filter((skill) => skill.gap > 3);
  const eligibleStrengths = skills.filter(
    (skill) => skill.value >= 30 && skill.gap <= 6
  );
  const fallbackStrengths = [...gapCandidates].sort((a, b) => a.gap - b.gap).slice(0, 2);
  const strengths = (eligibleStrengths.length ? eligibleStrengths : fallbackStrengths)
    .sort(
      (a, b) =>
        b.value * (role.target[b.id] / 100) - a.value * (role.target[a.id] / 100)
    )
    .slice(0, 3);

  const strengthIds = new Set(strengths.map((skill) => skill.id));
  const gaps = gapCandidates
    .filter((skill) => !strengthIds.has(skill.id))
    .sort(
      (a, b) => b.gap * (role.target[b.id] / 100) - a.gap * (role.target[a.id] / 100)
    );

  return { skills, strengths, gaps };
}

export interface RoleFit {
  role: Role;
  readiness: number;
  fit: number;
  interest: number;
}

function computeRoleFit(role: Role, percent: Record<SkillId, number>, answers: Answers): RoleFit {
  const weights = SKILLS.map((skill) => role.target[skill.id] / 100);
  const weightSum = weights.reduce((sum, weight) => sum + weight, 0) || 1;

  const coverage = SKILLS.map((skill) => {
    const target = role.target[skill.id];
    if (target <= 0) return 1;
    return Math.min(1, percent[skill.id] / target);
  });

  const readiness = Math.round(
    (100 * SKILLS.reduce((sum, skill, index) => sum + weights[index] * coverage[index], 0)) /
      weightSum
  );

  const distance =
    SKILLS.reduce((sum, skill, index) => {
      const diff = Math.abs(percent[skill.id] - role.target[skill.id]);
      return sum + weights[index] * diff;
    }, 0) / weightSum;

  const shape = Math.max(0, Math.round(100 - distance));
  const interest = roleInterest(answers, role.id);
  const fit = Math.round(0.6 * readiness + 0.25 * shape + 0.15 * interest);

  return { role, readiness, interest, fit };
}

export function rankRoles(answers: Answers): RoleFit[] {
  const { percent } = computeProfile(answers);
  return ROLES.map((role) => computeRoleFit(role, percent, answers)).sort((a, b) => b.fit - a.fit);
}

export interface CareerResult {
  role: Role;
  profile: Profile;
  skills: SkillScore[];
  strengths: SkillScore[];
  gaps: SkillScore[];
  readiness: number;
  fit: number;
  interest: number;
  level: CareerLevel;
  topRoles: RoleFit[];
  rankedRoles: RoleFit[];
}

export function evaluateCareer(roleId: RoleId, answers: Answers): CareerResult {
  const role = ROLES.find((item) => item.id === roleId) || ROLES[0];
  const profile = computeProfile(answers);
  const view = buildSkillView(role, profile.percent);
  const fits = rankRoles(answers);
  const current = fits.find((item) => item.role.id === role.id) || computeRoleFit(role, profile.percent, answers);

  return {
    role,
    profile,
    skills: view.skills,
    strengths: view.strengths,
    gaps: view.gaps,
    readiness: current.readiness,
    fit: current.fit,
    interest: current.interest,
    level: levelFor(current.readiness),
    topRoles: fits.slice(0, 3),
    rankedRoles: fits,
  };
}

export interface CourseMatch extends Course {
  match: number;
  coverage: number;
  matchedSkills: SkillId[];
  recommended: boolean;
}

export function matchCourses(
  role: Role,
  percent: Record<SkillId, number>,
  limit = COURSES.length
): CourseMatch[] {
  const targetGap = SKILLS.reduce(
    (sum, skill) => sum + Math.max(0, role.target[skill.id] - percent[skill.id]),
    0
  );
  const all = COURSES.map((course) => {
    const matchedSkills = course.skills.filter(
      (skillId) => percent[skillId] < role.target[skillId] - 2
    );
    const coveredGap = matchedSkills.reduce(
      (sum, skillId) => sum + (role.target[skillId] - percent[skillId]),
      0
    );
    const roleRelevant = course.roles.includes(role.id);
    const coverage = targetGap > 0 ? Math.min(100, Math.round((100 * coveredGap) / targetGap)) : 100;
    const match =
      coveredGap * (roleRelevant ? 1 : 0.45) +
      (roleRelevant ? 45 : 0) +
      matchedSkills.length * 6;
    return { ...course, match, coverage, matchedSkills, recommended: false };
  }).sort((a, b) => b.match - a.match || a.title.localeCompare(b.title, "ru"));

  return all.slice(0, limit);
}

/** Курс на каждый ключевой пробел — для «маршрута» в результате. */
export function routeCourses(result: CareerResult, limit = 3): CourseMatch[] {
  const matches = matchCourses(result.role, result.profile.percent);
  const picked: CourseMatch[] = [];
  const used = new Set<string>();

  for (const gap of result.gaps) {
    const candidate =
      matches.find((course) => !used.has(course.id) && course.skills.includes(gap.id)) ||
      matches.find((course) => !used.has(course.id));
    if (candidate) {
      picked.push(candidate);
      used.add(candidate.id);
    }
    if (picked.length >= limit) break;
  }

  if (!picked.length) {
    matches.slice(0, limit).forEach((course) => picked.push(course));
  }

  return picked.map((course) => ({ ...course, recommended: true }));
}

export interface ProgramMatch extends UniversityProgram {
  match: number;
}

export function matchPrograms(role: Role, percent: Record<SkillId, number>, limit = 3): ProgramMatch[] {
  return PROGRAMS.map((program) => {
    const relevant = program.roles.includes(role.id);
    const covered = program.skills.reduce(
      (sum, skillId) => sum + Math.max(0, role.target[skillId] - percent[skillId]),
      0
    );
    return { ...program, match: covered + (relevant ? 40 : 0) + program.skills.length * 3 };
  })
    .sort((a, b) => b.match - a.match || a.university.localeCompare(b.university, "ru"))
    .slice(0, limit);
}

export interface InternshipMatch extends Internship {
  match: number;
}

export function matchInternships(
  role: Role,
  percent: Record<SkillId, number>,
  limit = 2
): InternshipMatch[] {
  return INTERNSHIPS.map((internship) => {
    const covered = internship.skills.reduce(
      (sum, skillId) => sum + Math.max(0, role.target[skillId] - percent[skillId]),
      0
    );
    const relevant = internship.roleId === role.id;
    return { ...internship, match: covered + (relevant ? 60 : 0) };
  })
    .sort((a, b) => b.match - a.match || a.title.localeCompare(b.title, "ru"))
    .slice(0, limit);
}

export function courseLevelTone(level: CourseLevel): string {
  if (level === "Продвинутый") return "career-pill career-pill--navy";
  if (level === "Практика") return "career-pill career-pill--blue";
  return "career-pill career-pill--teal";
}

export function skillNames(skillIds: SkillId[]): string {
  return skillIds.map((id) => SKILL_BY_ID[id].short).join(" · ");
}

export function buildShareText(result: CareerResult): string {
  const top = result.strengths.map((skill) => `${skill.label} — ${skill.value}%`).join(", ");
  const gaps = result.gaps
    .slice(0, 3)
    .map((skill) => skill.label)
    .join(", ");
  return [
    `Мой радар навыков в ИнфоТеКС Академии`,
    `Роль: ${result.role.title}`,
    `Готовность: ${result.readiness}% (${result.level.label})`,
    `Сильные стороны: ${top || "пока формируются"}`,
    `Зоны роста: ${gaps || "ключевые зоны закрыты"}`,
    `Пройти чек-ап: ${SITE_URL}/professions/`,
  ].join("\n");
}
