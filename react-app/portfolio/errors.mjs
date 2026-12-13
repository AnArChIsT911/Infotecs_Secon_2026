/* ============================================================================
   ИнфоТеКС Академия — модуль «Крипто-верифицируемое портфолио»
   Ошибки модуля: единый тип с HTTP-статусом и машинным кодом.

   Наружу (в API) уходит только безопасное сообщение из `message`.
   Причины отказов криптопроверки кодируются `code` и разбираются на клиенте.
   ========================================================================== */

export class PortfolioError extends Error {
  /**
   * @param {string} message безопасный текст для пользователя
   * @param {string} code машинный код (SIGNATURE_INVALID, NOT_ELIGIBLE, ...)
   * @param {number} status HTTP-статус
   * @param {Record<string, unknown>} [details] безопасные детали (без PII)
   */
  constructor(message, code = "PORTFOLIO_ERROR", status = 500, details) {
    super(message);
    this.name = "PortfolioError";
    this.code = code;
    this.status = status;
    if (details) this.details = details;
  }
}

/** 404: документа с таким публичным идентификатором нет. */
export function notFoundError() {
  return new PortfolioError(
    "Сертификат с таким идентификатором не найден.",
    "CERTIFICATE_NOT_FOUND",
    404
  );
}

/** 401: нет действующей сессии. */
export function unauthorizedError() {
  return new PortfolioError(
    "Требуется вход в личный кабинет.",
    "UNAUTHENTICATED",
    401
  );
}

/** 409: сертификат уже отозван, повторная выдача запрещена. */
export function revokedError() {
  return new PortfolioError(
    "Сертификат отозван: новый документ по этому аккаунту не выдаётся.",
    "CERTIFICATE_REVOKED",
    409
  );
}
