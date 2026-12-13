// @ts-nocheck
import { Icon as SiteIcon } from "@/shared/ui/icons";
import schema from "@/entities/content/model/schema";
import {
  categoryLabel,
  countLabel,
  formatDate,
  pagesLabel,
  truncate,
} from "@/admin/shared/lib/utils";
import AdminIcon from "@/admin/widgets/AdminIcon";

const Separator = () => <span aria-hidden="true">·</span>;

export function RowThumb({ template, item, index }) {
  if (template === "news") {
    if (item.image) {
      return <img src={item.image} alt="" loading="lazy" />;
    }
    return <AdminIcon name="news" />;
  }
  if (template === "direction" || template === "iconCard") {
    return item.icon ? <SiteIcon name={item.icon} /> : <AdminIcon name="cards" />;
  }
  if (template === "stat") {
    return <span className="row__value">{item.value}</span>;
  }
  if (template === "step") {
    return <span className="row__step">{String(index + 1).padStart(2, "0")}</span>;
  }
  if (template === "faq") {
    return <AdminIcon name="help" />;
  }
  if (template === "format") {
    return <AdminIcon name="cards" />;
  }
  if (template === "course") {
    return <AdminIcon name="book" />;
  }
  if (template === "numCard") {
    return <span className="row__step">{String(index + 1).padStart(2, "0")}</span>;
  }
  return <span className="row__step">{String(index + 1).padStart(2, "0")}</span>;
}

export function RowMeta({ template, item, group, content }) {
  if (template === "news") {
    return (
      <>
        {formatDate(item.date)}
        <Separator />
        <span className="badge badge--brand">{categoryLabel(content, item.category)}</span>
        {item.source ? (
          <>
            <Separator />
            {item.source}
          </>
        ) : null}
      </>
    );
  }
  if (template === "direction") {
    const topics = (item.topics || []).length;
    return (
      <>
        {countLabel(topics, ["тема", "темы", "тем"])}
        <Separator />
        {pagesLabel(content, group && group.pages)}
      </>
    );
  }
  if (template === "stat") {
    return item.label;
  }
  if (template === "step") {
    return "Шаг этапа";
  }
  if (template === "faq") {
    return truncate(item.answer, 90);
  }
  if (template === "format") {
    return (
      <>
        {item.chip}
        {item.linkLabel ? (
          <>
            <Separator />
            {item.linkLabel}
          </>
        ) : null}
      </>
    );
  }
  if (template === "course") {
    return (
      <>
        {item.tag || "Курс"}
        {item.meta ? (
          <>
            <Separator />
            {item.meta}
          </>
        ) : null}
        {item.linkHref ? (
          <>
            <Separator />
            <span className="row-path">{item.linkHref}</span>
          </>
        ) : null}
      </>
    );
  }
  return (
    <>
      {group && group.pages ? pagesLabel(content, group.pages) : null}
      {item.linkLabel ? (
        <>
          {group && group.pages ? <Separator /> : null}
          {item.linkLabel}
        </>
      ) : null}
    </>
  );
}

export function RowActions({ group, item, index, total, onAction }) {
  const hidden = item.visible === false;
  return (
    <div className="row__actions">
      <button
        className="icon-btn"
        type="button"
        aria-label="Выше"
        title="Выше"
        disabled={index === 0}
        onClick={() => onAction("move", group, item.id, -1)}
      >
        <AdminIcon name="up" />
      </button>
      <button
        className="icon-btn"
        type="button"
        aria-label="Ниже"
        title="Ниже"
        disabled={index === total - 1}
        onClick={() => onAction("move", group, item.id, 1)}
      >
        <AdminIcon name="down" />
      </button>
      <button
        className="icon-btn"
        type="button"
        aria-label={hidden ? "Показать" : "Скрыть"}
        title={hidden ? "Показать на сайте" : "Скрыть с сайта"}
        onClick={() => onAction("toggle", group, item.id)}
      >
        <AdminIcon name={hidden ? "eyeOff" : "eye"} />
      </button>
      <button
        className="icon-btn"
        type="button"
        aria-label="Редактировать"
        title="Редактировать"
        onClick={() => onAction("edit", group, item.id)}
      >
        <AdminIcon name="edit" />
      </button>
      <button
        className="icon-btn"
        type="button"
        aria-label="Дублировать"
        title="Дублировать"
        onClick={() => onAction("duplicate", group, item.id)}
      >
        <AdminIcon name="copy" />
      </button>
      <button
        className="icon-btn icon-btn--danger"
        type="button"
        aria-label="Удалить"
        title="Удалить"
        onClick={() => onAction("delete", group, item.id)}
      >
        <AdminIcon name="trash" />
      </button>
    </div>
  );
}

export function ListRow({ group, item, index, total, content, onAction }) {
  const template =
    group === "news" ? "news" : content.groups[group] ? content.groups[group].template : "iconCard";
  const meta = group === "news" ? null : content.groups[group];
  const hidden = item.visible === false;
  const title = schema.itemTitle(template, item);
  return (
    <div className={`row${hidden ? " is-hidden-item" : ""}`}>
      <div className="row__thumb">
        <RowThumb template={template} item={item} index={index} />
      </div>
      <div className="row__main">
        <div className="row__title">
          <span className="row__title-text">{title}</span>
          {hidden ? <span className="badge badge--muted">скрыто</span> : null}
        </div>
        <div className="row__meta">
          <RowMeta template={template} item={item} group={meta} content={content} />
        </div>
      </div>
      <RowActions
        group={group}
        item={item}
        index={index}
        total={total}
        onAction={onAction}
      />
    </div>
  );
}

export function VisibilityTabs({ value, onChange, all, visible, hidden }) {
  const tabs = [
    { id: "all", label: "Все", count: all },
    { id: "visible", label: "Опубликованные", count: visible },
    { id: "hidden", label: "Скрытые", count: hidden },
  ];
  return (
    <div className="filter-tabs" role="group" aria-label="Фильтр по видимости">
      {tabs.map((tab) => (
        <button
          key={tab.id}
          className={`filter-tab${value === tab.id ? " is-active" : ""}`}
          type="button"
          aria-pressed={value === tab.id}
          onClick={() => onChange(tab.id)}
        >
          {tab.label}
          <span className="filter-tab__count">{tab.count}</span>
        </button>
      ))}
    </div>
  );
}

export function EmptyState({ title, text, actionLabel, onAction, actionIcon = "plus" }) {
  return (
    <div className="empty">
      <h3>{title}</h3>
      <p>{text}</p>
      {actionLabel && onAction ? (
        <button className="btn btn--brand" type="button" onClick={onAction}>
          <AdminIcon name={actionIcon} />
          {actionLabel}
        </button>
      ) : null}
    </div>
  );
}
