/* ============================================================================
   ИнфоТеКС Академия — модуль «Крипто-верифицируемое портфолио»
   Каноническая сериализация и хэширование.

   Любая подпись бессмысленна, если две стороны сериализуют один и тот же
   объект по-разному. Поэтому перед хэшированием данные приводятся к
   каноническому виду (детерминированная JSON-сериализация):

     - объекты: ключи сортируются по возрастанию кодовых единиц UTF-16;
     - массивы: порядок сохраняется (порядок лабораторных работ значим);
     - строки: JSON.stringify (стабильное экранирование, Unicode как есть);
     - числа: только конечные, -0 приводится к 0, формат — String(number);
     - undefined-свойства опускаются, как в JSON.stringify;
     - null, true, false — без изменений;
     - только «плоские» объекты (прототип Object.prototype или null):
       Date/Map/класс-инстансы запрещены, чтобы не было скрытых форматов.

   Формат зафиксирован и описан в portfolio/README.md: независимая
   реализация проверки должна повторить эти правила один-в-один.

   Файл серверный: в браузерный бандл не попадает.
   ========================================================================== */

import crypto from "node:crypto";

/** Ошибка канонизации: объект нельзя сериализовать детерминированно. */
export class CanonicalError extends TypeError {
  constructor(message) {
    super(message);
    this.name = "CanonicalError";
  }
}

function isPlainObject(value) {
  const proto = Object.getPrototypeOf(value);
  return proto === Object.prototype || proto === null;
}

/**
 * Приводит значение к канонической строке.
 * @param {unknown} value
 * @returns {string}
 */
export function canonicalize(value) {
  if (value === null) return "null";

  const type = typeof value;

  if (type === "string") return JSON.stringify(value);
  if (type === "boolean") return value ? "true" : "false";

  if (type === "number") {
    if (!Number.isFinite(value)) {
      throw new CanonicalError("Канонизация: число должно быть конечным");
    }
    return Object.is(value, -0) ? "0" : String(value);
  }

  if (Array.isArray(value)) {
    const parts = [];
    for (const item of value) {
      /* undefined внутри массива JSON превращает в null — повторяем это. */
      parts.push(item === undefined ? "null" : canonicalize(item));
    }
    return `[${parts.join(",")}]`;
  }

  if (type === "object") {
    if (!isPlainObject(value)) {
      throw new CanonicalError(
        "Канонизация: допустимы только плоские объекты (без Date, Map и классов)"
      );
    }

    const keys = Object.keys(value)
      .filter((key) => value[key] !== undefined)
      .sort();

    const parts = [];
    for (const key of keys) {
      parts.push(`${JSON.stringify(key)}:${canonicalize(value[key])}`);
    }
    return `{${parts.join(",")}}`;
  }

  throw new CanonicalError(`Канонизация: неподдерживаемый тип ${type}`);
}

/** SHA-256 от UTF-8 строки/буфера. */
export function sha256(input) {
  return crypto.createHash("sha256").update(input).digest();
}

/** SHA-256 в hex: удобно показывать на странице и хранить. */
export function sha256Hex(input) {
  return sha256(input).toString("hex");
}

/** SHA-256 в base64url: компактно для ключей и идентификаторов. */
export function sha256Base64Url(input) {
  return sha256(input).toString("base64url");
}

/** Хэш канонического представления объекта: `sha256:<hex>`. */
export function canonicalDigest(value) {
  return `sha256:${sha256Hex(canonicalize(value))}`;
}

/** Buffer/Uint8Array → base64url без padding. */
export function toBase64Url(value) {
  return Buffer.from(value).toString("base64url");
}

/** base64url → Buffer. */
export function fromBase64Url(value) {
  return Buffer.from(String(value || ""), "base64url");
}

/** Криптостойкий случайный идентификатор в base64url. */
export function randomToken(bytes = 32) {
  return crypto.randomBytes(bytes).toString("base64url");
}

/**
 * Постоянная ссылка субъекта: псевдоним выпускника для подписанных данных.
 * В публичном документе нельзя показывать внутренний id авторизации,
 * поэтому подпись связывается с необратимым производным идентификатором.
 * @param {string} userId
 */
export function subjectReference(userId) {
  return `sub_${sha256Base64Url(`infotecs-academy/portfolio/subject/v1|${userId}`).slice(0, 22)}`;
}
