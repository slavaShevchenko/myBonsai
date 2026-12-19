# Статус аудита и известные проблемы

`AUDIT_REPORT.md` датирован **12.09.2026** и содержит 37 находок. С тех пор значительная
часть исправлена, поэтому читать аудит «в лоб» нельзя. Ниже — фактическое состояние
на **22.11.2026**, сверенное с кодом и с собранным сервером.

Легенда: ✅ закрыто · 🟡 закрыто частично · ❌ открыто · ⚪ неактуально

## Сводка

| Раздел аудита | Всего | ✅ | 🟡 | ❌ | ⚪ |
|---|---|---|---|---|---|
| 1. Дублирование кода | 5 | 3 | 1 | 1 | 0 |
| 2. Архитектура | 13 | 8 | 2 | 3 | 0 |
| 3. SEO технический | 11 | 7 | 3 | 0 | 1 |
| 4. SEO содержательный | 3 | 1 | 0 | 2 | 0 |
| 5. UX и доступность | 7 | 3 | 2 | 2 | 0 |
| 6. Производительность | 5 | 1 | 2 | 0 | 2 |
| 7. Безопасность | 5 | 1 | 1 | 2 | 1 |
| **Итого** | **49** | **24** | **11** | **10** | **4** |

В `AUDIT_REPORT.md` пронумеровано 49 пунктов, хотя его собственная сводка в конце заявляет
«Итого: 37 находок» — расхождение в самом исходном документе.

Плюс **14 новых находок** (N1–N14), которых в аудите не было — раздел ниже.
Закрыты: **N1** (дубль Vercel SDK), **N2** (ESLint/typecheck не были настроены),
**N13** (крошка показывала slug) и **N14** (15 ошибок типов).
**N10** закрыт по коду — детерминизм порядка выдачи, `sys.id`-суффикс как дискриминатор,
4 × 301; открытой осталась причина коллизий: дубли записей в самой CMS.

---

## 1. Дублирование кода и рефакторинг

| # | Проблема | Статус | Как сейчас |
|---|---|---|---|
| 1.1 | Логика фильтров продублирована между `/bonsai` и `/bonsai/style/:slug` | ✅ | Вынесена в `app/composables/useBonsaiFilters.ts`, шаблон — в `app/components/product/BonsaiCatalog.vue`. Обе страницы используют один композабл; разница — только опция `{ fixedStyle: slug }` |
| 1.2 | Popup/лайтбокс продублирован в `gallery.vue` и `bonsai/[slug].vue` | ✅ | Создан `app/components/ImageLightbox.vue` с `v-model`, используется в обоих местах |
| 1.3 | `normalizeImage` в трёх серверных утилитах | ✅ | Единая реализация в `server/utils/contentful.ts`, возвращается `{id, url}`; `services.ts` берёт из неё только `.url` |
| 1.4 | Дублирование CSS (`.bonsai__grid`, `.filters`, `.loader`, `.empty`) | 🟡 | Стили переехали в scoped-блок `BonsaiCatalog.vue`. Но в `main.css` **остался мёртвый** набор `.bonsai__grid-item`, `.bonsai__item-*`, `.bonsai__slider*` и глобальный `.bonsai__grid`, перекрываемый scoped-версией |
| 1.5 | Дублирование Swiper-импортов | ❌ | Без изменений: тот же набор импортов в `bonsai/[slug].vue` и `gallery.vue`. Аудит сам признал пункт незначительным (Swiper не даёт выиграть от реэкспорта) |

## 2. Архитектурные проблемы

| # | Проблема | Статус | Как сейчас |
|---|---|---|---|
| 2.1 | `fetchBonsaiBySlug` грузит весь каталог | 🟡 | Применён вариант 2 из аудита: `fetchBonsais` обёрнута в `defineCachedFunction` (5 мин), поэтому повторные вызовы бесплатны. Физически функция по-прежнему делает `all.find(...)` — иначе нельзя, слаги в CMS не хранятся |
| 2.2 | Мутация массива через `splice` в `watch` | ✅ | `availabilityOptions` теперь `computed`, `watch` и `splice` удалены |
| 2.3 | Пустой `shared/types/filter.ts` | ✅ | В файл перенесён `FilterItem { id, label, count }`; импорты идут через `#shared/types/filter` |
| 2.4 | Неконсистентная обработка ошибок в API | 🟡 | Списковые эндпоинты больше не возвращают `{success:false}` — ошибка Contentful приводит к 500, а страницы ловят `error.value` и бросают `createError({500})`. Осталась несогласованность формы ответа: `{items}` у списков против `{success:true, item}` у детального |
| 2.5 | Тестовый эндпоинт `test-contentful.ts` | ✅ | Файл удалён |
| 2.6 | `siteUrl` по умолчанию = `localhost:3000` | ✅ | Default в `nuxt.config.ts` — `https://my-bonsai.eu` |
| 2.7 | Искусственная задержка лоадера 200+200 мс | ❌ | Сами задержки на месте (200 мс в `beforeEach` + 200 мс перед скрытием), каждая клиентская навигация ≥400 мс. Но 16.12.2026 исправлен **момент** скрытия: вместо `router.afterEach` — `page:loading:end` (+ `vue:error` / `app:error`). Раньше оверлей снимался до того, как новая страница отрисована, и показывал старую |
| 2.8 | `Navigation.vue` на `<div>` вместо `<nav>`/списка | ⚠️ | Частично (01.12.2026, мобильное меню): корень теперь `<nav id="site-menu" aria-label="Main">`, но пункты по-прежнему `<div class="navigation__item">`, списка `<ul>/<li>` нет |
| 2.9 | `StyleData` не импортируется в `styles.ts` | ✅ | Интерфейс `StyleData` объявлен прямо в `shared/data/styles.ts` |
| 2.10 | `useLoaderStore` экспортирует лишнее | ✅ | Возвращаются только `isLoading` и `setLoader`; `loaderState` остался внутренним |
| 2.11 | `@contentful/rich-text-plain-text-renderer` не используется | ✅ | Удалён из `package.json` |
| 2.12 | CSS-опечатка `Font-size` | ✅ | Исправлено; вхождений `Font-size` в `app/` нет |
| 2.13 | `isActiveBonsai` — избыточный computed | ❌ | Без изменений в `Navigation.vue`. Замечание спорное: класс нужен, чтобы `/bonsai` считался активным на вложенных маршрутах |

## 3. SEO — технический

| # | Проблема | Статус | Как сейчас |
|---|---|---|---|
| 3.1 | Двойные суффиксы в `<title>` | ✅ | `titleTemplate: '%s \| My Bonsai'`; страницы задают title без суффикса. Страницы стилей обрезают суффикс из `metaTitle` регуляркой. Проверено: `Abies Nordmanniana \| My Bonsai` |
| 3.2 | Нет OG/Twitter-тегов | ✅ | Полный набор OG + Twitter Card + canonical на **всех** семи страницах. Реализовано копированием блока в каждую страницу, общего хелпера нет |
| 3.3 | Нет BreadcrumbList JSON-LD | ✅ | Генерируется в `Breadcrumb.vue` из тех же данных, что и визуальные крошки |
| 3.4 | Нет Organization JSON-LD | ✅ | `useOrganizationJsonld()` на `/` и `useOrganizationJsonld(contacts)` на `/contacts` |
| 3.5 | Нет ItemList на каталоге | ✅ | Добавлен на `/bonsai` (до 50 позиций). На страницах стилей отсутствует |
| 3.6 | `_robots.txt` с `http://` | ✅ | Файл содержит только `User-agent: *` / `Allow: /`; строку Sitemap генерирует модуль, проверено: `https://my-bonsai.eu/main-sitemap.xml` |
| 3.7 | `lastmod = new Date()` для всех URL | ✅ | У деревьев — реальный `sys.updatedAt` из Contentful; у страниц стилей `lastmod` не указывается вовсе (данные в коде, «сегодняшняя дата» была бы обманом). `autoLastmod: false` |
| 3.8 | Нет lazy loading и `@nuxt/image` | 🟡 | `loading="lazy"` проставлен везде, кроме первого слайда карточки дерева. Ресайз/формат — через `contentfulImageUrl()` (Contentful Images API, `fm=webp`), **не** через `@nuxt/image`. Модуль `@nuxt/image` подключён, но не используется |
| 3.9 | Неуникальные alt в галерее | 🟡 | В сетке — `item.description \|\| 'Bonsai gallery image {n}'`. Но alt в **лайтбоксе** всегда `Bonsai gallery image`: `currentPopupAlt` объявлен и никогда не обновляется |
| 3.10 | `<html lang="en">` | ⚪ | Сайт одноязычный (английский, `og:locale: en_IE`), `hreflang` не нужен |
| 3.11 | Нет H1 на страницах | 🟡 | `services`, `gallery`, `contacts`, `bonsai/[slug]`, `error.vue` переведены на `<h1 class="main__header">`. На `/bonsai` и `/bonsai/style/:slug` — свои `<h1>`. **Открыт вопрос с главной**: H1 должен прийти из rich-text CMS, в коде его нет |

## 4. SEO — содержательный

| # | Проблема | Статус | Комментарий |
|---|---|---|---|
| 4.1 | Нет `/about`, `/blog`, `/faq`, `/care-guide`, страниц по породам | ⚠️ | **Частично закрыто 01.12.2026**: добавлен раздел статей `/articles` (список с пагинацией + страница статьи) — это закрывает `/blog` и `/care-guide` по назначению, но контентом наполняется из CMS (тип `articles` на момент правки ещё не создан). `/about`, `/faq` и страниц по породам по-прежнему нет |
| 4.2 | Нет cross-linking между страницами стилей | ❌ | Страницы стилей не ссылаются друг на друга. Единственная перелинковка — `<StyleGuide>` на главной |
| 4.3 | Нет canonical на каталоге и страницах стилей | ✅ | canonical есть на всех страницах, всегда на саму себя |

## 5. UX и доступность

| # | Проблема | Статус | Как сейчас |
|---|---|---|---|
| 5.1 | Попапы без focus trap / Escape / aria | 🟡 | `ImageLightbox.vue`: `role="dialog"`, `aria-modal="true"`, `aria-label`, закрытие по Esc и клику на подложку, `aria-label` у кнопки закрытия, перевод фокуса на кнопку при открытии и возврат на триггер при закрытии, блокировка скролла `body`. **Нет Tab-focus-trap** — фокус уходит за пределы диалога |
| 5.2 | `SelectFilter` без клавиатурной навигации | ❌ | Есть только `:aria-expanded`. Нет `role="listbox"`/`option`, `aria-activedescendant`, `aria-haspopup`, стрелок, Home/End |
| 5.3 | Контакты текстом вместо ссылок | ✅ | `contactHref()` в `contacts.vue` строит `tel:`, `mailto:`, ссылки на Instagram/WhatsApp/Facebook; внешние — с `target="_blank" rel="noopener"` |
| 5.4 | `--link-color #c46c64` не проходит WCAG AA | ❌ | Без изменений: 3.75:1 на белом при норме 4.5:1 для обычного текста |
| 5.5 | Нет skip navigation link | ✅ | `<a href="#main-content" class="skip-link">` в `layouts/default.vue`, цель имеет `tabindex="-1"` |
| 5.6 | Нет `prefers-reduced-motion` | ✅ | Глобальный медиа-запрос в `main.css` сбрасывает `animation-duration`, `animation-iteration-count`, `transition-duration`, `scroll-behavior` |
| 5.7 | `.container { overflow: hidden }` | 🟡 | У `.container` теперь `overflow-x: hidden`. Но у `.content` осталось `overflow: hidden` |

## 6. Производительность

| # | Проблема | Статус | Комментарий |
|---|---|---|---|
| 6.1 | Swiper грузится глобально | ⚪ | Импорты локальны в двух страницах — как аудит и рекомендовал. Менять нечего |
| 6.2 | Изображения не оптимизируются | 🟡 | То же, что 3.8: ресайз + webp через Contentful Images API, `@nuxt/image` простаивает |
| 6.3 | Нет серверного кэширования Contentful | ✅ | `defineCachedFunction` на всех пяти фетчерах: деревья 5 мин, остальное 15 мин |
| 6.4 | Нет `preconnect` для Google Fonts | ⚪ | Находка основана на неверной предпосылке: внешних шрифтов в проекте нет. `misaki` самохостится из `/fonts/`, текст — системный стек |
| 6.5 | Инлайн-SVG 800×800 в layout | 🟡 | Заменено на `<img src="/decor-icon.svg" width="800" height="800" loading="lazy" aria-hidden="true">` — файл кэшируется браузером и не парсится как часть DOM дважды. Но сам SVG весит **15.8 КБ** и по-прежнему выводится в двух экземплярах при `opacity: .05` |

Дополнительно: `header-desktop.webp` = **135 КБ** и является LCP-элементом на всех
страницах; он не оптимизируется (статика из `public/`).

## 7. Безопасность

| # | Проблема | Статус | Как сейчас |
|---|---|---|---|
| 7.1 | XSS через `v-html` в `RichText.vue` | 🟡 | Добавлены `escapeAttr()` / `escapeHtml()` и белый список протоколов `isSafeUrl()` (`http:`, `https:`, `mailto:`, `tel:`) для двух кастомных рендереров — `EMBEDDED_ASSET` и `HYPERLINK`. `v-html` **остался**, санитайзер (DOMPurify) не добавлен, остальные узлы полагаются на экранирование внутри SDK |
| 7.2 | Нет CSP-заголовков | ❌ | Ни `nuxt-security`, ни middleware с заголовками. CSP не настроена |
| 7.3 | Токены Contentful только на сервере | ✅ | Так и есть: `runtimeConfig`, не `runtimeConfig.public`. Не трогать |
| 7.4 | Нет rate limiting на API | ❌ | Ограничений нет. Эндпоинты открыты; при этом серверный кэш 5–15 мин существенно снижает нагрузку на Contentful |
| 7.5 | Нет CORS | ⚪ | API потребляется только собственным SSR — CORS не нужен |

---

## Новые находки (не входят в `AUDIT_REPORT.md`)

Обнаружены при документировании 22.11.2026 и подтверждены на собранном бандле.

### N1. Vercel Analytics подключён дважды — SDK дублировался в бандле ✅ ИСПРАВЛЕНО 22.11.2026

`nuxt.config.ts` регистрирует модули `'@vercel/analytics'` и `'@vercel/speed-insights'`
(они резолвятся в `@vercel/analytics/nuxt` и через `addTemplate`+`addPlugin` создают
клиентские плагины, вызывающие `injectAnalytics()`), **и одновременно** существовал
`app/plugins/vercel.client.ts`, который импортировал корневые экспорты тех же пакетов и
вызывал `inject()` / `injectSpeedInsights()`.

Два разных входа одного пакета не дедуплицируются: клиентский чанк
`.output/public/_nuxt/DaRi52Ft.js` (67 420 байт) содержал **две** копии SDK 2.0.1
(два независимых набора минифицированных имён) и две копии speed-insights.

Двойного учёта статистики не было — SDK сам проверяет
`document.querySelector('script[src*="va.vercel-scripts.com…"]')`. Терялся только вес.

**Что сделано:** `app/plugins/vercel.client.ts` удалён. Выбор в пользу модулей в
`nuxt.config.ts`, а не ручного плагина, обоснован историей git: плагин появился в
`2833a01` (13.09), а модули — позже, в `474000f added modules`; на плагин не было ни одного
импорта, то есть это заброшенный первый вариант подключения.

**Проверка после пересборки** (выполнено, оба счётчика = 1):

```bash
grep -ro '`@vercel/analytics`' .output/public/_nuxt/*.js | wc -l        # было 2 → стало 1
grep -ro '`@vercel/speed-insights`' .output/public/_nuxt/*.js | wc -l   # было 2 → стало 1
```

Инъекция аналитики при этом не потеряна — набор URL в бандле
(`va.vercel-scripts.com/v1/script.debug.js`, `/v1/speed-insights/script.debug.js`,
`/v1/speed-insights/script.js`) до и после правки идентичен.

### N2. ESLint установлен, но не настроен ✅ ИСПРАВЛЕНО 22.11.2026

`@nuxt/eslint@^1.17.0` и `eslint@^10.8.1` лежали в `devDependencies`, но модуль не был
добавлен в `nuxt.config.ts → modules`, файла конфигурации не было, скрипта `lint` не было.
Линтинг не выполнялся никогда. Тестов и `typecheck` тоже не было — фактически единственной
проверкой был `npm run build`.

**Что сделано:**

- `'@nuxt/eslint'` добавлен в `modules`.
- Создан `eslint.config.mjs` — обёртка над генерируемым `./.nuxt/eslint.config.mjs`.
- Скрипты: `lint` (`eslint .`), `lint:fix` (`eslint . --fix`), `typecheck` (`nuxt typecheck`).
- devDeps: `@types/node`, `vue-tsc`, `typescript@5`.

**Отдельная ловушка:** `npm install -D typescript` тянет `typescript@^7`, а
`typescript-eslint` его не поддерживает и падает с
«typescript-eslint does not support TS 7.0». Нужен `npm install -D typescript@5` (стоит 5.9.3).

**Три правила ослаблены осознанно** (в конфиге каждое снабжено русским комментарием):

| Правило | Значение | Почему |
|---|---|---|
| `vue/multi-word-component-names` | `off` | Компоненты автоимпортятся с `pathPrefix: false`, уникальность имён уже обеспечена; `Header`, `Footer`, `Loading` — конвенция проекта |
| `vue/no-multiple-template-root` | `off` | Правило из набора `vue2-essential`; Vue 3 фрагменты легальны, `layouts/default.vue` этим пользуется |
| `@typescript-eslint/no-explicit-any` | `warn` | `any` остался на границе с Contentful; понижен, чтобы долг был виден, но lint проходил |

**Результат:** `0 errors, 18 warnings` (17 × `no-explicit-any` + 1 × `vue/no-v-html`).
`npm run typecheck` — чисто, exit 0. `npm run build` — `✨ Build complete!`, 24.2 MB.

Попутно `typecheck` вскрыл реальные ошибки типов, а не только форматирование —
см. N14.

### N3. `currentPopupAlt` в `gallery.vue` не обновляется

Переменная объявлена и передаётся в `<ImageLightbox :alt="currentPopupAlt">`, но присваивание
есть только одно — начальное `ref('Bonsai gallery image')`. При клике на фото обновляется
только `popupImage`. В итоге alt увеличенного изображения всегда общий, хотя в сетке alt
уникален (см. пункт 3.9 аудита).

### N4. Мёртвый CSS и мёртвые токены

- `main.css`: `.bonsai__grid-item`, `.bonsai__item-title`, `.bonsai__item-text-title`,
  `.bonsai__item-description`, `.bonsai__item-price`, `.bonsai__item-link` (+ hover/span),
  `.bonsai__item-swiper`, `.bonsai__slider-image` (+ img), `.bonsai__slider` — не
  используются ни одним компонентом. Глобальный `.bonsai__grid` перекрыт scoped-версией
  из `BonsaiCatalog.vue`.
- `variables.css`: `--font-size-base`, `--h1-size`, `--h2-size`, `--content-padding`
  объявлены в медиа-запросе ≤767 px и нигде не читаются.
- Глобальные `.swiper-button-next/prev` и `.swiper-pagination-bullet` в `main.css`
  дублируются через `:deep()` в двух страницах.

### N5. `useOrganizationJsonld` не реактивен

Композабл создаёт `jsonLd` как `computed`, но в `useHead` передаёт
`innerHTML: JSON.stringify(jsonLd.value)` — значение снимается один раз при setup.
Сейчас это безопасно (на `/contacts` и на `/bonsai/:slug` вызов идёт после
`await useContacts()`), но при переносе вызова выше в разметку попадёт Organization без
контактов.
`useJsonld()`, наоборот, сделан правильно — через геттер
`textContent: () => JSON.stringify(...)` (был `children`, переименован при настройке
`typecheck`: unhead v2 не принимает `children` в `DataScriptTextContent`).

### N6. Нет `.env.example`

`.gitignore` содержит исключение `!.env.example`, но самого файла нет. Новый разработчик
не узнает состав переменных без чтения `nuxt.config.ts`.

### N7. Эвристика контактов продублирована ✅ ИСПРАВЛЕНО 19.12.2026

Было: правила «`type` → href» написаны дважды — `contactHref()` в `app/pages/contacts.vue`
(6 веток + 3 fallback) и распознавание в `useOrganizationJsonld.ts` (4 ветки). Наборы веток
**не совпадали**: JSON-LD не знал про `facebook` и `web`, а телефон разбирался по-разному
(в разметку `+` добавлялся, в видимую ссылку `tel:` — нет).

**Что сделано.** Правила вынесены в `shared/utils/contact-link.ts`: `contactChannel()`
(какой это канал), `contactHref()` (ссылка), `contactPhone()` (номер в E.164) и
`contactHandle()` (имя аккаунта). Их используют `contacts.vue`, новый блок
`<BonsaiContacts>` на карточке дерева **и** `useOrganizationJsonld()` — то есть разметка
больше не может разойтись с видимыми ссылками. Поводом стал блок контактов под деревом:
третья копия правил была бы уже явной.

Различие осталось только в наборе каналов: в Schema.org по-прежнему уходят `phone` и `mail`
(`contactPoint`) да `instagram` и `whatsapp` (`sameAs`).

### N8. `ItemList` JSON-LD строится из отфильтрованного списка

На `/bonsai` источником служит `filteredBonsais.value`, а не полный каталог, и берётся
только первые 50 позиций. При SSR фильтры не применены, поэтому Google получает полный
список, но ограничен 50 записями — при 32 деревьях запаса нет, и как только деревьев станет
больше 50, часть не попадёт в разметку.

### N9. Короткие описания стилей живут вне `styles.ts`

`shared/data/styles.ts` содержит только длинный `description`. Короткие тексты для карточек
на главной объявлены в локальном объекте внутри `getShortDescription()` в `StyleGuide.vue`.
Два источника правды про одни и те же сущности: добавление стиля требует правки обоих
файлов, иначе карточка на главной будет без описания.

### N10. Хрупкость слагов при коллизиях 🟡 ЧАСТИЧНО ЗАКРЫТО 22.11.2026 (код закрыт, данные — нет)

`makeUniqueSlug` добавлял последние 4 символа `sys.id`, если slug уже занят в текущем
проходе. Множество заполнялось в порядке ответа Contentful, поэтому **порядок выдачи
определял, какое дерево получит «чистый» URL, а какое — с суффиксом**.

Проверено напрямую по Contentful API (22.11.2026): коллизии в данных **есть**, и немало.

```
Всего записей                     32
Уникальных title (посимвольно)     25
Уникальных title после trim        21
Уникальных slug-баз                21
Чистых слагов                      21
Слагов с дискриминатором           11   ← треть каталога
```

Семь баз оспариваются 18 записями:

| База | Записей |
|---|---|
| `larix` | 3 |
| `taxus-baccata` | 3 |
| `juniper-blue-alps` | 3 |
| `juniper-media-pfitzeriana-aurea` | 3 |
| `abies-nordmanniana` | 2 |
| `prunus-lusitanica` | 2 |
| `cedrus` | 2 |

Отдельная причина половины коллизий — **пробел в конце `title`**: `"Larix "` и `"Larix"`
slugify'ятся одинаково. То есть часть дублей — это, вероятно, случайно заведённые записи
в Contentful, а не осознанные «два разных дерева одного вида».

#### Что сделано

1. **`order: ['sys.createdAt']` в `getEntries`** (`server/utils/bonsai.ts`). Порядок выдачи
   зафиксирован, победитель коллизии детерминирован: чистый slug получает самая старая запись.

   ⚠️ Две ловушки, найденные экспериментально:
   - Синтаксиса `.asc` / `.desc` у Contentful **нет** — `order: 'sys.createdAt.asc'` отдаёт
     `400 InvalidQuery: The path "sys.createdAt.asc" is not recognized`. Только
     `sys.createdAt` (возрастание) или `-sys.createdAt` (убывание).
   - SDK типизирует `order` как **массив строк**. Одиночная строка работает в рантайме,
     но валит `npm run typecheck` с `TS2322`.

   Дополнительно проверено, что детерминизм действительно держится: `createdAt` у всех 32
   записей различается **до миллисекунды**, тай-брейков внутри групп нет (хотя большинство
   записей заведено в один день, 22.04.2025), и карта слагов идентична на трёх повторных
   запросах подряд.

2. **`title.trim()` в `normalizeBonsai`.** Убирает хвостовые пробелы из `<title>`, OG-тегов,
   JSON-LD и sitemap. На слаги не влияет вовсе — `slugify` и так обрезает пробелы, — поэтому
   правка нулевого риска. Проверено: записей с `title !== title.trim()` в выдаче теперь 0.

3. **Дискриминатор оставлен прежним — последние 4 символа `sys.id`** (`larix-QEGg`,
   `cedrus-g2Jj`). Он принадлежит самой записи, поэтому не зависит ни от порядка выдачи,
   ни от состава группы.

   22.11.2026 его пробовали заменить **порядковым номером в группе** (`larix-2`, `larix-3`)
   ради читаемости — и отменили в тот же день: удаление дерева из середины группы
   перенумеровывает остальные записи и ломает их проиндексированные URL. Правка не
   коммитилась и не деплоилась (на проде `/bonsai/larix-2` отдавал `404`), поэтому
   редиректов после неё не осталось. **К позиционной нумерации возвращаться нельзя.**

   Осмысленный дискриминатор из данных **невозможен**, и это проверено, а не предположено:

   | Группа | unique `style` | unique `age` | unique `height` | Подходит |
   |---|---|---|---|---|
   | `larix` (3) | 3 | 2 | 2 | style |
   | `cedrus` (2) | 2 | 2 | 2 | style |
   | `taxus-baccata` (3) | 2 | 3 | 3 | age |
   | `abies-nordmanniana` (2) | 2 | 2 | 2 | style |
   | `prunus-lusitanica` (2) | 2 | 1 | 2 | style |
   | `juniper-media-pfitzeriana-aurea` (3) | 2 | 1 | 3 | height |
   | `juniper-blue-alps` (3) | **1** | **2** | **2** | **ничего** |

   В `juniper-blue-alps` все три дерева — Moyogi, возраст 18/8/8, высота 30/40/30: ни одно
   поле группу не разделяет. Составной слаг (`…-moyogi-8y-30cm`) сегодня сработал бы, но
   сломался бы на первом же новом дереве с таким же сочетанием.

   Решающий аргумент против семантических полей: они **изменяемые**. Правка высоты с 30 на
   32 см молча поменяла бы URL — это хуже исходного состояния. `sys.id` не меняется никогда.

4. **301-редиректы в `routeRules`** (`nuxt.config.ts`) — **4 правила**, все появились
   при фиксации порядка выдачи.

#### Цена перехода (измерено diff'ом карты `sys.id → slug` до и после, а не оценено)

**Этап 1 — фиксация порядка.** Распределение было произвольным, поэтому любое детерминированное
правило его меняет. Сдвинулось **8 URL из 32**:

| Было | Стало | Эффект |
|---|---|---|
| `/bonsai/cedrus-LM2l` | `/bonsai/cedrus` | старый URL исчез → **301** |
| `/bonsai/taxus-baccata-6vq4` | `/bonsai/taxus-baccata` | старый URL исчез → **301** |
| `/bonsai/juniper-blue-alps-UZ5q` | `/bonsai/juniper-blue-alps` | старый URL исчез → **301** |
| `/bonsai/juniper-media-pfitzeriana-aurea-Ge0U` | `/bonsai/juniper-media-pfitzeriana-aurea` | старый URL исчез → **301** |
| `/bonsai/cedrus` | `/bonsai/cedrus-g2Jj` | URL остался, сменилось дерево |
| `/bonsai/taxus-baccata` | `/bonsai/taxus-baccata-fnxd` | URL остался, сменилось дерево |
| `/bonsai/juniper-blue-alps` | `/bonsai/juniper-blue-alps-tYLg` | URL остался, сменилось дерево |
| `/bonsai/juniper-media-pfitzeriana-aurea` | `/bonsai/juniper-media-pfitzeriana-aurea-5EKz` | URL остался, сменилось дерево |

Для последних четырёх редирект невозможен и не нужен — адрес живой, поменялось содержимое
(другое дерево той же породы).

**Этап 2 — отменён.** Перевод дискриминатора на порядковые номера сдвинул бы те же 11
суффиксных URL и потребовал бы 11 новых редиректов — причём любое последующее удаление
записи из середины группы ломало бы их снова. Правка откачена к `sys.id`-суффиксу, поэтому
**все 11 суффиксных URL остались на месте**: `larix-QEGg`, `larix-lx9V`, `cedrus-g2Jj`,
`taxus-baccata-fnxd`, `taxus-baccata-MDcd`, `abies-nordmanniana-ER5w`,
`prunus-lusitanica-uTLw`, `juniper-blue-alps-OkZd`, `juniper-blue-alps-tYLg`,
`juniper-media-pfitzeriana-aurea-b6Di`, `juniper-media-pfitzeriana-aurea-5EKz`. Четыре
редиректа этапа 1 — единственные в конфиге.

Честная оценка упущенной выгоды: ключевое слово в URL есть и у id-суффикса (`larix-QEGg`
содержит `larix`), поэтому на ранжирование читаемость почти не влияет. А вот стабильность
адреса при удалении записи влияет напрямую.

**Проверено на собранном сервере** (правила парсились прямо из `nuxt.config.ts`, чтобы
исключить расхождение документации и кода):

```
4 redirect rules: все отдают 301, Location корректен, все 4 цели — 200
32/32 актуальных слага — 200 (включая все 11 id-суффиксных)
слагов с id-суффиксом — 11, с числовым суффиксом — 0
sitemap: 46 URL вида /bonsai/ = 32 дерева + 14 стилей, числовых слагов — 0
/bonsai/larix-QEGg: canonical = https://my-bonsai.eu/bonsai/larix-QEGg
404 не сломаны: /bonsai/larix-2, /bonsai/cedrus-2, /nope-404
```

#### Свойства итоговой схемы

- **Добавление дерева безопасно.** Новая запись получает суффикс из собственного `sys.id` —
  существующие URL не сдвигаются.
- **Удаление дерева безопасно для остальных.** Суффикс принадлежит записи, а не её месту
  в группе, поэтому перенумерации нет: `404` начнёт отдавать только адрес удалённого дерева
  (если он был проиндексирован — добавить 301). Именно это свойство теряла схема
  с порядковыми номерами.
- **Переименование по-прежнему меняет URL.** Без хранимого слага это неизбежно в любой
  автоматической схеме.

#### Что осталось открытым

- Причина коллизий — **дубли в самих данных**: 32 записи на 21 уникальный заголовок. Часть
  похожа на случайно заведённые. Убирается только ревизией CMS, кодом не лечится.
- Радикальное решение — поле `slug` в модели Contentful, тогда URL перестанет зависеть от
  `title` вовсе. Пользователь этот вариант **отклонил**: нужна автоматическая схема без
  ручного заполнения.
- Переименование записи по-прежнему меняет её URL: slug выводится из `title`. Состав группы
  на чужие URL больше не влияет — суффикс берётся из `sys.id`, а не из позиции в списке.

### N11. `/sitemap.xml` отдаёт 404

Из-за `sitemapName: 'main-sitemap.xml'` привычный адрес не работает. Это осознанно, но
легко споткнуться: внешние инструменты и люди по умолчанию просят `/sitemap.xml`.

### N12. Название дерева не-латиницей даёт пустой slug

`slugify()` удаляет всё, что не `[a-z0-9\s-]`. Заголовок кириллицей или иероглифами
превратится в пустую строку → URL `/bonsai/` → конфликт с каталогом. Ограничение нигде
не зафиксировано и не проверяется.

### N13. Последняя крошка на странице дерева — это slug, а не название ✅ ИСПРАВЛЕНО 22.11.2026

Было (проверено на собранном сервере для `/bonsai/abies-nordmanniana`):

```
VISIBLE: Home / Bonsai / abies-nordmanniana
JSONLD : ["1:Home","2:Bonsai","3:abies-nordmanniana"]
```

Ожидалось `Abies Nordmanniana`. Дефект был виден и пользователю, и Google — в `BreadcrumbList`
поле `name` содержало slug.

**Причина — порядок рендера при SSR.** `Breadcrumb.vue` живёт в `layouts/default.vue` и стоит
в шаблоне **до** `<slot />`. Значит его `items` (computed, читающий
`route.meta.breadcrumbTitle`) вычисляется раньше, чем отрабатывает setup страницы
`bonsai/[slug].vue`, который это поле присваивал:

```ts
route.meta.breadcrumbTitle = tree.title   // в setup страницы — уже после рендера крошек
```

На клиенте после гидратации computed пересчитывался, но SSR-HTML (то, что индексирует
Google) оставался со slug'ом.

**Что сделано.** Присваивание перенесено в **inline route middleware** внутри
`definePageMeta` в `app/pages/bonsai/[slug].vue` — middleware выполняется на этапе
резолва маршрута, то есть до рендера layout:

```ts
definePageMeta({
  middleware: async (to) => {
    const slug = to.params.slug
    if (typeof slug !== 'string' || !slug) return

    const { data } = await useBonsai(slug)
    const title = data.value?.item?.title
    if (title) to.meta.breadcrumbTitle = title
  },
})
```

Строка `route.meta.breadcrumbTitle = tree.title` из setup страницы удалена — источник
правды теперь один. `Breadcrumb.vue` не менялся: ему достаточно, чтобы meta была заполнена
к моменту рендера.

**Цена.** Middleware вызывает `useBonsai(slug)` тем же ключом, что и страница. Nuxt **не**
дедуплицирует `useFetch` с одинаковым `key` внутри одного SSR-прохода (дефолтный
`getCachedData` во время SSR смотрит в `nuxtApp.static.data`, а не в `payload.data`), поэтому
обработчик `/api/bonsais/[slug]` отрабатывает дважды. Второй вызов дешёвый: это локальный
запрос внутри Nitro, а `fetchBonsais()` закрыта `defineCachedFunction` на 5 минут, то есть
до Contentful дело не доходит.

**Проверка после пересборки** (четыре разных дерева, включая три с id-суффиксом):

```
/bonsai/abies-nordmanniana
  visible: Home / Bonsai / Abies Nordmanniana
  jsonld : ["1:Home","2:Bonsai","3:Abies Nordmanniana"]
/bonsai/juniper-media-pfitzeriana-aurea-5EKz
  visible: Home / Bonsai / Juniper Media Pfitzeriana Aurea
  jsonld : ["1:Home","2:Bonsai","3:Juniper Media Pfitzeriana Aurea"]
/bonsai/cedrus-g2Jj
  visible: Home / Bonsai / Cedrus
  jsonld : ["1:Home","2:Bonsai","3:Cedrus"]
/bonsai/larix-lx9V
  visible: Home / Bonsai / Larix
  jsonld : ["1:Home","2:Bonsai","3:Larix"]
```

**Общее правило на будущее:** любой компонент из `layouts/default.vue`, которому нужны
данные страницы, должен получать их через `route.meta`, заполненную в middleware.
Присваивание в `setup` страницы для SSR опаздывает.

### N14. Ошибки типов, вскрытые только после настройки `typecheck` ✅ ИСПРАВЛЕНО 22.11.2026

До N2 проверка типов в проекте не запускалась никогда, и `npm run typecheck` сразу выдал
**15 ошибок**. Все исправлены; список полезен как шпаргалка — эти же грабли легко наступить
снова.

| Ошибка | Файл | Суть и фикс |
|---|---|---|
| `TS2820` | `app/composables/useJsonld.ts` | `children` не входит в `DataScriptTextContent` unhead v2 → заменено на `textContent`. Сообщение об ошибке указывало на `type`, что сбивало с толку |
| `TS2305` ×2 | `server/api/__sitemap__/urls.ts` | `defineSitemapEventHandler` / `asSitemapUrl` импортировались из `#imports`, хотя это глобальные автоимпорты Nitro → импорт удалён |
| `TS2322` | `server/utils/contentful.ts` | Мёртвая `getImageUrl(asset)` не проходила по типам; вызовов не было нигде → функция удалена |
| `TS2532` ×4 | `BonsaiCard.vue`, `useOrganizationJsonld.ts`, `contacts.vue` | Следствие `noUncheckedIndexedAccess`: `arr[0]` имеет тип `T \| undefined` → добавлены `?.` и `?? ''` |
| `TS18047` ×6 | `app/pages/bonsai/[slug].vue` | `bonsai.value` — `computed`, поэтому TS не сохраняет сужение после `if (!…) throw` внутри других computed/closures → введена локальная `const tree = bonsai.value` после гарда, и `match[1]` → `match?.[1]` |

Отдельно: `lint:fix` автоматически поправил 44 замечания форматирования
(`vue/html-self-closing`, `vue/attributes-order`) примерно в 17 `.vue`-файлах —
`<img />` → `<img>`, `<path></path>` → `<path />`, порядок атрибутов. Это косметика,
но именно она давала основную массу шума.

---

## Что трогать не нужно

Список из аудита остаётся в силе — эти части работают хорошо:

1. `variables.css` — чистая система токенов.
2. `shared/data/styles.ts` — 14 стилей с SEO-метаданными и хелперами.
3. `shared/utils/slugify.ts` — Unicode-aware (`NFD`), с уникализацией.
4. Композаблы `use*` — типизированные, с явными cache-ключами.
5. `Breadcrumb.vue` — семантика `<nav>` + `<ol>`, корректная логика из `route.path`.
6. `SelectFilter.vue` — outside-click, disabled у пустых опций (кроме a11y).
7. Разделение `server/utils` → `server/api` → `composables` → `pages`.
8. SSR через `useFetch` с явными ключами.
9. `Product` JSON-LD на карточке дерева.
10. Система брейкпоинтов и адаптация гридов.
11. Pinia-стор лоадера и его интеграция через плагин.
12. `server/utils/contentful.ts` — синглтон-клиент, типизированные экспорты,
    единый `normalizeImage`.

## Приоритеты, если браться за доработку

Готово на 22.11.2026: ~~N1 — дубль Vercel SDK~~, ~~N2 — ESLint~~, ~~N13 — крошка со slug'ом~~,
~~N14 — ошибки типов~~, ~~N10 (код) — детерминизм URL + `title.trim()` + id-суффиксы
+ 4 × 301~~, ~~N5 частично: `useJsonld` переведён на `textContent`~~.

Готово на 19.12.2026: ~~N7 — распознавание контактов вынесено в
`shared/utils/contact-link.ts`, JSON-LD и видимые ссылки строятся одними правилами~~.

**Быстрые и заметные**

1. N3 — назначать `currentPopupAlt` при открытии лайтбокса (одна строка).
2. N4 — вычистить мёртвый CSS и токены.
3. N6 — добавить `.env.example`.
4. ~~N7 — вынести распознавание контактов в один общий хелпер~~ — сделано 19.12.2026.
5. 5.4 — затемнить `--link-color` до ~`#b0554d`.
6. N10, данные — разобраться с 7 группами дублей в Contentful (`larix`, `cedrus`,
   `taxus-baccata`, `abies-nordmanniana`, `prunus-lusitanica`, `juniper-blue-alps`,
   `juniper-media-pfitzeriana-aurea`). Код уже детерминирован и выдаёт стабильные URL, но
   сами дубли — причина всех 11 суффиксов. Убирать одной волной, с снапшотом карты
   `sys.id → slug` до и после.

**Средние**

7. 2.7 — показывать лоадер только если навигация длится дольше ~300 мс, убрав
   искусственные паузы.
8. 5.1 — добавить Tab-focus-trap в `ImageLightbox`.
9. 5.2 — `role="listbox"`/`option` и навигация стрелками в `SelectFilter`.
10. N9 — перенести короткие описания стилей в `styles.ts`.
11. 3.2 — вынести SEO-блок в общий композабл (после добавления `/articles` скопирован девять раз).
12. 7.1 — добавить санитайзер для `v-html` или перейти на компонентный рендер rich-text.
13. N8 — строить `ItemList` из полного каталога, а не из `filteredBonsais`, и снять лимит 50.

**Стратегические**

14. 4.1 — страницы `/about`, `/faq` (E-E-A-T и информационный трафик). Информационный
    трафик с 01.12.2026 частично закрывает раздел `/articles` — осталось создать тип
    `articles` в CMS и наполнить его.
15. 4.2 — перелинковка между страницами стилей и блок «похожие деревья» на карточке.
16. 7.2 / 7.4 — CSP и rate limiting.
17. Решить судьбу `@nuxt/image`: либо перевести изображения на `<NuxtImg>`, либо убрать
    модуль и перестать платить за `sharp` в объёме сборки.
18. N12 — не-латинский `title` даёт пустой slug и ломает URL. Ограничение нигде не
    зафиксировано: стоит добавить проверку в нормализатор или валидацию в CMS.
    (Вариант «поле `slug` в Contentful» для N10 **отклонён** — нужна только автоматическая
    схема без ручного заполнения. Автоматический максимум уже достигнут: детерминированный
    порядок выдачи + суффикс из `sys.id`.)
19. Завести хоть какое-то тестирование: сейчас `lint` + `typecheck` + `build` + ручной
    smoke-test — это весь набор. Минимально полезный шаг — unit-тесты на чистые функции
    из `shared/` (`slugify`, `makeUniqueSlug`, `contentfulImageUrl`, `getStyleBySlug`),
    они не требуют ни Contentful, ни Nitro. Отдельно стоит зафиксировать тестом
    slug-карту каталога: именно она молча ломает URL.
20. `npm audit` — 45 уязвимостей (3 critical, 18 high). Разбирать вручную: `npm audit fix`
    в проекте с `legacy-peer-deps=true` легко ломает граф зависимостей Nuxt 4.
