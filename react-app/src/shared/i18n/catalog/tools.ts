/**
 * Английский словарь служебных подписей настроек отображения и заглушек
 * для интерактивных инструментов, которые пока работают только на русском.
 * Ключ — русская строка из разметки, значение — английский перевод.
 */

const en: Record<string, string> = {
  /* Переключатели в шапке */
  "Настройки отображения": "Display settings",
  "Язык страницы": "Page language",
  "Русская версия страницы": "Russian version of the page",
  "Английская версия страницы": "English version of the page",
  "Обычная версия": "Standard version",
  "Версия для слабовидящих": "Visually impaired version",
  "Для слабовидящих": "Accessibility",
  "Новогодняя тема": "New Year theme",
  "Включить новогоднюю тему": "Turn on the New Year theme",
  "Выключить новогоднюю тему": "Turn off the New Year theme",
  "Новый год": "New Year",
  "С Новым годом!": "Happy New Year!",

  /* Панель версии для слабовидящих */
  "Размер шрифта": "Font size",
  "Обычный шрифт": "Standard font size",
  "Крупный шрифт": "Large font size",
  "Очень крупный шрифт": "Extra large font size",

  /* Альтернативный блок интерактивного практикума в английской версии */
  "Интерактивный практикум": "Interactive workshop",
  "Сравнение открытого канала и криптотуннеля, мини-CTF и разбор ошибок пока доступны только в русской версии сайта. Переключитесь на русский, чтобы пройти практикум.":
    "The open-channel vs crypto-tunnel comparison, the mini-CTF and the debrief are currently available in the Russian version only. Switch to Russian to take the workshop.",
  "Открыть русскую версию": "Open the Russian version",
};

export default en;
