# Финальная вёрстка: карта дизайна и правила правок

Документ для этапа «финальное редактирование дизайна (фронтенда)»: он описывает,
где лежит оформление, в каком порядке подключается, как быстро проверять правки
и что нельзя ломать. Весь интерфейс — одно React-приложение в
[`react-app/`](../react-app/), сборка — в [`build-react/`](../build-react/).

Дизайн 2026 собран по брендбуку ([`brendbook.md`](../brendbook.md)) и макетам из
[`design/`](../design/). Это **плоская графика**: Tektur + Montserrat и только палитра
брендбука (`#1961ac`, `#009fc0`, `#8871b1`, `#d2db5c`, `#64c2c8`, `#36a9e1`), ровные
брендовые заливки, тонкие рамки, геометрические блоки и пиксельные акценты. Без стекла
(`backdrop-filter`), свечений, теней и шума; без «капсул» — теги и кнопки прямоугольные
с небольшим радиусом (2–12 px).

## 1. Как работать с дизайном

```bash
# терминал 1 — API и собранная статика на :8080
npm start

# терминал 2 — Vite с HMR на :5180 (правки видны сразу)
npm run dev

# если папка синхронизируется OneDrive и watcher падает с EBUSY:
# VITE_POLL=1 npm run dev
```

Vite отдаёт исходники напрямую: CSS, Tailwind-классы и `.tsx`-компоненты
пересобираются на лету, `/api` проксируется на `127.0.0.1:8080`. Это основной
режим вёрстки — пересборка `build-react/` нужна только перед проверкой
`npm run check` и перед раздачей через `npm start`.

Перед чистой пересборкой можно удалить артефакты:

```bash
npm run clean    # удаляет build-react/ и .ssr/
npm run build
```

### Скриншоты для проверки

В `react-app/.tmp/` лежат вспомогательные скрипты (папка в `.gitignore`):

```bash
cd react-app
node .tmp/shots.mjs out=../.tmp/shots/home base=http://localhost:5180 \
  "path=/,width=1440,name=home,full=1" \
  "path=/,width=390,name=home-mob,full=1" \
  "path=/,width=1440,name=hero,sel=.hero"
```

- `full=1` — вся страница, `sel=CSS` — кроп блока (скрипт сам прокручивает к
  элементу, чтобы сработали reveal-анимации), `click=CSS` — клик перед съёмкой;
- проверять нужно ширины 1440 (десктоп), 1024/768 (планшет), 390 (мобайл);
- `node .tmp/eval.mjs <url> "<js>"` — выполнить JS на странице (состояния, замеры).

## 2. Порядок подключения стилей

Сайт — [`react-app/src/app/main.tsx`](../react-app/src/app/main.tsx):

1. `shared/styles/fonts.css` — self-hosted Tektur и Montserrat (woff2 в
   `src/shared/assets/fonts/`), только cyrillic/latin сабсеты;
2. `shared/styles/site/tokens.css` — дизайн-токены (палитра, типографика, градиенты,
   радиусы, тени, `--noise`);
3. `shared/styles/site/base.css` — reset, типографика (Tektur для h1–h4), сетка,
   доступность;
4. `shared/styles/site/components.css` — базовые шапка, навигация, кнопки, чипы, карточки;
5. `shared/styles/site/pages.css` — внутренние страницы;
6. `shared/styles/site/theme.css` — исторический слой раскладки и секций;
7. `shared/styles/auth.css` — экраны входа, регистрации, восстановления, кабинета;
8. `shared/styles/reference.css` — слой предыдущего редизайна «под референсы»;
9. `shared/styles/site/redesign.css` — **финальный слой дизайна 2026**: шапка,
   кнопки-пилюли, eyebrow-пилюли, hero, advantages, карточки форматов/направлений,
   stats, steps, news, CTA, футер, page-hero, `page-art`, auth-каркас;
10. `shared/styles/brand.css` — фирменный логотип (знак «А» + официальный словесный знак);
11. `shared/styles/app.css` — точечные дополнения React-версии;
12. `shared/styles/career.css` — навигатор ролей (подключён глобально, потому что
    тизер радара используется на главной);
13. `modules/portfolio/portfolio.css` и `pages/constructor/constructor.css` — стили механик;
14. `app/styles/tailwind.css` — утилиты Tailwind (генерируются из `.tsx`);
15. `shared/styles/site/flat.css` — **плоская политика 2026** (подключается последней):
    запрет стекла, теней, свечений, размытий и «капсул», нормализация радиусов и
    приведение палитры механик/админки к брендбуку.
16. `shared/preferences/preferences.css` — **пользовательские настройки** (идёт после
    `flat.css`, чтобы осознанно перекрывать палитру): служебная полоса с переключателями
    языка/слабовидящей версии/новогодней темы, сезонный декор `html.new-year` и
    контрастная тема `html.a11y-mode`. Подробности — в
    [`docs/preferences.md`](preferences.md).

Админка — отдельная точка входа [`react-app/src/admin/app/main.tsx`](../react-app/src/admin/app/main.tsx):
`fonts.css` → `tokens.css` → `base.css` → `admin/app/styles/admin.css` → `admin-theme.css` →
`reference-admin.css` → `admin-extra.css` → `tailwind.css` → `site/flat.css`. Стили сайта
и админки не пересекаются (кроме общих токенов и плоской политики).

**Правило слоёв.** `theme.css`, `auth.css` и `reference.css` содержат исторические
правила с повышенной специфичностью (например `main.auth`, `.page-hero .page-hero__aside`,
`.section--stats-split .stat`). `redesign.css` идёт последним и переопределяет оформление,
но для «упрямых» селекторов нужно повторить специфичность старого правила, а не
добавлять `!important`. Слой `flat-labels.css` удалён; вместо него последним подключается
`flat.css` — осознанная сквозная политика плоской графики (в ней `!important` допустим):
никакого стекла, теней и свечений, только брендовые заливки и прямоугольные теги.

## 3. Дизайн-токены

Все значения — в [`react-app/src/shared/styles/site/tokens.css`](../react-app/src/shared/styles/site/tokens.css):
примитивы → семантические роли. Компоненты должны использовать семантические
переменные, а не «сырые» hex.

| Группа | Переменные |
|---|---|
| Бренд-палитра | `--blue-*` (`#1961ac`), `--cyan-*` (`#009fc0`, `#36a9e1`, `#64c2c8`), `--lime-500`, `--violet-500`; другие цвета не используются |
| Фоны | `--bg`, `--surface`, `--surface-2`, `--surface-3`, `--surface-dark`, `--surface-dark-2` |
| Текст | `--text`, `--text-strong`, `--text-muted`, `--text-invert`, `--text-invert-muted` |
| Линии | `--line`, `--line-soft`, `--line-strong`, `--line-dark`, `--line-dark-strong` |
| Бренд | `--brand`, `--brand-strong`, `--brand-soft`, `--brand-line`, `--link`, `--focus-ring`, `--btn-grad`, `--btn-grad-hover`, `--hero-grad`, `--hero-glow-1/2`, `--glow`, `--glow-cyan`, `--noise` |
| Акцент | `--accent`, `--accent-strong`, `--accent-soft` (бирюза; ошибки — `--coral-*`) |
| Радиусы | `--r-xs` … `--r-2xl`, `--r-pill` |
| Отступы | `--space-1` … `--space-16`, `--gutter`, `--section-y`, `--container`, `--container-narrow` |
| Типографика | `--ff-head` (Tektur), `--ff-base` (Montserrat), `--ff-mono`, `--fs-xs` … `--fs-hero`, `--lh-*`, `--tracking-*` |
| Тени/моушн | `--shadow-1..3` (все `none` — плоская графика), `--ease`, `--dur-fast`, `--dur`, `--dur-slow` |
| Каркас | `--header-h`, `--drawer-w` |

Быстрые сценарии:

- **сменить палитру** — править примитивы `--blue-*`, `--cyan-*`, `--lime-*`, `--violet-*`;
  семантика и компоненты подтянутся сами;
- **сменить шрифт** — `--ff-head` / `--ff-base` в `tokens.css` + `@font-face` в `fonts.css`
  (файлы шрифтов — в `src/shared/assets/fonts/`);
- **изменить скругления** — `--r-*`;
- **изменить плотность** — `--space-*`, `--section-y`, `--gutter`;
- **изменить контейнер** — `--container` (по умолчанию 1240 px).

Семантические переменные обязательно проверяйте на контраст: текстовые пары в
`tokens.css` подобраны под WCAG AA, при смене цветов это нужно перепроверить.

## 4. Где что стилизовать

| Что | Файлы |
|---|---|
| Дизайн-система 2026 (шапка, hero, карточки, секции, футер) | `shared/styles/site/redesign.css` |
| Плоская политика: без стекла, теней, свечений, «капсул» | `shared/styles/site/flat.css` |
| Токены, шрифты | `shared/styles/site/tokens.css`, `shared/styles/fonts.css` |
| Базовые компоненты (кнопки, чипы, карточки, аккордеон, табы) | `shared/styles/site/components.css` |
| Внутренние страницы (гранты, акселератор, о новости, контакты, оферта) | `shared/styles/site/pages.css` + `redesign.css` |
| Вход/регистрация/восстановление/кабинет | `shared/styles/auth.css` + auth-блок `redesign.css` |
| Логотип и словесный знак | `shared/styles/brand.css`, `src/widgets/brand/BrandWordmark.tsx`, `public/brand/` (официальные SVG) |
| Hero-композиция и иллюстрации | `src/widgets/hero/ReferenceVisuals.tsx`, `src/shared/ui/brand-art.tsx` |
| Формы и поля | `src/features/auth/ui/fields.tsx`, `src/shared/ui/` |
| Кибер-песочница | `src/modules/cyber-sandbox/sandbox.css` |
| Портфолио | `src/modules/portfolio/portfolio.css` |
| Навигатор ролей | `src/shared/styles/career.css` |
| Конструктор обучения | `src/pages/constructor/constructor.css` |
| Админка | `src/admin/app/styles/admin.css`, `admin-theme.css`, `admin-extra.css`, `reference-admin.css` |
| Tailwind-утилиты | `src/app/styles/tailwind.css`, конфиг `react-app/tailwind.config.js` |
| Язык, версия для слабовидящих, новогодняя тема | `src/shared/preferences/` (`model.ts`, `index.tsx`, `PreferencesControls.tsx`, `AccessibilityBar.tsx`, `NewYearDecor.tsx`, `preferences.css`), `src/shared/i18n/` |

Компонентный слой сайта — [`react-app/src/shared/ui/index.tsx`](../react-app/src/shared/ui/index.tsx)
(`Section`, `SectionHead`, `Eyebrow`, `PageHero`, `FormatCard`, `DirectionCard`, `NewsCard`,
`Stat`, `CtaPanel`, `PageBlocks`, `LinkArrow`), общие иконки —
`src/shared/ui/icons.tsx`, фирменные 3D-иллюстрации — `src/shared/ui/brand-art.tsx`.

## 5. Особенности механик

- **Кибер-песочница** рендерится только при включённом флаге (`features.config.js`
  и `content.features.cyberSandbox`); её секция и карточки курсов — обычные блоки в
  потоке страницы.
- **Конструктор** — отдельная страница со своим CSS; на главной есть промо-секция
  `.cnstr-promo`. Правки блока на главной не должны ломать саму страницу `/constructor`.
- **Портфолио** — раздел кабинета и публичная страница `/verify/<publicId>` (закрыта
  `noindex`); её оформление не должно попадать в индексируемые страницы.
- **CMS-страницы из админки** собираются из блоков (`PageBlocks`), поэтому любой новый
  блок должен быть оформлен существующими классами, а не инлайновыми стилями.
- **Админка** — отдельное приложение; её CSS не импортируется на сайте.
- **Навигатор ролей** (`career.css`) подключён глобально, потому что тизер радара
  выводится на главной.

## 6. Правила, чтобы не сломать сайт

1. Не менять разметку контентных блоков без проверки админки: схема CMS и
   `PageBlocks` рассчитывают на текущие классы/структуру.
2. Сохранять `aria-*`, `:focus-visible`, skip-link и `prefers-reduced-motion`.
   Токены уже отключают анимации при `prefers-reduced-motion: reduce`.
3. Не удалять `content.json`-поля и `features.config.js`-флаги ради внешнего вида.
4. Не добавлять стили в `build-react/` — он перезаписывается сборкой.
5. Проверять мобильные брейкпоинты: базовые — 1240, 1081, 980, 860, 720, 640 px.
6. Внешние ссылки/open graph не трогать при перекраске; SEO-метаданные — в
   `src/shared/config/routes-meta.js` и `src/shared/ui/Meta.tsx`.
7. Новые файлы шрифтов/изображений кладём в `src/shared/assets/` и импортируем через
   Vite (тогда `base` для GitHub Pages пересчитывается автоматически), а не по
   абсолютному `/...`, если только это не `public/`.
8. Не возвращать «стекло» и «капсулы»: не добавлять `backdrop-filter`, свечения,
   `box-shadow`-тени и `border-radius > 14px` для новых компонентов. Теги и кнопки —
   прямоугольные, цвета — из палитры брендбука (см. `tokens.css`).

## 7. Чек-лист перед фиксацией дизайна

```bash
npm run typecheck   # типы
npm run build       # чистая сборка build-react/
npm run check       # 13 страниц, метаданные, ассеты, content.json
npm test            # 98 тестов механик
```

Дополнительно вручную:

- [ ] главная, все внутренние страницы, `/constructor`, `/admin/`, `/auth/*`, `/verify/…`;
- [ ] мобильное меню и бургер на 360–430 px;
- [ ] клавиатурная навигация и видимый фокус;
- [ ] `prefers-reduced-motion: reduce`;
- [ ] тёмные поверхности (hero, CTA, футер) и светлые секции;
- [ ] админка: «Обзор», «Страницы», «Коллекции», «Функции», «Настройки»;
- [ ] кибер-песочница: таймер, подсказка, результат;
- [ ] конструктор: 3 шага, смета, PDF-бриф;
- [ ] портфолио: кабинет и публичная проверка сертификата.

## 8. Контент vs оформление

Тексты, карточки, новости, коллекции, SEO-поля и флаги механик живут в
[`react-app/content.json`](../react-app/content.json) и редактируются в админке
(`/admin/`). Правки контента не требуют пересборки при работе через сервер: страница
перечитывает `build-react/content.json` после публикации. Пересборка нужна для
статического HTML новых CMS-страниц и для SEO-версии.

Оформление — только код: компоненты `.tsx` и CSS/Tailwind-слои выше. Держите эти две
зоны раздельно: контент-правки не должны попадать в CSS, а дизайн-правки — в `content.json`.
