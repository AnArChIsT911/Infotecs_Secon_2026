/**
 * Общие элементы модуля портфолио: статус, криптопанель, список работ.
 * Используются и на публичной странице, и в личном кабинете.
 */

import { useEffect, useState } from "react";
import {
  copyText,
  downloadJson,
  fingerprintGroups,
  formatDate,
  formatDateTime,
  shorten,
  type AcademyKey,
  type Achievement,
  type Certificate,
  type Verification,
  type VerificationStatus,
} from "@/modules/portfolio/api";

export const STATUS_TEXT: Record<VerificationStatus, string> = {
  valid: "Сертификат подлинный",
  revoked: "Сертификат отозван",
  invalid: "Подпись не подтверждена",
};

const STATUS_HINT: Record<VerificationStatus, string> = {
  valid:
    "Подпись Ed25519 подтверждена сервером Академии: документ выдан выпускнику и не изменялся после выдачи.",
  revoked:
    "Подпись может оставаться математически корректной, но документ отозван и больше не подтверждает квалификацию.",
  invalid:
    "Документ не прошёл проверку. Не используйте его как подтверждение квалификации.",
};

const REASON_TEXT: Record<string, string> = {
  signature_invalid: "Подпись не совпадает с содержимым: документ мог быть изменён.",
  hash_mismatch: "Хэш содержимого не совпадает: данные документа изменены.",
  achievements_mismatch: "Список достижений не соответствует подписи.",
  achievements_changed: "Список достижений разошёлся с серверным журналом Академии.",
  unknown_key: "Документ подписан неизвестным ключом.",
  malformed_document: "Структура документа не распознана.",
  revoked: "Сертификат отозван Академией.",
};

export function reasonText(reason?: string | null) {
  if (!reason) return "Причина не указана.";
  return REASON_TEXT[reason] || "Проверка не пройдена.";
}

export function StatusBanner({
  status,
  verification,
  checking,
}: {
  status: VerificationStatus;
  verification: Verification;
  checking?: boolean;
}) {
  if (checking) {
    return (
      <div className="vp-status vp-status--checking" role="status" aria-live="polite">
        <span className="vp-status__dot" aria-hidden="true" />
        <div>
          <p className="vp-status__title">Проверяем подпись документа…</p>
          <p className="vp-status__text">
            Хэш SHA-256, подпись Ed25519 и статус отзыва проверяются на сервере Академии.
          </p>
        </div>
      </div>
    );
  }

  const tone = status === "valid" ? "ok" : status === "revoked" ? "warn" : "bad";
  const icon = status === "valid" ? "✓" : status === "revoked" ? "!" : "✕";

  return (
    <div
      className={`vp-status vp-status--${tone}`}
      role="status"
      aria-live="polite"
      data-verification-status={status}
    >
      <span className="vp-status__icon" aria-hidden="true">
        {icon}
      </span>
      <div className="vp-status__body">
        <p className="vp-status__title">{STATUS_TEXT[status]}</p>
        <p className="vp-status__text">{STATUS_HINT[status]}</p>
        {status !== "valid" ? (
          <p className="vp-status__reason">{reasonText(verification.reason)}</p>
        ) : (
          <p className="vp-status__reason">
            Проверено сервером {formatDateTime(verification.verifiedAt)} · ключ {verification.keyId}
          </p>
        )}
      </div>
    </div>
  );
}

/**
 * Пошаговая анимация проверки. Показываются ровно те проверки, которые
 * вернул сервер: анимация не выдумывает статус, а лишь раскрывает список.
 */
export function VerificationTimeline({
  verification,
  revealed,
}: {
  verification: Verification;
  revealed: number;
}) {
  return (
    <ol className="vp-timeline" aria-label="Этапы криптографической проверки">
      {verification.checks.map((check, index) => {
        const visible = index < revealed;
        const active = index === revealed - 1;
        return (
          <li
            key={check.id}
            className={
              "vp-timeline__item" +
              (visible ? (check.ok ? " is-ok" : " is-bad") : "") +
              (active ? " is-active" : "")
            }
          >
            <span className="vp-timeline__marker" aria-hidden="true">
              {visible ? (check.ok ? "✓" : "✕") : index + 1}
            </span>
            <div className="vp-timeline__body">
              <p className="vp-timeline__label">{check.label}</p>
              <p className="vp-timeline__detail">
                {visible ? check.detail || "проверено" : "ожидает проверки"}
              </p>
            </div>
          </li>
        );
      })}
    </ol>
  );
}

export function CryptoPanel({
  certificate,
  academyKey,
  verification,
}: {
  certificate: Certificate;
  academyKey?: AcademyKey | null;
  verification: Verification;
}) {
  const crypto = certificate.crypto;
  const [showSignature, setShowSignature] = useState(false);

  return (
    <section className="vp-crypto" aria-labelledby="vp-crypto-title">
      <div className="vp-crypto__head">
        <h2 className="vp-crypto__title" id="vp-crypto-title">
          Криптографическое подтверждение
        </h2>
        <span className="vp-crypto__badge">
          {verification.valid ? "подпись верна" : "проверка не пройдена"}
        </span>
      </div>

      <dl className="vp-crypto__grid">
        <div className="vp-crypto__item">
          <dt>Алгоритм подписи</dt>
          <dd>{crypto.algorithm} · EdDSA</dd>
        </div>
        <div className="vp-crypto__item">
          <dt>Формат документа</dt>
          <dd>
            {crypto.format} · v{crypto.version}
          </dd>
        </div>
        <div className="vp-crypto__item">
          <dt>Идентификатор ключа</dt>
          <dd className="vp-mono">{crypto.keyId}</dd>
        </div>
        <div className="vp-crypto__item">
          <dt>Отпечаток публичного ключа</dt>
          <dd className="vp-mono">
            {fingerprintGroups(crypto.publicKeyFingerprint || academyKey?.fingerprint || "")}
          </dd>
        </div>
        <div className="vp-crypto__item vp-crypto__item--wide">
          <dt>SHA-256 канонического содержимого</dt>
          <dd className="vp-mono vp-break">{crypto.payloadHash}</dd>
        </div>
        <div className="vp-crypto__item vp-crypto__item--wide">
          <dt>Подпись (base64url)</dt>
          <dd className="vp-mono vp-break">
            {showSignature ? crypto.signature : shorten(crypto.signature, 44, 16)}
            <button
              type="button"
              className="vp-inline-button"
              onClick={() => setShowSignature((value) => !value)}
            >
              {showSignature ? "свернуть" : "показать полностью"}
            </button>
          </dd>
        </div>
        <div className="vp-crypto__item">
          <dt>Подписано</dt>
          <dd>{formatDateTime(crypto.signedAt)}</dd>
        </div>
        <div className="vp-crypto__item">
          <dt>Проверено</dt>
          <dd>{formatDateTime(verification.verifiedAt)}</dd>
        </div>
      </dl>

      {academyKey ? (
        <details className="vp-crypto__details">
          <summary>Публичный ключ Академии — для независимой проверки</summary>
          <p className="vp-crypto__note">
            Подпись проверяется по этому ключу. Приватный ключ хранится только на сервере
            Академии и никогда не передаётся в браузер.
          </p>
          <pre className="vp-crypto__pem">{academyKey.publicKeyPem}</pre>
        </details>
      ) : null}
    </section>
  );
}

export function AchievementList({
  achievements,
  signed,
}: {
  achievements: Achievement[];
  signed?: boolean;
}) {
  return (
    <section className="vp-skills" aria-labelledby="vp-skills-title">
      <div className="vp-skills__head">
        <h2 className="vp-skills__title" id="vp-skills-title">
          Подтверждённые практические навыки
        </h2>
        <p className="vp-skills__count">
          {achievements.length} {achievements.length === 1 ? "работа" : "работ"}
          {signed ? " · входят в подписанные данные" : ""}
        </p>
      </div>

      <ul className="vp-skills__list">
        {achievements.map((item) => (
          <li className="vp-skill" key={item.labId}>
            <div className="vp-skill__head">
              <span className="vp-skill__check" aria-hidden="true">
                ✓
              </span>
              <h3 className="vp-skill__name">{item.title}</h3>
              <span className="vp-skill__score">
                {item.score}/{item.maxScore}
              </span>
            </div>
            {item.summary ? <p className="vp-skill__text">{item.summary}</p> : null}
            <div className="vp-skill__meta">
              <span className="vp-skill__tag">{item.category}</span>
              <span>Завершено {formatDate(item.completedAt)}</span>
              <span className="vp-skill__state">зачёт</span>
            </div>
          </li>
        ))}
      </ul>
    </section>
  );
}

export function CopyButton({
  value,
  label = "Скопировать ссылку",
  copiedLabel = "Ссылка скопирована",
  className = "btn btn--outline",
}: {
  value: string;
  label?: string;
  copiedLabel?: string;
  className?: string;
}) {
  const [state, setState] = useState<"idle" | "copied" | "failed">("idle");

  useEffect(() => {
    if (state === "idle") return undefined;
    const timer = window.setTimeout(() => setState("idle"), 2600);
    return () => window.clearTimeout(timer);
  }, [state]);

  return (
    <button
      type="button"
      className={className}
      onClick={async () => setState((await copyText(value)) ? "copied" : "failed")}
      aria-live="polite"
    >
      {state === "copied" ? copiedLabel : state === "failed" ? "Не удалось скопировать" : label}
    </button>
  );
}

export function DownloadDocumentButton({
  certificate,
  verification,
  className = "btn btn--ghost",
}: {
  certificate: Certificate;
  verification: Verification;
  className?: string;
}) {
  return (
    <button
      type="button"
      className={className}
      onClick={() =>
        downloadJson(`certificate-${certificate.number}.json`, {
          exportedAt: new Date().toISOString(),
          academy: "ИнфоТеКС Академия",
          document: certificate,
          verification,
        })
      }
    >
      Скачать подписанный документ (.json)
    </button>
  );
}

/** Пошаговое раскрытие проверок сервера (уважает prefers-reduced-motion). */
export function useVerificationPlayback(verification: Verification | null) {
  const [revealed, setRevealed] = useState(0);

  useEffect(() => {
    if (!verification) {
      setRevealed(0);
      return undefined;
    }

    const reduce =
      typeof window !== "undefined" &&
      window.matchMedia("(prefers-reduced-motion: reduce)").matches;

    if (reduce) {
      setRevealed(verification.checks.length);
      return undefined;
    }

    setRevealed(0);
    let index = 0;
    const timer = window.setInterval(() => {
      index += 1;
      setRevealed(index);
      if (index >= verification.checks.length) window.clearInterval(timer);
    }, 360);

    return () => window.clearInterval(timer);
  }, [verification]);

  const done = Boolean(verification) && revealed >= verification.checks.length;
  return { revealed, done };
}
