/**
 * ЕДИНЫЙ КОНФИГ ФИЧ САЙТА
 * =======================
 * Здесь включаются и выключаются интерактивные блоки. Флаг — строго булев:
 * true  → блок рендерится на сайте;
 * false → блок не рендерится нигде (карточки, секции, CTA).
 *
 * Проверка выполняется через isFeatureEnabled() / isCyberSandboxEnabled().
 * Значение по умолчанию — false для новых фич: включаем осознанно.
 */
export const features = {
  /**
   * Браузерная мини-песочница «60 секунд в роли инженера ИБ».
   * Изолированный модуль: src/modules/cyber-sandbox.
   * Удаление папки + этой записи полностью убирает фичу с сайта.
   */
  cyberSandbox: {
    enabled: true,
  },
  /**
   * Навигатор ролей и «Радар навыков»: страница /professions, тизер на главной
   * и карточка в кабинете. Данные и логика — src/entities/career.
   */
  careerRadar: {
    enabled: true,
  },
};

/** Универсальная проверка флага по имени. */
export function isFeatureEnabled(name) {
  return features?.[name]?.enabled === true;
}

export default features;
