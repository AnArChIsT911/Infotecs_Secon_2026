// @ts-nocheck
import { useEffect, useRef, useState } from "react";
import schema from "@/entities/content/model/schema";
import {
  ADMIN_URL,
  adminChangePassword,
  isUnauthorized,
} from "@/admin/shared/lib/api";
import { errorText, fileSize, formatDateTime, normalizeContent } from "@/admin/shared/lib/utils";
import { useAdmin } from "@/admin/app/context";
import AdminIcon from "@/admin/widgets/AdminIcon";

function SettingsCard({ title, actions, children }) {
  return (
    <div className="panel">
      <div className="panel__head">
        <span className="panel__title">{title}</span>
        {actions ? <div className="settings-actions">{actions}</div> : null}
      </div>
      {children}
    </div>
  );
}

/** Проверка требований к новому паролю администратора (контракт 3.6). */
function passwordProblem(value) {
  const text = String(value || "");
  if (text.length < 12) return "Новый пароль должен быть не короче 12 символов.";
  if (!/[A-Za-zА-Яа-яЁё]/.test(text) || !/\d/.test(text)) {
    return "Новый пароль должен содержать буквы и цифры.";
  }
  return "";
}

export default function SettingsScreen() {
  const admin = useAdmin();
  const {
    content,
    server,
    busy,
    refreshServer,
    reloadContent,
    publish,
    exportJson,
    importContent,
    resetDraft,
    runValidation,
    confirm,
    toast,
    loadBackups,
    restoreBackup,
    sessionLost,
    adminEmail,
    logout,
  } = admin;

  const importRef = useRef(null);
  const [backups, setBackups] = useState([]);
  const [backupsLoading, setBackupsLoading] = useState(false);
  const [backupsError, setBackupsError] = useState("");
  const [backupTick, setBackupTick] = useState(0);
  const [password, setPassword] = useState({ current: "", next: "", repeat: "" });
  const [passwordStatus, setPasswordStatus] = useState("");
  const [passwordBusy, setPasswordBusy] = useState(false);
  const [logoutBusy, setLogoutBusy] = useState(false);

  useEffect(() => {
    let alive = true;
    if (!server.online) {
      setBackups([]);
      setBackupsError("");
      return undefined;
    }
    setBackupsLoading(true);
    setBackupsError("");
    loadBackups()
      .then((list) => {
        if (alive) setBackups(list);
      })
      .catch((error) => {
        if (alive) setBackupsError(errorText(error));
      })
      .finally(() => {
        if (alive) setBackupsLoading(false);
      });
    return () => {
      alive = false;
    };
  }, [server.online, backupTick, loadBackups]);

  async function handleRefreshServer() {
    const online = await refreshServer();
    toast({
      type: online ? "ok" : "warn",
      title: online ? "Сервер отвечает" : "Сервер не найден",
      text: online
        ? "Публикация сохранит контент на сервере."
        : "Проверьте соединение с сервером и повторите попытку.",
    });
  }

  function handleImportClick() {
    if (importRef.current) {
      importRef.current.value = "";
      importRef.current.click();
    }
  }

  async function handleImportFile(event) {
    const file = event.target.files && event.target.files[0];
    event.target.value = "";
    if (!file) return;
    let parsed;
    try {
      parsed = normalizeContent(JSON.parse(await file.text()));
    } catch (error) {
      toast({
        type: "error",
        title: "Это не JSON",
        text: "Файл не удалось прочитать: " + error.message,
      });
      return;
    }

    const report = schema.validateContent(parsed);
    if (!report.ok) {
      admin.toastErrors(report.errors);
      admin.showValidation(report);
      return;
    }

    const ok = await confirm({
      title: "Заменить весь контент?",
      text: "Текущие страницы, коллекции, новости, функции и модули будут заменены содержимым файла. Это действие можно отменить только повторным импортом или резервной копией.",
      okLabel: "Импортировать",
      tone: "danger",
    });
    if (!ok) return;

    importContent(parsed);
    toast({
      type: "ok",
      title: "Контент импортирован",
      text: "Опубликуйте изменения, чтобы обновить сайт.",
    });
  }

  async function handleRestore(name) {
    const restored = await restoreBackup(name);
    if (restored) setBackupTick((tick) => tick + 1);
  }

  async function handlePasswordSubmit(event) {
    event.preventDefault();
    if (passwordBusy) return;
    setPasswordStatus("");

    const { current, next, repeat } = password;
    if (!current) {
      setPasswordStatus("Введите текущий пароль.");
      return;
    }
    const problem = passwordProblem(next);
    if (problem) {
      setPasswordStatus(problem);
      return;
    }
    if (next !== repeat) {
      setPasswordStatus("Пароли не совпадают.");
      return;
    }

    setPasswordBusy(true);
    try {
      await adminChangePassword(current, next);
      setPassword({ current: "", next: "", repeat: "" });
      setPasswordStatus("Пароль обновлён.");
      toast({
        type: "ok",
        title: "Пароль изменён",
        text: "Другие сессии администратора завершены.",
      });
    } catch (failure) {
      if (isUnauthorized(failure)) {
        sessionLost();
        return;
      }
      if (failure && failure.status === 422 && typeof failure.message === "string") {
        setPasswordStatus(failure.message);
      } else {
        setPasswordStatus(errorText(failure) || "Не удалось изменить пароль.");
      }
    } finally {
      setPasswordBusy(false);
    }
  }

  async function handleLogout() {
    if (logoutBusy) return;
    setLogoutBusy(true);
    try {
      await logout();
    } finally {
      setLogoutBusy(false);
    }
  }

  const info = server.info || {};

  return (
    <div>
      <div className="screen-head">
        <div className="screen-head__text">
          <p className="eyebrow">Настройки сайта</p>
          <h2>Настройки</h2>
          <p>
            Публикация контента и резервные копии на сервере, доступ к админ-панели и пароль
            администратора. CMS v2: страницы с блоками, коллекции записей, новости, функции и
            модули сайта.
          </p>
        </div>
      </div>

      <SettingsCard
        title="Сервер"
        actions={
          <>
            <button className="btn btn--ghost btn--sm" type="button" onClick={handleRefreshServer}>
              <AdminIcon name="refresh" />
              Проверить сервер
            </button>
            <button className="btn btn--ghost btn--sm" type="button" onClick={reloadContent}>
              <AdminIcon name="download" />
              Перечитать контент
            </button>
          </>
        }
      >
        <div className="status-line">
          <span className={`dot ${server.online ? "dot--ok" : "dot--warn"}`} />
          {server.online
            ? "Подключён: публикация сразу сохраняет контент на сервере и создаёт резервную копию."
            : "Нет связи с сервером. Изменения сохраняются в черновик до восстановления соединения."}
        </div>
        <dl className="kv">
          <dt>Статус</dt>
          <dd>{server.online ? "Онлайн" : "Нет связи"}</dd>
          <dt>Версия API</dt>
          <dd>{info.version || "—"}</dd>
          <dt>Контент обновлён</dt>
          <dd>{formatDateTime(info.updatedAt || content.updatedAt)}</dd>
          <dt>Версия схемы</dt>
          <dd>
            {content.version} · ожидается {schema.CONTENT_VERSION}
          </dd>
          <dt>Страницы и блоки</dt>
          <dd>
            {content.pages.length} /{" "}
            {content.pages.reduce(
              (sum, page) => sum + (Array.isArray(page.blocks) ? page.blocks.length : 0),
              0
            )}
          </dd>
          <dt>Коллекции</dt>
          <dd>{Object.keys(content.groups || {}).length}</dd>
          <dt>Админка</dt>
          <dd>{ADMIN_URL}</dd>
        </dl>
        <p className="panel__note">
          Публикация и резервные копии выполняются на сервере. Без связи с сервером изменения
          сохраняются в черновик.
        </p>
      </SettingsCard>

      <SettingsCard title="Публикация и контент">
        <div className="screen-head__actions settings-actions">
          <button
            className="btn btn--brand btn--sm"
            type="button"
            onClick={publish}
            disabled={busy || !admin.dirty}
          >
            <AdminIcon name="check" />
            {busy ? "Публикую…" : "Опубликовать"}
          </button>
          <button className="btn btn--ghost btn--sm" type="button" onClick={exportJson}>
            <AdminIcon name="download" />
            Скачать JSON
          </button>
          <button className="btn btn--ghost btn--sm" type="button" onClick={handleImportClick}>
            <AdminIcon name="upload" />
            Импортировать
          </button>
          <button className="btn btn--ghost btn--sm" type="button" onClick={reloadContent}>
            <AdminIcon name="refresh" />
            Перечитать с сервера
          </button>
          <button className="btn btn--ghost btn--sm" type="button" onClick={runValidation}>
            <AdminIcon name="check" />
            Проверить
          </button>
          <button className="btn btn--ghost btn--sm" type="button" onClick={resetDraft}>
            Удалить черновик
          </button>
        </div>
        <input
          ref={importRef}
          type="file"
          accept="application/json,.json"
          hidden
          onChange={handleImportFile}
        />
        <p className="panel__note">
          Импорт читает файл, приводит его к актуальной схеме CMS v2 и заменяет весь контент, но не
          публикует его автоматически. Перед заменой скачайте текущую версию или создайте резервную
          копию.
        </p>
      </SettingsCard>

      <SettingsCard
        title="Резервные копии"
        actions={
          <button
            className="btn btn--ghost btn--sm"
            type="button"
            onClick={() => setBackupTick((tick) => tick + 1)}
          >
            <AdminIcon name="refresh" />
            Обновить
          </button>
        }
      >
        {!server.online ? (
          <p className="panel__note">Резервные копии доступны при подключённом сервере.</p>
        ) : backupsLoading ? (
          <p className="panel__note">Загрузка…</p>
        ) : backupsError ? (
          <p className="panel__note">Не удалось получить список: {backupsError}</p>
        ) : backups.length === 0 ? (
          <p className="panel__note">
            Пока нет ни одной копии — она появится после первой публикации.
          </p>
        ) : (
          <div className="list">
            {backups.map((backup) => (
              <div className="row" key={backup.name}>
                <div className="row__thumb">
                  <AdminIcon name="folder" />
                </div>
                <div className="row__main">
                  <div className="row__title">
                    <span className="row__title-text">{backup.name}</span>
                  </div>
                  <div className="row__meta">
                    {formatDateTime(backup.mtime)}
                    <span aria-hidden="true">·</span>
                    {fileSize(backup.size)}
                  </div>
                </div>
                <div className="row__actions">
                  <button
                    className="btn btn--ghost btn--sm"
                    type="button"
                    onClick={() => handleRestore(backup.name)}
                  >
                    Восстановить
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </SettingsCard>

      <SettingsCard title="Аккаунт администратора">
        <dl className="kv">
          <dt>Почта</dt>
          <dd>{adminEmail || "—"}</dd>
          <dt>Сессия</dt>
          <dd>Защищённая cookie администратора</dd>
        </dl>
        <form className="password-form" onSubmit={handlePasswordSubmit} noValidate>
          <label className="field">
            <span className="field__label">Текущий пароль</span>
            <input
              className="input"
              type="password"
              autoComplete="current-password"
              required
              value={password.current}
              onChange={(event) => setPassword({ ...password, current: event.target.value })}
            />
          </label>
          <label className="field">
            <span className="field__label">Новый пароль</span>
            <input
              className="input"
              type="password"
              autoComplete="new-password"
              minLength={12}
              required
              value={password.next}
              onChange={(event) => setPassword({ ...password, next: event.target.value })}
            />
          </label>
          <label className="field">
            <span className="field__label">Повторите новый пароль</span>
            <input
              className="input"
              type="password"
              autoComplete="new-password"
              minLength={12}
              required
              value={password.repeat}
              onChange={(event) => setPassword({ ...password, repeat: event.target.value })}
            />
          </label>
          <p className="panel__note settings-password-status" role="status">
            {passwordStatus}
          </p>
          <div className="settings-actions">
            <button className="btn btn--brand btn--sm" type="submit" disabled={passwordBusy}>
              {passwordBusy ? "Сохраняю…" : "Сменить пароль"}
            </button>
            <button
              className="btn btn--ghost btn--sm"
              type="button"
              onClick={handleLogout}
              disabled={logoutBusy}
            >
              <AdminIcon name="key" />
              {logoutBusy ? "Выхожу…" : "Выйти из админ-панели"}
            </button>
          </div>
        </form>
        <p className="panel__note">
          Пароль должен быть не короче 12 символов и содержать буквы и цифры. После смены пароля
          другие сессии администратора завершаются.
        </p>
      </SettingsCard>
    </div>
  );
}
