# CyberSandbox — «60 секунд в роли инженера ИБ»

Изолированный интерактивный модуль для сайта ИнфоТеКС Академии.
Живёт в одной папке и включается булевым флагом в `react-app/features.config.js`.
Тесты модуля вынесены в отдельный каталог `react-app/tests/cyber-sandbox/`.

## Что внутри

| Файл | Назначение |
| --- | --- |
| `CyberSandboxSection.tsx` | Главная обёртка: проверяет флаг, рисует секцию, курсы. |
| `CyberSandbox.tsx` | React-мост: монтирует движок в контейнер, закрывает таймеры в cleanup. |
| `engine.js` | Весь интерактив: вкладки, анимация каналов, мини-CTF, результат. Без React. |
| `logic.js` | Чистые функции: проверка ответов, баллы, уровни, рекомендации. |
| `data.js` | Контент: два канала, три задачи, курсы. |
| `sandbox.css` | Стили с префиксом `.cs-` — не пересекаются с сайтом. |
| `flag.js` | Единственная точка чтения флага. |
| `preview.html` | Standalone-превью без сборки (для QA и дизайна). |
| `index.ts` | Публичный API папки. |

```
src/modules/cyber-sandbox/
├─ CyberSandboxSection.tsx
├─ CyberSandbox.tsx
├─ SandboxCourseCard.tsx
├─ engine.js
├─ logic.js
├─ data.js
├─ flag.js
├─ sandbox.css
├─ preview.html
├─ index.ts
└─ README.md
```

## Флаг

`react-app/features.config.js`:

```js
export const features = {
  cyberSandbox: {
    enabled: true,
  },
};
```

- `true` — секция и карточки курсов на главной.
- `false` — компонент возвращает `null` до рендера; движок не монтируется, таймеры не запускаются.

Проверка продублирована осознанно:

1. `HomePage` не рендерит секцию, если флаг выключен;
2. `CyberSandboxSection` проверяет флаг сам (защита от прямого переиспользования);
3. `SandboxCourseCard` проверяет флаг у каждой карточки.

## Подключение (уже сделано в HomePage)

```tsx
import { CyberSandboxSection, isCyberSandboxEnabled } from "@/modules/cyber-sandbox";

// ...
{isCyberSandboxEnabled() ? <CyberSandboxSection num="05" /> : null}
```

`num` нужен, чтобы нумерация секций не ломалась: при выключенной фиче
следующая секция получает освободившийся номер.

## Проверка без сборки

Откройте `react-app/src/modules/cyber-sandbox/preview.html` через любой статический сервер,
например:

```bash
cd react-app
npx serve .
# http://<host>:3000/src/modules/cyber-sandbox/preview.html
```

Превью использует те же `engine.js` и `sandbox.css`, что и сайт, но без React.
QA-сцены: `?scene=done` (финал анимации), `?scene=answer` (разбор ошибки),
`?scene=ctf`, `?scene=result`.

## Тесты логики

Тесты — отдельный модуль `react-app/tests/cyber-sandbox/` (свой README, три файла
по зонам ответственности, `node:test` без зависимостей):

```bash
cd react-app
npm run test:sandbox
```

Покрыто: флаг и его булева семантика, корректность данных, проверка ответов,
баллы и подсказки, уровни, рекомендация по слабому навыку, таймер, влияние MITM.
Подробности — в [`tests/cyber-sandbox/README.md`](../../../tests/cyber-sandbox/README.md).

## Как удалить фичу

1. Убрать `<CyberSandboxSection />` из `HomePage.tsx` (одна строка).
2. Удалить `src/modules/cyber-sandbox/` и `tests/cyber-sandbox/`.
3. Удалить `cyberSandbox` из `features.config.js` (или оставить `enabled: false`) и
   скрипт `test:sandbox`.

Других следов в проекте нет: стили и логика лежат в папке, глобальных селекторов нет.

## Важно про содержание

Схема канала — **учебная модель в стиле ViPNet**, а не описание реального протокола.
Она показывает принципы: шифрование полезной нагрузки, имитовставка, инкапсуляция.
Мини-CTF использует вымышленные, но реалистичные правила МЭ и фрагменты логов.
