/**
 * «Моё цифровое портфолио» — раздел личного кабинета выпускника.
 *
 * Показывает:
 *   - прогресс практикума и сами лабораторные работы (можно пройти здесь);
 *   - выданный сертификат, его серверную проверку и публичную ссылку;
 *   - состояние «сертификат ещё не выдан», пока все работы не подтверждены.
 *
 * Все данные о выполнении приходят с сервера: клиент не может «нарисовать»
 * себе пройденную работу или подделать статус сертификата.
 */

import { useCallback, useEffect, useState } from "react";
import {
  fetchOwnerPortfolio,
  formatDate,
  formatDateTime,
  issueCertificate,
  publicCertificateUrl,
  submitLabAnswers,
  type LabCard,
  type LabSubmission,
  type OwnerCertificate,
  type OwnerPortfolio,
} from "@/modules/portfolio/api";
import { CopyButton, DownloadDocumentButton } from "@/modules/portfolio/components";

type Phase = "loading" | "ready" | "guest" | "error";

type Props = {
  /** Редакционные тексты из content.modules.portfolio (админка). */
  eyebrow?: string;
  title?: string;
  lead?: string;
};

const LAB_STATUS: Record<LabCard["status"], string> = {
  passed: "Зачтено",
  attempted: "Есть попытка",
  not_started: "Не начато",
};

const FALLBACK_LEAD =
  "Сертификат с криптографической подписью Ed25519 и публичной ссылкой. Работодатель открывает страницу без авторизации и видит подтверждённые практические работы.";

export default function PortfolioSection({ eyebrow, title, lead }: Props = {}) {
  const [phase, setPhase] = useState<Phase>("loading");
  const [summary, setSummary] = useState<OwnerPortfolio | null>(null);
  const [message, setMessage] = useState("");
  const [issuing, setIssuing] = useState(false);

  const load = useCallback(async () => {
    try {
      const { status, data } = await fetchOwnerPortfolio();

      if (status === 200 && data && data.program) {
        setSummary(data as OwnerPortfolio);
        setPhase("ready");
        return;
      }

      if (status === 401) {
        setPhase("guest");
        return;
      }

      setMessage(data && data.error ? data.error : "Не удалось загрузить портфолио.");
      setPhase("error");
    } catch {
      setMessage(
        "Сервер портфолио временно недоступен. Попробуйте обновить страницу позже."
      );
      setPhase("error");
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const requestCertificate = async () => {
    if (issuing) return;
    setIssuing(true);
    setMessage("");

    try {
      const { status, data } = await issueCertificate();

      if (status === 200 || status === 201) {
        await load();
        return;
      }

      setMessage(
        data && data.error
          ? data.error
          : "Сертификат пока не выдан: не все работы подтверждены."
      );
      await load();
    } catch {
      setMessage("Не удалось связаться с сервером. Попробуйте ещё раз.");
    } finally {
      setIssuing(false);
    }
  };

  const certificate = summary?.certificate || null;
  const badgeTone = !certificate
    ? "none"
    : certificate.status === "valid"
      ? "ok"
      : certificate.status === "revoked"
        ? "warn"
        : "bad";
  const badgeText = !certificate
    ? "Сертификат не выдан"
    : certificate.status === "valid"
      ? "Сертификат действителен"
      : certificate.status === "revoked"
        ? "Сертификат отозван"
        : "Подпись не подтверждена";

  return (
    <section className="pf" aria-labelledby="pf-title">
      <header className="pf__head">
        <div className="pf__head-text">
          <p className="eyebrow">{eyebrow || "Цифровое портфолио"}</p>
          <h2 className="pf__title" id="pf-title">
            {title || "Моё цифровое портфолио"}
          </h2>
          <p className="pf__lead">{lead || FALLBACK_LEAD}</p>
        </div>
        <span className={`pf__badge pf__badge--${badgeTone}`} aria-live="polite">
          {phase === "ready" ? badgeText : "Загрузка…"}
        </span>
      </header>

      {phase === "loading" ? (
        <div className="pf__panel" role="status" aria-live="polite" aria-busy="true">
          <p className="pf__hint">Загружаем данные портфолио…</p>
        </div>
      ) : null}

      {phase === "guest" ? (
        <div className="pf__panel">
          <p className="pf__hint">
            Чтобы открыть портфолио, войдите в аккаунт выпускника. Публичная ссылка при этом
            остаётся доступной всем, у кого она есть.
          </p>
        </div>
      ) : null}

      {phase === "error" ? (
        <div className="pf__panel">
          <p className="pf__alert" role="alert">
            {message}
          </p>
        </div>
      ) : null}

      {phase === "ready" && summary ? (
        <>
          {message ? (
            <p className="pf__alert" role="alert">
              {message}
            </p>
          ) : null}

          {certificate ? (
            <CertificatePanel certificate={certificate} />
          ) : (
            <PendingPanel
              summary={summary}
              issuing={issuing}
              onIssue={requestCertificate}
              onRecorded={load}
            />
          )}

          {certificate ? <SignedSkills certificate={certificate} /> : null}
        </>
      ) : null}
    </section>
  );
}

/* ------------------------------------------------------------------ панели */

function PendingPanel({
  summary,
  issuing,
  onIssue,
  onRecorded,
}: {
  summary: OwnerPortfolio;
  issuing: boolean;
  onIssue: () => void;
  onRecorded: () => void;
}) {
  const { progress } = summary;

  return (
    <>
      <div className="pf__panel">
        <div className="pf__panel-head">
          <div>
            <h3 className="pf__panel-title">Сертификат ещё не выдан</h3>
            <p className="pf__hint">
              Документ выпускается, когда подтверждены все обязательные работы программы
              «{summary.program.title}». Ниже — ваш прогресс и практикум: результат каждой
              попытки проверяется и сохраняется на сервере.
            </p>
          </div>
          <span className="pf__counter">
            {progress.passed} / {progress.required}
          </span>
        </div>

        <div
          className="pf__bar"
          role="progressbar"
          aria-valuemin={0}
          aria-valuemax={100}
          aria-valuenow={progress.percent}
          aria-label="Прогресс программы"
        >
          <span className="pf__bar-fill" style={{ width: `${progress.percent}%` }} />
        </div>

        <div className="pf__actions">
          <button
            type="button"
            className="btn btn--accent"
            onClick={onIssue}
            disabled={!progress.complete || issuing}
            title={
              progress.complete
                ? "Подписать сертификат ключом Академии"
                : "Сначала пройдите все обязательные работы"
            }
          >
            {issuing ? "Подписываем…" : "Получить сертификат"}
          </button>
          <span className="pf__hint pf__hint--inline">
            {progress.complete
              ? "Все работы подтверждены — можно выпускать документ."
              : `Осталось работ: ${progress.missingLabIds.length}.`}
          </span>
        </div>
      </div>

      <div className="pf__panel">
        <div className="pf__panel-head">
          <div>
            <h3 className="pf__panel-title">Практикум программы</h3>
            <p className="pf__hint">
              {summary.labs.length} работ · {summary.program.hours} часов · уровень{" "}
              {summary.program.level.toLowerCase()}. Для зачёта нужно не меньше{" "}
              {summary.labs[0] ? summary.labs[0].passScore : 2} верных ответов из{" "}
              {summary.labs[0] ? summary.labs[0].maxScore : 3}.
            </p>
          </div>
          <span className="pf__meta">версия каталога {summary.program.catalogVersion}</span>
        </div>

        <ul className="pf__labs">
          {summary.labs.map((lab) => (
            <LabRow key={lab.id} lab={lab} onRecorded={onRecorded} />
          ))}
        </ul>
      </div>
    </>
  );
}

function CertificatePanel({ certificate }: { certificate: OwnerCertificate }) {
  const publicUrl = publicCertificateUrl(certificate.publicId);
  const tone =
    certificate.status === "valid" ? "ok" : certificate.status === "revoked" ? "warn" : "bad";

  return (
    <div className={`pf__panel pf__panel--cert pf__panel--${tone}`}>
      <div className="pf__panel-head">
        <div>
          <p className="pf__cert-kind">Цифровой сертификат</p>
          <h3 className="pf__panel-title pf__cert-number">{certificate.number}</h3>
          <p className="pf__hint">
            {certificate.program.title} · выдан {formatDate(certificate.issuedAt)}
          </p>
        </div>
        <span className={`pf__badge pf__badge--${tone}`}>
          {certificate.status === "valid"
            ? "Подпись подтверждена"
            : certificate.status === "revoked"
              ? "Отозван"
              : "Проверка не пройдена"}
        </span>
      </div>

      <dl className="pf__facts">
        <div className="pf__fact">
          <dt>Дата выдачи</dt>
          <dd>{formatDate(certificate.issuedAt)}</dd>
        </div>
        <div className="pf__fact">
          <dt>Завершение обучения</dt>
          <dd>{formatDate(certificate.completedAt)}</dd>
        </div>
        <div className="pf__fact">
          <dt>Подтверждено работ</dt>
          <dd>{certificate.achievements.length}</dd>
        </div>
        <div className="pf__fact">
          <dt>Ключ подписи</dt>
          <dd className="pf__mono">{certificate.crypto.keyId}</dd>
        </div>
        <div className="pf__fact pf__fact--wide">
          <dt>SHA-256 подписанного документа</dt>
          <dd className="pf__mono pf__break">{certificate.crypto.payloadHash}</dd>
        </div>
      </dl>

      <div className="pf__link">
        <label className="pf__link-label" htmlFor="pf-public-link">
          Публичная ссылка для резюме и профиля
        </label>
        <div className="pf__link-row">
          <input
            id="pf-public-link"
            className="pf__input"
            type="text"
            value={publicUrl}
            readOnly
            onFocus={(event) => event.currentTarget.select()}
          />
          <CopyButton value={publicUrl} className="btn btn--outline btn--sm" />
        </div>
      </div>

      <div className="pf__actions">
        <a
          className="btn btn--brand"
          href={publicCertificateUrl(certificate.publicId)}
          target="_blank"
          rel="noopener"
        >
          Открыть публичное портфолио
        </a>
        <DownloadDocumentButton
          certificate={certificate}
          verification={certificate.verification}
          className="btn btn--ghost"
        />
      </div>

      <div className="pf__checks">
        <p className="pf__checks-title">Что проверил сервер</p>
        <ul>
          {certificate.verification.checks.map((check) => (
            <li key={check.id} className={check.ok ? "is-ok" : "is-bad"}>
              <span aria-hidden="true">{check.ok ? "✓" : "✕"}</span>
              <span>
                <b>{check.label}</b>
                {check.detail ? ` — ${check.detail}` : ""}
              </span>
            </li>
          ))}
        </ul>
        <p className="pf__meta">
          Проверено {formatDateTime(certificate.verification.verifiedAt)} ·{" "}
          {certificate.verification.authority === "server" ? "серверная проверка" : "клиент"}
        </p>
      </div>

      <p className="pf__note">
        PDF-версия в проекте не формируется, поэтому кнопки «Скачать PDF» здесь нет: вместо
        неё доступна выгрузка подписанного документа в JSON — его можно проверить по публичному
        ключу Академии.
      </p>
    </div>
  );
}

function SignedSkills({ certificate }: { certificate: OwnerCertificate }) {
  return (
    <div className="pf__panel">
      <div className="pf__panel-head">
        <div>
          <h3 className="pf__panel-title">Подтверждённые практические навыки</h3>
          <p className="pf__hint">
            Эти работы входят в подписанные данные. Изменить список в публичном профиле нельзя:
            любое расхождение ломает проверку.
          </p>
        </div>
        <span className="pf__meta">{certificate.achievements.length} работ</span>
      </div>

      <ul className="pf__skills">
        {certificate.achievements.map((item) => (
          <li className="pf__skill" key={item.labId}>
            <span className="pf__skill-mark" aria-hidden="true">
              ✓
            </span>
            <div>
              <p className="pf__skill-title">{item.title}</p>
              <p className="pf__meta">
                {item.category} · завершено {formatDate(item.completedAt)} · {item.score}/
                {item.maxScore}
              </p>
            </div>
          </li>
        ))}
      </ul>
    </div>
  );
}

/* ------------------------------------------------------------- практикум */

function LabRow({ lab, onRecorded }: { lab: LabCard; onRecorded: () => void }) {
  const [answers, setAnswers] = useState<number[]>(() => lab.questions.map(() => -1));
  const [result, setResult] = useState<LabSubmission | null>(null);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState("");

  const ready = answers.every((value) => value >= 0);

  const submit = async (event: React.FormEvent) => {
    event.preventDefault();
    if (!ready || pending) return;

    setPending(true);
    setError("");

    try {
      const { status, data } = await submitLabAnswers(lab.id, answers);

      if (status === 200 && data.details) {
        setResult(data);
        /* Обновляем сводку и после неудачной попытки: счётчик попыток и
           статус работы хранятся на сервере, а не в состоянии компонента. */
        onRecorded();
        return;
      }

      setError(data.error || "Не удалось проверить ответы.");
    } catch {
      setError("Сервер проверки недоступен. Попробуйте ещё раз.");
    } finally {
      setPending(false);
    }
  };

  return (
    <li className={`pf__lab${lab.status === "passed" ? " is-passed" : ""}`}>
      <div className="pf__lab-head">
        <div className="pf__lab-main">
          <span className={`pf__lab-status pf__lab-status--${lab.status}`}>
            {LAB_STATUS[lab.status]}
          </span>
          <p className="pf__lab-title">{lab.title}</p>
          <p className="pf__meta">
            {lab.category} · {lab.minutes} мин ·{" "}
            {lab.completedAt
              ? `завершено ${formatDate(lab.completedAt)}`
              : lab.attempts
                ? `попыток: ${lab.attempts}`
                : "ещё не начато"}
          </p>
        </div>
        {lab.status === "passed" ? (
          <span className="pf__lab-score">
            {lab.score}/{lab.maxScore}
          </span>
        ) : null}
      </div>

      {lab.status !== "passed" ? (
        <details className="pf__practicum">
          <summary>Пройти проверку по этой работе</summary>
          <p className="pf__hint">{lab.summary}</p>

          <form className="pf__quiz" onSubmit={submit}>
            {lab.questions.map((question, questionIndex) => (
              <fieldset className="pf__question" key={question.id}>
                <legend>
                  {questionIndex + 1}. {question.text}
                </legend>
                <div className="pf__options">
                  {question.options.map((option, optionIndex) => {
                    const checked = answers[questionIndex] === optionIndex;
                    const explain = result?.details.find((item) => item.id === question.id);
                    const optionClass =
                      "pf__option" +
                      (checked ? " is-checked" : "") +
                      (result && explain
                        ? optionIndex === explain.correctIndex
                          ? " is-correct"
                          : checked
                            ? " is-wrong"
                            : ""
                        : "");

                    return (
                      <label className={optionClass} key={optionIndex}>
                        <input
                          type="radio"
                          name={`${lab.id}-${question.id}`}
                          value={optionIndex}
                          checked={checked}
                          onChange={() =>
                            setAnswers((current) =>
                              current.map((value, index) =>
                                index === questionIndex ? optionIndex : value
                              )
                            )
                          }
                        />
                        <span>{option}</span>
                      </label>
                    );
                  })}
                </div>
                {result ? (
                  <p className="pf__explain">
                    {result.details.find((item) => item.id === question.id)?.explanation}
                  </p>
                ) : null}
              </fieldset>
            ))}

            <div className="pf__actions">
              <button className="btn btn--accent btn--sm" type="submit" disabled={!ready || pending}>
                {pending ? "Проверяем…" : "Проверить ответы"}
              </button>
              <span className="pf__hint pf__hint--inline">
                Зачёт: {lab.passScore} из {lab.maxScore} верных ответов.
              </span>
            </div>

            {error ? (
              <p className="pf__alert" role="alert">
                {error}
              </p>
            ) : null}
          </form>

          {result ? (
            <div
              className={`pf__result ${result.passed ? "is-ok" : "is-bad"}`}
              role="status"
              aria-live="polite"
            >
              <p className="pf__result-title">
                {result.passed
                  ? `Зачтено: ${result.score} из ${result.maxScore}`
                  : `Пока не зачтено: ${result.score} из ${result.maxScore}`}
              </p>
              <p className="pf__meta">
                {result.alreadyPassed
                  ? "Работа уже была зачтена ранее — результат сохранён."
                  : result.passed
                    ? "Результат записан на сервере. Он попадёт в сертификат."
                    : "Ответы сохранены как попытка. Можно попробовать снова."}
              </p>
            </div>
          ) : null}
        </details>
      ) : (
        <p className="pf__meta pf__lab-signed">
          Результат входит в подписанный список достижений сертификата.
        </p>
      )}
    </li>
  );
}
