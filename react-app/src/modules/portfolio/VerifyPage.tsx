/**
 * Публичная страница проверки сертификата выпускника: /verify/:publicId
 *
 * Открывается без авторизации. Данные приходят только из белого списка
 * публичных полей, а статус «подлинный» показывается исключительно после
 * того, как сервер заново проверил подпись Ed25519, хэш и статус отзыва.
 */

import { useEffect, useState, type ReactNode } from "react";
import { Link, useParams } from "react-router-dom";
import BrandWordmark from "@/widgets/brand/BrandWordmark";
import {
  fetchPublicPortfolio,
  formatDate,
  publicCertificateUrl,
  type PublicPortfolio,
  type VerificationStatus,
} from "@/modules/portfolio/api";
import {
  AchievementList,
  CopyButton,
  CryptoPanel,
  DownloadDocumentButton,
  StatusBanner,
  VerificationTimeline,
  useVerificationPlayback,
} from "@/modules/portfolio/components";

type Phase = "loading" | "ready" | "missing" | "notfound" | "broken" | "error";

const STATUS_LABEL: Record<VerificationStatus, string> = {
  valid: "Действителен",
  revoked: "Отозван",
  invalid: "Недействителен",
};

export default function VerifyPage() {
  const { publicId } = useParams();
  const [phase, setPhase] = useState<Phase>(publicId ? "loading" : "missing");
  const [data, setData] = useState<PublicPortfolio | null>(null);
  const [error, setError] = useState("");
  const [attempt, setAttempt] = useState(0);

  const { revealed, done } = useVerificationPlayback(data?.verification ?? null);

  useEffect(() => {
    if (!publicId) {
      setPhase("missing");
      return undefined;
    }

    let cancelled = false;
    setPhase("loading");

    fetchPublicPortfolio(publicId)
      .then((result) => {
        if (cancelled) return;

        if (result.status === 200 && result.data.certificate && result.data.verification) {
          setData(result.data as PublicPortfolio);
          setPhase("ready");
          return;
        }

        if (result.status === 404) {
          setPhase("notfound");
          return;
        }

        if (result.status === 400) {
          setPhase("broken");
          return;
        }

        setError(
          result.data.error ||
            "Сервер проверки временно недоступен. Попробуйте обновить страницу позже."
        );
        setPhase("error");
      })
      .catch(() => {
        if (cancelled) return;
        setError(
          "Сервер проверки недоступен. Проверка подписи выполняется только на сервере Академии — без него подтвердить документ нельзя."
        );
        setPhase("error");
      });

    return () => {
      cancelled = true;
    };
  }, [publicId, attempt]);

  /* Заголовок и описание зависят от документа. Маршрут /verify помечен dynamic
     в routes-meta, поэтому общий мета-слой его не перетирает. */
  useEffect(() => {
    if (typeof document === "undefined" || phase !== "ready" || !data) return;

    document.title = `Сертификат ${data.certificate.number} — проверка · ИнфоТеКС Академия`;
    const description = document.head.querySelector('meta[name="description"]');
    if (description) {
      description.setAttribute(
        "content",
        `Публичная проверка цифрового сертификата ${data.certificate.graduate.fullName}: подпись Ed25519, подтверждённые практические работы и статус документа.`
      );
    }
  }, [phase, data]);

  return (
    <div className="vp-page">
      <section className="vp-hero">
        <div className="container vp-hero__inner">
          <div className="vp-hero__content">
            <p className="eyebrow">Цифровая верификация документа</p>
            <h1 className="vp-hero__title">
              Сертификат выпускника
              <span className="vp-hero__title-accent">ИнфоТеКС Академии</span>
            </h1>
            <p className="vp-hero__lead">
              Публичная страница подтверждает, что документ выдан Академией и не был изменён.
              Подпись Ed25519 проверяется на сервере при каждом открытии страницы.
            </p>
            <ul className="vp-hero__facts">
              <li>
                <span aria-hidden="true">01</span> Канонический JSON и SHA-256 содержимого
              </li>
              <li>
                <span aria-hidden="true">02</span> Подпись Ed25519 закрытым ключом Академии
              </li>
              <li>
                <span aria-hidden="true">03</span> Отдельная проверка статуса отзыва
              </li>
            </ul>
          </div>

          <div className="vp-hero__aside">
            <div className="vp-seal">
              <span className="vp-seal__ring" aria-hidden="true" />
              <span className="vp-seal__icon" aria-hidden="true">
                ✓
              </span>
              <p className="vp-seal__label">Цифровая подпись</p>
              <p className="vp-seal__value">Ed25519</p>
              <p className="vp-seal__note">ключ Академии</p>
            </div>
          </div>
        </div>
      </section>

      <section className="section section--soft vp-body">
        <div className="container container--narrow">
          {phase === "loading" ? <LoadingCard /> : null}

          {phase === "missing" ? (
            <StateCard
              title="В ссылке нет идентификатора документа"
              text="Публичная ссылка выглядит как /verify/8f3a9c2e…. Скопируйте её целиком из личного кабинета выпускника."
              actions={
                <>
                  <Link className="btn btn--accent" to="/auth/cabinet">
                    Открыть личный кабинет
                  </Link>
                  <Link className="btn btn--outline" to="/">
                    На главную
                  </Link>
                </>
              }
            />
          ) : null}

          {phase === "broken" ? (
            <StateCard
              title="Ссылка повреждена"
              text="Идентификатор документа в адресе не соответствует формату. Проверьте ссылку: после /verify/ должно быть 43 символа."
              actions={
                <Link className="btn btn--accent" to="/">
                  На главную
                </Link>
              }
            />
          ) : null}

          {phase === "notfound" ? (
            <StateCard
              tone="bad"
              title="Документ не найден"
              text="Сертификата с таким идентификатором нет в реестре Академии. Возможно, ссылка скопирована не полностью или документ был удалён вместе с аккаунтом."
              actions={
                <>
                  <Link className="btn btn--accent" to="/contacts">
                    Связаться с Академией
                  </Link>
                  <Link className="btn btn--outline" to="/">
                    На главную
                  </Link>
                </>
              }
            />
          ) : null}

          {phase === "error" ? (
            <StateCard
              tone="warn"
              title="Проверка не выполнена"
              text={error}
              actions={
                <button
                  className="btn btn--accent"
                  type="button"
                  onClick={() => setAttempt((value) => value + 1)}
                >
                  Повторить проверку
                </button>
              }
            />
          ) : null}

          {phase === "ready" && data ? (
            <div className="vp-result">
              <StatusBanner
                status={data.verification.status}
                verification={data.verification}
                checking={!done}
              />

              <article className="vp-doc" aria-labelledby="vp-doc-name">
                <header className="vp-doc__brand">
                  <div className="vp-doc__brand-left">
                    <BrandWordmark />
                    <p className="vp-doc__issuer">
                      Автономная некоммерческая организация
                      <br />
                      «ИнфоТеКС Академия»
                    </p>
                  </div>
                  <div className="vp-doc__serial">
                    <span>Сертификат</span>
                    <strong>{data.certificate.number}</strong>
                    <em>цифровой документ</em>
                  </div>
                </header>

                <div className="vp-doc__body">
                  <p className="vp-doc__kind">Сертификат о завершении программы</p>
                  <h2 className="vp-doc__name" id="vp-doc-name">
                    {data.certificate.graduate.fullName}
                  </h2>
                  <p className="vp-doc__program">
                    завершил(а) программу{" "}
                    <strong>«{data.certificate.program.title}»</strong>
                  </p>

                  <dl className="vp-doc__meta">
                    <div className="vp-doc__meta-item">
                      <dt>Дата выдачи</dt>
                      <dd>{formatDate(data.certificate.issuedAt)}</dd>
                    </div>
                    <div className="vp-doc__meta-item">
                      <dt>Дата завершения обучения</dt>
                      <dd>{formatDate(data.certificate.completedAt)}</dd>
                    </div>
                    <div className="vp-doc__meta-item">
                      <dt>Объём программы</dt>
                      <dd>
                        {data.certificate.program.hours
                          ? `${data.certificate.program.hours} часов`
                          : "—"}
                      </dd>
                    </div>
                    <div className="vp-doc__meta-item">
                      <dt>Уровень</dt>
                      <dd>{data.certificate.program.level || "—"}</dd>
                    </div>
                    <div className="vp-doc__meta-item">
                      <dt>Статус</dt>
                      <dd>
                        <span
                          className={`vp-chip vp-chip--${
                            data.verification.status === "valid"
                              ? "ok"
                              : data.verification.status === "revoked"
                                ? "warn"
                                : "bad"
                          }`}
                        >
                          {STATUS_LABEL[data.verification.status]}
                        </span>
                      </dd>
                    </div>
                    <div className="vp-doc__meta-item vp-doc__meta-item--wide">
                      <dt>Идентификатор документа</dt>
                      <dd className="vp-mono vp-break">{data.certificate.publicId}</dd>
                    </div>
                  </dl>

                  <AchievementList achievements={data.certificate.achievements} signed />

                  <div className="vp-doc__verify">
                    <p className="vp-doc__verify-title">Как проверялся документ</p>
                    <VerificationTimeline verification={data.verification} revealed={revealed} />
                  </div>
                </div>

                <footer className="vp-doc__foot">
                  <div className="vp-doc__signature">
                    <span className="vp-doc__signature-line" aria-hidden="true" />
                    <p>
                      Подписано ключом{" "}
                      <span className="vp-mono">{data.certificate.crypto.keyId}</span>
                    </p>
                    <p className="vp-doc__signature-note">
                      Отпечаток:{" "}
                      <span className="vp-mono">
                        {data.certificate.crypto.publicKeyFingerprint.slice(0, 32)}
                      </span>
                    </p>
                  </div>
                  <div className="vp-doc__actions">
                    <CopyButton
                      value={publicCertificateUrl(data.certificate.publicId)}
                      className="btn btn--outline btn--sm"
                    />
                    <DownloadDocumentButton
                      certificate={data.certificate}
                      verification={data.verification}
                      className="btn btn--ghost btn--sm"
                    />
                  </div>
                </footer>
              </article>

              <CryptoPanel
                certificate={data.certificate}
                academyKey={data.academy.key}
                verification={data.verification}
              />

              <p className="vp-disclaimer">
                Проверка подписи выполняется на сервере Академии и остаётся авторитетной.
                Публичный ключ выше позволяет проверить подпись независимо; закрытый ключ
                хранится только на сервере и никогда не передаётся в браузер.
                {data.verification.status === "revoked"
                  ? " Внимание: документ отозван Академией."
                  : ""}
              </p>
            </div>
          ) : null}
        </div>
      </section>
    </div>
  );
}

function LoadingCard() {
  return (
    <div className="vp-loading" role="status" aria-live="polite" aria-busy="true">
      <span className="vp-loading__spinner" aria-hidden="true" />
      <div>
        <p className="vp-loading__title">Проверяем документ на сервере Академии…</p>
        <p className="vp-loading__text">
          Пересчитываем SHA-256, проверяем подпись Ed25519, сверяем достижения и статус отзыва.
        </p>
      </div>
    </div>
  );
}

function StateCard({
  title,
  text,
  actions,
  tone = "neutral",
}: {
  title: string;
  text: string;
  actions?: ReactNode;
  tone?: "neutral" | "bad" | "warn";
}) {
  return (
    <div className={`vp-state vp-state--${tone}`} role="status">
      <p className="vp-state__eyebrow">Проверка сертификата</p>
      <h2 className="vp-state__title">{title}</h2>
      <p className="vp-state__text">{text}</p>
      {actions ? <div className="vp-state__actions">{actions}</div> : null}
    </div>
  );
}
