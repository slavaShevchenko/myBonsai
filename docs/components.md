# Справочник компонентов

Компоненты лежат в `app/components/` и автоимпортируются с `pathPrefix: false`, то есть
путь `product/BonsaiCard.vue` даёт имя `<BonsaiCard>`. Имена файлов должны быть уникальны
во всех подкаталогах.

```
app/components/
├── Breadcrumb.vue          хлебные крошки + BreadcrumbList JSON-LD
├── Footer.vue              копирайт
├── Header.vue              шапка-баннер со статичным изображением
├── ImageLightbox.vue       полноэкранный просмотр изображения
├── Loading.vue             полноэкранный оверлей загрузки
├── Navigation.vue          главное меню
├── RichText.vue            рендер rich-text из Contentful
├── StyleGuide.vue          блок 14 стилей на главной
├── article/
│   ├── ArticleCard.vue     карточка статьи
│   └── ArticleShowcase.vue витрина статей (блок главной / список / «Other Articles»)
├── product/
│   ├── BonsaiCard.vue      карточка дерева
│   ├── BonsaiCatalog.vue   фильтры + сетка карточек
│   ├── BonsaiContacts.vue  блок «связаться» в карточке дерева
│   ├── BonsaiShowcase.vue  универсальная витрина (новинки / анонс «в работе» / похожие)
│   └── SelectFilter.vue    кастомный выпадающий список
└── svg/
    ├── ContactIcon.vue     линейная иконка канала связи
    └── NavigationIcon.vue  декоративная SVG-иконка бонсай
```

---

## `Breadcrumb.vue`

Хлебные крошки, полностью выводятся из `route.path`. Собственных props не имеет.

Логика построения `items`:

| Путь | Крошки |
|---|---|
| `/` | `[]` — компонент ничего не рендерит (`v-if="items.length"`) |
| `/bonsai` | Home / Bonsai Collection |
| `/bonsai/style/moyogi` | Home / Bonsai → `/bonsai` / Moyogi |
| `/bonsai/abies-nordmanniana` | Home / Bonsai → `/bonsai` / `route.meta.breadcrumbTitle` (fallback — slug) |
| `/articles`, `/articles?page=2` | Home / Articles |
| `/articles/juniper-QEGg` | Home / Articles → `/articles` / `route.meta.breadcrumbTitle` (fallback — slug) |
| `/services`, `/gallery`, `/contacts` | Home / Services (Gallery, Contacts) |
| другое | `[]` |

Название стиля подтягивается через `getStyleBySlug()`; название дерева и статьи — из
`route.meta.breadcrumbTitle`. Query-параметры в крошках не участвуют: `route.path` их не содержит.

⚠️ **Критично: meta должна быть заполнена до рендера layout.** В `layouts/default.vue`
компонент `<Breadcrumb />` стоит **до** `<slot />`, поэтому его `computed` отрабатывает
раньше setup'а страницы. Присваивание `route.meta.breadcrumbTitle` в `setup` страницы
для SSR опаздывает, и в HTML (то, что читает Google) уходит fallback — сырой slug.
Именно так было до 22.11.2026 (N13).

Сейчас meta заполняет **inline middleware** в `definePageMeta` страниц `bonsai/[slug].vue`
и `articles/[slug].vue` — middleware выполняется на этапе резолва маршрута, до рендера.
Любая новая страница с динамической крошкой обязана делать так же.

Проверено на собранном сервере: `/bonsai/abies-nordmanniana` даёт
`Home / Bonsai / Abies Nordmanniana` и в визуальной разметке, и в JSON-LD.

Последний элемент всегда рендерится `<span>` (текущая страница), остальные — `<NuxtLink>`.

Компонент также генерирует **BreadcrumbList JSON-LD** и добавляет его через `useHead`.
Позиция 1 — всегда Home; `item` (URL) проставляется только для непоследних элементов,
как того требует Schema.org.

Семантика корректна: `<nav aria-label="Breadcrumb">` + `<ol>`.

Геттер в `useHead` обновляет разметку при клиентской навигации и убирает её на главной.

---

## `Header.vue`

Статичный баннер, данных из CMS не использует.

```html
<picture>
  <source media="(max-width: 767px)"  srcset="/header-mobile.webp" />
  <source media="(max-width: 1679px)" srcset="/header-tablet.webp" />
  <source                             srcset="/header-desktop.webp" />
  <img src="/header-desktop.webp" alt="my bonsai" />
</picture>
<div class="header_text">My Bonsai</div>
```

Высота: 400 px → 300 px (≤1679) → 200 px (≤767). Размер текста: 128 → 80 → 64 px.
Текст набран шрифтом `misaki` с `-webkit-text-stroke` (чёрная обводка) — это единственный
поставщик японской эстетики в шапке.

Изображения лежат в `public/` и **не** обрабатываются ни Contentful Images API, ни
`@nuxt/image`; у `<img>` нет `width`/`height`, что даёт сдвиг макета (CLS) до загрузки.

---

## `Navigation.vue`

Главное меню: Home · Bonsai · Articles · Services · Gallery · Contacts, по бокам — две
декоративные `<NavigationIcon :size="48">`. Пункты рендерятся `v-for` из массива `links`
в setup. Активность считает `isActive(link)`, класс привязывается вручную
(`:class="{ 'router-link-active': isActive(link) }"`), подчёркивание рисует
`.navigation__item:has(.router-link-active):after`. Ручной расчёт нужен потому, что
`/bonsai` и `/articles` обязаны считаться активными и на вложенных страницах, а записи
маршрутов у них разные — встроенное поведение `NuxtLink` вложенную страницу не распознаёт
(в массиве это флаг `prefix: true`).

Корень — `<nav id="site-menu" aria-label="Main">`. Один и тот же `<nav>` работает в двух
режимах:

- **≥768 px** — обычная строка по центру страницы.
- **≤767 px** — строка из потока исчезает: `<nav>` становится `position: fixed` панелью
  шириной `min(320px, 85dvw)` и высотой `100dvh`, выезжающей справа
  (`transform: translateX(100%)` → `0` по классу `navigation--open`). В закрытом состоянии
  панель `visibility: hidden`, поэтому её ссылки не попадают в дерево доступности и не
  ловят фокус. Фирменная красная линия `:after` на этом пороге становится левой кромкой
  панели, первая иконка — бледным декором сверху, вторая — снизу справа.

Панель открывает плавающая кнопка-бургер `.menu-toggle`: `position: fixed`, 48×48,
`top/right: 16px`, белая карточка с тенью, три акцентные линии морфятся в ✕. Кнопка
рендерится только при `isMobile`, который выставляется в `onMounted` из
`window.matchMedia('(max-width: 767px)')` — в SSR её нет, гидрация не расходится, а все
6 ссылок меню остаются в первом HTML (важно для mobile-first индексации).

Поведение панели (всё локально в `Navigation.vue`, без Pinia-стора):

- подложка `.navigation__backdrop` на `--popup-bg` с глобальным `Transition name="fade"`;
  клик по ней закрывает;
- `Esc` закрывает и возвращает фокус на кнопку; клик по ссылке закрывает **без** возврата
  фокуса, иначе фокус уводился бы с перейденной страницы на бургер;
- на время открытия `document.body.style.overflow = 'hidden'` (тот же приём, что в
  `ImageLightbox`); снимается при закрытии и в `onBeforeUnmount`;
- цикл фокуса: `Tab` с последней ссылки заворачивает на кнопку, `Shift+Tab` с кнопки — на
  последнюю ссылку; при открытии фокус ставится на первую ссылку панели;
- `watch(route.fullPath)` закрывает панель при навигации назад/вперёд;
- выход из мобильного брейкпоинта с открытой панелью тоже закрывает её — иначе `body`
  остался бы со скрытым скроллом.

Семантика: landmark `<nav>` есть, но пункты по-прежнему `<div>` — списка `<ul>/<li>` нет
(пункт аудита 2.8 закрыт наполовину).

---

## `Footer.vue`

Одна строка `Copyright © {текущий год} My Bonsai` со ссылкой на `https://my-bonsai.eu`.
Год вычисляется как `new Date().getFullYear()` в setup — то есть фиксируется на момент SSR.
Ссылка абсолютная, не использует `siteUrl` из конфига.

---

## `Loading.vue`

Полноэкранный оверлей: `position: fixed`, `100dvw × 100dvh`, `z-index: 999`, белый фон.
Внутри — вращающаяся `NavigationIcon :size="80"` (анимация `spin`, 3 с линейно) и слово
`loading` шрифтом `misaki` размером 64 px.

Собственной логики нет — показывается из `layouts/default.vue` по `isLoading` из Pinia-стора,
обёрнут в `<Transition name="fade" mode="out-in">`.

---

## `ImageLightbox.vue`

Полноэкранный просмотр изображения. Используется в `bonsai/[slug].vue` и `gallery.vue`.

**Props**

| Prop | Тип | Назначение |
|---|---|---|
| `modelValue` | `string \| null` | URL изображения; `null` = закрыто |
| `alt` | `string?` | alt для увеличенного изображения |
| `ariaLabel` | `string?` | `aria-label` диалога |

**Emits:** `update:modelValue` (`string | null`).

**Поведение**

- Рендерится только при непустом `modelValue` (`v-if`) — в DOM закрытого лайтбокса нет.
- `role="dialog"`, `aria-modal="true"`.
- Закрытие: клик по подложке (`@click.self`), кнопка `×`, клавиша **Esc**.
- При открытии: запоминается `document.activeElement`, фокус переводится на кнопку закрытия,
  `document.body.style.overflow = 'hidden'` (блокировка скролла).
- При закрытии: скролл разблокируется, фокус возвращается на триггер.
- `onUnmounted` на всякий случай сбрасывает `overflow` у `body`.

**Ограничение:** полноценного focus trap нет — клавиша Tab уводит фокус за пределы диалога
(открытый пункт аудита 5.1). Esc работает только пока фокус внутри диалога, что обеспечено
автопереводом фокуса на кнопку закрытия.

Изображение показывается по **исходному** URL (`modelValue`), без
`contentfulImageUrl()` — то есть в лайтбокс уходит полноразмерный оригинал из Contentful.
Это намеренно (нужно максимальное качество), но стоит помнить про вес.

---

## `RichText.vue`

Рендер rich-text документа из Contentful в HTML.

**Props:** `document: any` — значение rich-text-поля записи (`mainPage.text`, `articles.text`).

Используется `documentToHtmlString` из `@contentful/rich-text-html-renderer` и результат
вставляется через **`v-html`**. Кастомные рендереры:

- `BLOCKS.EMBEDDED_ASSET` → `<img src alt loading="lazy" decoding="async">`, URL пропускается
  через `contentfulImageUrl(..., { w: 1600, q: 80 })`, значения экранируются `escapeAttr()`.
- `INLINES.HYPERLINK` → `<a href>`; URL проверяется `isSafeUrl()` (разрешены `http:`, `https:`,
  `mailto:`, `tel:`), текст экранируется `escapeHtml()`. При небезопасном протоколе выводится
  только текст. С 01.12.2026 атрибуты `target="_blank" rel="noopener"` добавляются **только
  внешним** ссылкам: относительные и ведущие на `siteUrl` определяются `isInternalUrl()`
  и открываются в той же вкладке. До этого новая вкладка открывалась для всех ссылок подряд,
  включая внутренние переходы в тексте статей.

Вспомогательные функции `escapeAttr`, `escapeHtml`, `isSafeUrl`, `isInternalUrl` объявлены
локально в компоненте.

⚠️ Рендерятся только те узлы, которые поддерживает SDK. `nodeType` обязан совпадать со
значением константы из `BLOCKS`/`INLINES` — например, список это `unordered-list`, а не `ul`;
неизвестный узел молча выпадает из HTML.

**Остаточный риск XSS:** `v-html` по-прежнему используется, а экранирование применено только
в двух кастомных рендерерах. Остальные узлы полагаются на внутреннее экранирование SDK.
Библиотека-санитайзер (DOMPurify и т.п.) в проект не добавлена — пункт аудита 7.1 закрыт
частично. Контент приходит из доверенной CMS с ограниченным кругом редакторов, но при
компрометации аккаунта редактора защита не сработает.

Стили задаются через `:deep()` для `img`, `p`, `h1–h3`, `blockquote`, `ul/ol`, `li`.
Контейнер ограничен по ширине 1200 px и поднят над декоративными картинками (`z-index: 2`).

---

## `StyleGuide.vue`

Блок на главной странице: заголовок, вступление и сетка из 14 карточек стилей.
Существует прежде всего ради **внутренних ссылок** на страницы стилей — без них Google
плохо их обнаруживает.

Карточка = `<NuxtLink to="/bonsai/style/{slug}">` с заголовком, коротким описанием,
счётчиками «N available · M sold» и «View →».

Данные:

- Список стилей — `getAllStyles()` из `shared/data/styles.ts`.
- Счётчик — самостоятельный подсчёт по `useBonsais()`:
  `bonsai.style.trim().toLowerCase() === style.title.trim().toLowerCase()`.
- Короткое описание — **локальный объект `descriptions` внутри функции
  `getShortDescription(slug)`**. Это второй источник текстов про стили, которого нет в
  `styles.ts`. При добавлении 15-го стиля править нужно оба файла.
- Карточки сортируются по убыванию числа доступных деревьев, при равенстве — по числу проданных.

Сетка: 4 → 3 (≤1199) → 2 (≤767) → 1 (≤559) колонок.

⚠️ Компонент делает `await useBonsais()` внутри себя. На главной это единственный вызов,
но компонент становится «дорогим»: если вставлять его на другую страницу, он потянет
загрузку всего каталога (ключ `bonsais` спасёт от дубля, только если на странице уже есть
такой же вызов).

---

## `article/ArticleCard.vue`

Карточка статьи. Используется в `ArticleShowcase` и больше нигде.

**Props:** `article: NormalizedArticleSummary` (без `text` — список его не получает).

**Корневой элемент — `<NuxtLink :to="/articles/{slug}">`.** Вся карточка кликабельна.
🚫 Как и в `BonsaiCard`, **внутрь нельзя добавлять другие ссылки** — вложенные `<a>` ломают
HTML. «Read →» поэтому `<span>`, а не ссылка.

Состав: изображение (`w: 800, h: 600` без `fit`, `object-fit: contain` в боксе `4/3` — обложка
показывается целиком, без кропа по центру, `loading="lazy"`), дата `<time datetime="{ISO}">`,
заголовок `<h3>`, анонс и «Read →».

- Дата форматируется `formatLongDate()` из `#shared/utils/format-date` — `11 January 2026`.
  Форматирование руками, а не `Intl`: результат обязан совпадать на сервере и в браузере,
  иначе SSR-HTML расходится с гидратацией. Читаются UTC-компоненты, потому что Contentful
  отдаёт даты в UTC и таймзона посетителя не должна сдвигать день публикации.
- Анонс ограничен тремя строками (`line-clamp: 3`), чтобы карточки в ряду не разъезжались
  по высоте. Обрезка по границе слова делается ещё на сервере (`server/utils/article.ts`).
- Статьи без `image` рендерятся без картинки и без заглушки — как деревья без фото
  в `BonsaiCard`.
- Внешний вид намеренно повторяет `BonsaiCard` (те же радиусы, тень, hover-подъём), чтобы
  оба блока на главной выглядели одним набором.

Заголовок — `<h3>`, поэтому выше по странице нужен `<h1>`/`<h2>` (на `/articles` это
`<h1 class="main__header">`, на главной — `<h2>` витрины).

---

## `article/ArticleShowcase.vue`

Витрина статей: секция с необязательными заголовком и лидом плюс сетка `<ArticleCard>`.
Один компонент на три места использования — блок главной, список `/articles` и блок
«Other Articles» внизу статьи.

**Props**

| Prop | Тип | Назначение |
|---|---|---|
| `items` | `NormalizedArticleSummary[]` | какие статьи показывать; порядок задаёт вызывающий |
| `title` | `string?` | `<h2 class="articles-showcase__heading">`; без prop'а заголовка нет |
| `intro` | `string?` | лид-абзац под заголовком |

**Поведение**

- `items.length === 0` → секция **не рендерится вовсе** (`v-if` на `<section>`). Поэтому блок
  на главной не оставляет дыру, пока в Contentful нет ни одной статьи, а «Other Articles»
  исчезает, когда статья единственная.
- В отличие от `BonsaiShowcase` здесь нет второй «некликабельной» ветки: у статьи всегда есть
  своя страница, поэтому карточка всегда ссылка.
- Сетка и отступы скопированы с `BonsaiShowcase`: 3 колонки → 2 (≤1199) → 1 (≤559), `gap: 24px`,
  контейнер `max-width: 1200px` с `position: relative; z-index: 2` (иначе блок уезжает под
  декоративные `decor-icon.svg` из `layouts/default.vue`).
- На `/articles` отступ снизу переопределяется из страницы через
  `.articles :deep(.articles-showcase) { margin-bottom: 24px }` — пагинация должна идти сразу
  за карточками, а не через 60 px.

**Использование**

```html
<!-- главная -->
<ArticleShowcase title="Latest Articles" intro="…" :items="latestArticles" />
<!-- /articles: заголовок не нужен, свой <h1> уже есть -->
<ArticleShowcase :items="pagedArticles" />
<!-- /articles/:slug -->
<ArticleShowcase title="Other Articles" :items="otherArticles" />
```

Тексты заголовков и лидов — захардкоженная SEO-копия в страницах, а не контент из CMS
(тот же подход, что у витрин `BonsaiShowcase`).

---

## `product/BonsaiCatalog.vue`

Презентационная обёртка «фильтры + сетка карточек». Никакой логики фильтрации внутри —
всё приходит сверху из `useBonsaiFilters`.

**Props**

| Prop | Тип |
|---|---|
| `pending` | `boolean` |
| `filteredBonsais` | `NormalizedBonsai[]` |
| `availableTags` | `FilterItem[]` |
| `availableStyles` | `FilterItem[]` |
| `availabilityOptions` | `FilterItem[]` |
| `selectedTagId` | `string \| null` |
| `selectedStyleId` | `string \| null` |
| `selectedAvailability` | `string \| null` |
| `styleTitle` | `string?` |
| `hasStock` | `boolean` |

**Emits:** `update:selectedTagId`, `update:selectedStyleId`, `update:selectedAvailability`.

Используется через `v-model:selected-tag-id` и т.п.

Состояния рендера: `pending` → «Loading...»; есть результаты → сетка `<BonsaiCard>`;
пусто → сброс фильтров при наличии товара или ссылка на контакты при отсутствии.
Проданные деревья остаются в сетке.

Сетка: 5 → 4 (≤1679) → 3 (≤1299) → 2 (≤991) → 1 (≤767) колонок, `gap: 24px`.
На мобильном блок фильтров переключается с `flex` на `block`.

Компонент появился в результате рефакторинга (коммит `0e7f7dd component for catalog`) и
устранил ~100 строк дублирования между `/bonsai` и `/bonsai/style/:slug`.

---

## `product/BonsaiCard.vue`

Карточка дерева в сетке каталога.

**Props:** `bonsai: NormalizedBonsai`.

**Корневой элемент — `<NuxtLink :to="/bonsai/{slug}">`.** Вся карточка кликабельна.
🚫 **Внутрь нельзя добавлять другие ссылки** — вложенные `<a>` ломают HTML. Если нужна
вторая ссылка (например, на страницу стиля), карточку придётся перестраивать: убирать
ссылку с корня и вешать её на заголовок/изображение.

Состав: изображение (`w: 600, h: 450`, `loading="lazy"`, `object-fit: contain`), плашка
`SOLD` поверх изображения, заголовок `<h3>`, блок спецификаций (Style / Age / Height —
показываются только при наличии значения), цена.

Цена у проданного дерева зачёркивается и окрашивается в `--text-sold`.

Изображение рендерится только если `bonsai.images.length` — дерево без фото покажет
карточку без картинки, без заглушки.

Заголовок — `<h3>`, что предполагает наличие `<h1>`/`<h2>` выше по странице (на `/bonsai`
это `<h1 class="page-title">`).

---

## `product/BonsaiShowcase.vue`

Универсальная витрина: секция с заголовком, лидом и сеткой карточек. Добавлена для двух блоков
главной, но к ним не привязана.

**Props**

| Prop | Тип | Назначение |
|---|---|---|
| `items` | `NormalizedBonsai[] \| NormalizedBonsaiInProgress[]` | данные обоих источников; какая ветка рендерится, определяет `linked` |
| `title` | `string?` | `<h2 class="showcase__heading">`; без prop'а заголовка нет |
| `intro` | `string?` | лид-абзац под заголовком |
| `linked` | `boolean?` | полные карточки каталога со ссылкой (по умолчанию `false`) |

Юнион разбирается на два `computed` — `linkedItems` (`NormalizedBonsai[]`) и `staticItems`
(`NormalizedBonsaiInProgress[]`), один из них всегда пуст. Так в шаблоне нет приведений типов,
а `BonsaiCard` получает ровно тот тип, который объявлен в его props.

**Поведение**

- `items.length === 0` → секция **не рендерится вовсе** (`v-if` на `<section>`). Именно поэтому
  блок «Bonsai in Progress» не оставляет дыру, пока в Contentful нет ни одной записи.
- `linked` → `<BonsaiCard :bonsai="item">`: **обычная карточка каталога** — фото, название,
  Style / Age / Height, цена, плашка SOLD и ссылка на `/bonsai/{slug}`. Собственная разметка
  карточки из витрины убрана, чтобы новинки выглядели ровно как в каталоге и не разъезжались
  с ним при правках `BonsaiCard`.
  🚫 Слайдера в этом варианте нет намеренно: корень `BonsaiCard` уже `<NuxtLink>`,
  интерактивный элемент внутри ссылки ломает HTML и перехватывает клик.
- без `linked` → `<article class="showcase__card">`, **не кликабельный**, со Swiper по всем
  фото записи. Конфигурация та же, что в `gallery.vue`: `:modules="[Pagination, Navigation]"`,
  `:navigation="true"`, `:pagination="{ clickable: true }"`, стрелки и буллеты покрашены
  в `--accent-color` через `:deep()`. Hover-подъёма у карточки нет — она не ссылка.
- Изображения: в анонсе `contentfulImageUrl(url, { w: 900, h: 1200 })` — как в галерее
  (`w: 900`), плюс ограничение по высоте под вертикальные кадры; в linked-ветке размер
  задаёт сам `BonsaiCard` (`w: 600, h: 450`). `object-fit: contain`, `alt` = `title`,
  `loading="lazy"` везде (блоки ниже сгиба; LCP главной — картинка в `Header.vue`).
- Бокс под фото анонса — `aspect-ratio: 3 / 4`: анонсы снимают на телефон вертикально
  (в живой записи кадр 961×1280), а в прежнем боксе 4/3 такое фото с `object-fit: contain`
  занимало меньше половины ширины карточки.

**Сетка:** 3 колонки → 2 (≤1199px) → 1 (≤559px), `gap: 24px` — брейкпоинты те же, что у
`StyleGuide`. Контейнеру заданы `position: relative; z-index: 2`, иначе блок уезжает под
декоративные `decor-icon.svg` из `layouts/default.vue`.

**Заголовки:** `<h2>` у секции и `<h3>` у карточек, поэтому блок предполагает `<h1>` выше.
На главной `<h1>` приносит rich-text из Contentful (открытый пункт аудита 3.11).

**Использование на главной** (`app/pages/index.vue`):

```html
<BonsaiShowcase title="Latest Additions" intro="…" :items="latestBonsais" linked />
<StyleGuide />
<BonsaiShowcase title="Bonsai in Progress" intro="…" :items="inProgressBonsais" />
```

`latestBonsais` — 6 последних по `createdAt` деревьев **без флага `sold`** (сортировка
в `computed` на странице), `inProgressBonsais` — 3 последних записи `bonsaiInProgress`.
Тексты заголовков и лидов захардкожены в `index.vue` — это SEO-копия, а не контент из CMS.

**Использование в карточке дерева** (`app/pages/bonsai/[slug].vue`):

```html
<BonsaiShowcase linked :items="similar" title="Similar Bonsai" intro="…" />
```

`similar` — до трёх доступных деревьев из `useSimilarBonsais(bonsai)`
([`architecture.md`](architecture.md#3-appcomposables--клиентский-доступ-к-api)).
Подборка пуста → секция не рендерится, поэтому блок не оставляет дыру на страницах,
где похожих деревьев нет.

---

## `product/BonsaiContacts.vue`

Блок «связаться» — стоит **под** карточкой `.bonsai-detail` на `/bonsai/:slug` и **под** списком
услуг на `/services`. Сам ничего не загружает: контакты ему передаёт страница.

**Props**

| Prop | Тип | Назначение |
|---|---|---|
| `contacts` | `NormalizedContact[]` | записи типа `contacts` из CMS (`useContacts()`) |
| `title` | `string` | название дерева — попадает в тему письма и в текст сообщения |
| `url` | `string` | абсолютный canonical страницы |
| `sold` | `boolean?` | продано ли дерево — меняет заголовок, текст и сообщение |
| `heading` | `string?` | замена заголовка `<h2>` (по умолчанию — про дерево) |
| `intro` | `string?` | замена абзаца под заголовком |
| `message` | `string?` | замена предзаполненного сообщения в WhatsApp и email |
| `subject` | `string?` | замена темы письма |

Четыре последних prop'а — точки расширения для страниц, где блок стоит не в карточке дерева.
Дефолтные тексты («Interested in this bonsai?», «Is it still available?» и т.д.) там не подходят,
поэтому страница услуг передаёт свои строки. Ссылки с сообщением формирует общий
`shared/utils/enquiry.ts`. На странице дерева цена, статус и основное действие идут
перед описанием. Приоритет у WhatsApp, далее email, телефон и соцсети. При отсутствии
каналов пустые кнопки скрываются. Якорь «All contacts» ведёт к полному блоку ниже.

**Поведение**

- Каждый контакт становится кнопкой-ссылкой: `contactChannel()` из
  `#shared/utils/contact-link` даёт канал (иконка, подпись, порядок), `contactHref()` — href.
  Записи, из которых ссылку построить нельзя (канал `text`), пропускаются; если кнопок не
  осталось, не рендерится и вся секция (`v-if="actions.length"`).
- Порядок каналов задан кодом, а не порядком записей в CMS: `phone → whatsapp → email →
  instagram → facebook → link → text`. `sort` стабилен, поэтому каналы одного приоритета
  сохраняют порядок CMS.
- WhatsApp и email получают **предзаполненное сообщение** (`?text=` у `wa.me`,
  `?subject=` + `?body=` у `mailto:`) с названием дерева и ссылкой на страницу — первый шаг
  за посетителя уже сделан.
- Ссылки настоящие: `tel:`, `mailto:` и внешние `https://` с `target="_blank" rel="noopener"`.
  Весь блок есть в SSR-HTML и не зависит от JavaScript.
- Подпись под кнопкой: телефон — `+353873395697` (`contactPhone()`), instagram и facebook —
  `@handle` (`contactHandle()`), остальное — значение из CMS как есть.
- `sold` меняет смысл блока: заголовок «This bonsai is sold», текст и сообщение предлагают
  подобрать похожее дерево. Продажа не должна обрывать диалог.
- Семантика: `<section aria-labelledby>` → `<h2>` → `<ul><li><a>`; иконка `aria-hidden`,
  `aria-label` у ссылок нет — доступное имя и так собирается из видимого текста
  («Call us +353873395697»).
- Сетка 4 → 2 → 1 колонка (брейкпоинты 1199 / 559 px, как у `ArticleShowcase`): четыре
  канала делятся на два без «сирот» в последнем ряду.

**Где используется:** `app/pages/bonsai/[slug].vue` (дефолтные тексты, `sold` из данных дерева)
и `app/pages/services.vue` (со своими `heading` / `intro` / `message` / `subject`).

---

## `product/SelectFilter.vue`

Кастомный выпадающий список для фильтров.

**Props**

| Prop | Тип | Назначение |
|---|---|---|
| `items` | `FilterItem[]` | опции `{ id, label, count }` |
| `modelValue` | `string \| null` | выбранный id; `null` = «все» |
| `allLabel` | `string?` | текст первой опции и текст триггера при пустом выборе (default `'All'`) |
| `label` | `string?` | подпись над триггером |

**Emits:** `update:modelValue` (`string | null`).

**Поведение**

- Триггер — `<button>` с `:aria-expanded`. При непустом выборе подсвечивается акцентным цветом.
- Первым пунктом всегда идёт «All» (`select(null)`).
- Опции с `count === 0` получают `disabled` + класс `--disabled`, **кроме** уже выбранной —
  иначе текущий фильтр нельзя было бы увидеть.
- Справа у каждой опции — бейдж с количеством.
- Закрытие: клик по опции, клик вне компонента (`document.addEventListener('click', ...)`,
  снимается в `onBeforeUnmount`).
- Выпадающий список ограничен по высоте 300 px со скроллом, анимируется `Transition name="dropdown"`.

**Чего нет:** `role="listbox"` / `role="option"`, `aria-activedescendant`, навигации стрелками,
Home/End (открытый пункт аудита 5.2). Клавиатурой список недоступен, кроме Tab + Enter
по кнопкам.

---

## `svg/ContactIcon.vue`

Линейная иконка канала связи: viewBox `0 0 24 24`, `fill="none"`, `stroke="currentColor"`,
`stroke-width="1.8"`, скруглённые концы.

**Props**

| Prop | Тип | Назначение |
|---|---|---|
| `channel` | `ContactChannel` | какой канал рисовать: `phone`, `email`, `whatsapp`, `instagram`, `facebook`; для `link` и `text` — звенья цепи |
| `size` | `number?` | сторона квадрата в пикселях, default `24` |

Цвет наследуется от `currentColor`, поэтому иконка красится вместе со ссылкой при наведении
(в отличие от `NavigationIcon`, где `fill` зашит жёстко). В DOM уходит с
`aria-hidden="true" focusable="false"` — подпись канала есть текстом.

Где используется: `BonsaiContacts` (28 px).

---

## `svg/NavigationIcon.vue`

Декоративная SVG-иконка бонсай (264.32 × 264.32 viewBox, ~19 path'ов).

**Props:** `size: string | number = 48` → применяется к `width` и `height` в пикселях.

⚠️ Цвет **жёстко зашит**: и атрибут `fill="#BC002D"`, и `style="fill:#BC002D;"` на каждом
`<path>`. Смена токена `--accent-color` на иконку не повлияет. Прозрачность регулируется
снаружи через CSS (например, `.main__header svg { opacity: .2 }`).

Где используется: `Navigation` (48 px ×2), заголовки страниц `main__header` (48 px),
`contacts.vue` (40 px), `error.vue` (48 px), `Loading` (80 px).

Раньше иконка дважды вставлялась инлайном в layout как фоновое украшение (800 px); сейчас
для этого используется растровый `public/decor-icon.svg` через обычный `<img>` с
`loading="lazy"` и `aria-hidden="true"`.

## Мобильная панель карточки

На экранах до 767 px после прокрутки предложения за верхнюю границу экрана
появляется нижняя панель с ценой или статусом Sold и той же ссылкой для связи.
IntersectionObserver отключается при уходе со страницы. Панель скрывается при
просмотре фото и не появляется при отсутствии доступных контактов.
Пока панель видна, общий контейнер `.content` оставляет после футера 90 px
плюс нижнюю безопасную зону устройства.
