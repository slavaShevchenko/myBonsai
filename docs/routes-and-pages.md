# Маршруты и страницы

Все маршруты — файловые (`app/pages/`). Отдельного `router` конфига нет.

## Сводная таблица

| URL | Файл | Источник данных | `<title>` (итог) | Статус при ошибке |
|---|---|---|---|---|
| `/` | `pages/index.vue` | `useMainPage()` + `useBonsais()` (страница и `<StyleGuide>`) + `useBonsaiInProgress()` + `useArticles()` | `Buy Bonsai Trees in Ireland & Europe \| My Bonsai` | 500 |
| `/bonsai` | `pages/bonsai/index.vue` | `useBonsais()` | `Bonsai Trees for Sale \| All Traditional Japanese Styles \| My Bonsai` | 500 |
| `/bonsai/style/:slug` | `pages/bonsai/style/[slug].vue` | `shared/data/styles.ts` + `useBonsais()` + `useArticlesByStyle(slug)` | `{metaTitle без суффикса} \| My Bonsai` | 404 (неизвестный стиль), 500 (сбой API) |
| `/bonsai/:slug` | `pages/bonsai/[slug].vue` | `useBonsai(slug)` + `useContacts()` (блок «связаться») + `useBonsais()` через `useSimilarBonsais()` (блок «похожие») | `{название} Bonsai — {возраст} Years, {высота} cm, {стиль} Style \| My Bonsai` | 404 |
| `/articles` | `pages/articles/index.vue` | `useArticles()` | `Bonsai Articles, Care Guides & Growing Tips \| My Bonsai` | 500 (API), 404 (`?page=` вне диапазона) |
| `/articles/:slug` | `pages/articles/[slug].vue` | `useArticle(slug)` + `useArticles()` (блок «Other Articles») | `{заголовок статьи} \| My Bonsai` | 404 |
| `/services` | `pages/services.vue` | `useServices()` | `Bonsai Care & Maintenance Services \| My Bonsai` | 500 |
| `/gallery` | `pages/gallery.vue` | `useGallery()` | `Bonsai Gallery \| My Bonsai` | 500 |
| `/contacts` | `pages/contacts.vue` | `useContacts()` | `Contact Bonsai Shop in Ireland \| My Bonsai` | 500 |
| `/main-sitemap.xml` | модуль `@nuxtjs/sitemap` | `server/api/__sitemap__/urls.ts` | — | — |
| `/robots.txt` | модуль `@nuxtjs/robots` | `public/_robots.txt` + sitemap | — | — |
| `/llms.txt` | статика из `public/` | — | — | — |
| любой другой | — | — | `Page not found \| My Bonsai` | **404** |

`<title>` формируется через `titleTemplate: '%s | My Bonsai'` из `nuxt.config.ts`, поэтому
страницы задают title **без** суффикса.

Catch-all страницы (`[...slug].vue`) в проекте нет — Nuxt сам отдаёт 404-статус и рендерит
`app/error.vue`. Это поведение добавлено намеренно (коммит `322d723 fix: return 404 status
for unknown routes`).

## Коллизия маршрутов `/bonsai/:slug` и `/bonsai/style/:slug`

Vue-router ранжирует статический сегмент выше динамического, поэтому `/bonsai/style/moyogi`
попадает именно на страницу стиля. Побочные эффекты:

- `/bonsai/style` (без третьего сегмента) матчится как `/bonsai/:slug` со `slug = 'style'` →
  запрос к API → **404**.
- Дерево, чей вычисленный slug равен `style`, стало бы недостижимым. На практике невозможно
  без названия дерева ровно «Style».

## `/` — главная

```
<BonsaiShowcase linked />              ← «Latest Additions»: 6 последних доступных, полные BonsaiCard
<StyleGuide />                         ← статический блок, 14 карточек стилей со счётчиками
<BonsaiShowcase />                     ← «Bonsai in Progress»: 3 последних анонса, не кликабельные,
                                          слайдер со стрелками как в галерее
<ArticleShowcase />                    ← «Latest Articles»: 3 последние статьи, обычные ArticleCard
<div v-if="pending">Loading...</div>
<RichText v-else-if="page?.text" />    ← контент из Contentful (mainPage.text)
<div v-else>Content not found</div>
```

Особенности:

- Порядок блоков зафиксирован: витрина новинок — **первый** блок контентной части (крошки на
  `/` не рендерятся), анонс «в работе» — между блоком стилей и CMS-текстом, статьи — после
  анонса и до CMS-текста.
- Все три верхних блока рендерятся **до** CMS-контента и не зависят от его наличия.
- «Latest Additions»: `useBonsais()` → `filter(!sold)` → сортировка по `createdAt` по убыванию
  → `slice(0, 6)`. Фильтр и сортировка живут в `computed` на странице, не в компоненте.
  Карточки — обычные `<BonsaiCard>` (фото, название, Style / Age / Height, цена, SOLD),
  витрина свою разметку карточки не дублирует.
  ⚠️ `sold` отсекается намеренно: на 22.11.2026 все семь самых свежих записей проданы, поэтому
  без фильтра витрина состояла бы только из карточек с плашкой `SOLD`.
- `useBonsais()` на главной вызывается **дважды** — страницей и `<StyleGuide>`. Ключ один
  (`bonsais`), но в рамках одного SSR-прохода `useFetch` по ключу не дедуплицируется, поэтому
  обработчик `/api/bonsais` отрабатывает два раза (это дёшево: вызов локальный, данные из
  `defineCachedFunction`). На клиенте после гидратации запрос один.
- «Bonsai in Progress» не может уронить страницу: фетчер ловит **любую** ошибку Contentful
  и возвращает `[]`, `/api/bonsai-in-progress` всегда отдаёт `200`, а при пустом `items` секция
  не рендерится вовсе (`v-if` в `BonsaiShowcase`). Ошибка этого композабла намеренно **не**
  приводит к `createError`. Тип `bonsaiInProgress` создан в CMS вручную 22.11.2026,
  на 23.11.2026 опубликована одна запись.
- Заголовки и лиды обоих блоков — захардкоженная SEO-копия в `index.vue`, а не контент из CMS.
- `useOrganizationJsonld()` вызывается **без** контактов — Organization JSON-LD на главной
  содержит только `name`, `url`, `logo`, пустой `sameAs` и не содержит `contactPoint`.
- H1 на странице отсутствует в коде: его должен принести rich-text из Contentful. Если
  редактор не поставил заголовок первого уровня — на главной нет H1 (открытый пункт аудита 3.11).
  Два новых `<h2>` это не компенсируют: иерархия по-прежнему начинается со второго уровня.

## `/bonsai` — каталог

```
<h1 class="page-title">Bonsai Collection</h1>
<p class="catalog-description">{{ allStylesData.description }}</p>
<BonsaiCatalog ... />
```

- Описание под H1 берётся из `allStylesData.description` (`shared/data/styles.ts`) — это
  единственный SEO-текст на странице кроме мета-тегов.
- Дополнительно вставляется `ItemList` JSON-LD: первые **50** элементов из
  `filteredBonsais` (то есть из *отфильтрованного* списка — при применённых фильтрах
  в разметке останется только отфильтрованное подмножество; `numberOfItems` тоже считается от него).
- Ошибка загрузки каталога → `createError({ statusCode: 500 })`.

### Фильтры каталога

Вся логика — в `app/composables/useBonsaiFilters.ts`. Страница передаёт туда
`allBonsais` и получает обратно состояние и производные списки.

Три фильтра:

| Фильтр | `allLabel` | Откуда берутся опции | Поле дерева |
|---|---|---|---|
| Type | `All Types` | уникальные `tags` всех деревьев | `tags: string[]` (Contentful tags) |
| Style | `All Styles` | стили из данных **или** все 14 (на странице стиля) | `style` (строка) |
| Availability | `All Bonsai` | фиксированные `available` / `sold` | `sold` (boolean) |

**Фасетные счётчики.** Количество у каждой опции считается так, чтобы фильтр игнорировал
собственное текущее значение, но учитывал остальные два:

- `availableTags` — подмножество по `fixedStyle` + `selectedStyleId` + `selectedAvailability`;
  список тегов при этом инициализируется **всеми** тегами всех деревьев, чтобы уже выбранный
  тег не исчез из списка.
- `availableStyles` — подмножество по `selectedTagId` + `selectedAvailability`
  (`fixedStyle` намеренно **не** применяется, иначе на странице стиля все остальные стили
  получили бы нули).
- `availabilityOptions` — `baseSubset` = `fixedStyle` + `selectedStyleId` + `selectedTagId`.

Сортировка опций — по убыванию количества.

**На странице стиля** (`fixedStyle` задан) в фильтре Style показываются все 14 стилей,
включая пустые; пустые получают `disabled` (кроме текущего выбранного). В обычном каталоге
показываются только стили, реально встречающиеся в данных.

Тип и наличие хранятся в URL, например `/bonsai?tag=evergreen&availability=available`.
Изменение фильтра заменяет текущую запись истории. Смена стиля сохраняет параметры
и добавляет переход. При первом открытии SSR и при возврате принимаются только
существующий тег и значения available или sold. Canonical остаётся без query.
«Back to catalog» возвращает к предыдущей выборке каталога или стиля, если она есть.

**Смена стиля = навигация, а не фильтрация.** `watch(selectedStyleId)` вызывает `router.push`:

- на `/bonsai`: выбор стиля → `/bonsai/style/{id}`;
- на `/bonsai/style/x`: выбор другого стиля → `/bonsai/style/{y}`;
  выбор «All Styles» (`null`) → `/bonsai`.

Из-за этого страница стиля обязана читать slug реактивно:

```ts
const slug = computed(() => String(route.params.slug || '').toLowerCase())
const styleData = computed(() => getStyleBySlug(slug.value))
```

иначе при переходе стиль→стиль компонент не пересоздаётся и данные зависают на старом стиле.
`useBonsaiFilters` дополнительно синхронизирует `selectedStyleId` через `watch(fixedStyle)`.

**Сортировка результата.** `filteredBonsais` — стабильная сортировка, при которой проданные
(`sold === true`) уезжают в конец; относительный порядок внутри групп сохраняется.

## `/bonsai/style/:slug` — страница стиля

```
<div class="style-header">
  <h1>{{ styleData.title }} Bonsai</h1>
  <p>{{ styleData.description }}</p>
</div>
<BonsaiCatalog ... :style-title="styleData.title" :has-stock="hasStock" />
<div class="style-articles">
  <ArticleShowcase :items="relatedArticles" :title="`Articles About ${styleData.title} Bonsai`" />
</div>
```

Данные стиля берутся **из кода** (`getStyleBySlug`), а не из CMS. Неизвестный slug →
`createError({ statusCode: 404 })` **до** какого-либо запроса к API.

Под каталогом — блок релевантных статей (`/api/articles/by-style/:slug`, не больше 6, свежие
сверху). Релевантность не хранится в CMS: статья попадает на страницу стиля, если в её rich text
есть ссылка на этот стиль (см. `docs/content-model.md`). Пустая подборка блок просто прячет —
`v-if` внутри `ArticleShowcase`, поэтому каталог не страдает. Отступ сверху задаёт обёртка
`.style-articles`, а не класс на витрине: у `ArticleShowcase` собственный scoped `margin`,
и победитель в споре двух одноклассовых селекторов зависел бы от порядка чанков.

Если доступных деревьев нет, остаются архив и статьи. Вместо предложения купить
показываем переходы к контактам и доступным деревьям. Заголовок и описание становятся
информационными. Временная фильтрация на SEO стиля не влияет.

Если деревья доступны, `metaTitle` в `styles.ts` уже содержит `| My Bonsai`,
а `titleTemplate` добавил бы его ещё раз, поэтому страница обрезает суффикс регуляркой:

```ts
(styleData.value?.metaTitle ?? '').replace(/\s*\|\s*My Bonsai$/, '')
```

`ItemList` JSON-LD на страницах стилей **не** генерируется (только на `/bonsai`) — ни для
деревьев, ни для блока статей: те же статьи уже размечены на `/articles`, а дублировать
`ItemList` на 14 страницах незачем. Блок статей работает как внутренние ссылки.

## `/bonsai/:slug` — карточка дерева

Самая насыщенная страница. Структура:

```
<h1 class="main__header">{pageTitle} + <NavigationIcon :size="48"/></h1>
<div class="bonsai-detail">
  ├── Swiper (Pagination + Navigation), слайды = bonsai.images
  │     клик по изображению → popupImage = img.url
  │     плашка SOLD поверх, если bonsai.sold
  └── инфоблок: Style (ссылка на страницу стиля, если стиль распознан), Age, Height,
      Description (markdown из CMS → HTML), Price (зачёркнута, если продано),
      ссылка на YouTube-видео, «← Back to catalog»
</div>
<BonsaiContacts :contacts :title :url :sold />   ← блок «связаться» под карточкой
<BonsaiShowcase linked :items="similar" />       ← «Similar Bonsai»: до 3 похожих доступных
<ImageLightbox v-model="popupImage" />
```

Ключевые детали:

- `slug` читается из `route.params.slug` **один раз** (`const`, не `computed`) — в отличие от
  страницы стиля, переход дерево→дерево здесь не предусмотрен.
- `useBonsai(slug)` вызван с `watch: false`, чтобы смена маршрута не провоцировала рефетч.
- 404 бросается дважды: на уровне API (`bonsais/[slug].get.ts`) и на уровне страницы
  (`if (error.value || !bonsai.value) throw createError({ statusCode: 404 })`).
- **`definePageMeta({ middleware })` заполняет `to.meta.breadcrumbTitle`** — единственный
  способ передать название в `<Breadcrumb>`, который строится только из `route.path`.
  Именно middleware, а не setup: в `layouts/default.vue` компонент `<Breadcrumb />` стоит
  **до** `<slot />`, поэтому его `computed` отрабатывает раньше setup'а страницы, и
  присваивание в setup для SSR опаздывало (в HTML уходил сырой slug — дефект N13).
  Middleware выполняется на этапе резолва маршрута, то есть до рендера.
- Middleware вызывает `useBonsai(slug)` с тем же явным ключом, что и setup страницы. Nuxt
  **не** дедуплицирует `useFetch` по ключу внутри одного SSR-прохода, поэтому обработчик
  `/api/bonsais/[slug]` срабатывает дважды; второй вызов дешёвый — это локальный запрос
  внутри Nitro поверх `defineCachedFunction` (5 минут), до Contentful не доходит.
- **H1 и `<title>` собираются из одной строки `pageTitle`**: `{title} Bonsai — {age} Years,
  {height} cm, {style} Style` (например `Abies Nordmanniana Bonsai — 35 Years, 55 cm,
  Shakkan Style`). Суффикс `| My Bonsai` в H1 не попадает — его добавляет `titleTemplate`.
  `age`, `height` и `style` в CMS необязательные: отсутствующее значение выпадает, поэтому
  `specs` и `pageTitle` собраны через `filter(Boolean)`. В JSON-LD (`Product.name`), в `alt`
  у фото и в `<BonsaiContacts>` по-прежнему уходит сырое `tree.title` — там длинный
  SEO-заголовок не нужен.
- Цена для Schema.org парсится из строки регуляркой: первое число, запятая заменяется точкой.
  Если цена не распознана — `price: 0`. Валюта жёстко задана как `EUR`.
- **Описание — markdown** (поддержка с 26.12.2026). `description` из CMS разбирает
  `server/utils/markdown.ts`, поэтому блок Description выводится через `v-html`
  (`bonsai.descriptionHtml`), а в `meta description`, OG/Twitter-теги и Product JSON-LD уходит
  плоский `descriptionText` — иначе переносы строк и маркеры `•` попали бы в сниппет выдачи.
  Стили markdown-блока живут здесь же, в `.bonsai-detail__value--markdown :deep(...)`.
- `availability` — `InStock` / `OutOfStock` в зависимости от `sold`.
- Ссылка на стиль появляется только если `getStyleSlugByTitle(bonsai.style)` нашёл соответствие;
  иначе стиль выводится простым `<div>`.
- Swiper импортируется вместе с тремя CSS-файлами (`swiper/css`, `/navigation`, `/pagination`)
  локально в странице — так он не попадает в бандл страниц, где не нужен.
- **Колонки грида `.bonsai-detail` — `minmax(0, 1fr)`, и это не косметика.** Обёртка Swiper —
  flex-ряд, чья min-content ширина равна сумме ширин слайдов. Грид-колонка `1fr` имеет
  минимум `auto`, то есть считается по содержимому: на дереве с 2+ фото колонка растягивала
  слайды, Swiper по ResizeObserver пересчитывал их ширины, min-content рос снова — и так до
  предела лейаута браузера (33 554 432 px, страница из «миллионов пикселей»). С одним слайдом
  петля вырождается в устойчивую точку и не видна, поэтому дефект жил до 19.12.2026 и выстрелил,
  когда у `pinus-sylvestries` появилось второе фото. В галерее та же мина обезврежена иначе:
  у `.gallery__grid-item` стоит `min-width: 0`.
- **Блок «связаться»** (`<BonsaiContacts>`, добавлен 19.12.2026) стоит под карточкой дерева:
  позвонить / WhatsApp / email / Instagram, у WhatsApp и email — предзаполненное сообщение
  с названием дерева. Данные — `useContacts()` (тот же ключ `contacts`, что и на `/contacts`).
  Ошибка контактов **не** пробрасывается: блок просто не рендерится, страница дерева обязана
  отдаваться и без них — в отличие от `/contacts`, где сбой API даёт 500.
- Те же контакты уходят в `useOrganizationJsonld(contacts)`: Organization с `contactPoint` и
  `sameAs` теперь есть и на карточке дерева, то есть разметка повторяет видимый блок. Вызов
  стоит после `await useContacts()` — композабл сериализует значение один раз и не реактивен.
- **Блок «Similar Bonsai»** (`useSimilarBonsais(bonsai)`, добавлен 19.12.2026) стоит под
  блоком контактов: до трёх **доступных** деревьев, ближайших к текущему. Похожесть считается
  из общего payload каталога (`useBonsais()`, ключ `bonsais`) — новых запросов нет ни в SSR,
  ни при гидратации. Формула: коэффициент Дайса по токенам названия (`slugify(title)`, 0..1)
  + 1 за совпадение рода (первый токен: `Larix`, `Cedrus`) + 0.5 за совпадение стиля формовки
  + 0.25 за совпадение типа листвы (`tags`). Проданные и само дерево исключаются; нулевой
  score отсекает совсем постороннее, поэтому у хвойного дерева лиственные появятся только
  при общем стиле формовки. Сортировка стабильная по убыванию счёта — при равенстве
  сохраняется порядок CMS, подборка детерминирована. Пустая подборка прячет секцию
  (`v-if` внутри `BonsaiShowcase`), карточка дерева от этого не страдает.

## `/articles` — список статей

```
<h1 class="main__header">Articles + <NavigationIcon :size="48"/></h1>
<p class="articles__description">…SEO-текст раздела…</p>
<ArticleShowcase :items="pagedArticles" />   ← без title/intro, сетка 3 → 2 → 1
<nav class="articles__pagination">           ← только если страниц больше одной
<div class="articles__empty">                ← если статей нет вообще
```

- Данные — `useArticles()` (ключ `articles`, тот же payload, что у блока на главной и у
  «Other Articles»). API отдаёт список **без тела статей** и уже отсортированным от новой
  к старой.
- **Пагинация в query**: `PER_PAGE = 9`, `?page=N`. Срез считается на странице, а не на
  сервере, но SSR отдаёт готовый HTML для любого `?page=N`, потому что `route.query`
  доступен и на сервере. Каждый срез — отдельный индексируемый URL со своим canonical.
- `page` нормализуется: `?page=abc`, `?page=0`, `?page=-1` отдают первую страницу, а
  canonical у них указывает на `/articles`, поэтому дублей в индексе не появляется.
  `?page=N` вне диапазона (при непустом списке) — честный **404**.
- Ссылки пагинации — настоящие `<NuxtLink>` (`rel="prev"` / `rel="next"`), а не кнопки:
  страницы должны находиться краулером без JavaScript. Текущая помечена
  `aria-current="page"`.
- `ItemList` JSON-LD строится через `useHead(() => …)` — **геттером**, а не один раз, иначе
  после клиентского перехода на `?page=2` разметка осталась бы от первой страницы.
  Пустой список не размечается вовсе.
- Пока в Contentful нет ни одной опубликованной статьи, страница отдаёт `200` с блоком
  «No articles published yet» и ссылкой на каталог. Фетчер глотает любую ошибку Contentful
  (тип `articles` мог быть ещё не создан), поэтому 500 здесь взяться неоткуда.

## `/articles/:slug` — страница статьи

```
<h1 class="main__header">{title} + <NavigationIcon :size="48"/></h1>
<article class="article">
  ├── <time datetime="{ISO}">{11 January 2026}</time>
  ├── обложка (w: 1600, q: 80, loading="eager") — только если image есть
  ├── <RichText :document="text" /> в контейнере .article__body (max-width 800px)
  └── «← Back to articles»
<ArticleShowcase title="Other Articles" :items="otherArticles" />
```

- **`definePageMeta({ key: route => route.path })`** — обязательная часть страницы: блок
  «Other Articles» ведёт со статьи на статью, а запись маршрута при этом та же, то есть без
  нового key компонент не пересоздаётся и показывает прошлую статью. Именно key позволяет
  читать `route.params.slug` один раз как `const` (как на `/bonsai/:slug`).
- `definePageMeta({ middleware })` заполняет `to.meta.breadcrumbTitle` — иначе в крошки
  (и в `BreadcrumbList`) попадает slug: `<Breadcrumb />` в layout рендерится до страницы.
- 404 бросается дважды: на уровне API и на уровне страницы.
- Тело статьи рендерит общий `RichText.vue`, поэтому правила одинаковы с главной: встроенные
  ассеты → `<img loading="lazy">` с `w=1600&q=80`, внутренние ссылки без `target`,
  внешние — в новой вкладке, небезопасные протоколы (`javascript:`) выводятся текстом.
- Обёртка `.article__body` задаёт ширину 800 px: у `.rich-text` свой `max-width: 1200px`,
  и переопределять его в странице бесполезно (одинаковая специфичность scoped-селекторов,
  результат зависит от порядка чанков). Контейнер снаружи решает задачу без спора стилей.
- `Article` JSON-LD — см. [`seo.md`](seo.md).
- «Other Articles» — три самые свежие из остальных (`filter(slug !== current).slice(0, 3)`);
  при пустом списке секция не рендерится (`v-if` в `ArticleShowcase`).

## `/services`

Список услуг вертикально (не грид), каждая — карточка «изображение слева / текст справа»,
на мобильном — блок. Изображение `w: 800, h: 533`, `object-fit: cover`, `aspect-ratio: 1.5/1`.
Цена отображается только если задана. JSON-LD для услуг (`Service` / `Offer`) **не** генерируется.

**Описание услуги — markdown** (поддержка с 26.12.2026, как у деревьев): `descriptionHtml` из
`/api/services` выводится через `v-html`. Разбирает его `server/utils/markdown.ts` на сервере,
сырой HTML парсер экранирует (`html: false`), поэтому `v-html` здесь безопасен. Свои scoped-стили
под markdown (`.services__item-description :deep(...)`) повторяют значения карточки дерева —
один и тот же текст редактора должен выглядеть одинаково на обеих страницах.

Под списком стоит блок `<BonsaiContacts>` (добавлен 26.12.2026) — тот же компонент, что на
карточке дерева, но со своими `heading` / `intro` / `message` / `subject`: дефолтные тексты
про «это дерево» и «Is it still available?» здесь не подходят. Контакты берутся из
`useContacts()` (общий payload с ключом `contacts`), ошибка `/api/contacts` намеренно не
пробрасывается — при пустом массиве секция не рендерится (`v-if="actions.length"`), и страница
услуг остаётся живой.

Страница дополнительно вызывает `useOrganizationJsonld(contacts)` — по тому же правилу, что и
`/bonsai/:slug`: раз контакты показаны на странице, разметка должна им соответствовать. Вызов
стоит **после** `await useContacts()`, иначе в разметку попал бы пустой Organization.

## `/gallery`

Грид 3 → 2 → 1 колонка (1299 / 767 px). Каждая запись Contentful = одна ячейка со **своим**
Swiper-слайдером (если изображений несколько) и подписью. Клик по изображению открывает
`<ImageLightbox>`.

Заметная недоработка: переменная `currentPopupAlt` объявлена и передаётся в лайтбокс, но
**никогда не обновляется** при открытии — alt увеличенного изображения всегда
`Bonsai gallery image`, независимо от того, какое фото открыто.

## `/contacts`

Список контактов из CMS, каждый пункт — карточка «{type}: {content}». Между пунктами
вставляется декоративный `<NavigationIcon :size="40">` (кроме первого). Значения
превращаются в ссылки эвристикой `contactHref()` из `shared/utils/contact-link.ts` —
таблица правил в [`content-model.md`](content-model.md#contacts--контакты). Ту же эвристику
использует блок `<BonsaiContacts>` на карточке дерева; до 19.12.2026 функция лежала прямо
в этой странице.

Страница дополнительно вызывает `useOrganizationJsonld(contacts)` — уже **с** реальными
данными, поэтому Organization JSON-LD здесь содержит `contactPoint` (телефон/email) и
`sameAs` (Instagram/WhatsApp). Вызов стоит после `await useContacts()`, так что данные
уже доступны.

## `app/error.vue`

Единая страница ошибки для всех кодов. Не использует layout — свой собственный контейнер.

- 404 → заголовок «Page not found» и сообщение о несуществующей странице;
- остальные коды → «Something went wrong» + `error.statusMessage` или дефолтный текст.
- Всегда ставит `<meta name="robots" content="noindex">`.
- Две кнопки: «← Back to home» (`clearError({ redirect: '/' })`) и «Browse bonsai →»
  (`clearError({ redirect: '/bonsai' })`).
