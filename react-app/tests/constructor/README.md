# Тест-модуль «constructor»

Самостоятельный модуль тестов для фичи «Конструктор обучения»:
страница `/constructor`, домен `react-app/src/entities/training-catalog/`,
фича `react-app/src/features/training-constructor/` и REST API
`react-app/lib/constructor-api.mjs`.

## Как запустить

```bash
cd react-app
npm run test:constructor
```

Только один файл:

```bash
cd react-app
node --import ./tests/ts-hooks.mjs --test tests/constructor/build-plan.test.mjs
```

Node не умеет разрешать импорты без расширения и алиас `@/`, поэтому тесты
подключают маленький загрузчик `ts-hooks.mjs` (`node:module` → `registerHooks`):
он добавляет `.ts`/`.tsx`, разворачивает `@/` и транспилирует домен через
установленный TypeScript. Дополнительных зависимостей и сборки не нужно.

## Что проверяется

| Файл | Что проверяет |
|---|---|
| `build-plan.test.mjs` | смета сходится с модулями, скидки 0/3/7/12%, разрывы и их закрытие, `planId`, `sanitizeInput`, `budgetLines`, `phaseGroups`, полнота каталога |
| `url-state.test.mjs` | encode/decode query-параметров, битые ссылки, нормализация мест и уровней |
| `catalog.test.mjs` | уникальность id, 4 отрасли / 11 регуляторов / 7 ролей / 26 программ, валидность связей, часы, цены, фазы |
| `format.test.mjs` | русские множественные формы, деньги, часы, проценты |
| `api.test.mjs` | `201` и JSONL-запись, счётчик без PII, `400`/`413`/`422`/`429`, `404`, хэш IP, согласие |

Итого 26 тестов на встроенном `node:test`.

## Структура

```
react-app/tests/constructor/
├─ ts-hooks.mjs        загрузчик TS для node:test (разрешение @/ и .ts)
├─ build-plan.test.mjs домен: план, смета, покрытие, id
├─ url-state.test.mjs  состояние в query-параметрах
├─ catalog.test.mjs    инварианты каталога
├─ format.test.mjs     форматирование
├─ api.test.mjs        REST API заявок (temp-каталог, без сети)
└─ README.md           этот файл
```

Модуль не импортирует React и не поднимает DOM: проверяются чистый домен,
сериализация состояния и серверный обработчик. UI проверяется отдельно в
браузере (чек-лист — в `docs/constructor.md`).

