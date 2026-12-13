// @ts-nocheck
/* Экран «Функции»: тумблеры schema.FEATURES и редакционные поля модулей. */

import schema from "@/entities/content/model/schema";
import { countLabel, moduleContent } from "@/admin/shared/lib/utils";
import { useAdmin } from "@/admin/app/context";
import AdminIcon from "@/admin/widgets/AdminIcon";
import { ListField, Toggle } from "@/admin/widgets/Fields";

function ModuleField({ field, value, onChange, idPrefix }) {
  const inputId = `${idPrefix}-${field.key}`;

  if (field.type === "list") {
    return (
      <div className="field field--wide">
        <span className="field__label">
          {field.label}
          {field.required ? " *" : ""}
        </span>
        <ListField field={field} value={value} onChange={onChange} />
        {field.hint ? <p className="field__hint">{field.hint}</p> : null}
      </div>
    );
  }

  if (field.type === "boolean") {
    return (
      <div className="field field--wide">
        <Toggle
          checked={Boolean(value)}
          onChange={onChange}
          label={field.label}
          hint={field.hint || ""}
        />
      </div>
    );
  }

  const common = {
    id: inputId,
    "data-control": field.key,
    value: value === undefined || value === null ? "" : value,
    onChange: (event) => onChange(event.target.value),
    maxLength: field.max || undefined,
  };

  return (
    <div className={`field${field.type === "textarea" ? " field--wide" : ""}`}>
      <label className="field__label" htmlFor={inputId}>
        {field.label}
        {field.required ? " *" : ""}
      </label>
      {field.type === "textarea" ? (
        <textarea className="textarea" rows={3} {...common} />
      ) : (
        <input
          className="input"
          type="text"
          placeholder={field.type === "url" ? "https://… или /constructor" : undefined}
          {...common}
        />
      )}
      {field.hint ? <p className="field__hint">{field.hint}</p> : null}
      {field.required && !String(value || "").trim() ? (
        <p className="field__error">Поле обязательное — без него публикация не пройдёт проверку.</p>
      ) : null}
    </div>
  );
}

export default function FeaturesScreen() {
  const admin = useAdmin();
  const { content, toggleFeature, updateModule, openCollectionRecords, setScreen, toast } = admin;

  const features = schema.FEATURES;
  const enabledCount = features.filter((feature) => content.features[feature.id] !== false).length;
  const modules = schema.MODULE_IDS.map((moduleId) => schema.MODULES[moduleId]);

  function handleToggle(feature) {
    toggleFeature(feature.id);
  }

  function handleOpenCollection(collectionId, collectionLabel) {
    if (!content.groups[collectionId]) {
      toast({
        type: "warn",
        title: "Коллекция не найдена",
        text: `«${collectionLabel}» (${collectionId}) ещё нет в контенте — создайте её в разделе «Коллекции» с нужным шаблоном.`,
      });
      setScreen("collections");
      return;
    }
    openCollectionRecords(collectionId);
  }

  return (
    <div>
      <div className="screen-head">
        <div className="screen-head__text">
          <p className="eyebrow">Модули сайта</p>
          <h2>Функции сайта</h2>
          <p>
            Включено {enabledCount} из {features.length}. Тумблеры управляют модулями сайта, а поля
            ниже — редакционными текстами, которые модули показывают. Изменения сразу попадают в
            черновик: опубликуйте их, чтобы обновить сайт.
          </p>
        </div>
      </div>

      {features.map((feature) => {
        const enabled = content.features[feature.id] !== false;
        const module = feature.module ? schema.MODULES[feature.module] : null;
        const values = module ? moduleContent(content, module.id) : {};
        const collection = module && module.collection ? module.collection : null;
        const collectionExists = Boolean(collection && content.groups[collection.id]);
        const collectionItems = collectionExists
          ? (content.groups[collection.id].items || []).length
          : 0;

        return (
          <section className="panel feature-card" key={feature.id}>
            <div className="feature-card__head">
              <div className="feature-card__text">
                <h3 className="feature-card__title">
                  {feature.label}
                  <span className={`badge ${enabled ? "badge--brand" : "badge--muted"}`}>
                    {enabled ? "включена" : "выключена"}
                  </span>
                </h3>
                <p className="panel__note" style={{ marginTop: 2 }}>
                  {feature.description}
                </p>
              </div>
              <Toggle
                checked={enabled}
                onChange={() => handleToggle(feature)}
                label={enabled ? "Показывать на сайте" : "Скрыта с сайта"}
              />
            </div>

            {module ? (
              <>
                <div className="form-grid feature-fields">
                  {module.fields.map((field) => (
                    <ModuleField
                      key={field.key}
                      field={field}
                      idPrefix={module.id}
                      value={values[field.key]}
                      onChange={(next) => updateModule(module.id, field.key, next)}
                    />
                  ))}
                </div>

                {collection ? (
                  <div className="feature-card__collection">
                    <div className="feature-card__collection-text">
                      <span className="field__label">Коллекция записей модуля</span>
                      <span className="feature-card__collection-meta">
                        {collection.label} · id <code>{collection.id}</code>
                        {collectionExists
                          ? ` · ${countLabel(collectionItems, [
                              "запись",
                              "записи",
                              "записей",
                            ])}`
                          : " · коллекции пока нет"}
                      </span>
                    </div>
                    <div className="settings-actions">
                      {collectionExists ? (
                        <button
                          className="btn btn--ghost btn--sm"
                          type="button"
                          onClick={() => handleOpenCollection(collection.id, collection.label)}
                        >
                          <AdminIcon name="arrow" />
                          Открыть коллекцию
                        </button>
                      ) : (
                        <button
                          className="btn btn--ghost btn--sm"
                          type="button"
                          onClick={() => handleOpenCollection(collection.id, collection.label)}
                        >
                          <AdminIcon name="cards" />
                          Перейти к коллекциям
                        </button>
                      )}
                    </div>
                  </div>
                ) : null}
              </>
            ) : null}
          </section>
        );
      })}

      <p className="panel__note">
        Выключенная функция прячется на сайте полностью: блок на странице, интерактив и связанные
        карточки. Настройки функции сохраняются и восстановятся при повторном включении. Модули:{" "}
        {modules.map((module) => module.label).join(", ")}.
      </p>
    </div>
  );
}
