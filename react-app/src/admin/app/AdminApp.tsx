// @ts-nocheck
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import schema from "@/entities/content/model/schema";
import {
  detectServer,
  fetchBackups,
  fetchContent,
  restoreBackupRequest,
  saveContent,
} from "@/admin/shared/lib/api";
import { sessionActive, setSession as persistSession } from "@/admin/shared/lib/auth";
import { clearDraft, readDraft, saveDraft } from "@/admin/shared/lib/draft";
import {
  clone,
  downloadContent,
  errorText,
  itemsOf,
  normalizeContent,
  templateOf,
  truncate,
} from "@/admin/shared/lib/utils";
import { CARD_GROUPS, SCREENS, STEP_GROUPS } from "@/admin/shared/lib/screens";
import { AdminContext } from "@/admin/app/context";
import AdminIcon from "@/admin/widgets/AdminIcon";
import ConfirmDialog from "@/admin/widgets/ConfirmDialog";
import ItemEditor from "@/admin/features/item-editor/ItemEditor";
import LoginGate from "@/admin/widgets/LoginGate";
import SectionEditor from "@/admin/features/section-editor/SectionEditor";
import Sidebar from "@/admin/widgets/Sidebar";
import Toasts from "@/admin/widgets/Toasts";
import Topbar from "@/admin/widgets/Topbar";
import ValidationDialog from "@/admin/widgets/ValidationDialog";
import OverviewScreen from "@/admin/pages/OverviewScreen";
import CollectionScreen from "@/admin/pages/CollectionScreen";
import SectionsScreen from "@/admin/pages/SectionsScreen";
import SettingsScreen from "@/admin/pages/SettingsScreen";

function Loader() {
  return (
    <div className="loader">
      <span className="spinner" aria-hidden="true" />
      <p>Загружаю контент…</p>
    </div>
  );
}

export default function AdminApp() {
  const [session, setSession] = useState(() => sessionActive());
  const [content, setContent] = useState(null);
  const [baselineJson, setBaselineJson] = useState("");
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState("");
  const [server, setServer] = useState({ online: false, info: null });
  const [screen, setScreenState] = useState("overview");
  const [tabs, setTabs] = useState({ cards: "formats", steps: "grantSteps" });
  const [query, setQuery] = useState("");
  const [navOpen, setNavOpen] = useState(false);
  const [toasts, setToasts] = useState([]);
  const [confirmState, setConfirmState] = useState(null);
  const [validationReport, setValidationReport] = useState(null);
  const [editor, setEditor] = useState(null);
  const [busy, setBusy] = useState(false);
  const [validationTick, setValidationTick] = useState(0);
  const [sectionPage, setSectionPage] = useState("index.html");

  const toastTimers = useRef(new Map());
  const publishRef = useRef(null);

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
    setQuery("");
    setNavOpen(false);
  }, []);

  const setTab = useCallback((key, id) => {
    setTabs((previous) => ({ ...previous, [key]: id }));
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
          text: "Сервер не запущен, поэтому content.json сохранён в загрузки. Замените им content.json в папке сборки.",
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
      if (error.status === 422 && Array.isArray(error.details) && error.details.length) {
        setValidationReport({ errors: error.details, warnings: [] });
      }
      toast({
        type: "error",
        title: "Не удалось сохранить на сервер",
        text: `${errorText(error)}. Изменения остались в черновике — попробуйте ещё раз или запустите npm start.`,
        duration: 9000,
        actionLabel: "Скачать JSON",
        onAction: () => downloadContent(next),
      });
    } finally {
      setBusy(false);
    }
  }, [content, busy, server.online, toast, toastErrors, applyPublished]);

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
      toast({
        type: "ok",
        title: "Сохранено в черновик",
        text: "Нажмите «Опубликовать», чтобы обновить сайт.",
        actionLabel: server.online ? "Опубликовать" : "",
        onAction: () => {
          if (publishRef.current) publishRef.current();
        },
      });
    },
    [editor, updateContent, toast, server.online]
  );

  const openSectionEditor = useCallback(
    (id) => {
      if (!content) return;
      const source = id ? content.customSections.find((section) => section.id === id) : null;
      if (id && !source) return;
      const block = id ? clone(source) : schema.createCustomSection(sectionPage);
      if (!schema.CUSTOM_TYPES[block.type]) {
        block.type = "cards";
        block.items = [schema.createCustomItem("cards")];
      }
      setSectionPage(block.page);
      setEditor({
        kind: "section",
        block,
        originalId: id || null,
        mode: id ? "edit" : "new",
      });
    },
    [content, sectionPage]
  );

  const saveSection = useCallback(
    (block) => {
      if (!editor || editor.kind !== "section") return;
      updateContent((draft) => {
        const list = draft.customSections;
        const index = list.findIndex((section) => section.id === block.id);
        if (index === -1) list.push(block);
        else list[index] = block;
      });
      setSectionPage(block.page);
      setEditor(null);
      toast({
        type: "ok",
        title: "Раздел сохранён в черновик",
        text: "Опубликуйте изменения, чтобы раздел появился на странице.",
      });
    },
    [editor, updateContent, toast]
  );

  /* ------------------------------------------------------------- элементы */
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

  /* ---------------------------------------------------------------- разделы */
  const moveSection = useCallback(
    (id, direction) => {
      updateContent((draft) => {
        const list = draft.customSections;
        const block = list.find((section) => section.id === id);
        if (!block) return;
        const siblings = list.filter((section) => section.page === block.page);
        const position = siblings.indexOf(block);
        const neighbour = siblings[position + direction];
        if (!neighbour) return;
        const from = list.indexOf(block);
        const to = list.indexOf(neighbour);
        const [entry] = list.splice(from, 1);
        list.splice(to, 0, entry);
      });
    },
    [updateContent]
  );

  const toggleSection = useCallback(
    (id) => {
      if (!content) return;
      const block = content.customSections.find((section) => section.id === id);
      if (!block) return;
      const nextVisible = block.visible === false;
      updateContent((draft) => {
        const target = draft.customSections.find((section) => section.id === id);
        if (target) target.visible = nextVisible;
      });
      toast({
        type: "ok",
        title: nextVisible ? "Раздел показан" : "Раздел скрыт",
        text: truncate(block.title, 60),
      });
    },
    [content, updateContent, toast]
  );

  const deleteSection = useCallback(
    async (id) => {
      if (!content) return;
      const list = content.customSections;
      const index = list.findIndex((section) => section.id === id);
      if (index === -1) return;
      const removed = clone(list[index]);
      const ok = await confirm({
        title: "Удалить раздел?",
        text: `Раздел «${truncate(removed.title, 80)}» будет удалён из черновика. Это можно отменить сразу после удаления.`,
        okLabel: "Удалить",
        tone: "danger",
      });
      if (!ok) return;

      updateContent((draft) => {
        const target = draft.customSections.findIndex((section) => section.id === id);
        if (target !== -1) draft.customSections.splice(target, 1);
      });
      toast({
        type: "ok",
        title: "Раздел удалён",
        text: truncate(removed.title, 60),
        actionLabel: "Отменить",
        duration: 7000,
        onAction: () => {
          updateContent((draft) => {
            draft.customSections.splice(Math.min(index, draft.customSections.length), 0, removed);
          });
          toast({ type: "ok", title: "Восстановлено" });
        },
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

  const importContent = useCallback(
    (imported) => {
      setContent(imported);
      setScreenState("overview");
    },
    []
  );

  const loadBackups = useCallback(() => fetchBackups(), []);

  const restoreBackup = useCallback(
    async (name) => {
      const ok = await confirm({
        title: "Восстановить копию?",
        text: `Текущий content.json будет сохранён в резервные копии, затем заменится файлом ${name}.`,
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
        toast({ type: "error", title: "Не удалось восстановить", text: errorText(error) });
        return false;
      }
    },
    [confirm, toast]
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

  const handleLogin = useCallback(() => {
    persistSession(true);
    setSession(true);
  }, []);

  const logout = useCallback(() => {
    persistSession(false);
    setSession(false);
    setEditor(null);
    setScreenState("overview");
    setNavOpen(false);
    setContent(null);
    setBaselineJson("");
    setLoadError("");
  }, []);

  /* ---------------------------------------------------------------- разметка */
  const counts = useMemo(() => {
    if (!content) return {};
    const groupCount = (groupId) => {
      const group = content.groups[groupId];
      return group && Array.isArray(group.items) ? group.items.length : 0;
    };
    const cards = CARD_GROUPS.reduce((sum, groupId) => sum + groupCount(groupId), 0);
    return {
      news: content.news.length,
      cards,
      directions: groupCount("directions"),
      stats: groupCount("stats"),
      steps: groupCount("grantSteps") + groupCount("accelSteps"),
      faq: groupCount("faq"),
      sections: content.customSections.length,
    };
  }, [content]);

  function renderContent() {
    if (loading) return <Loader />;
    if (loadError || !content || !report) {
      return (
        <div className="empty">
          <h3>Не удалось загрузить content.json</h3>
          <p>
            Запустите локальный сервер из папки проекта: <code>npm start</code>, затем откройте
            админку с локального сервера.
          </p>
          {loadError ? <p className="panel__note">{loadError}</p> : null}
          <button className="btn btn--brand" type="button" onClick={load}>
            <AdminIcon name="refresh" />
            Повторить
          </button>
        </div>
      );
    }

    if (screen === "overview") return <OverviewScreen />;
    if (screen === "news") return <CollectionScreen screenKey="news" groupIds={["news"]} />;
    if (screen === "cards") return <CollectionScreen screenKey="cards" groupIds={CARD_GROUPS} />;
    if (screen === "directions") {
      return <CollectionScreen screenKey="directions" groupIds={["directions"]} />;
    }
    if (screen === "stats") return <CollectionScreen screenKey="stats" groupIds={["stats"]} />;
    if (screen === "steps") return <CollectionScreen screenKey="steps" groupIds={STEP_GROUPS} />;
    if (screen === "faq") return <CollectionScreen screenKey="faq" groupIds={["faq"]} />;
    if (screen === "sections") return <SectionsScreen />;
    if (screen === "settings") return <SettingsScreen />;
    return <OverviewScreen />;
  }

  const store = {
    session,
    handleLogin,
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
    tabs,
    setTab,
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
    openSectionEditor,
    requestCloseEditor,
    saveItem,
    saveSection,
    duplicateItem,
    deleteItem,
    moveItem,
    toggleItem,
    addCategory,
    renameCategory,
    deleteCategory,
    moveSection,
    toggleSection,
    deleteSection,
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
      {!session ? (
        <LoginGate onLogin={handleLogin} />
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

          {editor && editor.kind === "section" ? (
            <SectionEditor
              key={editor.block.id}
              block={editor.block}
              content={content}
              onSave={saveSection}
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
