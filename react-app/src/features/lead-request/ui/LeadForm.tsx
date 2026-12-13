import { useState } from "react";
import {
  formatMoney,
  formatPercent,
  plural,
} from "@/entities/training-catalog/model/format";
import type { LeadPayload, TrainingPlan } from "@/entities/training-catalog/model/types";
import { Icon } from "@/shared/ui/icons";
import { submitLead, validateLead, type LeadResponse } from "../api";

interface Props {
  plan: TrainingPlan;
  planId: string;
  onOpenBrief: () => void;
  onSubmitted: (company: string) => void;
}

const EMPTY_FORM = {
  name: "",
  company: "",
  position: "",
  email: "",
  phone: "",
  comment: "",
  consent: false,
  website: "",
};

export function LeadForm({ plan, planId, onOpenBrief, onSubmitted }: Props) {
  const [form, setForm] = useState(EMPTY_FORM);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [status, setStatus] = useState<"idle" | "loading" | "success" | "error">("idle");
  const [result, setResult] = useState<LeadResponse | null>(null);
  const [serverError, setServerError] = useState("");

  const setField = (field: keyof typeof EMPTY_FORM, value: string | boolean) => {
    setForm((prev) => ({ ...prev, [field]: value }));
    if (errors[field]) {
      setErrors((prev) => {
        const next = { ...prev };
        delete next[field];
        return next;
      });
    }
  };

  const handleSubmit = async (event: React.FormEvent) => {
    event.preventDefault();
    if (form.website) return;
    const nextErrors = validateLead(form);
    if (Object.keys(nextErrors).length) {
      setErrors(nextErrors);
      return;
    }

    const lead: LeadPayload = {
      name: form.name.trim(),
      company: form.company.trim(),
      position: form.position.trim() || undefined,
      email: form.email.trim(),
      phone: form.phone.trim() || undefined,
      comment: form.comment.trim() || undefined,
      consent: form.consent,
      input: plan.input,
      totals: {
        headcount: plan.totals.headcount,
        modules: plan.totals.modules,
        hours: plan.totals.hours,
        total: plan.totals.total,
        perSeat: plan.totals.perSeat,
        discountRate: plan.totals.discountRate,
      },
      coverage: plan.coverage.map((item) => ({
        regulationId: item.regulationId,
        coverage: item.coverage,
        status: item.status,
      })),
      planId,
    };

    setStatus("loading");
    setServerError("");
    const response = await submitLead(lead);
    setResult(response);
    if (response.ok) {
      setStatus("success");
      onSubmitted(lead.company);
      document.getElementById("lead")?.scrollIntoView({ block: "start" });
    } else {
      setStatus("error");
      setServerError(response.error || "Не удалось отправить заявку");
    }
  };

  if (status === "success" && result) {
    return (
      <div className="cnstr-lead__card cnstr-lead__success" aria-live="polite">
        <span className="cnstr-lead__success-icon" aria-hidden="true">
          <Icon name="check" />
        </span>
        <h3>Заявка отправлена</h3>
        <p>
          Бриф <strong>{planId}</strong> закреплён за вашей заявкой. Специалист Академии свяжется
          в течение рабочего дня и подготовит точную смету.
        </p>
        <div className="cnstr-lead__success-actions">
          <button type="button" className="btn btn--brand" onClick={onOpenBrief}>
            <Icon name="doc" /> Скачать PDF-бриф
          </button>
        </div>
        <button
          type="button"
          className="cnstr-linkbtn"
          onClick={() => {
            setStatus("idle");
            setResult(null);
            setForm(EMPTY_FORM);
          }}
        >
          Отправить ещё одну заявку
        </button>
      </div>
    );
  }

  return (
    <div className="cnstr-lead__card">
      <div className="cnstr-lead__summary">
        <span className="cnstr-lead__summary-id">{planId}</span>
        <span>
          {plan.totals.headcount}{" "}
          {plural(plan.totals.headcount, "сотрудник", "сотрудника", "сотрудников")} ·{" "}
          {plan.totals.modules}{" "}
          {plural(plan.totals.modules, "программа", "программы", "программ")} ·{" "}
          {formatMoney(plan.totals.total)} · готовность {formatPercent(plan.score)}
        </span>
      </div>

      <form className="cnstr-form" onSubmit={handleSubmit} noValidate>
        <div className="cnstr-form__row">
          <div className={"cnstr-field" + (errors.name ? " has-error" : "")}>
            <label htmlFor="lead-name">Имя и фамилия *</label>
            <input
              id="lead-name"
              name="name"
              autoComplete="name"
              value={form.name}
              onChange={(event) => setField("name", event.target.value)}
              aria-invalid={Boolean(errors.name)}
              aria-describedby={errors.name ? "lead-name-error" : undefined}
              placeholder="Анна Смирнова"
            />
            {errors.name ? (
              <span className="cnstr-field__error" id="lead-name-error">
                {errors.name}
              </span>
            ) : null}
          </div>
          <div className={"cnstr-field" + (errors.company ? " has-error" : "")}>
            <label htmlFor="lead-company">Компания *</label>
            <input
              id="lead-company"
              name="company"
              autoComplete="organization"
              value={form.company}
              onChange={(event) => setField("company", event.target.value)}
              aria-invalid={Boolean(errors.company)}
              aria-describedby={errors.company ? "lead-company-error" : undefined}
              placeholder="ООО «Компания»"
            />
            {errors.company ? (
              <span className="cnstr-field__error" id="lead-company-error">
                {errors.company}
              </span>
            ) : null}
          </div>
        </div>

        <div className="cnstr-form__row">
          <div className={"cnstr-field" + (errors.email ? " has-error" : "")}>
            <label htmlFor="lead-email">Рабочая почта *</label>
            <input
              id="lead-email"
              name="email"
              type="email"
              autoComplete="email"
              value={form.email}
              onChange={(event) => setField("email", event.target.value)}
              aria-invalid={Boolean(errors.email)}
              aria-describedby={errors.email ? "lead-email-error" : undefined}
              placeholder="a.smirnova@company.ru"
            />
            {errors.email ? (
              <span className="cnstr-field__error" id="lead-email-error">
                {errors.email}
              </span>
            ) : null}
          </div>
          <div className="cnstr-field">
            <label htmlFor="lead-phone">Телефон</label>
            <input
              id="lead-phone"
              name="phone"
              type="tel"
              autoComplete="tel"
              value={form.phone}
              onChange={(event) => setField("phone", event.target.value)}
              placeholder="+7 (___) ___-__-__"
            />
          </div>
        </div>

        <div className="cnstr-field">
          <label htmlFor="lead-position">Должность</label>
          <input
            id="lead-position"
            name="position"
            autoComplete="organization-title"
            value={form.position}
            onChange={(event) => setField("position", event.target.value)}
            placeholder="CISO, HR-директор, руководитель ИБ"
          />
        </div>

        <div className="cnstr-field">
          <label htmlFor="lead-comment">Комментарий</label>
          <textarea
            id="lead-comment"
            name="comment"
            rows={3}
            value={form.comment}
            onChange={(event) => setField("comment", event.target.value)}
            placeholder="Например: нужен старт в феврале и очная часть для SOC"
          />
        </div>

        <div className={"cnstr-consent" + (errors.consent ? " has-error" : "")}>
          <label>
            <input
              type="checkbox"
              checked={form.consent}
              onChange={(event) => setField("consent", event.target.checked)}
              aria-invalid={Boolean(errors.consent)}
            />
            <span>
              Согласен на обработку персональных данных в соответствии с{" "}
              <a
                href="https://academy.infotecs.ru/privacy"
                target="_blank"
                rel="noopener"
              >
                политикой
              </a>
              . Заявка не публикуется и не передаётся третьим лицам.
            </span>
          </label>
          {errors.consent ? <span className="cnstr-field__error">{errors.consent}</span> : null}
        </div>

        <div className="cnstr-form__honeypot" aria-hidden="true">
          <label htmlFor="lead-website">Сайт</label>
          <input
            id="lead-website"
            name="website"
            tabIndex={-1}
            autoComplete="off"
            value={form.website}
            onChange={(event) => setField("website", event.target.value)}
          />
        </div>

        {status === "error" ? (
          <p className="cnstr-form__error" role="alert">
            {serverError}
          </p>
        ) : null}

        <button type="submit" className="btn btn--brand btn--lg btn--block" disabled={status === "loading"}>
          {status === "loading" ? "Отправляем…" : "Получить коммерческое предложение"}
        </button>
        <p className="cnstr-form__note">
          Ответим в течение рабочего дня. Бриф {planId} уже готов — его можно скачать сразу.
        </p>
      </form>
    </div>
  );
}
