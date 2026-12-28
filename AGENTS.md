# AGENTS.md — My Bonsai

Agent-facing guide to this repository. Human-oriented detail lives in [`docs/`](docs/).

## What this is

Marketing site + catalog for **my-bonsai.eu**, a bonsai shop in Ireland that ships across
Ireland and Europe. There is **no checkout and no cart** — a visitor picks a tree and
contacts the shop by phone / email / social. Sold trees stay in the catalog flagged `SOLD`.
Since 01.12.2026 there is also an editorial section — `/articles` (list, paginated) and
`/articles/[slug]` (article page).

All editable content (trees, articles, homepage text, gallery, services, contacts) lives in
**Contentful**. The only content that lives in code is the 14 bonsai *style* pages
(`shared/data/styles.ts`) — those are static for SEO reasons.

## Stack

Nuxt 4 (SSR, `srcDir: app/`) · Vue 3 · TypeScript · Pinia · Swiper · Contentful Delivery API ·
markdown-it (server-side only) · Nitro server routes · deployed as a Node server (Vercel).

## Commands

```bash
npm install          # .npmrc sets legacy-peer-deps=true — required, do not remove it
npm run dev          # http://localhost:3000
npm run build        # production build → .output/
npm run preview      # serve .output/
npm run lint         # ESLint over the whole repo — must be 0 errors
npm run lint:fix     # same, auto-fixes formatting
npm run typecheck    # nuxt typecheck (vue-tsc) — must be clean
node .output/server/index.mjs   # same thing, PORT=<n> to change port
node scripts/print-structure.mjs  # prints the source tree (max depth 3)
```

### Автоматические проверки

Используй Node 24 (проверено на 24.18.0). На свежем клоне выполни `npm ci`, для
браузерных тестов один раз установи Chromium командой `npx playwright install chromium`.

```bash
npm test                # Vitest, быстрый прогон без сборки
npm run test:coverage   # V8 и пороги покрытия, отчёт coverage/index.html
npm run test:check      # lint → typecheck → coverage → build → test:ssr
npm run test:all        # test:check → test:e2e, также в GitHub Actions
```

Перед коммитом запускай `npm run test:all`. При ограничениях среды запусти
`npm run test:check` и явно укажи, какие браузерные проверки остались без прогона.
Отдельные `test:ssr` и `test:e2e` используют уже собранный `.output/`. После изменений
сначала пересобери проект. Проверка с настоящим Contentful описана в
[docs/operations.md](docs/operations.md), там же план покрытия и диагностика.

- `tests/unit/` проверяет логику, API и Vue. Новые автоимпорты Nuxt при необходимости
  добавляй в `setup.mjs` или локально в нужном тесте. В Vitest кеш отключён.
- `tests/ssr/` проверяет собранный Nitro без порта. При изменении маршрутов проверь
  карту URL, редиректы и разметку до гидратации в `site.test.mjs`.
- `tests/e2e/` проверяет клиентскую навигацию в Chromium. Порт 3197 должен быть свободен.
  Не подключай тесты к работающему сайту и не отправляй сообщения через контакты.
- `tests/cms.mjs` содержит вымышленные данные. Подмена SDK через `tests/register.mjs`
  действует только в тестовом процессе. Не добавляй переключатели фикстур в продакшен.
- Добавляй регрессионный тест к исправлениям. Пороги в `vitest.config.mjs` действуют
  только на Vitest. Не исключай файлы для улучшения процентов.

### Lint/typecheck gotchas

- **TypeScript is pinned to 5.x on purpose.** `typescript@7` breaks `typescript-eslint`
  ("typescript-eslint does not support TS 7.0"). Do not bump it past 5 without checking.
- `eslint.config.mjs` wraps the generated `./.nuxt/eslint.config.mjs`, so **the config does
  not exist until Nuxt has been prepared**. On a fresh clone run `npm run dev` or
  `npm run build` once before `npm run lint`.
- Three rules are deliberately relaxed in `eslint.config.mjs`, each with a Russian comment
  explaining why: `vue/multi-word-component-names` (auto-import with `pathPrefix: false`
  already guarantees unique names), `vue/no-multiple-template-root` (a vue2-only rule),
  `@typescript-eslint/no-explicit-any` (downgraded to `warn` — the remaining `any`s sit on
  the Contentful boundary).
- The remaining warnings are **known and accepted**: ~19 `no-explicit-any` plus three
  `vue/no-v-html` — Contentful rich text in `RichText.vue`, the markdown tree description
  in `bonsai/[slug].vue` and the markdown service description in `services.vue`.
  New warnings should be fixed, not added.
- `nuxt typecheck` uses the generated tsconfigs, which enable `strict` **and
  `noUncheckedIndexedAccess`**. That means `arr[0]` is `T | undefined` — index access needs
  `?.` / `?? fallback`. This is the single most common typecheck failure in this repo.
- **Do not import Nitro auto-imports from `#imports` in `server/`.** `defineSitemapEventHandler`,
  `asSitemapUrl`, `defineCachedFunction`, `useRuntimeConfig` are globals; importing them is a
  typecheck error (TS2305) and inconsistent with the rest of `server/`.

## Environment

`.env` is gitignored and **not** committed; there is no `.env.example`. Required keys:

```
NUXT_CONTENTFUL_SPACE
NUXT_CONTENTFUL_ACCESS_TOKEN
NUXT_CONTENTFUL_PREVIEW_ACCESS_TOKEN   # declared but unused — see "Dead code"
NUXT_CONTENTFUL_ENVIRONMENT            # defaults to "master"
NUXT_PUBLIC_SITE_URL                   # defaults to https://my-bonsai.eu
```

Without the Contentful keys every data-driven page throws a 500. Never print, log or commit
token values.

## Architecture in one paragraph

`Contentful` → `server/utils/*.ts` (fetch + normalize + `defineCachedFunction`) →
`server/api/*.get.ts` (thin handlers, no logic) → `app/composables/use*.ts` (`useFetch` with
an explicit `key`) → pages/components. Types and pure helpers that both sides need live in
`shared/` and are imported through the `#shared/...` alias.

Full walkthrough: [`docs/architecture.md`](docs/architecture.md).

## Layout

```
app/            Vue app — pages, components, composables, layouts, plugins, stores, assets
server/api/     Nitro HTTP handlers (one per endpoint, deliberately trivial)
server/utils/   Contentful clients, fetchers, normalizers, server-side caching
shared/         Code used by BOTH app and server: data/, types/, utils/  (alias #shared)
public/         Static assets, favicons, fonts, llms.txt, _robots.txt, Search Console file
docs/           Project documentation (Russian)
```

## Conventions that matter

- **Components are auto-imported with `pathPrefix: false`.** `app/components/product/BonsaiCard.vue`
  is used as `<BonsaiCard>`, *not* `<ProductBonsaiCard>`. Filenames must therefore be unique
  across all subdirectories of `app/components/`.
- **Composables in `app/composables/` are auto-imported** — pages call `useBonsais()` without an
  import statement. Do not add manual imports for them.
- **Every `useFetch` wrapper sets an explicit `key`.** This is what makes the homepage's
  `<StyleGuide>` and the catalog page share one payload instead of fetching twice. Keep it.
- **Never nest a link inside `BonsaiCard`.** Its root element is already a `<NuxtLink>`;
  adding an inner `<a>`/`<NuxtLink>` produces invalid HTML. `BonsaiShowcase` in its `linked`
  variant renders `BonsaiCard`s and inherits the same rule — that is why there is no Swiper
  in that branch (slider controls inside an `<a>` break the markup and steal the click).
  `ArticleCard` has the same root-is-a-link structure, so its "Read →" is a `<span>`.
- **Slugs are computed, not stored.** `slugify(title)` + `makeUniqueSlug(title, id, used)` —
  on a collision the tree gets the **last 4 characters of its own `sys.id`**: `larix`,
  `larix-QEGg`, `larix-lx9V`. Renaming a tree in Contentful **changes its URL** and breaks
  links already indexed by Google. Think before renaming.
  `getEntries` pins `order: ['sys.createdAt']` so the assignment is deterministic — the
  **oldest** entry of a group keeps the clean slug. **`order` must be an array** —
  the SDK types reject a bare string. Contentful has no `.asc`/`.desc` suffix; use
  `-sys.createdAt` for descending.
  ⚠️ **Do not swap the id suffix for a sequential index** (`larix-2`, `larix-3`). It was tried
  on 22.11.2026 and rejected: deleting a tree from the middle of a group renumbers the rest
  and breaks their indexed URLs. A `sys.id` suffix belongs to the entry itself, so adding,
  deleting or reordering *other* trees never moves a URL.
  Suffixes keep their original **mixed case** (`cedrus-g2Jj`) — lowercasing would break URLs
  Google already indexed. Side effect: `/bonsai/cedrus-g2jj` 404s, because
  `fetchBonsaiBySlug` compares case-sensitively.
- **`title` is trimmed on the way in** (`server/utils/bonsai.ts`). Contentful holds trailing-space
  duplicates like `"Larix "` next to `"Larix"`; they slugify identically either way, so trimming
  does not change URLs — it only cleans `<title>`, OG tags and the sitemap.
- **Articles use the exact same slug scheme** (`server/utils/article.ts`): computed from `title`,
  `order: ['sys.createdAt']`, `sys.id` suffix on collision. Renaming an article moves its URL
  too. There is no date field in the CMS — the publication date **is** `sys.createdAt`, so
  back-dating an article is impossible by design.
- **Do not build slugs from `style`/`age`/`height`.** Verified against live data: no single one
  is a unique discriminator (`juniper-blue-alps` has three trees, all Moyogi, ages 18/8/8,
  heights 30/40/30), and all of them are mutable — editing a height would silently change a URL.
- **4 `/bonsai/*` URLs are permanently 301-redirected** from `routeRules` in `nuxt.config.ts`.
  They died in the 22.11.2026 determinism fix (`cedrus-LM2l`, `taxus-baccata-6vq4`,
  `juniper-blue-alps-UZ5q`, `juniper-media-pfitzeriana-aurea-Ge0U`): each of those entries is
  the oldest in its group, so it now wins the clean slug and its suffixed URL vanished.
  All 4 were live and indexed. Do not delete those rules.
- **Images are optimized with Contentful's own Images API**, not `@nuxt/image`: use
  `contentfulImageUrl(url, { w, h, fit, q, fm })` from `#shared/utils/contentful-image`.
  Default format is `webp`. Always set `loading="lazy"` except for the first slide above the fold
  and the article cover. Add `fit: 'crop'` only where a fixed box must not distort — article
  cards (`4/3`) and the article `og:image` (`1200×630` ≈ 1.91:1); tree photos stay uncropped
  (`object-fit: contain`) because a specimen must be shown whole.
- **A tree's `description` is markdown, not plain text** (since 26.12.2026): editors write
  paragraphs, `•`/`-` lists, bold and links into that Text field. `server/utils/markdown.ts`
  (markdown-it with `html: false`, `breaks: true`, `linkify: true`) renders it **server-side**
  inside `fetchBonsaiBySlug()` — markdown-it therefore never reaches the client bundle, and the
  shared `/api/bonsais` payload keeps only the raw string (`NormalizedBonsaiDetail` carries the
  derived `descriptionHtml` / `descriptionText`). The tree page outputs `descriptionHtml` through
  `v-html`; **meta / OG / Twitter and the Product JSON-LD must use `descriptionText`**, the
  flattened one-liner, never the raw markdown. Unicode bullets (`•`, `‣`, `·`, …) are rewritten to
  `-` before parsing, otherwise they are not list markers and the whole block collapses into one
  paragraph. Internal links stay in the same tab, external ones get `target="_blank" rel="noopener"`.
- **A service's `description` is markdown too** (since 26.12.2026) and goes through the same
  `server/utils/markdown.ts`: `fetchServices()` caches the **raw** list, `fetchServicesWithHtml()`
  renders outside the cache (so changing the parser never serves stale HTML) and returns
  `descriptionHtml` *instead of* the raw string — `/services` is the only consumer, and its
  `meta description` is hand-written in code, so there is no `descriptionText` here.
  Keep the render **outside** `defineCachedFunction`, same as for trees.
- **A tree's `style` field must exactly match one of the 14 titles** in `shared/data/styles.ts`
  (case-insensitive). Anything else renders as plain text on the tree page and the tree
  silently disappears from all style pages.
- **Adding a 15th style requires edits in two places**: `shared/data/styles.ts` *and* the local
  `getShortDescription()` map inside `app/components/StyleGuide.vue`. Also update
  `public/llms.txt` by hand.
- **Page `<title>` must not include the site suffix.** `nuxt.config.ts` has
  `titleTemplate: '%s | My Bonsai'`. Setting `title: 'Foo | My Bonsai'` yields
  `Foo | My Bonsai | My Bonsai`.
- **Prose language of this repo is Russian** (`AUDIT_REPORT.md`, code comments, `docs/`).
  UI copy and SEO metadata are English. Commit messages are short and lowercase-ish
  (`add: …`, `fix: …`, `feat: …`) — match `git log`.
- Comments explain *why*, not *what*. The existing ones are Russian; keep new ones consistent.

## SEO surface (easy to break)

- Sitemap is served at **`/main-sitemap.xml`** — `/sitemap.xml` returns **404** on purpose
  (`sitemapName: 'main-sitemap.xml'`). Search Console points at the former.
- `/robots.txt` is generated by `@nuxtjs/robots`, which merges `public/_robots.txt`
  (the underscore is the module's convention, the file is **not** stray) with the sitemap line.
- JSON-LD is emitted from seven different places — `Breadcrumb.vue` (BreadcrumbList),
  `bonsai/index.vue` (ItemList), `index.vue` (ItemList over the Latest Additions showcase —
  a summary page must carry `ItemList`, not `Product`), `bonsai/[slug].vue` (Product, via
  `useJsonld`), `articles/index.vue` (ItemList over the current pagination page, via a
  `useHead(() => …)` **getter** so it survives client-side `?page=` navigation),
  `articles/[slug].vue` (Article, via `useJsonld`), `useOrganizationJsonld` (Organization,
  on `/`, `/contacts`, `/services` **and every `/bonsai/[slug]`** — those pages show the same
  contacts in a `<BonsaiContacts>` block, so the markup matches what is visible).
  The homepage's **Latest Articles** block deliberately carries no `ItemList` — the list is
  already marked up on `/articles`, and one page-level ItemList (Latest Additions) is enough.
- Every page hand-writes its full OG + Twitter + canonical block in `useHead`. There is no
  shared helper — when adding a page, copy the pattern from `app/pages/services.vue`.
  Article pages use `og:type: 'article'` plus `article:published_time` / `article:modified_time`.
- `public/llms.txt` is a hand-maintained summary for LLM crawlers; it is not generated.

Detail: [`docs/seo.md`](docs/seo.md).

## Gotchas

- `nuxt.config.ts` holds the site URL **twice** (`runtimeConfig.public.siteUrl` and `site.url`).
  They are independent; change both.
- **Vercel Analytics must be wired up exactly once** — via the `@vercel/analytics` +
  `@vercel/speed-insights` modules in `nuxt.config.ts`. It used to *also* be injected by a
  manual `app/plugins/vercel.client.ts`, which duplicated both SDKs in the client bundle;
  that plugin is deleted. Do not reintroduce a manual `inject()` / `injectSpeedInsights()`
  plugin. Verify with the bundle check in [`docs/operations.md`](docs/operations.md)
  (the `@vercel/analytics` marker must appear **once** across `.output/public/_nuxt/*.js`).
- `app/plugins/loader.client.ts` adds a deliberate **200 ms delay before and 200 ms after every
  client-side navigation** to show the fullscreen loader. This is known and intentionally
  un-fixed for now — do not "optimize" it without asking.
  ⚠️ The overlay is hidden from **`page:loading:end`**, *not* from `router.afterEach` (fixed
  16.12.2026 — do not revert). `afterEach` fires when the route is confirmed, but the new page's
  `async setup` (`await useFetch`) is still pending, and Suspense keeps the **old** page on screen
  until it resolves — so the loader lifted to reveal the page the user had just left.
  `page:loading:end` is called from that same Suspense's `onResolve`, i.e. after the new page has
  rendered (Nuxt's own `useLoadingIndicator` uses exactly this pair). `vue:error` / `app:error`
  hide it too: a page that throws `createError` never reaches `onResolve`, and the overlay must
  not stay forever on top of `error.vue`. One shared `hideTimer` is cleared on show, so a stale
  timeout cannot lift the overlay in the middle of the next navigation.
- `app/stores/loader.ts` starts with `loaderState = true`, so the overlay is visible during the
  first paint. On that first (hydrating) navigation it is lifted by `router.afterEach` guarded
  with `nuxtApp.isHydrating` — the SSR HTML is already in the DOM there, so waiting for
  `page:loading:end` would only delay it.
- Changing the style dropdown **navigates** (`router.push('/bonsai/style/…')`) rather than
  filtering in place. `bonsai/style/[slug].vue` therefore reads `route.params.slug` through a
  `computed`, so style→style navigation does not remount the page.
- Facet counts in `useBonsaiFilters` deliberately ignore their own filter's current value
  (standard faceted search). On a style page all 14 styles are listed, with empty ones `disabled`.
- The homepage has two `<BonsaiShowcase>` blocks: **Latest Additions** (6 newest *available*
  trees, `linked` → renders full `BonsaiCard`s, price and specs included) before `<StyleGuide>`,
  and **Bonsai in Progress** (3 newest `bonsaiInProgress` entries, not clickable, gallery-style
  Swiper with arrows over all photos, media box `aspect-ratio: 3 / 4` for phone portraits)
  between `<StyleGuide>` and the CMS rich text. Keep that order. Do not re-simplify the linked
  card — it must look exactly like the catalog one.
  Order since 01.12.2026: Latest Additions → `<StyleGuide>` → Bonsai in Progress →
  **`<ArticleShowcase>` (Latest Articles, 3 newest)** → CMS rich text.
- **The `bonsaiInProgress` content type was created by hand in the CMS UI on 22.11.2026**
  (`title` Text, display field + `images` Media, several files). Any *new* content type has to be
  created the same way — the Delivery API is read-only. The fetcher still swallows **every**
  Contentful error and returns `[]`, so `/api/bonsai-in-progress` always answers `200` and the
  section renders nothing while no entry is published (`v-if` on empty `items`). That is
  intentional: a missing announcement must never 500 the homepage. Do not "fix" the empty catch.
- ⚠️ **The `articles` content type is still NOT created in Contentful (as of 01.12.2026).**
  The code is written against this schema and must be matched exactly in the CMS UI:
  content type id `articles`, `title` Text (display field, required), `image` Media
  (**one** file), `text` Rich text, `description` Text (optional — a ready-made excerpt).
  Until it exists, `/api/articles` answers `200 {"items":[]}`, `/articles` shows its empty
  state, the homepage block renders nothing and the sitemap gains only `/articles` itself.
  `server/utils/article.ts` swallows every Contentful error for that reason — same rule as
  above: do not "fix" the empty catch. Entries must be **published**; drafts are invisible.
- `Latest Additions` filters out `sold` trees on purpose — as of 22.11.2026 the seven newest
  entries are all sold, so an unfiltered block would show six SOLD cards. It sorts by
  `createdAt` (added to `NormalizedBonsai`), not `updatedAt`: editing a price must not make a
  tree look new.
- `ImageLightbox` closes on Esc and returns focus, but has **no Tab focus trap**.
- `NavigationIcon.vue` hardcodes `fill="#BC002D"` — it does **not** follow `--accent-color`.
- Content containers need `position: relative; z-index: 2`, otherwise they render *under* the
  two decorative `decor-icon.svg` images placed in `layouts/default.vue`.
- Build output bundles `sharp` for the **build machine's** architecture (`darwin-arm64` locally).
  Build and deploy on the same architecture, or the image pipeline breaks at runtime.
- Unknown routes have no catch-all page; Nuxt returns a real **404** status and renders
  `app/error.vue` (verified).
- **Anything `Breadcrumb.vue` needs must be in `route.meta` *before* the layout renders.**
  The layout puts `<Breadcrumb />` *before* `<slot />`, so a page that assigns
  `route.meta.breadcrumbTitle` in its own `setup` is too late — the SSR HTML (what Google
  reads) falls back to the raw slug. `bonsai/[slug].vue` sets it from inline
  `definePageMeta` middleware instead. Any new dynamic crumb must do the same.
- `useFetch` with an explicit `key` is **not** deduplicated within a single SSR pass (the
  default `getCachedData` reads `nuxtApp.static.data`, not `payload.data`), so the middleware
  and the page each run `/api/bonsais/[slug]` once. That is cheap — the second call is a local
  Nitro request served from `defineCachedFunction` — but do not assume one call.
- **`articles/[slug].vue` sets `definePageMeta({ key: route => route.path })`.** Its
  "Other Articles" block links article→article, which is the *same* route record, so without a
  new key the component is reused and keeps showing the previous article. The `key` is what
  makes reading `route.params.slug` once (as a `const`) safe here — unlike
  `bonsai/style/[slug].vue`, which has no such links and reads the slug through a `computed`.
- **`/api/articles` returns summaries without `text`** (`fetchArticleSummaries()`); only
  `/api/articles/:slug` carries the rich-text body. Do not "simplify" this into one endpoint —
  the homepage block and the list would then ship every article body in their payload.
  `fetchArticleSummaries()` also flips the order to newest-first (`fetchArticles()` must stay
  ascending by `sys.createdAt` for deterministic slug assignment) and maps before sorting, so
  the cached array is never mutated in place.
- **Style pages carry a related-articles block** (added 16.12.2026) fed by
  `/api/articles/by-style/:slug` — max 6, newest-first, no `ItemList` (those articles are already
  marked up on `/articles`). Relevance is **not** stored in the CMS: `normalizeArticle()` derives
  `styles: string[]` from the `hyperlink` nodes in the body (`INLINES.HYPERLINK` — a hyperlink is
  an *inline*, `BLOCKS.HYPERLINK` does not exist) matching `/bonsai/style/<slug>`, each slug
  validated against `stylesData`. Deleting a style link from an article removes that article from
  the style page. `styles` deliberately stays off `NormalizedArticleSummary`, so the shared
  `articles` payload does not grow.
  ⚠️ `useArticlesByStyle(slug)` must keep **both** its url and its `key` as **getters**: the style
  page is not remounted on style→style navigation, and a static `key` would keep showing the
  previous style's articles.
- **Tree pages carry a similar-trees block** (added 19.12.2026): `<BonsaiShowcase linked>` right
  under `<BonsaiContacts>`, fed by `useSimilarBonsais(bonsai)` — up to 3 *available* trees, no
  extra request (the shared `bonsais` payload, key `bonsais`). Similarity = Dice coefficient
  over `slugify(title)` tokens + 1 same genus (first token) + 0.5 same `style` + 0.25 same tag;
  sold trees and the tree itself are excluded, sort is stable descending, `slice(0, 3)`. The
  style/tag tiers are what keep a conifer page from offering deciduous trees and give sold-only
  genera their 3 cards; an empty selection hides the block (the showcase's own `v-if`).
- **Article pagination lives in the query** (`?page=N`, 9 per page) and must stay there:
  each slice is a crawlable URL with a self-referencing canonical, and the links are real
  `<NuxtLink>`s, not buttons. Junk params (`?page=abc`, `?page=0`) fall back to page 1 and are
  collapsed by that canonical; an out-of-range `?page=N` is a real **404**.
- **`RichText.vue` distinguishes internal from external links** (`isInternalUrl`, added
  01.12.2026). Relative and same-origin links render *without* `target="_blank"` — that is what
  makes links to trees/sections inside article bodies usable internal links. External ones keep
  `target="_blank" rel="noopener"`; unsafe protocols (`javascript:`) render as plain text.
- **Rich-text `nodeType` values are the SDK constants, not HTML tags.** A bulleted list is
  `unordered-list`, not `ul` — `documentToHtmlString` silently drops any node it does not
  recognise, so a typo loses the block without an error.
- Article bodies are wrapped in `.article__body` (max-width 800 px) instead of restyling
  `.rich-text`: both selectors are scoped single classes, so overriding `max-width` from the page
  would depend on chunk order. Constrain from the outside.
- `formatLongDate()` in `shared/utils/format-date.ts` formats dates by hand in **UTC**. Do not
  swap it for `Intl.DateTimeFormat` — server and browser locales can differ, which produces a
  hydration mismatch on every article date.

## Dead code / known debt

Do not rely on these, and do not "fix" them silently — see
[`docs/audit-status.md`](docs/audit-status.md) for the full open/closed list from
`AUDIT_REPORT.md` plus newer findings (N1–N14). **Closed so far:** N1 (duplicate Vercel SDK),
N2 (ESLint not configured), N13 (breadcrumb slug), N14 (type errors) and the determinism half
of N10.

- `useContentfulPreview()` in `server/utils/contentful.ts` is never called; preview mode is
  not wired to any route or query param.
- ~~`shared/utils/contentful-image.ts` accepts `fit` and `q`, but only `w`/`h`/`q` are ever
  passed.~~ **Closed 01.12.2026** — the article cards (`fit: 'crop'`, `800×600`) and the
  article `og:image` (`1200×630`) use `fit`; all options are now exercised.
- `app/assets/css/main.css` still defines `.bonsai__grid-item`, `.bonsai__item-*`,
  `.bonsai__slider*` — unused since the card/catalog refactor. Its global `.bonsai__grid`
  is overridden by the scoped one in `BonsaiCatalog.vue`.
- `variables.css` declares `--font-size-base`, `--h1-size`, `--h2-size`, `--content-padding`
  under the 767 px media query; nothing consumes them (the same values are hardcoded in
  `main.css`).
- `@nuxt/image` is registered as a module but `<NuxtImg>`/`<NuxtPicture>` appear nowhere.
  It still costs ~24 MB of build output via `sharp`.
- `currentPopupAlt` in `gallery.vue` is passed to the lightbox but never reassigned, so the
  enlarged image always has a generic alt.
- **11 of 32 tree URLs carry a `sys.id` suffix** (`larix-QEGg`, `larix-lx9V`, `cedrus-g2Jj`, …) —
  Contentful holds 32 entries under only 21 distinct titles (7 contested bases: `larix`, `cedrus`,
  `taxus-baccata`, `abies-nordmanniana`, `prunus-lusitanica`, `juniper-blue-alps`,
  `juniper-media-pfitzeriana-aurea`). Which entry wins the clean slug is **deterministic**
  (`order: ['sys.createdAt']`, oldest wins) and a suffix never moves once assigned, but the
  underlying duplication remains: those 7 groups are probably accidental duplicate entries in
  the CMS. Removing the suffixes entirely means de-duplicating the data, not changing code.
  See N10.
- `npm audit` reports 45 vulnerabilities (3 critical, 18 high). `npm audit fix` has **not**
  been run — it would churn the lockfile and may break the Nuxt 4 peer-dep graph that
  `legacy-peer-deps` is holding together.
- `AUDIT_REPORT.md` is dated **2026-09-12** and roughly half of its findings have since been
  fixed. Its content counts (37 trees / 17 sold) are also stale — the live figures are
  **32 trees / 20 sold**. Read `docs/audit-status.md` before trusting it.

## Docs index

| File | Contents |
|---|---|
| [`docs/README.md`](docs/README.md) | Index and reading order |
| [`docs/architecture.md`](docs/architecture.md) | Layers, request lifecycle, data flow, caching |
| [`docs/content-model.md`](docs/content-model.md) | Contentful content types, fields, slugs, images |
| [`docs/routes-and-pages.md`](docs/routes-and-pages.md) | Every route: data source, SEO, components |
| [`docs/components.md`](docs/components.md) | Component reference: props, emits, behaviour |
| [`docs/seo.md`](docs/seo.md) | Meta, JSON-LD, sitemap, robots, llms.txt |
| [`docs/styling.md`](docs/styling.md) | Design tokens, breakpoints, fonts, global CSS |
| [`docs/operations.md`](docs/operations.md) | Build, env, deploy, smoke tests, troubleshooting |
| [`docs/audit-status.md`](docs/audit-status.md) | `AUDIT_REPORT.md` findings: fixed vs still open |
