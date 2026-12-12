// @ts-nocheck
import { useEffect, useRef, useState } from "react";
import schema from "@/entities/content/model/schema";
import { ADMIN_URL, API_BASE, CONTENT_URL } from "@/admin/shared/lib/api";
import {
  resetPasswordRecord,
  savePasswordHash,
  sha256,
  verifyPassword,
} from "@/admin/shared/lib/auth";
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
  } = admin;

  const importRef = useRef(null);
  const [backups, setBackups] = useState([]);
  const [backupsLoading, setBackupsLoading] = useState(false);
  const [backupsError, setBackupsError] = useState("");
  const [backupTick, setBackupTick] = useState(0);
  const [password, setPassword] = useState({ current: "", next: "", repeat: "" });
  const [passwordStatus, setPasswordStatus] = useState("");
  const [passwordBusy, setPasswordBusy] = useState(false);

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
      text: online ? "Публикация сможет сохранять файл." : "Запустите npm start в папке проекта.",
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
      text: "Текущие новости, карточки и разделы будут заменены содержимым файла. Это действие можно отменить только повторным импортом.",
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
    setPasswordStatus("");
    const current = password.current;
    const next = password.next;
    const repeat = password.repeat;
    if (next.length < 6) {
      setPasswordStatus("Новый пароль должен быть не короче 6 символов.");
      return;
    }
    if (next !== repeat) {
      setPasswordStatus("Пароли не совпадают.");
      return;
    }
    setPasswordBusy(true);
    try {
      const ok = await verifyPassword(current);
      if (!ok) throw new Error("Текущий пароль неверен.");
      const hash = await sha256(next);
      savePasswordHash(hash);
      setPassword({ current: "", next: "", repeat: "" });
      setPasswordStatus("Пароль обновлён.");
      toast({ type: "ok", title: "Пароль изменён" });
    } catch (error) {
      setPasswordStatus(error.message || "Не удалось изменить пароль.");
    } finally {
      setPasswordBusy(false);
    }
  }

  async function handleResetPassword() {
    const ok = await confirm({
      title: "Сбросить пароль?",
      text: "Пароль вернётся к стандартному «admin». Используйте, если забыли свой.",
      okLabel: "Сбросить",
      tone: "danger",
    });
    if (!ok) return;
    resetPasswordRecord();
    setPasswordStatus("");
    toast({ type: "ok", title: "Пароль сброшен", text: "Теперь действует «admin»." });
  }

  const info = server.info || {};

  return (
    <div>
      <div className="screen-head">
        <div className="screen-head__text">
          <h2>Настройки</h2>
          <p>
            Локальный сервер, публикация, резервные копии и пароль администратора. Все данные
            остаются на этом компьютере.
          </p>
        </div>
      </div>

      <SettingsCard
        title="Локальный сервер"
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
            ? "Подключён: публикация сразу пишет content.json и создаёт резервную копию."
            : "Не найден. Запустите npm start и откройте админку с локального сервера."}
        </div>
        <dl className="kv">
          <dt>Статус</dt>
          <dd>{server.online ? "Онлайн" : "Статический режим"}</dd>
          <dt>Node.js</dt>
          <dd>{info.node || "—"}</dd>
          <dt>Версия API</dt>
          <dd>{info.version || "—"}</dd>
          <dt>Контент обновлён</dt>
          <dd>{formatDateTime(info.updatedAt || content.updatedAt)}</dd>
          <dt>API</dt>
          <dd>
            GET {API_BASE}/content · PUT {API_BASE}/content · GET {API_BASE}/backups · POST{" "}
            {API_BASE}/restore
          </dd>
          <dt>Файл</dt>
          <dd>content.json</dd>
          <dt>Резервные копии</dt>
          <dd>.data/backups/</dd>
          <dt>Админка</dt>
          <dd>{ADMIN_URL}</dd>
          <dt>Fallback</dt>
          <dd>{CONTENT_URL}</dd>
        </dl>
        <p className="panel__note">
          Без сервера админка читает статический content.json и сохраняет изменения в файл через
          скачивание. Не публикуйте админку в открытом доступе: это локальный инструмент.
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
            Перечитать с диска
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
          Импорт заменяет весь контент и не публикует его автоматически. Перед заменой скачайте
          текущую версию или создайте резервную копию.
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
          <p className="panel__note">Резервные копии доступны при запущенном локальном сервере.</p>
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

      <SettingsCard title="Пароль администратора">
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
              minLength={6}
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
              minLength={6}
              required
              value={password.repeat}
              onChange={(event) => setPassword({ ...password, repeat: event.target.value })}
            />
          </label>
          <p className="panel__note settings-password-status" role="status">
            {passwordStatus}
          </p>
          <div>
            <button className="btn btn--brand btn--sm" type="submit" disabled={passwordBusy}>
              {passwordBusy ? "Сохраняю…" : "Сменить пароль"}
            </button>
          </div>
        </form>
        <p className="panel__note">
          Пароль хранится как SHA-256 в localStorage этого браузера. Это защита от случайных правок
          на локальной машине, а не полноценная аутентификация: не выкладывайте админку в открытый
          доступ.
        </p>
      </SettingsCard>

      <SettingsCard title="Локальные данные">
        <div className="settings-actions">
          <button className="btn btn--danger btn--sm" type="button" onClick={handleResetPassword}>
            <AdminIcon name="key" />
            Сбросить пароль к «admin»
          </button>
        </div>
        <p className="panel__note">
          Сброс пароля действует только в этом браузере. Если вы забыли пароль — это единственный
          способ вернуть доступ. Черновик удаляется кнопкой «Удалить черновик» выше.
        </p>
      </SettingsCard>
    </div>
  );
}
