# Архитектура

## Общая схема

Проект — классический Nuxt 4 с SSR и собственным серверным слоем (Nitro), который выступает
единственным потребителем Contentful API. Клиент (браузер) **никогда** не обращается к
Contentful напрямую и не получает токены.

```
┌─────────────────────────────────────────────────────────────────────┐
│ БРАУЗЕР                                                             │
│  app/pages/*.vue ──▶ app/components/*.vue                           │
│        │                                                            │
│        └── useFetch (payload из SSR, повторного запроса нет)         │
└──────────────────────────────┬──────────────────────────────────────┘
                               │ HTTP /api/*  (только при клиентской навигации)
┌──────────────────────────────▼──────────────────────────────────────┐
│ СЕРВЕР (Nitro)                                                      │
│  server/api/*.get.ts      ── тонкие обработчики, без логики          │
│        │                                                            │
│  server/utils/*.ts        ── fetch + нормализация + кэш              │
│        │                     defineCachedFunction (5–15 минут)       │
└────────┼────────────────────────────────────────────────────────────┘
         │ Delivery API (cdn.contentful.com)
┌────────▼────────────────────────────────────────────────────────────┐
│ CONTENTFUL: bonsais · mainPage · gallery · services · contacts       │
└─────────────────────────────────────────────────────────────────────┘
```

## Слои и их ответственность

### 1. `server/utils/` — доступ к данным

Каждый файл отвечает за один content type и делает три вещи:

1. **Запрос** к Contentful через клиент из `contentful.ts`.
2. **Нормализация** — превращение «сырого» ответа CMS в плоскую типизированную структуру,
   удобную для клиента. Сюда же входит резолв linked-ассетов из `includes.Asset`
   (`normalizeImage`) и достраивание протокола (`https:` + `//images.ctfassets.net/...`).
3. **Кэширование** — сырая функция оборачивается в `defineCachedFunction`.

| Файл | Content type | Кэш (`maxAge`) | Что возвращает |
|---|---|---|---|
| `bonsai.ts` | `bonsais` | 300 с (5 мин) | `NormalizedBonsai[]` + `fetchBonsaiBySlug(slug)` → `NormalizedBonsaiDetail` (с разобранным markdown описания) |
| `bonsai-in-progress.ts` | `bonsaiInProgress` | 300 с (5 мин) | `NormalizedBonsaiInProgress[]` — 3 последних записи |
| `article.ts` | `articles` | 300 с (5 мин) | `NormalizedArticle[]` + `fetchArticleBySlug(slug)` + `fetchArticleSummaries()` (без `text`, от новой к старой) |
| `page.ts` | `mainPage` | 900 с (15 мин) | `{ id, text } \| null` |
| `gallery.ts` | `gallery` | 900 с | `{ id, images[], description? }[]` |
| `services.ts` | `services` | 900 с | `{ id, title, description, price?, imageUrl? }[]` + `fetchServicesWithHtml()` → `NormalizedServiceDetail[]` (с разобранным markdown описания) |
| `contacts.ts` | `contacts` | 900 с | `{ id, type, content }[]` |
| `contentful.ts` | — | — | `useContentful()`, `useContentfulPreview()`, `normalizeImage()` |
| `markdown.ts` | — | — | `renderMarkdown()`, `markdownToPlainText()` — markdown-it, только сервер (описания деревьев и услуг) |

`useContentful()` — ленивый синглтон: клиент создаётся один раз на процесс и переиспользуется.
`useContentfulPreview()` создаёт новый клиент каждый вызов и **нигде не используется**
(см. [`audit-status.md`](audit-status.md)).

> **Важно про кэш.** `defineCachedFunction` кэширует результат в памяти/хранилище Nitro.
> Поэтому после правки контента в Contentful сайт обновится не сразу, а в пределах 5–15 минут.
> Это осознанное решение: оно же закрывает проблему `fetchBonsaiBySlug`, которая физически
> вынуждена загружать весь список (слаги в CMS не хранятся).

### 2. `server/api/` — HTTP-контракт

Обработчики намеренно тривиальны: вызвать функцию из `utils`, отдать результат. Никакой
бизнес-логики здесь быть не должно.

| Эндпоинт | Файл | Ответ | Ошибки |
|---|---|---|---|
| `GET /api/bonsais` | `bonsais.get.ts` | `{ items: NormalizedBonsai[] }` | — |
| `GET /api/bonsais/:slug` | `bonsais/[slug].get.ts` | `{ success: true, item }` | `400` без slug, `404` если не найдено |
| `GET /api/bonsai-in-progress` | `bonsai-in-progress.get.ts` | `{ items: NormalizedBonsaiInProgress[] }` | — (сбой → пустой список) |
| `GET /api/articles` | `articles.get.ts` | `{ items: NormalizedArticleSummary[] }` | — (сбой → пустой список) |
| `GET /api/articles/:slug` | `articles/[slug].get.ts` | `{ success: true, item: NormalizedArticle }` | `400` без slug, `404` если не найдено |
| `GET /api/articles/by-style/:slug` | `articles/by-style/[slug].get.ts` | `{ items: NormalizedArticleSummary[] }`, не больше 6 | `400` без slug (неизвестный стиль → пустой список) |
| `GET /api/main-page` | `main-page.get.ts` | `{ page: {id,text} \| null }` | — |
| `GET /api/gallery` | `gallery.get.ts` | `{ items }` | — |
| `GET /api/services` | `services.get.ts` | `{ items: NormalizedServiceDetail[] }` (описания — готовый HTML) | — |
| `GET /api/contacts` | `contacts.get.ts` | `{ items }` | — |
| `GET /api/__sitemap__/urls` | `__sitemap__/urls.ts` | sitemap-URL'ы (не JSON) | — |

Форма ответов **не унифицирована**: списковые отдают просто `{ items }`, а детальный —
`{ success: true, item }`. Исторически списковые ещё и возвращали `{ success: false, error }`
при сбое Contentful, но это убрали; сейчас ошибка Contentful на списках превратится в
исключение Nitro (500), а не в «пустой список». Исключения — `/api/bonsai-in-progress`
и `/api/articles`: там любой сбой Contentful сознательно превращается в пустой список, чтобы
ни анонс, ни раздел статей не могли уронить главную. Приём появился, когда типа
`bonsaiInProgress` в CMS ещё не существовало и Contentful отвечал `400` на неизвестный
`content_type`; тип создан 22.11.2026, но поведение сохранено и повторено для `articles`.

`/api/articles` отдаёт **не тот же объект**, что `/api/articles/:slug`: список собирается из
`fetchArticleSummaries()` и не содержит `text`, иначе rich text всех статей уезжал бы в
payload главной, где показываются три карточки.

Так же расходятся `/api/bonsais` и `/api/bonsais/:slug`: список отдаёт `NormalizedBonsai`, где
`description` — исходный markdown из CMS, а детальный эндпоинт — `NormalizedBonsaiDetail`
с `descriptionHtml` (готовый HTML для вывода) и `descriptionText` (плоская строка для meta
и JSON-LD). Разбирает markdown `server/utils/markdown.ts` на сервере, поэтому markdown-it не
попадает в клиентский бандл, а общий payload каталога не растёт — карточкам описание не нужно.
Делается это в `fetchBonsaiBySlug()`, то есть **вне** `defineCachedFunction`: в кэше лежит
только сырой список, и смена правил разбора не требует его инвалидации.

Те же правила у `/api/services`: `fetchServices()` кэширует сырой список с markdown-описанием,
а `fetchServicesWithHtml()` разбирает его вне кэша и отдаёт `descriptionHtml` вместо
`description`. В отличие от дерева, сырой текст наружу не уходит вовсе — потребитель один
(`/services`), и плоский `descriptionText` ему не нужен (`meta description` страницы написан
в коде).

`/api/articles/by-style/:slug` — третий вариант ответа: те же `NormalizedArticleSummary`, но
только подборка для одной страницы стиля (`fetchArticlesByStyle()`, не больше 6, свежие сверху).
Статический сегмент `by-style` radix-роутер ранжирует выше динамического, поэтому с
`/api/articles/:slug` маршрут не конфликтует. Отдельный эндпоинт вместо поля `styles` в общем
списке выбран затем, чтобы payload главной и `/articles` не тащил данные, нужные только
страницам стилей.

### 3. `app/composables/` — клиентский доступ к API

Тонкие обёртки над `useFetch`. Главная деталь — **явный `key`**:

| Композабл | Эндпоинт | `key` |
|---|---|---|
| `useBonsais()` | `/api/bonsais` | `bonsais` |
| `useBonsai(slug)` | `/api/bonsais/:slug` | `bonsai-${slug}`, `watch: false` |
| `useBonsaiInProgress()` | `/api/bonsai-in-progress` | `bonsai-in-progress` |
| `useArticles()` | `/api/articles` | `articles` |
| `useArticle(slug)` | `/api/articles/:slug` | `article-${slug}`, `watch: false` |
| `useArticlesByStyle(slug)` | `/api/articles/by-style/:slug` | `articles-by-style-${slug}` — и `key`, и url геттерами |
| `useMainPage()` | `/api/main-page` | `main-page` |
| `useGallery()` | `/api/gallery` | `gallery` |
| `useServices()` | `/api/services` | `services` |
| `useContacts()` | `/api/contacts` | `contacts` |

Явный ключ означает, что **на клиенте** два компонента, вызвавшие `useBonsais()`, берут данные
из одного payload и не делают повторный запрос — так страница `/bonsai` и `<StyleGuide>`
на главной не дублируют загрузку каталога. В рамках одного SSR-прохода дедупликации по ключу
**нет** (дефолтный `getCachedData` смотрит в `nuxtApp.static.data`, а не в `payload.data`),
поэтому на главной обработчик `/api/bonsais` отрабатывает дважды: один вызов делает сама
страница (блок «Latest Additions»), второй — `<StyleGuide>` (счётчики стилей). Это дёшево:
запрос локальный, а данные приходят из `defineCachedFunction`.

`useArticlesByStyle(slug)` — единственный композабл с **реактивным** ключом: и url, и `key`
переданы геттерами. Причина в том, что страница стиля не пересоздаётся при переходе стиль→стиль
(тот же route record, `route.params.slug` читается через `computed`), а строковый `key` `useFetch`
вычисляет один раз в `setup`. Nuxt 4 геттер поддерживает: `useAsyncData` ставит вотчер на ключ
и перезапускает запрос при его смене. Со статическим ключом подборка статей осталась бы от
прошлого стиля.

Отдельно стоят два композабла, не связанных с API:

- **`useBonsaiFilters(allBonsais, { fixedStyle? })`** — вся логика фасетных фильтров каталога.
  Возвращает три `ref`-выбора (`selectedTagId`, `selectedStyleId`, `selectedAvailability`),
  три списка опций с количествами и `filteredBonsais`. Подробно — в
  [`routes-and-pages.md`](routes-and-pages.md#фильтры-каталога).
- **`useSimilarBonsais(current, limit = 3)`** — подборка «похожих» деревьев для карточки
  дерева. Собственного запроса нет: данные берутся из общего payload каталога
  (`useBonsais()`, ключ `bonsais`), похожесть считается `computed`'ом. Подробно — в
  [`routes-and-pages.md`](routes-and-pages.md#bonsaislug--карточка-дерева).
- **`useJsonld(getter)`** и **`useOrganizationJsonld(contacts?)`** — вставка структурированных
  данных Schema.org в `<head>`. Подробно — в [`seo.md`](seo.md).

Композаблы **автоимпортируются** Nuxt: в страницах нет строк `import { useBonsais } from ...`.

### 4. `shared/` — общий код клиента и сервера

Импортируется через алиас `#shared/...` (настраивается Nuxt автоматически для каталога
`shared/` при `compatibilityVersion: 4`).

| Файл | Назначение | Кто использует |
|---|---|---|
| `data/styles.ts` | 14 стилей бонсай + SEO-тексты + `allStylesData` + хелперы | сервер (sitemap), страницы, `StyleGuide`, `Breadcrumb` |
| `types/contentful.ts` | `NormalizedImage`, `NormalizedBonsai`, `NormalizedBonsaiDetail`, `NormalizedContact`, `NormalizedBonsaiInProgress`, `NormalizedArticleSummary`, `NormalizedArticle` | сервер и клиент |
| `types/filter.ts` | `FilterItem { id, label, count }` | `useBonsaiFilters`, `SelectFilter`, `BonsaiCatalog` |
| `utils/slugify.ts` | `slugify()`, `makeUniqueSlug()` | только сервер (`bonsai.ts`, `article.ts`) |
| `utils/contentful-image.ts` | `contentfulImageUrl()` — параметры Contentful Images API | только клиент (компоненты, страницы) |
| `utils/contact-link.ts` | `contactChannel()`, `contactHref()`, `contactPhone()`, `contactHandle()` — ссылки из «тип + значение» | только клиент (`contacts.vue`, `BonsaiContacts`) |
| `utils/format-date.ts` | `formatLongDate()` — `11 January 2026` из ISO-даты | только клиент (`ArticleCard`, `articles/[slug]`) |

Хелперы `styles.ts`:

```ts
getStyleBySlug(slug)      // → StyleData | undefined   (регистронезависимо)
getStyleSlugByTitle(title)// → slug | undefined        (точное совпадение title без учёта регистра)
getAllStyles()            // → StyleData[]             (14 элементов)
```

## Жизненный цикл запроса

### Первый заход (SSR)

1. Запрос `/bonsai` приходит в Nitro → Nuxt рендерит `app/pages/bonsai/index.vue`.
2. Внутри `await useBonsais()` выполняет **внутренний** вызов `/api/bonsais`
   (без реального HTTP — Nitro вызывает обработчик напрямую).
3. Обработчик зовёт `fetchBonsais()`. Если кэш пуст — запрос в Contentful (`limit: 1000`),
   нормализация, генерация слагов; результат кладётся в кэш на 5 минут.
4. Данные сериализуются в SSR-payload и встраиваются в HTML.
5. На клиенте `useFetch` с тем же `key` берёт данные из payload — **повторного запроса нет**.
6. Ошибка загрузки (`error.value`) → страница бросает `createError({ statusCode: 500 })`
   → рендерится `app/error.vue`.

### Клиентская навигация

1. `router.beforeEach` → `loaderStore.setLoader(true)` → **искусственная пауза 200 мс**.
2. Страница вызывает `useFetch`; если payload с таким `key` уже есть — берётся из кэша Nuxt,
   иначе идёт настоящий HTTP-запрос к `/api/*`.
3. Новая страница рендерится **под оверлеем**: `<Suspense>` внутри `<NuxtPage>` не снимает старую
   страницу, пока `async setup` новой не завершится.
4. `page:loading:end` — Nuxt вызывает его из `onResolve` того же Suspense, то есть уже **после**
   рендера новой страницы, — ещё **200 мс** → `setLoader(false)`. По `vue:error` / `app:error`
   оверлей снимается без ожидания рендера: страница, бросившая `createError`, до `onResolve` не
   доходит, а висеть поверх `error.vue` он не должен. На первом экране (гидратация) скрывает
   `router.afterEach` под флагом `nuxtApp.isHydrating` — SSR-HTML к этому моменту уже в DOM.
5. `<Loading>` показывается поверх всего (`position: fixed`, `z-index: 999`) с `Transition name="fade"`.

Скрывать лоадер по `router.afterEach` на обычных переходах **нельзя** (так было до 16.12.2026):
afterEach срабатывает в момент подтверждения маршрута, когда данные новой страницы ещё грузятся,
и оверлей обнажал старую страницу. На этом же паре хуков (`page:loading:start` / `page:loading:end`)
работает штатный `useLoadingIndicator`.

Итого каждая клиентская навигация занимает минимум ~400 мс даже при мгновенных данных.
Это осознанное поведение (см. [`audit-status.md`](audit-status.md), пункт 2.7).

## Обёртка приложения

```
app/app.vue                <NuxtLayout><NuxtPage/></NuxtLayout> + глобальный import main.css
└── app/layouts/default.vue
    ├── .skip-link         «Skip to content» → #main-content
    ├── <Header>           статичный <picture> (mobile/tablet/desktop webp) + название шрифтом misaki
    ├── <Navigation>       6 ссылок + декоративные иконки; на ≤767 px — бургер и выезжающая панель
    └── #main-content.content
        ├── <Breadcrumb>   строится из route.path + генерирует BreadcrumbList JSON-LD
        ├── decor-icon.svg ×2 (opacity .05, position absolute)
        ├── <slot/>        ← сама страница
        └── <Footer>       «Copyright © {год} My Bonsai»
    └── <Loading v-if="isLoading">   вне .container, fixed overlay
```

⚠️ **Порядок в этом шаблоне значим.** `<Breadcrumb />` рендерится **до** `<slot />`, поэтому
его `computed` отрабатывает раньше setup'а страницы. Данные, нужные крошкам (название
дерева), страница обязана класть в `route.meta` из **middleware** — присваивание в `setup`
для SSR опаздывает, и в HTML уходит сырой slug. Перестановка `<Breadcrumb />` после
`<slot />` сломала бы вёрстку, поэтому чинить нужно именно через middleware.

`app/error.vue` — отдельный корневой компонент, layout **не** использует (нет хедера/навигации).

## Плагины и сторы

| Файл | Что делает |
|---|---|
| `app/plugins/loader.client.ts` | Лоадер (только клиент): `router.beforeEach` показывает, `page:loading:end` / `vue:error` / `app:error` скрывают |
| `app/stores/loader.ts` | Pinia-стор: внутреннее `loaderState` (стартует с `true`) + наружу `isLoading` и `setLoader()` |

Ручной плагин `app/plugins/vercel.client.ts` **удалён 22.11.2026**: он дублировал SDK,
который и так подключают модули `@vercel/analytics` и `@vercel/speed-insights`
из `nuxt.config.ts`. Возвращать его не нужно — подробности и команда проверки в
[`operations.md`](operations.md), раздел «Vercel Analytics».

Pinia подключена модулем `@pinia/nuxt`; стор один, состояние не персистится.

## Что где автоимпортируется

- `app/components/**` — компоненты, **`pathPrefix: false`**: `product/BonsaiCard.vue` → `<BonsaiCard>`.
  Следствие: имена файлов должны быть уникальны во всех подкаталогах.
- `app/composables/**` — функции `use*`.
- `app/stores/**` — **не** автоимпортируются: в `layouts/default.vue` есть явный
  `import { useLoaderStore } from '~/stores/loader'`.
- `server/utils/**` — автоимпорты Nitro (поэтому `defineCachedFunction` и `useRuntimeConfig`
  в серверных файлах используются без импорта), но сами утилиты импортируются явно
  относительными путями.
- `shared/**` — **не** автоимпортируется как значения: нужен явный `import ... from '#shared/...'`.
