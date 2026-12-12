// @ts-nocheck
import { SITE_URL } from "@/admin/shared/lib/api";
import { countLabel, formatDate, formatDateTime, siteHref } from "@/admin/shared/lib/utils";
import { useAdmin } from "@/admin/app/context";
import AdminIcon from "@/admin/widgets/AdminIcon";

function Metric({ value, label, onClick }) {
  return (
    <button className="metric" type="button" onClick={onClick}>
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
    setScreen,
  } = admin;

  const recent = content.news.slice(0, 5);
  const issues = report ? report.errors.concat(report.warnings).slice(0, 5) : [];
  const errorCount = report ? report.errors.length : 0;
  const warningCount = report ? report.warnings.length : 0;

  return (
    <div>
      <div className="screen-head">
        <div className="screen-head__text">
          <h2>Контент сайта</h2>
          <p>
            Редактируйте новости, карточки и разделы. Изменения сначала попадают в черновик, затем
            публикуются в <code>content.json</code>.
          </p>
        </div>
        <div className="screen-head__actions">
          <a className="btn btn--ghost" href={SITE_URL} target="_blank" rel="noopener">
            <AdminIcon name="external" />
            Открыть сайт
          </a>
          <button
            className="btn btn--brand"
            type="button"
            onClick={() => openItemEditor("news", null)}
          >
            <AdminIcon name="plus" />
            Новость
          </button>
        </div>
      </div>

      <div className="overview-grid">
        <Metric
          value={report ? report.stats.totalItems : 0}
          label="элементов всего"
          onClick={() => setScreen("overview")}
        />
        <Metric
          value={content.news.length}
          label="новостей"
          onClick={() => setScreen("news")}
        />
        <Metric
          value={report ? report.stats.groups : 0}
          label="групп контента"
          onClick={() => setScreen("cards")}
        />
        <Metric
          value={content.customSections.length}
          label="доп. разделов"
          onClick={() => setScreen("sections")}
        />
      </div>

      <div className="dashboard-grid">
        <div className="panel">
          <div className="panel__head">
            <span className="panel__title">Сервер и контент</span>
            <span className={`badge ${dirty ? "badge--accent" : "badge--brand"}`}>
              {dirty ? "Есть неопубликованные изменения" : "Всё опубликовано"}
            </span>
          </div>
          <div className="status-line">
            <span className={`dot ${server.online ? "dot--ok" : "dot--warn"}`} />
            {server.online
              ? "Локальный сервер подключён — публикация пишет файл и делает резервную копию."
              : "Сервер не запущен — публикация скачает content.json, его нужно положить в папку сборки."}
          </div>
          <dl className="kv">
            <dt>Файл контента</dt>
            <dd>content.json</dd>
            <dt>Обновлён</dt>
            <dd>{formatDateTime(content.updatedAt)}</dd>
            <dt>Версия схемы</dt>
            <dd>{content.version}</dd>
            <dt>Элементов всего</dt>
            <dd>{report ? report.stats.totalItems : 0}</dd>
            <dt>Node на сервере</dt>
            <dd>{server.info && server.info.node ? server.info.node : "—"}</dd>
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
          <button className="btn btn--ghost btn--sm" type="button" onClick={exportJson}>
            <AdminIcon name="download" />
            Экспорт JSON
          </button>
          <button className="btn btn--ghost btn--sm" type="button" onClick={reloadContent}>
            <AdminIcon name="refresh" />
            Перечитать контент
          </button>
          <a className="btn btn--ghost btn--sm" href={SITE_URL} target="_blank" rel="noopener">
            <AdminIcon name="external" />
            Открыть сайт
          </a>
          <button className="btn btn--ghost btn--sm" type="button" onClick={() => setScreen("news")}>
            <AdminIcon name="news" />
            Новости
          </button>
          <button
            className="btn btn--ghost btn--sm"
            type="button"
            onClick={() => setScreen("sections")}
          >
            <AdminIcon name="layout" />
            Разделы
          </button>
        </div>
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
                  {item.image ? <img src={item.image} alt="" loading="lazy" /> : <AdminIcon name="news" />}
                </div>
                <div className="row__main">
                  <div className="row__title">
                    <span className="row__title-text">{item.title}</span>
                    {item.visible === false ? <span className="badge badge--muted">скрыто</span> : null}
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
          На главной показываются первые три новости. Полный список — на странице{" "}
          <a href={siteHref("news.html")} target="_blank" rel="noopener">
            «Новости»
          </a>
          .
        </p>
      </div>
    </div>
  );
}
