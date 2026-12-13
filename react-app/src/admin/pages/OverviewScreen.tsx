// @ts-nocheck
/* Обзор CMS v2: метрики контента, состояние публикации, проверка и быстрый доступ. */

import { SITE_URL } from "@/admin/shared/lib/api";
import {
  countLabel,
  formatDate,
  formatDateTime,
  pageHrefById,
  pagesOf,
} from "@/admin/shared/lib/utils";
import { useAdmin } from "@/admin/app/context";
import AdminIcon from "@/admin/widgets/AdminIcon";
import schema from "@/entities/content/model/schema";

function Metric({ value, label, icon, onClick }) {
  return (
    <button className="metric" type="button" onClick={onClick}>
      {icon ? (
        <span className="metric__icon" aria-hidden="true">
          <AdminIcon name={icon} />
        </span>
      ) : null}
      <span className="metric__value">{value}</span>
      <span className="metric__label">{label}</span>
    </button>
  );
}

export default function OverviewScreen() {
  const admin = useAdmin();
  const {
    content,
    report,
    dirty,
    server,
    busy,
    publish,
    exportJson,
    reloadContent,
    runValidation,
    showValidation,
    openItemEditor,
    openPageEditor,
    openCollectionEditor,
    setScreen,
  } = admin;

  const recent = content.news.slice(0, 5);
  const issues = report ? report.errors.concat(report.warnings).slice(0, 5) : [];
  const errorCount = report ? report.errors.length : 0;
  const warningCount = report ? report.warnings.length : 0;
  const stats = report ? report.stats : null;
  const pages = pagesOf(content);
  const groups = Object.keys(content.groups || {}).length;
  const features = schema.FEATURES;
  const enabledFeatures = features.filter((feature) => content.features[feature.id] !== false);

  function openNewsPage() {
    const page = pages.find((entry) => entry.id === "news.html");
    const href = page ? pageHrefById(content, page.id) : SITE_URL;
    window.open(href, "_blank", "noopener");
  }

  return (
    <div>
      <div className="screen-head">
        <div className="screen-head__text">
          <p className="eyebrow">CMS v2 · контент</p>
          <h2>Контент сайта</h2>
          <p>
            Страницы и их блоки, коллекции записей и функции сайта. Изменения сначала попадают в
            черновик, затем публикуются на сайте.
          </p>
        </div>
        <div className="screen-head__actions">
          <a className="btn btn--ghost" href={SITE_URL} target="_blank" rel="noopener">
            <AdminIcon name="external" />
            Открыть сайт
          </a>
          <button className="btn btn--brand" type="button" onClick={() => openItemEditor("news", null)}>
            <AdminIcon name="plus" />
            Новость
          </button>
        </div>
      </div>

      <div className="overview-grid">
        <Metric
          value={stats ? stats.pages : pages.length}
          label="страниц сайта"
          icon="layout"
          onClick={() => setScreen("pages")}
        />
        <Metric
          value={stats ? stats.collections : groups}
          label="коллекций записей"
          icon="cards"
          onClick={() => setScreen("collections")}
        />
        <Metric
          value={content.news.length}
          label="новостей"
          icon="news"
          onClick={() => setScreen("news")}
        />
        <Metric
          value={stats ? stats.blocks : 0}
          label="блоков на страницах"
          icon="steps"
          onClick={() => setScreen("pages")}
        />
      </div>

      <div className="dashboard-grid">
        <div className="panel">
          <div className="panel__head">
            <span className="panel__title">Публикация и контент</span>
            <span className={`badge ${dirty ? "badge--accent" : "badge--brand"}`}>
              {dirty ? "Есть неопубликованные изменения" : "Всё опубликовано"}
            </span>
          </div>
          <div className="status-line">
            <span className={`dot ${server.online ? "dot--ok" : "dot--warn"}`} />
            {server.online
              ? "Публикация доступна — изменения сохраняются, перед записью создаётся резервная копия."
              : "Публикация недоступна — нет связи с сервером. Проверьте соединение и повторите позже."}
          </div>
          <dl className="kv">
            <dt>Обновлён</dt>
            <dd>{formatDateTime(content.updatedAt)}</dd>
            <dt>Версия схемы</dt>
            <dd>
              {content.version} · ожидается {schema.CONTENT_VERSION}
            </dd>
            <dt>Страницы</dt>
            <dd>
              {pages.length}{" "}
              {stats ? `(${countLabel(stats.customPages, ["своя", "своих", "своих"])})` : ""}
            </dd>
            <dt>Коллекции и блоки</dt>
            <dd>
              {groups} / {stats ? stats.blocks : 0}
            </dd>
            <dt>Элементов всего</dt>
            <dd>{stats ? stats.totalItems : 0}</dd>
          </dl>
        </div>

        <div className="panel">
          <div className="panel__head">
            <span className="panel__title">Проверка контента</span>
            <button className="btn btn--ghost btn--sm" type="button" onClick={runValidation}>
              <AdminIcon name="refresh" />
              Проверить снова
            </button>
          </div>
          {errorCount === 0 && warningCount === 0 ? (
            <div className="status-line">
              <span className="dot dot--ok" />
              Ошибок нет — можно публиковать.
            </div>
          ) : (
            <>
              <div className="status-line">
                <span className={`dot ${errorCount ? "dot--bad" : "dot--warn"}`} />
                {countLabel(errorCount, ["ошибка", "ошибки", "ошибок"])} и{" "}
                {countLabel(warningCount, ["предупреждение", "предупреждения", "предупреждений"])}
              </div>
              <div className="health-list">
                {issues.map((issue, index) => {
                  const isError = index < errorCount;
                  return (
                    <div
                      className={`health-item ${isError ? "health-item--bad" : "health-item--warn"}`}
                      key={`${issue.path || "issue"}-${index}`}
                    >
                      {issue.message}
                    </div>
                  );
                })}
              </div>
              {errorCount > 5 || warningCount > 5 ? (
                <button
                  className="btn btn--ghost btn--sm"
                  type="button"
                  style={{ marginTop: 12 }}
                  onClick={() => showValidation(report)}
                >
                  Показать все проблемы
                </button>
              ) : null}
            </>
          )}
          <p className="panel__note">
            Проверка следит за страницами, блоками, коллекциями, новостями, функциями и модулями.
            Публикация с ошибками останавливается.
          </p>
        </div>
      </div>

      <div className="panel">
        <div className="panel__head">
          <span className="panel__title">Быстрые действия</span>
        </div>
        <div className="quick-actions">
          <button
            className="btn btn--brand btn--sm"
            type="button"
            onClick={publish}
            disabled={busy || !dirty}
          >
            <AdminIcon name="check" />
            {busy ? "Публикую…" : "Опубликовать"}
          </button>
          <button className="btn btn--ghost btn--sm" type="button" onClick={() => openItemEditor("news", null)}>
            <AdminIcon name="news" />
            Новая новость
          </button>
          <button className="btn btn--ghost btn--sm" type="button" onClick={() => openPageEditor(null)}>
            <AdminIcon name="layout" />
            Новая страница
          </button>
          <button
            className="btn btn--ghost btn--sm"
            type="button"
            onClick={() => openCollectionEditor(null)}
          >
            <AdminIcon name="cards" />
            Новая коллекция
          </button>
          <button className="btn btn--ghost btn--sm" type="button" onClick={() => setScreen("features")}>
            <AdminIcon name="star" />
            Функции
          </button>
          <button className="btn btn--ghost btn--sm" type="button" onClick={exportJson}>
            <AdminIcon name="download" />
            Экспорт JSON
          </button>
          <button className="btn btn--ghost btn--sm" type="button" onClick={reloadContent}>
            <AdminIcon name="refresh" />
            Перечитать контент
          </button>
        </div>
      </div>

      <div className="dashboard-grid">
        <div className="panel">
          <div className="panel__head">
            <span className="panel__title">Функции сайта</span>
            <button className="btn btn--ghost btn--sm" type="button" onClick={() => setScreen("features")}>
              Настроить
            </button>
          </div>
          <ul className="feature-status">
            {features.map((feature) => {
              const enabled = content.features[feature.id] !== false;
              return (
                <li className="feature-status__row" key={feature.id}>
                  <span className={`dot ${enabled ? "dot--ok" : "dot--warn"}`} />
                  <span className="feature-status__label">{feature.label}</span>
                  <span className={`badge ${enabled ? "badge--brand" : "badge--muted"}`}>
                    {enabled ? "включена" : "выключена"}
                  </span>
                </li>
              );
            })}
          </ul>
          <p className="panel__note">
            {countLabel(enabledFeatures.length, ["функция", "функции", "функций"])} из{" "}
            {features.length} включены. Тексты модулей и карточки курсов редактируются на экране
            «Функции».
          </p>
        </div>

        <div className="panel">
          <div className="panel__head">
            <span className="panel__title">Последние новости</span>
            <button className="btn btn--ghost btn--sm" type="button" onClick={() => setScreen("news")}>
              Все новости
            </button>
          </div>
          <div className="list">
            {recent.length ? (
              recent.map((item) => (
                <div className="row" key={item.id}>
                  <div className="row__thumb">
                    {item.image ? (
                      <img src={item.image} alt="" loading="lazy" />
                    ) : (
                      <AdminIcon name="news" />
                    )}
                  </div>
                  <div className="row__main">
                    <div className="row__title">
                      <span className="row__title-text">{item.title}</span>
                      {item.visible === false ? (
                        <span className="badge badge--muted">скрыто</span>
                      ) : null}
                    </div>
                    <div className="row__meta">{formatDate(item.date)}</div>
                  </div>
                  <div className="row__actions">
                    <button
                      className="icon-btn"
                      type="button"
                      aria-label="Редактировать"
                      title="Редактировать"
                      onClick={() => openItemEditor("news", item.id)}
                    >
                      <AdminIcon name="edit" />
                    </button>
                  </div>
                </div>
              ))
            ) : (
              <p className="panel__note">Новостей пока нет — добавьте первую.</p>
            )}
          </div>
          <p className="panel__note">
            Новости выводятся блоком «Лента новостей» на страницах и в ленте{" "}
            <button className="link-btn" type="button" onClick={openNewsPage}>
              «Новости»
            </button>
            . Количество карточек в блоке настраивается отдельно.
          </p>
        </div>
      </div>

      <p className="panel__note">
        Публикация сохраняет страницы, коллекции, новости, функции и модули. Перед записью
        создаётся резервная копия — вернуть её можно в настройках.
      </p>
    </div>
  );
}
