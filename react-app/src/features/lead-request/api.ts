import type { LeadPayload } from "@/entities/training-catalog/model/types";

export interface LeadResponse {
  ok: boolean;
  id?: string;
  createdAt?: string;
  error?: string;
}

/**
 * Заявка уходит на сервер Академии. Если сервер недоступен, возвращаем
 * понятную ошибку — форма показывает её пользователю.
 */
export async function submitLead(payload: LeadPayload): Promise<LeadResponse> {
  try {
    const response = await fetch("/api/constructor/leads", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    });
    const data = await response.json().catch(() => ({}));
    if (!response.ok) {
      if (response.status === 400 || response.status === 422 || response.status === 429) {
        const details = Array.isArray(data.details) ? ` (${data.details.join("; ")})` : "";
        return {
          ok: false,
          error: `${data.error || "Заявка отклонена"}${details}`,
        };
      }
      return {
        ok: false,
        error: data.error || "Не удалось отправить заявку. Попробуйте ещё раз.",
      };
    }
    if (!data.ok) throw new Error(data.error || "Неизвестный ответ сервера");
    return {
      ok: true,
      id: data.id,
      createdAt: data.createdAt,
    };
  } catch {
    return {
      ok: false,
      error:
        "Не удалось отправить заявку. Проверьте соединение и попробуйте ещё раз или напишите на academy@infotecs.ru.",
    };
  }
}

export function validateLead(payload: {
  name: string;
  company: string;
  email: string;
  consent: boolean;
}): Record<string, string> {
  const errors: Record<string, string> = {};
  if (payload.name.trim().length < 2) errors.name = "Укажите имя";
  if (payload.company.trim().length < 2) errors.company = "Укажите компанию";
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(payload.email.trim())) {
    errors.email = "Проверьте рабочую почту";
  }
  if (!payload.consent) errors.consent = "Нужно согласие на обработку данных";
  return errors;
}
