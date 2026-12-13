/**
 * Модуль «Крипто-верифицируемое портфолио» — клиент API.
 *
 * Все запросы идут в существующий сервер проекта (/api/portfolio/*).
 * Приватные ручки не принимают id пользователя: владелец определяется
 * HttpOnly-cookie сессии, поэтому клиент физически не может запросить чужие
 * данные. Публичная страница работает по непредсказуемому publicId.
 */

import { requestJson } from "@/features/auth/api";

export type VerificationStatus = "valid" | "invalid" | "revoked";

export type VerificationCheck = {
  id: string;
  label: string;
  ok: boolean;
  detail?: string | null;
};

export type Verification = {
  valid: boolean;
  status: VerificationStatus;
  reason: string | null;
  checks: VerificationCheck[];
  authority: string;
  keyId: string;
  verifiedAt: string;
};

export type Achievement = {
  labId: string;
  title: string;
  summary: string;
  category: string;
  completedAt: string;
  score: number;
  maxScore: number;
  status: string;
};

export type CertificateCrypto = {
  format: string;
  version: number;
  algorithm: string;
  payloadHash: string;
  signature: string;
  keyId: string;
  publicKeyFingerprint: string;
  signedAt: string;
};

export type Certificate = {
  publicId: string;
  certificateId: string;
  number: string;
  graduate: { fullName: string; ref: string };
  program: {
    id: string;
    title: string;
    hours: number | null;
    level: string | null;
    version: string | null;
    completedAt: string;
  };
  issuedAt: string;
  completedAt: string;
  achievements: Achievement[];
  crypto: CertificateCrypto;
};

export type AcademyKey = {
  algorithm: string;
  keyId: string;
  fingerprint: string;
  publicKeyPem: string;
  publicKeyHex: string;
  format: string;
  source: string;
};

export type PublicPortfolio = {
  certificate: Certificate;
  verification: Verification;
  academy: { name: string; key: AcademyKey };
};

export type LabQuestion = { id: string; text: string; options: string[] };

export type LabCard = {
  id: string;
  title: string;
  summary: string;
  category: string;
  level: string;
  minutes: number;
  required: boolean;
  maxScore: number;
  passScore: number;
  questions: LabQuestion[];
  status: "not_started" | "attempted" | "passed";
  score: number;
  attempts: number;
  completedAt: string | null;
};

export type ProgramInfo = {
  id: string;
  title: string;
  summary: string;
  hours: number;
  level: string;
  catalogVersion: string;
  requiredLabs: number;
};

export type Progress = {
  required: number;
  passed: number;
  percent: number;
  complete: boolean;
  missingLabIds: string[];
};

export type OwnerCertificate = Certificate & {
  status: VerificationStatus;
  verification: Verification;
  publicPath: string;
};

export type OwnerPortfolio = {
  graduate: { fullName: string; status: string; createdAt: string };
  program: ProgramInfo;
  progress: Progress;
  labs: LabCard[];
  certificate: OwnerCertificate | null;
  canIssue: boolean;
};

export type LabSubmission = {
  labId: string;
  title: string;
  passed: boolean;
  alreadyPassed: boolean;
  score: number;
  maxScore: number;
  passScore: number;
  attempts: number;
  completedAt: string | null;
  details: Array<{
    id: string;
    correct: boolean;
    given: number;
    correctIndex: number;
    explanation: string;
  }>;
  progress: Progress;
};

type ApiResult<T> = { status: number; data: T & { ok?: boolean; error?: string; code?: string } };

/** Публичный документ. 404 — документ не существует, 400 — плохой id. */
export function fetchPublicPortfolio(publicId: string): Promise<ApiResult<Partial<PublicPortfolio>>> {
  return requestJson(`/api/portfolio/certificates/${encodeURIComponent(publicId)}`, {
    method: "GET",
    headers: { Accept: "application/json" },
  });
}

/** Сводка владельца. Без сессии сервер отвечает 401. */
export function fetchOwnerPortfolio(): Promise<ApiResult<Partial<OwnerPortfolio>>> {
  return requestJson("/api/portfolio/me", {
    method: "GET",
    headers: { Accept: "application/json" },
  });
}

/** Отправка ответов практикума: проверяет и записывает только сервер. */
export function submitLabAnswers(labId: string, answers: number[]) {
  return requestJson(`/api/portfolio/labs/${encodeURIComponent(labId)}/submit`, {
    method: "POST",
    body: JSON.stringify({ answers }),
  }) as Promise<ApiResult<LabSubmission>>;
}

/** Выдача сертификата. 409 — не все работы подтверждены или сертификат отозван. */
export function issueCertificate() {
  return requestJson("/api/portfolio/certificate", {
    method: "POST",
    body: JSON.stringify({}),
  }) as Promise<ApiResult<PublicPortfolio & { created: boolean }>>;
}

/** Публичный ключ Академии: по нему можно независимо проверить подпись. */
export function fetchAcademyKey() {
  return requestJson("/api/portfolio/public-key", {
    method: "GET",
    headers: { Accept: "application/json" },
  }) as Promise<ApiResult<{ key: AcademyKey; academy: { name: string } }>>;
}

/** Абсолютная ссылка на публичный документ (для копирования и шаринга). */
export function publicCertificateUrl(publicId: string) {
  if (typeof window === "undefined") return `/verify/${publicId}`;
  return `${window.location.origin}/verify/${publicId}`;
}

/** Копирование в буфер с запасным вариантом для старых браузеров. */
export async function copyText(value: string) {
  try {
    if (navigator.clipboard && window.isSecureContext) {
      await navigator.clipboard.writeText(value);
      return true;
    }
  } catch {
    /* переходим к запасному способу */
  }

  try {
    const area = document.createElement("textarea");
    area.value = value;
    area.setAttribute("readonly", "true");
    area.style.position = "fixed";
    area.style.opacity = "0";
    document.body.appendChild(area);
    area.select();
    const copied = document.execCommand("copy");
    document.body.removeChild(area);
    return copied;
  } catch {
    return false;
  }
}

/** Выгрузка подписанного документа в JSON. */
export function downloadJson(filename: string, data: unknown) {
  const blob = new Blob([JSON.stringify(data, null, 2)], {
    type: "application/json;charset=utf-8",
  });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  link.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export function formatDate(value?: string | null) {
  if (!value) return "—";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "—";
  return date.toLocaleDateString("ru-RU", { day: "numeric", month: "long", year: "numeric" });
}

export function formatDateTime(value?: string | null) {
  if (!value) return "—";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "—";
  return date.toLocaleString("ru-RU", {
    day: "numeric",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}

/** Короткая форма длинного хэша/подписи с сохранением читаемости. */
export function shorten(value: string, head = 18, tail = 10) {
  const text = String(value || "");
  if (text.length <= head + tail + 1) return text;
  return `${text.slice(0, head)}…${text.slice(-tail)}`;
}

export function fingerprintGroups(hex: string) {
  return String(hex || "")
    .slice(0, 32)
    .replace(/(.{4})/g, "$1 ")
    .trim();
}
