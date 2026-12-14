// @ts-nocheck
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import schema from "@/entities/content/model/schema";
import {
  adminLogout,
  adminMe,
  detectServer,
  fetchBackups,
  fetchContent,
  isUnauthorized,
  restoreBackupRequest,
  saveContent,
} from "@/admin/shared/lib/api";
import { clearDraft, readDraft, saveDraft } from "@/admin/shared/lib/draft";
import {
  clone,
  collectionsOf,
  downloadContent,
  errorText,
  findPage,
  itemsOf,
  normalizeContent,
  pagesOf,
  templateOf,
  truncate,
} from "@/admin/shared/lib/utils";
import { SCREENS } from "@/admin/shared/lib/screens";
import { AdminContext } from "@/admin/app/context";
import AdminIcon from "@/admin/widgets/AdminIcon";
import ConfirmDialog from "@/admin/widgets/ConfirmDialog";
import ItemEditor from "@/admin/features/item-editor/ItemEditor";
import PageEditor from "@/admin/features/page-editor/PageEditor";
import CollectionEditor from "@/admin/features/collection-editor/CollectionEditor";
import LoginGate from "@/admin/widgets/LoginGate";
import Sidebar from "@/admin/widgets/Sidebar";
import Toasts from "@/admin/widgets/Toasts";
import Topbar from "@/admin/widgets/Topbar";
import ValidationDialog from "@/admin/widgets/ValidationDialog";
import OverviewScreen from "@/admin/pages/OverviewScreen";
import CollectionScreen from "@/admin/pages/CollectionScreen";
import CollectionsScreen from "@/admin/pages/CollectionsScreen";
import PagesScreen from "@/admin/pages/PagesScreen";
import FeaturesScreen from "@/admin/pages/FeaturesScreen";
import SettingsScreen from "@/admin/pages/SettingsScreen";

function Loader() {
  return (
    <div className="loader">
      <span className="spinner" aria-hidden="true" />
      <p>Загружаю контент…</p>
    </div>
  );
}

/** Проверка серверной сессии администратора при открытии админки. */
function SessionLoader() {
  return (
    <div className="auth">
      <div className="auth__panel auth__panel--loader">
        <span className="spinner" aria-hidden="true" />
        <p className="auth__lead">Проверяем сессию…</p>
      </div>
    </div>
  );
}

export default function AdminApp() {
  /* checking — ждём GET /api/admin/me, guest — нужен вход, admin — сессия есть. */
  const [authState, setAuthState] = useState("checking");
  const [admin, setAdmin] = useState(null);
  const [authError, setAuthError] = useState("");
  const [content, setContent] = useState(null);
  const [baselineJson, setBaselineJson] = useState("");
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState("");
  const [server, setServer] = useState({ online: false, info: null });
  const [screen, setScreenState] = useState("overview");
  const [collectionView, setCollectionView] = useState(null);
  const [query, setQuery] = useState("");
  const [navOpen, setNavOpen] = useState(false);
  const [toasts, setToasts] = useState([]);
  const [confirmState, setConfirmState] = useState(null);
  const [validationReport, setValidationReport] = useState(null);
  const [editor, setEditor] = useState(null);
  const [busy, setBusy] = useState(false);
  const [validationTick, setValidationTick] = useState(0);

  const toastTimers = useRef(new Map());
  const publishRef = useRef(null);

  const session = authState === "admin";
  const adminEmail = admin && admin.email ? admin.email : "";

  /* ------------------------------------------------------------------ toasts */
  const dismissToast = useCallback((id) => {
    const timer = toastTimers.current.get(id);
    if (timer) {
      window.clearTimeout(timer);
      toastTimers.current.delete(id);
    }
    setToasts((current) => current.filter((toast) => toast.id !== id));
  }, []);

  const toast = useCallback(
    (options) => {
      const opts = options || {};
      const id = `toast-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`;
      setToasts((current) => [...current, { ...opts, id }]);
      if (opts.duration !== 0) {
        const timer = window.setTimeout(() => dismissToast(id), opts.duration || 5200);
        toastTimers.current.set(id, timer);
      }
      return id;
    },
    [dismissToast]
  );

  const toastErrors = useCallback(
    (errors) => {
      const list = Array.isArray(errors) ? errors : [];
      const first = list.slice(0, 3).map((error) => error.message);
      if (list.length > 3) first.push(`и ещё ${list.length - 3}…`);
      toast({
        type: "error",
        title: `Найдено ошибок: ${list.length}`,
        text: first.join(" "),
        duration: 8000,
      });
    },
    [toast]
  );

  useEffect(() => {
    const timers = toastTimers.current;
    return () => {
      timers.forEach((timer) => window.clearTimeout(timer));
      timers.clear();
    };
  }, []);

  /* ------------------------------------------------ серверная сессия админа */
  useEffect(() => {
    let alive = true;
    setAuthError("");
    adminMe().then((current) => {
      if (!alive) return;
      if (current) {
        setAdmin(current);
        setAuthState("admin");
      } else {
        setAdmin(null);
        setAuthState("guest");
      }
    }).catch((failure) => {
      if (!alive) return;
      setAdmin(null);
      setAuthState("guest");
      setAuthError(
        failure && failure.status
          ? "Сервер не подтвердил сессию. Войдите снова."
          : "Сервер админки недоступен. Вход выполнится после восстановления соединения."
      );
    });
    return () => {
      alive = false;
    };
  }, []);

  /* 401 на защищённой ручке — сессия истекла: показываем экран входа. */
  const sessionLost = useCallback(() => {
    setAuthState("guest");
    setAdmin(null);
    setEditor(null);
    setContent(null);
    setBaselineJson("");
    setLoadError("");
    setScreenState("overview");
    setCollectionView(null);
    setAuthError("Сессия истекла. Войдите снова, чтобы продолжить.");
  }, []);

  /* ----------------------------------------------------------------- confirm */
  const confirm = useCallback(
    (options) =>
      new Promise((resolve) => {
        setConfirmState((previous) => {
          if (previous && typeof previous.resolve === "function") previous.resolve(false);
          return { options: options || {}, resolve };
        });
      }),
    []
  );

  const resolveConfirm = useCallback((value) => {
    setConfirmState((previous) => {
      if (!previous) return null;
      previous.resolve(Boolean(value));
      return null;
    });
  }, []);

  /* ------------------------------------------------------------------- data */
  const updateContent = useCallback((updater) => {
    setContent((previous) => {
      if (!previous) return previous;
      const next = clone(previous);
      updater(next);
      return next;
    });
  }, []);

  const applyPublished = useCallback((next) => {
    setContent(next);
    setBaselineJson(JSON.stringify(next));
    clearDraft();
  }, []);

  const dirty = useMemo(
    () => Boolean(content) && JSON.stringify(content) !== baselineJson,
    [content, baselineJson]
  );

  const report = useMemo(
    () => (content ? schema.validateContent(content) : null),
    [content, validationTick]
  );

  const load = useCallback(async () => {
    setLoading(true);
    setLoadError("");
    try {
      const health = await detectServer();
      setServer(health);

      const loaded = await fetchContent();
      const normalized = normalizeContent(loaded.content);
      if (loaded.online) {
        setServer((previous) => ({ ...previous, online: true }));
      }

      const baseline = JSON.stringify(normalized);
      setContent(normalized);
      setBaselineJson(baseline);
      setLoading(false);

      const draft = readDraft();
      if (draft) {
        let draftContent;
        try {
          draftContent = normalizeContent(draft.content);
        } catch (error) {
          clearDraft();
          return true;
        }
        if (JSON.stringify(draftContent) === baseline) {
          clearDraft();
        } else {
          const ok = await confirm({
            title: "Восстановить черновик?",
            text: `Найдены неопубликованные изменения от ${new Date(
              draft.savedAt || Date.now()
            ).toLocaleString("ru-RU")}.`,
            okLabel: "Восстановить",
            tone: "brand",
          });
          if (ok) {
            setContent(draftContent);
            toast({
              type: "ok",
              title: "Черновик восстановлен",
              text: "Не забудьте опубликовать изменения.",
            });
          } else {
            clearDraft();
          }
        }
      }
      return true;
    } catch (error) {
      setLoadError(errorText(error));
      return false;
    } finally {
      setLoading(false);
    }
  }, [confirm, toast]);

  useEffect(() => {
    if (session) load();
  }, [session, load]);

  /* Автосохранение черновика (500 мс после последнего изменения). */
  useEffect(() => {
    if (!content || !dirty) return undefined;
    const timer = window.setTimeout(() => saveDraft(content), 500);
    return () => window.clearTimeout(timer);
  }, [content, dirty]);

  /* Предупреждение при закрытии вкладки с неопубликованными изменениями. */
  useEffect(() => {
    if (!dirty) return undefined;
    const handler = (event) => {
      event.preventDefault();
      event.returnValue = "";
    };
    window.addEventListener("beforeunload", handler);
    return () => window.removeEventListener("beforeunload", handler);
  }, [dirty]);

  useEffect(() => {
    if (!session) return;
    document.title = `${(SCREENS[screen] || SCREENS.overview).label} — Админ-панель`;
  }, [screen, session]);

  /* --------------------------------------------------------------- навигация */
  const setScreen = useCallback((id) => {
    if (!SCREENS[id]) return;
    setScreenState(id);
    setCollectionView(null);
    setQuery("");
    setNavOpen(false);
  }, []);

  const openCollectionRecords = useCallback((groupId) => {
    if (!groupId) return;
    setCollectionView(groupId);
    setScreenState("collections");
    setQuery("");
    setNavOpen(false);
  }, []);

  const closeCollectionRecords = useCallback(() => {
    setCollectionView(null);
    setQuery("");
  }, []);

  /* --------------------------------------------------------------- публикация */
  const exportJson = useCallback(() => {
    if (content) downloadContent(content);
  }, [content]);

  const publish = useCallback(async () => {
    if (!content || busy) return;
    const validation = schema.validateContent(content);
    if (!validation.ok) {
      toastErrors(validation.errors);
      setValidationReport(validation);
      setScreenState("overview");
      return;
    }

    setBusy(true);
    const next = clone(content);
    next.updatedAt = new Date().toISOString();

    try {
      if (!server.online) {
        downloadContent(next);
        applyPublished(next);
        toast({
          type: "warn",
          title: "Файл скачан",
          text: "Сервер недоступен, поэтому файл контента сохранён в загрузки. Передайте его администратору сервера.",
          duration: 9000,
        });
        return;
      }

      const result = await saveContent(next);
      const saved = clone(next);
      if (result && result.updatedAt) saved.updatedAt = result.updatedAt;
      applyPublished(saved);
      toast({
        type: "ok",
        title: "Опубликовано",
        text: result && result.backup
          ? `Резервная копия: ${result.backup}. Обновите страницу сайта, чтобы увидеть изменения.`
          : "Обновите страницу сайта, чтобы увидеть изменения.",
      });
    } catch (error) {
      if (isUnauthorized(error)) {
        sessionLost();
        toast({
          type: "error",
          title: "Сессия истекла",
          text: "Войдите снова, чтобы сохранить изменения.",
        });
        return;
      }
      if (error.status === 422 && Array.isArray(error.details) && error.details.length) {
        setValidationReport({ errors: error.details, warnings: [] });
      }
      toast({
        type: "error",
        title: "Не удалось сохранить на сервер",
        text: `${errorText(error)}. Изменения остались в черновике — попробуйте ещё раз.`,
        duration: 9000,
        actionLabel: "Скачать JSON",
        onAction: () => downloadContent(next),
      });
    } finally {
      setBusy(false);
    }
  }, [content, busy, server.online, toast, toastErrors, applyPublished, sessionLost]);

  /* Публикация из тоста «Сохранено» должна использовать свежий контент. */
  useEffect(() => {
    publishRef.current = publish;
  }, [publish]);

  /* Esc закрывает мобильное меню, Ctrl/Cmd+S публикует. */
  useEffect(() => {
    const handler = (event) => {
      if (event.key === "Escape" && navOpen) setNavOpen(false);
      if ((event.ctrlKey || event.metaKey) && String(event.key).toLowerCase() === "s") {
        const target = event.target;
        const typing =
          target &&
          (target.tagName === "INPUT" || target.tagName === "TEXTAREA" || target.tagName === "SELECT");
        if (session && !editor && !typing) {
          event.preventDefault();
          publish();
        }
      }
    };
    document.addEventListener("keydown", handler);
    return () => document.removeEventListener("keydown", handler);
  }, [navOpen, session, editor, publish]);

  /* ------------------------------------------------------------------ editor */
  const requestCloseEditor = useCallback(
    async (hasChanges) => {
      if (!hasChanges) {
        setEditor(null);
        return;
      }
      const ok = await confirm({
        title: "Закрыть без сохранения?",
        text: "Внесённые изменения не попадут в черновик.",
        okLabel: "Закрыть",
        tone: "danger",
      });
      if (ok) setEditor(null);
    },
    [confirm]
  );

  const toastSaved = useCallback(
    (title, text) => {
      toast({
        type: "ok",
        title,
        text,
        actionLabel: server.online ? "Опубликовать" : "",
        onAction: () => {
          if (publishRef.current) publishRef.current();
        },
      });
    },
    [toast, server.online]
  );

  /* --------------------------------------------------------------- записи */
  const openItemEditor = useCallback(
    (groupId, id) => {
      if (!content) return;
      const template = templateOf(content, groupId);
      const source = id ? itemsOf(content, groupId).find((item) => item.id === id) : null;
      if (id && !source) return;
      const item = id ? clone(source) : schema.createItem(template, content);
      setEditor({
        kind: "item",
        groupId,
        template,
        item,
        originalId: id || null,
        mode: id ? "edit" : "new",
      });
    },
    [content]
  );

  const saveItem = useCallback(
    (item) => {
      if (!editor || editor.kind !== "item") return;
      const groupId = editor.groupId;
      const originalId = editor.originalId;
      const mode = editor.mode;
      updateContent((draft) => {
        const list = itemsOf(draft, groupId);
        if (mode === "edit") {
          const index = list.findIndex((entry) => entry.id === originalId);
          if (index === -1) list.push(item);
          else list[index] = item;
        } else if (groupId === "news") {
          list.unshift(item);
        } else {
          list.push(item);
        }
      });
      setEditor(null);
      toastSaved("Сохранено в черновик", "Нажмите «Опубликовать», чтобы обновить сайт.");
    },
    [editor, updateContent, toastSaved]
  );

  const duplicateItem = useCallback(
    (groupId, id) => {
      if (!content) return;
      const list = itemsOf(content, groupId);
      const source = list.find((item) => item.id === id);
      if (!source) return;
      const copy = clone(source);
      copy.id = schema.uid(templateOf(content, groupId));
      if (copy.title) copy.title = `${truncate(copy.title, 160)} (копия)`;
      if (copy.question) copy.question = `${truncate(copy.question, 160)} (копия)`;
      copy.visible = false;

      updateContent((draft) => {
        const target = itemsOf(draft, groupId);
        const index = target.findIndex((item) => item.id === id);
        target.splice(index === -1 ? target.length : index + 1, 0, copy);
      });
      toast({
        type: "ok",
        title: "Скопировано",
        text: "Копия скрыта с сайта — включите её, когда будете готовы.",
      });
    },
    [content, updateContent, toast]
  );

  const deleteItem = useCallback(
    async (groupId, id) => {
      if (!content) return;
      const list = itemsOf(content, groupId);
      const index = list.findIndex((item) => item.id === id);
      if (index === -1) return;
      const removed = clone(list[index]);
      const title = schema.itemTitle(templateOf(content, groupId), removed);
      const ok = await confirm({
        title: "Удалить запись?",
        text: `«${truncate(title, 100)}» будет удалена из черновика. Опубликованный контент не изменится до публикации.`,
        okLabel: "Удалить",
        tone: "danger",
      });
      if (!ok) return;

      updateContent((draft) => {
        const target = itemsOf(draft, groupId);
        const position = target.findIndex((item) => item.id === id);
        if (position !== -1) target.splice(position, 1);
      });
      toast({
        type: "ok",
        title: "Удалено",
        text: truncate(title, 80),
        actionLabel: "Отменить",
        duration: 7000,
        onAction: () => {
          updateContent((draft) => {
            const target = itemsOf(draft, groupId);
            target.splice(Math.min(index, target.length), 0, removed);
          });
          toast({ type: "ok", title: "Восстановлено" });
        },
      });
    },
    [content, confirm, updateContent, toast]
  );

  const moveItem = useCallback(
    (groupId, id, direction) => {
      updateContent((draft) => {
        const list = itemsOf(draft, groupId);
        const index = list.findIndex((item) => item.id === id);
        if (index === -1) return;
        const next = index + direction;
        if (next < 0 || next >= list.length) return;
        const [entry] = list.splice(index, 1);
        list.splice(next, 0, entry);
      });
    },
    [updateContent]
  );

  const toggleItem = useCallback(
    (groupId, id) => {
      if (!content) return;
      const item = itemsOf(content, groupId).find((entry) => entry.id === id);
      if (!item) return;
      const nextVisible = item.visible === false;
      updateContent((draft) => {
        const target = itemsOf(draft, groupId).find((entry) => entry.id === id);
        if (target) target.visible = nextVisible;
      });
      toast({
        type: "ok",
        title: nextVisible ? "Показано на сайте" : "Скрыто с сайта",
        text: truncate(schema.itemTitle(templateOf(content, groupId), item), 80),
      });
    },
    [content, updateContent, toast]
  );

  /* --------------------------------------------------------------- страницы */
  const openPageEditor = useCallback(
    (pageId) => {
      if (!content) return;
      if (pageId) {
        const source = pagesOf(content).find((page) => page.id === pageId);
        if (!source) return;
        setEditor({ kind: "page", mode: "edit", pageId, page: clone(source) });
        return;
      }
      const page = schema.createPage(content, { title: "Новая страница" });
      setEditor({ kind: "page", mode: "new", pageId: null, page });
    },
    [content]
  );

  const savePage = useCallback(
    (page) => {
      if (!editor || editor.kind !== "page") return;
      updateContent((draft) => {
        const index = draft.pages.findIndex((entry) => entry.id === page.id);
        if (index === -1) draft.pages.push(page);
        else draft.pages[index] = page;
      });
      setEditor(null);
      toastSaved(
        editor.mode === "new" ? "Страница создана" : "Страница сохранена",
        "Изменения в черновике. Опубликуйте их, чтобы обновить сайт."
      );
    },
    [editor, updateContent, toastSaved]
  );

  const deletePage = useCallback(
    async (pageId) => {
      if (!content) return;
      const pages = pagesOf(content);
      const index = pages.findIndex((page) => page.id === pageId);
      if (index === -1) return;
      const page = clone(pages[index]);
      if (page.builtIn) {
        toast({
          type: "error",
          title: "Встроенную страницу нельзя удалить",
          text: "Её можно скрыть или отредактировать: вёрстка страницы остаётся на сайте.",
        });
        return;
      }
      const referencing = collectionsOf(content).filter(
        (group) => Array.isArray(group.pages) && group.pages.indexOf(page.id) !== -1
      );
      const ok = await confirm({
        title: "Удалить страницу?",
        text:
          `«${page.title || page.path}», её адрес ${page.path} и ${
            (page.blocks || []).length
          } блоков будут удалены из черновика.` +
          (referencing.length
            ? ` На эту страницу ссылаются коллекции: ${referencing
                .map((group) => group.title || group.id)
                .join(", ")} — ссылки останутся в их настройках.`
            : ""),
        okLabel: "Удалить",
        tone: "danger",
      });
      if (!ok) return;

      updateContent((draft) => {
        const position = draft.pages.findIndex((entry) => entry.id === pageId);
        if (position !== -1) draft.pages.splice(position, 1);
      });
      toast({
        type: "ok",
        title: "Страница удалена",
        text: truncate(page.title || page.path, 80),
        actionLabel: "Отменить",
        duration: 7000,
        onAction: () => {
          updateContent((draft) => {
            draft.pages.splice(Math.min(index, draft.pages.length), 0, page);
          });
          toast({ type: "ok", title: "Страница восстановлена" });
        },
      });
    },
    [content, confirm, updateContent, toast]
  );

  const togglePage = useCallback(
    (pageId) => {
      if (!content) return;
      const page = findPage(content, pageId);
      if (!page) return;
      const nextVisible = page.visible === false;
      updateContent((draft) => {
        const target = draft.pages.find((entry) => entry.id === page.id);
        if (target) target.visible = nextVisible;
      });
      toast({
        type: "ok",
        title: nextVisible ? "Страница показана" : "Страница скрыта",
        text: page.builtIn
          ? "У встроенной страницы скрываются CMS-блоки; вёрстка страницы остаётся на сайте."
          : truncate(page.title || page.path, 80),
      });
    },
    [content, updateContent, toast]
  );

  /* -------------------------------------------------------------- коллекции */
  const openCollectionEditor = useCallback(
    (collectionId) => {
      if (!content) return;
      if (collectionId) {
        const group = content.groups ? content.groups[collectionId] : null;
        if (!group) return;
        setEditor({ kind: "collection", mode: "edit", collectionId, draft: clone(group) });
        return;
      }
      setEditor({
        kind: "collection",
        mode: "new",
        collectionId: null,
        draft: {
          id: "",
          title: "Новая коллекция",
          description: "",
          template: "iconCard",
          pages: [],
          items: [],
          visible: true,
        },
      });
    },
    [content]
  );

  const saveCollection = useCallback(
    (payload) => {
      if (!editor || editor.kind !== "collection") return;
      if (editor.mode === "new") {
        const group = schema.createCollection(content, payload.template, {
          title: payload.title,
          description: payload.description,
          pages: payload.pages,
        });
        group.visible = payload.visible !== false;
        updateContent((draft) => {
          draft.groups[group.id] = group;
        });
        setEditor(null);
        toastSaved(
          "Коллекция создана",
          `Id коллекции: ${group.id}. Добавьте записи кнопкой «Записи» на экране «Коллекции».`
        );
        return;
      }
      updateContent((draft) => {
        const group = draft.groups ? draft.groups[payload.id] : null;
        if (!group) return;
        group.title = payload.title;
        group.description = payload.description;
        group.pages = Array.isArray(payload.pages) ? payload.pages.slice() : [];
        group.visible = payload.visible !== false;
        if (!Array.isArray(group.items) || !group.items.length) {
          group.template = payload.template;
        }
      });
      setEditor(null);
      toastSaved("Коллекция сохранена", "Изменения в черновике. Опубликуйте их, чтобы обновить сайт.");
    },
    [editor, content, updateContent, toastSaved]
  );

  const deleteCollection = useCallback(
    async (collectionId) => {
      if (!content) return;
      const groups = content.groups || {};
      const group = groups[collectionId];
      if (!group) return;
      const usedBySite = schema.SITE_GROUP_IDS.indexOf(collectionId) !== -1;
      const usingPages = [];
      pagesOf(content).forEach((page) => {
        (page.blocks || []).forEach((block) => {
          if (block && block.type === "collection" && block.collectionId === collectionId) {
            usingPages.push(page.title || page.path);
          }
        });
      });
      const ok = await confirm({
        title: "Удалить коллекцию?",
        text:
          `«${group.title || collectionId}» и ${
            Array.isArray(group.items) ? group.items.length : 0
          } записей будут удалены из черновика.` +
          (usedBySite
            ? " Коллекция используется встроенной страницей сайта — блок на странице останется пустым."
            : "") +
          (usingPages.length
            ? ` На неё ссылаются блоки страниц: ${usingPages.join(", ")} — их нужно будет перенастроить.`
            : ""),
        okLabel: "Удалить",
        tone: "danger",
      });
      if (!ok) return;

      updateContent((draft) => {
        delete draft.groups[collectionId];
      });
      toast({
        type: "ok",
        title: "Коллекция удалена",
        text: truncate(group.title || collectionId, 80),
        actionLabel: "Отменить",
        duration: 7000,
        onAction: () => {
          updateContent((draft) => {
            draft.groups[collectionId] = group;
          });
          toast({ type: "ok", title: "Коллекция восстановлена" });
        },
      });
    },
    [content, confirm, updateContent, toast]
  );

  const toggleCollection = useCallback(
    (collectionId) => {
      if (!content) return;
      const group = content.groups ? content.groups[collectionId] : null;
      if (!group) return;
      const nextVisible = group.visible === false;
      updateContent((draft) => {
        const target = draft.groups ? draft.groups[collectionId] : null;
        if (target) target.visible = nextVisible;
      });
      toast({
        type: "ok",
        title: nextVisible ? "Коллекция показана" : "Коллекция скрыта",
        text: truncate(group.title || collectionId, 80),
      });
    },
    [content, updateContent, toast]
  );

  /* --------------------------------------------------------------- функции */
  const toggleFeature = useCallback(
    (featureId) => {
      if (!content) return;
      const feature = schema.FEATURES.find((entry) => entry.id === featureId);
      if (!feature) return;
      const nextEnabled = content.features[featureId] === false;
      updateContent((draft) => {
        draft.features[featureId] = nextEnabled;
      });
      toast({
        type: "ok",
        title: `${feature.label}: ${nextEnabled ? "включена" : "выключена"}`,
        text: nextEnabled
          ? "Функция снова появится на сайте после публикации."
          : "Функция скрыта с сайта после публикации. Настройки и коллекция сохранятся.",
      });
    },
    [content, updateContent, toast]
  );

  const updateModule = useCallback(
    (moduleId, key, value) => {
      updateContent((draft) => {
        if (!draft.modules) draft.modules = {};
        if (!draft.modules[moduleId] || typeof draft.modules[moduleId] !== "object") {
          draft.modules[moduleId] = {};
        }
        draft.modules[moduleId][key] = value;
      });
    },
    [updateContent]
  );

  /* --------------------------------------------------------------- категории */
  const addCategory = useCallback(
    (label) => {
      const id = `cat-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 5)}`;
      updateContent((draft) => {
        draft.newsCategories.push({ id, label });
      });
      toast({ type: "ok", title: "Категория добавлена", text: label });
    },
    [updateContent, toast]
  );

  const renameCategory = useCallback(
    (id, label) => {
      updateContent((draft) => {
        const category = draft.newsCategories.find((entry) => entry.id === id);
        if (category) category.label = label;
      });
      toast({ type: "ok", title: "Категория переименована", text: label });
    },
    [updateContent, toast]
  );

  const deleteCategory = useCallback(
    async (id) => {
      if (!content) return;
      const categories = content.newsCategories;
      const category = categories.find((entry) => entry.id === id);
      if (!category) return;
      if (categories.length <= 1) {
        toast({
          type: "error",
          title: "Нельзя удалить последнюю категорию",
          text: "У новостей должна быть хотя бы одна категория.",
        });
        return;
      }
      const fallback = categories.find((entry) => entry.id !== id);
      const usedCount = content.news.filter((item) => item.category === id).length;
      const ok = await confirm({
        title: usedCount ? "Удалить категорию и перенести новости?" : "Удалить категорию?",
        text: usedCount
          ? `Категория «${category.label}» используется в ${usedCount} новостях. Они перейдут в «${fallback.label}».`
          : `Категория «${category.label}» будет удалена.`,
        okLabel: "Удалить",
        tone: "danger",
      });
      if (!ok) return;

      updateContent((draft) => {
        draft.news.forEach((item) => {
          if (item.category === id) item.category = fallback.id;
        });
        draft.newsCategories = draft.newsCategories.filter((entry) => entry.id !== id);
      });
      toast({
        type: "ok",
        title: "Категория удалена",
        text: usedCount ? `Новости перенесены в «${fallback.label}».` : category.label,
      });
    },
    [content, confirm, updateContent, toast]
  );

  /* -------------------------------------------------------------- настройки */
  const refreshServer = useCallback(async () => {
    const result = await detectServer();
    setServer(result);
    return result.online;
  }, []);

  const reloadContent = useCallback(async () => {
    const ok = await confirm({
      title: "Перечитать контент с диска?",
      text: "Неопубликованные изменения будут потеряны.",
      okLabel: "Перечитать",
      tone: "danger",
    });
    if (!ok) return;
    clearDraft();
    const loaded = await load();
    if (loaded) toast({ type: "ok", title: "Контент перечитан" });
  }, [confirm, load, toast]);

  const resetDraft = useCallback(async () => {
    if (!baselineJson) return;
    const ok = await confirm({
      title: "Удалить черновик?",
      text: "Неопубликованные изменения будут потеряны. Опубликованный контент останется.",
      okLabel: "Удалить",
      tone: "danger",
    });
    if (!ok) return;
    clearDraft();
    setContent(clone(JSON.parse(baselineJson)));
    toast({ type: "ok", title: "Черновик удалён" });
  }, [baselineJson, confirm, toast]);

  const importContent = useCallback((imported) => {
    setContent(imported);
    setScreenState("overview");
    setCollectionView(null);
    setEditor(null);
  }, []);

  const loadBackups = useCallback(async () => {
    try {
      return await fetchBackups();
    } catch (error) {
      if (isUnauthorized(error)) {
        sessionLost();
        toast({
          type: "error",
          title: "Сессия истекла",
          text: "Войдите снова, чтобы посмотреть резервные копии.",
        });
      }
      throw error;
    }
  }, [sessionLost, toast]);

  const restoreBackup = useCallback(
    async (name) => {
      const ok = await confirm({
        title: "Восстановить копию?",
        text: `Текущий контент будет сохранён в резервные копии, затем заменится файлом ${name}.`,
        okLabel: "Восстановить",
        tone: "danger",
      });
      if (!ok) return false;
      try {
        const result = await restoreBackupRequest(name);
        if (!result || !result.content) throw new Error("Сервер не вернул контент");
        const restored = normalizeContent(result.content);
        setContent(restored);
        setBaselineJson(JSON.stringify(restored));
        clearDraft();
        toast({
          type: "ok",
          title: "Копия восстановлена",
          text: "Страницы сайта обновятся после перезагрузки.",
        });
        return true;
      } catch (error) {
        if (isUnauthorized(error)) {
          sessionLost();
          toast({
            type: "error",
            title: "Сессия истекла",
            text: "Войдите снова, чтобы восстановить резервную копию.",
          });
          return false;
        }
        toast({ type: "error", title: "Не удалось восстановить", text: errorText(error) });
        return false;
      }
    },
    [confirm, toast, sessionLost]
  );

  const runValidation = useCallback(() => {
    if (!content) return;
    const validation = schema.validateContent(content);
    setValidationTick((tick) => tick + 1);
    if (validation.ok && !validation.warnings.length) {
      toast({ type: "ok", title: "Контент в порядке", text: "Ошибок и предупреждений нет." });
    } else if (validation.ok) {
      toast({
        type: "warn",
        title: "Есть предупреждения",
        text: validation.warnings[0].message,
      });
    } else {
      toastErrors(validation.errors);
      setValidationReport(validation);
    }
  }, [content, toast, toastErrors]);

  const handleLogin = useCallback((current: any) => {
    setAdmin(current || null);
    setAuthError("");
    setAuthState("admin");
  }, []);

  /** Локально обновляет почту админа после смены в настройках. */
  const setAdminEmail = useCallback((email: string) => {
    setAdmin((previous: any) => ({ ...(previous || {}), email }));
  }, []);

  const logout = useCallback(async () => {
    setAuthState("guest");
    setAdmin(null);
    setAuthError("");
    setEditor(null);
    setScreenState("overview");
    setCollectionView(null);
    setNavOpen(false);
    setContent(null);
    setBaselineJson("");
    setLoadError("");
    await adminLogout();
  }, []);

  /* ---------------------------------------------------------------- разметка */
  const counts = useMemo(() => {
    if (!content) return {};
    const groups = content.groups || {};
    const pages = pagesOf(content);
    return {
      news: Array.isArray(content.news) ? content.news.length : 0,
      pages: pages.length,
      collections: Object.keys(groups).length,
    };
  }, [content]);

  function renderContent() {
    if (loading) return <Loader />;
    if (loadError || !content || !report) {
      return (
        <div className="empty">
          <h3>Не удалось загрузить контент</h3>
          <p>Проверьте соединение с сервером и повторите попытку.</p>
          {loadError ? <p className="panel__note">{loadError}</p> : null}
          <button className="btn btn--brand" type="button" onClick={load}>
            <AdminIcon name="refresh" />
            Повторить
          </button>
        </div>
      );
    }

    if (screen === "overview") return <OverviewScreen />;
    if (screen === "news") return <CollectionScreen groupId="news" />;
    if (screen === "pages") return <PagesScreen />;
    if (screen === "collections") {
      if (collectionView) {
        return (
          <CollectionScreen groupId={collectionView} onBack={closeCollectionRecords} />
        );
      }
      return <CollectionsScreen />;
    }
    if (screen === "features") return <FeaturesScreen />;
    if (screen === "settings") return <SettingsScreen />;
    return <OverviewScreen />;
  }

  const store = {
    admin,
    adminEmail,
    setAdminInfo: setAdmin,
    session,
    sessionLost,
    handleLogin,
    setAdminEmail,
    logout,
    content,
    baselineJson,
    dirty,
    report,
    loading,
    loadError,
    load,
    server,
    screen,
    setScreen,
    collectionView,
    openCollectionRecords,
    closeCollectionRecords,
    query,
    setQuery,
    navOpen,
    setNavOpen,
    toasts,
    toast,
    dismissToast,
    toastErrors,
    confirm,
    editor,
    openItemEditor,
    openPageEditor,
    openCollectionEditor,
    requestCloseEditor,
    saveItem,
    savePage,
    saveCollection,
    duplicateItem,
    deleteItem,
    moveItem,
    toggleItem,
    deletePage,
    togglePage,
    deleteCollection,
    toggleCollection,
    toggleFeature,
    updateModule,
    addCategory,
    renameCategory,
    deleteCategory,
    publish,
    busy,
    exportJson,
    importContent,
    resetDraft,
    reloadContent,
    refreshServer,
    loadBackups,
    restoreBackup,
    runValidation,
    showValidation: setValidationReport,
    validationReport,
    closeValidation: () => setValidationReport(null),
  };

  return (
    <AdminContext.Provider value={store}>
      {authState === "checking" ? (
        <SessionLoader />
      ) : authState !== "admin" ? (
        <LoginGate onLogin={handleLogin} initialError={authError} />
      ) : (
        <>
          <div className={`admin-app${navOpen ? " nav-open" : ""}`}>
            <Sidebar
              screen={screen}
              onScreen={setScreen}
              counts={counts}
              server={server}
              onLogout={logout}
            />
            <div className="admin-main">
              <Topbar
                screen={screen}
                dirty={dirty}
                busy={busy}
                onPublish={publish}
                menuOpen={navOpen}
                onMenuToggle={() => setNavOpen((open) => !open)}
              />
              <main className="admin-content" tabIndex={-1}>
                {renderContent()}
              </main>
            </div>
            <div
              className="scrim"
              hidden={!navOpen}
              onClick={() => setNavOpen(false)}
              aria-hidden="true"
            />
          </div>

          {editor && editor.kind === "item" ? (
            <ItemEditor
              key={editor.originalId || `new-${editor.template}`}
              editor={editor}
              content={content}
              onSave={saveItem}
              onRequestClose={requestCloseEditor}
              notify={toast}
            />
          ) : null}

          {editor && editor.kind === "page" ? (
            <PageEditor
              key={editor.pageId || `new-page-${editor.page.id}`}
              editor={editor}
              content={content}
              onSave={savePage}
              onRequestClose={requestCloseEditor}
            />
          ) : null}

          {editor && editor.kind === "collection" ? (
            <CollectionEditor
              key={editor.collectionId || "new-collection"}
              editor={editor}
              content={content}
              onSave={saveCollection}
              onRequestClose={requestCloseEditor}
            />
          ) : null}
        </>
      )}

      <ConfirmDialog state={confirmState} onResolve={resolveConfirm} />
      <ValidationDialog report={validationReport} onClose={() => setValidationReport(null)} />
      <Toasts toasts={toasts} onDismiss={dismissToast} />
    </AdminContext.Provider>
  );
}
