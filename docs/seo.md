# SEO

SEO — значительная часть этого проекта: сайт живёт за счёт органического трафика, поэтому
мета-теги и структурированные данные проставлены на каждой странице вручную.

## Заголовки

`nuxt.config.ts` задаёт шаблон:

```ts
app: {
  head: {
    htmlAttrs: { lang: 'en' },
    titleTemplate: '%s | My Bonsai',
    meta: [viewport, description (дефолтный), theme-color],
    link: [favicon.svg, favicon-32x32, favicon-16x16, apple-touch-icon, site.webmanifest],
  },
}
```

**Правило:** страницы передают в `useHead({ title })` заголовок **без** суффикса —
`| My Bonsai` добавит шаблон. Иначе получится двойной суффикс.

Единственное место, где это приходится обходить, — страницы стилей: в
`shared/data/styles.ts` поле `metaTitle` уже содержит `| My Bonsai`, поэтому страница
обрезает его регуляркой `replace(/\s*\|\s*My Bonsai$/, '')`.

Фактические заголовки (проверено на собранном сервере):

| URL | `<title>` |
|---|---|
| `/` | `Buy Bonsai Trees in Ireland & Europe \| My Bonsai` |
| `/bonsai` | `Bonsai Trees for Sale \| All Traditional Japanese Styles \| My Bonsai` |
| `/bonsai/style/moyogi` | `Moyogi Bonsai Trees for Sale \| Informal Upright Style \| My Bonsai` |
| `/bonsai/abies-nordmanniana` | `Abies Nordmanniana \| My Bonsai` |
| `/articles` | `Bonsai Articles, Care Guides & Growing Tips \| My Bonsai` |
| `/articles/juniper-QEGg` | `Juniper \| My Bonsai` |
| `/services` | `Bonsai Care & Maintenance Services \| My Bonsai` |
| `/gallery` | `Bonsai Gallery \| My Bonsai` |
| `/contacts` | `Contact Bonsai Shop in Ireland \| My Bonsai` |
| ошибка | `Page not found \| My Bonsai` + `robots: noindex` |

## Иерархия заголовков H1

| Страница | H1 | Комментарий |
|---|---|---|
| `/` | **зависит от CMS** | В коде H1 нет; его должен принести rich-text из `mainPage.text` |
| `/bonsai` | `<h1 class="page-title">Bonsai Collection</h1>` | ✅ |
| `/bonsai/style/:slug` | `<h1 class="style-title">{{ title }} Bonsai</h1>` | ✅ |
| `/bonsai/:slug` | `<h1 class="main__header">{{ bonsai.title }}</h1>` | ✅ |
| `/articles` | `<h1 class="main__header">Articles</h1>` | ✅ |
| `/articles/:slug` | `<h1 class="main__header">{{ article.title }}</h1>` | ✅ |
| `/services` | `<h1 class="main__header">Services</h1>` | ✅ |
| `/gallery` | `<h1 class="main__header">Gallery</h1>` | ✅ |
| `/contacts` | `<h1 class="main__header">Contacts</h1>` | ✅ |

Раньше `main__header` был `<div>` — это исправлено. Единственная неопределённость осталась
на главной.

## Мета-теги на страницах

Каждая страница **вручную** описывает полный набор в `useHead`. Общего хелпера нет —
при добавлении страницы копируют блок из `app/pages/services.vue`.

Шаблон на страницу:

```ts
const config = useRuntimeConfig()
const pageUrl = `${config.public.siteUrl}/services`
const pageTitle = 'Bonsai Care & Maintenance Services'
const pageDescription = '...'

useHead({
  title: pageTitle,
  meta: [
    { name: 'description', content: pageDescription },
    { property: 'og:title', content: pageTitle },
    { property: 'og:description', content: pageDescription },
    { property: 'og:type', content: 'website' },          // 'product' на карточке дерева
    { property: 'og:url', content: pageUrl },
    { property: 'og:image', content: `${config.public.siteUrl}/header-desktop.webp` },
    { property: 'og:site_name', content: 'My Bonsai' },
    { property: 'og:locale', content: 'en_IE' },
    { name: 'twitter:card', content: 'summary_large_image' },
    { name: 'twitter:title', content: pageTitle },
    { name: 'twitter:description', content: pageDescription },
    { name: 'twitter:image', content: `${config.public.siteUrl}/header-desktop.webp` },
  ],
  link: [{ rel: 'canonical', href: pageUrl }],
})
```

Отличия по страницам:

- **`/bonsai/:slug`** — `og:type: 'product'`, `og:image`/`twitter:image` берутся из
  **первого изображения дерева по исходному URL** (без ресайза через `contentfulImageUrl`).
  Если изображений нет, эти два тега не выводятся вовсе (распространение массива с условием).
  `og:locale` и `og:site_name` здесь **отсутствуют** — единственная страница без них.
- **`/articles/:slug`** — `og:type: 'article'` плюс `article:published_time` (`sys.createdAt`)
  и `article:modified_time` (`sys.updatedAt`, если отличается). `og:image` — обложка,
  обрезанная через `contentfulImageUrl(url, { w: 1200, h: 630, fit: 'crop' })` под
  рекомендованный Facebook формат 1.91:1; без обложки теги не выводятся.
- **`/articles`** — canonical и `og:url` **реактивные** и учитывают `?page=N`: у каждой
  страницы пагинации свой self-referencing canonical. Мусорные параметры (`?page=abc`,
  `?page=0`) нормализуются к первой странице, и их canonical указывает на `/articles`,
  так что дублей в индексе не возникает.
- Остальные страницы используют общий `header-desktop.webp` как превью.

Canonical есть на всех страницах и всегда указывает на саму себя.

Это дублирование — осознанный компромисс: пункт аудита 3.2 («нет OG-тегов») закрыт, но
способом «скопировать блок семь раз». Вынесение в `useSeoMeta()`-подобный композабл
остается возможным улучшением.

## Структурированные данные (JSON-LD)

Семь независимых источников:

### 1. `BreadcrumbList` — `app/components/Breadcrumb.vue`

Генерируется из тех же `items`, что и визуальные крошки. Позиция 1 — Home. Поле `item`
(абсолютный URL) проставляется только для непоследних элементов — так требует Schema.org.
Если крошек нет (главная), `useHead` получает пустой массив скриптов.

⚠️ **На странице дерева `name` последней крошки берётся из `route.meta.breadcrumbTitle`,
и заполнить его нужно до рендера layout.** `<Breadcrumb />` в `layouts/default.vue` стоит
до `<slot />`, поэтому присваивание в setup страницы для SSR опаздывает и в разметку
попадает fallback — сырой slug. Так и было до 22.11.2026: Google получал
`{"position":3,"name":"abies-nordmanniana"}` вместо `Abies Nordmanniana`.

Сейчас meta заполняет inline middleware в `definePageMeta` страницы `bonsai/[slug].vue`.
Проверено в SSR-HTML: и визуальные крошки, и `BreadcrumbList` содержат название дерева.

### 2. `Product` — `app/pages/bonsai/[slug].vue` через `useJsonld()`

```jsonc
{
  "@context": "https://schema.org",
  "@type": "Product",
  "name": "...",
  "image": ["...все изображения..."],
  "description": "...",
  "brand": { "@type": "Brand", "name": "My Bonsai" },
  "offers": {
    "@type": "Offer",
    "priceCurrency": "EUR",
    "price": 1200,                              // число, распарсенное из строки цены
    "availability": "https://schema.org/InStock", // или OutOfStock, если sold
    "url": "https://my-bonsai.eu/bonsai/{slug}"
  }
}
```

Парсинг цены: `String(price).match(/(\d+(?:[.,]\d+)?)/)` → первая найденная числовая
группа, запятая заменяется точкой. Если ничего не найдено — `0`. Валюта захардкожена как
`EUR`. Формат цены в CMS должен содержать число (`€1,200`, `1200 EUR` — оба сработают).

**`useJsonld(getter)`** — реактивный вариант: передаётся функция, а в `useHead` уходит
`textContent: () => JSON.stringify(jsonld())`. Это правильный паттерн, разметка обновляется
вместе с данными.

> Поле должно называться именно `textContent`, а не `children`. В unhead v2 тип
> `DataScriptTextContent` разрешает **ровно одно** из `textContent` / `innerHTML`, и `children`
> в него не входит. Раньше это давало на `nuxt typecheck` ошибку `TS2820`
> «Type '"application/ld+json"' is not assignable to type 'ResolvableValue<"application/json">'»,
> которая выглядела как проблема с `type`, но на самом деле была в соседнем поле.
> Рендер не изменился: в HTML по-прежнему `<script type="application/ld+json">{…}</script>`.

### 3. `ItemList` — `app/pages/bonsai/index.vue`

Вставляется вторым вызовом `useHead` напрямую (`innerHTML: JSON.stringify(...)`), без
`useJsonld`. Содержит `name`, `description` (= `allStylesData.description`),
`numberOfItems` и до **50** `ListItem` с `position`, `name`, `url`, `image`.

⚠️ Источник — `filteredBonsais.value`, то есть **отфильтрованный** список, а не весь каталог.
Разметка вычисляется один раз при SSR (до применения фильтров пользователем), поэтому на
сервере она содержит полный список. Но паттерн `innerHTML` + `JSON.stringify` не реактивен,
так что при клиентском изменении фильтров JSON-LD не пересчитывается. Для Google это не
проблема (он читает SSR-HTML), но знать об этом стоит.

На страницах стилей `ItemList` **не** генерируется.

### 4. `ItemList` — `app/pages/index.vue` (витрина «Latest Additions»)

Главная — обзорная страница со списком товаров, и для неё Google предписывает именно
`ItemList` из `ListItem` со ссылкой на карточку. Содержит `name: 'Latest Additions'`,
`numberOfItems` и **6** `ListItem` с `position`, `name`, `url`, `image`.

Источник — тот же `latestBonsais`, что рендерит `<BonsaiShowcase linked>`: доступные
(не `sold`) деревья, отсортированные по `createdAt`, первые 6. Порядок и URL в разметке
совпадают с видимыми ссылками карточек (проверено на собранном сервере 23.11.2026).

**`Product` на главной не выводится намеренно.** Товарная разметка живёт на
`/bonsai/[slug]` — странице, где товар и описан. Дублировать её на странице-списке
нельзя: это отдельная сущность для сниппета, и Google ждёт её рядом с описанием товара.

⚠️ Анонс «Bonsai in Progress» в разметку **не** попадает: у записей типа
`bonsaiInProgress` нет своих страниц и цен, это не товар.

Если `latestBonsais` пуст (все деревья проданы или Contentful недоступен), блок не
рендерится (`v-if` в `BonsaiShowcase`) и `useHead` получает пустой массив скриптов —
пустой `ItemList` в HTML не уходит.

### 5. `Organization` — `app/composables/useOrganizationJsonld.ts`

Вызывается в четырёх местах с разным результатом:

| Где | Аргумент | Что получается |
|---|---|---|
| `/` (`index.vue`) | нет | `name`, `url`, `logo`, `sameAs: []`, **без** `contactPoint` |
| `/contacts` | `contacts` из CMS | + `contactPoint` (телефон и/или email) + `sameAs` (Instagram, WhatsApp) |
| `/bonsai/:slug` | `contacts` из CMS | то же, что на `/contacts`: рядом с `Product` стоит полная Organization |
| `/services` | `contacts` из CMS | то же, что на `/contacts` (добавлено 26.12.2026 вместе с блоком `<BonsaiContacts>`) |

На карточке дерева Organization появилась 19.12.2026 вместе с блоком `<BonsaiContacts>`:
страница открыто показывает телефон, email, WhatsApp и Instagram, и разметка обязана
соответствовать тому, что на странице есть. Заодно `telephone` в `contactPoint`
(`+353873395697`) совпал с href видимой кнопки `tel:+353873395697`. На `/services` тот же блок
встал 26.12.2026 — и по тому же правилу страница получила полную Organization.

```jsonc
{
  "@context": "https://schema.org",
  "@type": "Organization",
  "name": "My Bonsai",
  "url": "https://my-bonsai.eu",
  "logo": "https://my-bonsai.eu/header-desktop.webp",
  "sameAs": ["https://instagram.com/...", "https://wa.me/..."],
  "contactPoint": [
    { "@type": "ContactPoint", "telephone": "+353...", "contactType": "customer service",
      "availableLanguage": ["English"] }
  ]
}
```

Контакты распознаются по подстрокам в `fields.type`: `phone`, `mail`, `instagram`, `whatsapp`.
С 19.12.2026 композабл зовёт `contactPhone()` и `contactHref()` из
`shared/utils/contact-link.ts` — те же функции, что строят видимые ссылки на `/contacts` и в
`<BonsaiContacts>`, поэтому правила лежат в одном месте и `telephone` в разметке совпадает с
href кнопки (закрыт пункт N7 в [`audit-status.md`](audit-status.md)).

⚠️ Композабл вычисляет `jsonLd` как `computed`, но в `useHead` передаёт
`innerHTML: JSON.stringify(jsonLd.value)` — то есть значение снимается один раз при setup.
Реактивность теряется. На `/contacts`, `/bonsai/:slug` и `/services` это безопасно, потому что
вызов идёт после `await useContacts()`. Если перенести вызов выше — в разметку попадёт пустой
Organization.

### 6. `Article` — `app/pages/articles/[slug].vue` через `useJsonld()`

```jsonc
{
  "@context": "https://schema.org",
  "@type": "Article",
  "headline": "How to Water Outdoor Bonsai",
  "description": "…excerpt: fields.description или первый абзац текста…",
  "image": ["https://images.ctfassets.net/…/cover.jpg"],   // только если обложка есть
  "datePublished": "2026-01-11T10:00:00.000Z",              // sys.createdAt
  "dateModified": "2026-11-11T10:00:00.000Z",               // sys.updatedAt ?? createdAt
  "inLanguage": "en-IE",
  "author":    { "@type": "Organization", "name": "My Bonsai", "url": "https://my-bonsai.eu" },
  "publisher": { "@type": "Organization", "name": "My Bonsai",
                 "logo": { "@type": "ImageObject", "url": "…/header-desktop.webp" } },
  "mainEntityOfPage": { "@type": "WebPage", "@id": "https://my-bonsai.eu/articles/{slug}" }
}
```

Автор — организация, а не человек: поля `author` в content type `articles` нет, и выдумывать
имя не стоит (Google требует, чтобы автор соответствовал видимому содержимому страницы).
`dateModified` обязателен: без него `datePublished` в сниппете со временем начинает выглядеть
устаревшим.

### 7. `ItemList` — `app/pages/articles/index.vue`

Список статей текущей страницы пагинации. В отличие от каталога и главной, здесь он строится
через `useHead(() => ({ script: … }))` — **геттером**, поэтому разметка пересчитывается после
клиентского перехода на `?page=2` и всегда совпадает с видимыми карточками.
`numberOfItems` равен числу карточек на текущей странице (9 или меньше на последней),
каждый `ListItem` несёт `position`, `name`, `url` и `image` (если обложка есть).
Пустой список не размечается — `useHead` получает пустой массив скриптов.

### Чего нет

- `LocalBusiness` / `address` / `geo` — адрес магазина в CMS не хранится, только контакты.
- `Service` для `/services` и `ImageObject`/`ImageGallery` для `/gallery`.
- `FAQPage`.
- `WebSite` + `potentialAction` (sitelinks searchbox) — поиск по сайту не реализован.
- `ItemList` для блока «Latest Articles» **на главной** — намеренно. Главная уже несёт
  `ItemList` новинок, а список статей размечен на собственной странице `/articles`,
  где у него и так есть canonical и пагинация. Отдельные статьи размечены типом `Article`.

## Sitemap

Настраивается в двух местах:

```ts
// nuxt.config.ts
site: { url: 'https://my-bonsai.eu', name: 'My Bonsai' },
sitemap: {
  enabled: true,
  autoLastmod: false,
  sitemapName: 'main-sitemap.xml',
  sources: ['/api/__sitemap__/urls'],
}
```

**URL — `/main-sitemap.xml`.** `/sitemap.xml` отдаёт **404** (проверено). В Search Console
и во внешних ссылках нужно указывать именно `main-sitemap.xml`.

Источник `server/api/__sitemap__/urls.ts` использует `defineSitemapEventHandler` +
`asSitemapUrl` и возвращает два набора:

| Набор | Кол-во | `changefreq` | `priority` | `lastmod` | `images` |
|---|---|---|---|---|---|
| Деревья `/bonsai/{slug}` | 32 (по данным на 22.11.2026) | `weekly` | `0.8` | `sys.updatedAt` из Contentful | до 5 на запись, с `title` |
| Стили `/bonsai/style/{slug}` | 14 | `monthly` | `0.7` | **не указывается** | — |
| Статьи `/articles/{slug}` | по числу опубликованных | `monthly` | `0.6` | `sys.updatedAt` из Contentful | 1 на запись, с `title` |

Обработчик отдаёт 46 URL + все статьи. Ещё **6 статических страниц** (`/`, `/bonsai`,
`/articles`, `/services`, `/gallery`, `/contacts`) `@nuxtjs/sitemap` добавляет сам,
обнаруживая их в роутере Nuxt. Итого без статей в файле **52 `<loc>`**.

Страницы пагинации `/articles?page=N` в sitemap **не** добавляются: модуль перечисляет только
записи маршрутов, а не их query-варианты. Они доступны краулеру по обычным ссылкам пагинации.
Приоритет статей ниже товарных страниц (0.6 против 0.8) — раздел вспомогательный.

> Фактически у каждого дерева сейчас ровно одно изображение, поэтому в sitemap 32
> `<image:loc>`. `slice(0, 5)` — запас на случай, если в Contentful добавят галереи.

`lastmod` у стилей отсутствует намеренно: данные лежат в коде, и проставление «сегодняшней
даты» при каждой сборке было бы обманом поисковика (это исправление пункта аудита 3.7, где
`lastmod: new Date()` стояло везде).

`autoLastmod: false` — модуль не подставляет даты сам.

Sitemap генерируется **динамически при каждом запросе**, но опирается на
`fetchBonsais()`, которая кэширована на 5 минут, так что Contentful не нагружается.

## robots.txt

Генерируется модулем `@nuxtjs/robots`. Фактический ответ:

```
# START nuxt-robots (indexable)
User-agent: *
Allow: /

Sitemap: https://my-bonsai.eu/main-sitemap.xml
# END nuxt-robots
```

`public/_robots.txt` — **не забытый файл**, а поддерживаемая модулем конвенция: файл с
подчёркиванием содержит пользовательские правила, которые модуль вставляет в сгенерированный
`robots.txt`. Внутри него сейчас ровно `User-agent: *` / `Allow: /`. Строку `Sitemap:` туда
писать не нужно — модуль добавляет её сам на основании `site.url`.

Если изменить `site.url`, изменится и URL sitemap в robots.txt; `runtimeConfig.public.siteUrl`
на это **не** влияет.

## Другие SEO-артефакты

| Файл | Назначение |
|---|---|
| `public/google99b5649aef6e1c94.html` | Подтверждение владения в Google Search Console |
| `public/llms.txt` | Сводка о сайте для LLM-краулеров, **ведётся вручную** |
| `public/site.webmanifest` | PWA-манифест (`MyBonsai` / `Bonsai`, maskable-иконки 192 и 512) |
| `public/favicon.svg`, `favicon-*.png`, `apple-touch-icon.png`, `web-app-manifest-*.png` | Иконки, подключены в `nuxt.config.ts` |

`llms.txt` содержит описание бизнеса, раздел «How to buy», ссылки на 4 основные страницы и
на все 14 страниц стилей с однострочными описаниями, и блок фактов. **Файл не генерируется** —
при добавлении стиля, страницы или изменении условий доставки его нужно править руками.

## Внутренняя перелинковка

| Откуда | Куда | Как |
|---|---|---|
| `<BonsaiShowcase linked>` на главной | 6 последних доступных `/bonsai/{slug}` | витрина «Latest Additions» первым блоком контентной части; ссылки даёт `BonsaiCard` |
| `<StyleGuide>` на главной | все 14 `/bonsai/style/{slug}` | сетка карточек со счётчиками |
| `<ArticleShowcase>` на главной | 3 последние `/articles/{slug}` | блок «Latest Articles» после анонса «в работе» |
| `/articles` | все `/articles/{slug}` | сетка карточек + пагинация `?page=N` обычными ссылками |
| `/articles/:slug` | 3 другие `/articles/{slug}` | блок «Other Articles» внизу статьи |
| `/articles/:slug` | `/articles` | «← Back to articles» |
| `/bonsai/:slug` | страница стиля этого дерева | ссылка в строке «Style:» (только если стиль распознан) |
| `/bonsai/:slug` | до 3 других `/bonsai/{slug}` | блок «Similar Bonsai» под блоком контактов |
| `Breadcrumb` на всех страницах | `/`, `/bonsai`, `/articles` | крошки |
| `Navigation` | `/`, `/bonsai`, `/articles`, `/services`, `/gallery`, `/contacts` | меню |
| `/bonsai/:slug` | `/bonsai` | «← Back to catalog» |
| `Footer` | `https://my-bonsai.eu` | копирайт |

Блок `<BonsaiContacts>` на карточке дерева даёт **внешние** ссылки (`tel:`, `mailto:`,
`wa.me`, `instagram.com`) — внутренней перелинковке он не помогает, его задача — конверсия.
`rel="nofollow"` на них не ставится намеренно: это собственные каналы магазина, а `sameAs`
в Organization JSON-LD указывает на те же URL.

Главный механизм обнаружения страниц стилей — `<StyleGuide>`; он добавлен специально для
этого (коммит `d6064aa add: links for style pages`).

Статьи обнаруживаются тремя путями: блок на главной, пункт меню `Articles` и перелинковка
между самими статьями. Дополнительно редактор может ставить ссылки на деревья и разделы
прямо в тексте статьи — `RichText.vue` рендерит внутренние ссылки без `target="_blank"`,
поэтому они работают как обычная внутренняя перелинковка.

**Чего не хватает:** перелинковки между самими страницами стилей, страниц `/about`, `/faq`,
`/care-guide` (пункт аудита 4.1 открыт; `/blog` закрыт разделом `/articles`).

## Изображения и SEO

- Все изображения из CMS выводятся с `alt`: на карточке и в слайдере — `bonsai.title`,
  в галерее — `item.description` или `Bonsai gallery image {n}`, в услугах — `service.title`,
  в анонсе «Bonsai in Progress» — `title` записи, в карточке и на странице статьи —
  `article.title`.
- Декоративные изображения (`decor-icon.svg` в layout) имеют пустой `alt` и `aria-hidden="true"`.
- `loading="lazy"` проставлен везде, кроме первого слайда на карточке дерева и обложки статьи
  (там `eager`). Обе витрины `BonsaiShowcase` и блок статей на главной — целиком `lazy`:
  LCP главной даёт картинка в `Header.vue`, а блоки новинок, анонса и статей стоят ниже сгиба.
- В sitemap изображения деревьев передаются отдельными `<image:image>` с `title` — это
  даёт шанс на попадание в Google Images.
- `<img>` в `Header.vue` не имеет атрибутов `width`/`height`, но сдвиг макета ограничен:
  у родителя `.header` жёстко задана высота (400/300/200 px по брейкпоинтам).
  `header-desktop.webp` весит **135 КБ** — это LCP-элемент, и он не обрабатывается ни
  Contentful Images API, ни `@nuxt/image`.

## Производительность и SEO

- Подключены `@vercel/analytics` и `@vercel/speed-insights` (клиентский плагин) — метрики
  Core Web Vitals собираются в дашборде Vercel.
- Шрифтов с внешних доменов нет: `misaki` самохостится из `/fonts/`, основной текст —
  системный стек. `preconnect` не нужен (пункт аудита 6.4 неактуален, Public Sans в проекте
  не используется).
- `@nuxt/image` подключён, но не применяется; оптимизация идёт через Contentful Images API
  (`contentfulImageUrl`). AVIF не используется — только `webp`.
- Swiper (~150 КБ) импортируется локально в двух страницах и не попадает в общий бандл.
- Декоративные SVG заменены на `<img loading="lazy">` вместо инлайна (пункт аудита 6.5 закрыт).

## Чек-лист при добавлении новой страницы

1. Создать файл в `app/pages/`.
2. Скопировать SEO-блок `useHead` из `services.vue`, подставив свои `pageTitle`,
   `pageDescription`, `pageUrl`. Title — **без** `| My Bonsai`.
3. Добавить `<h1>` (класс `main__header` + `<NavigationIcon :size="48">` для единообразия).
4. Добавить страницу в `staticPages` внутри `Breadcrumb.vue`, иначе крошек не будет.
   Для раздела с дочерними страницами (`bonsai`, `articles`) нужна своя ветка в `items`,
   а название дочерней страницы — заполнять через **middleware** в `definePageMeta`
   (`to.meta.breadcrumbTitle`), а не в setup.
5. Добавить пункт в массив `links` в `Navigation.vue` (`{ label, to, prefix? }`) — и строка
   меню, и мобильная панель рендерятся из него одним `v-for`. Для раздела с дочерними
   страницами нужен `prefix: true`: записи маршрутов разные, поэтому встроенный
   `router-link-active` на вложенных страницах не ставится, активность считает `isActive()`.
6. Если со страницы возможен переход на соседнюю запись того же маршрута (`/articles/a` →
   `/articles/b`), задать `definePageMeta({ key: route => route.path })` — иначе компонент
   не пересоздаётся и остаётся со старыми данными.
7. URL подхватится в sitemap автоматически, **только** если страница добавлена в
   `server/api/__sitemap__/urls.ts` — динамические сущности перечисляются там вручную.
8. Обновить `public/llms.txt`.
9. Запустить `npm run test:check`. Сверить реальные адреса после изменений CMS по [инструкции](operations.md#смоук-тест-собранного-сервера).
