# AGENTS.md — My Bonsai

Agent-facing guide to this repository. Human-oriented detail lives in [`docs/`](docs/).

## What this is

Marketing site + catalog for **my-bonsai.eu**, a bonsai shop in Ireland that ships across
Ireland and Europe. There is **no checkout and no cart** — a visitor picks a tree and
contacts the shop by phone / email / social. Sold trees stay in the catalog flagged `SOLD`.

All editable content (trees, homepage text, gallery, services, contacts) lives in
**Contentful**. The only content that lives in code is the 14 bonsai *style* pages
(`shared/data/styles.ts`) — those are static for SEO reasons.

## Stack

Nuxt 4 (SSR, `srcDir: app/`) · Vue 3 · TypeScript · Pinia · Swiper · Contentful Delivery API ·
Nitro server routes · deployed as a Node server (Vercel).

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

**There is no test suite.** Verification before committing is:

```bash
npm run lint         # → "✖ N problems (0 errors, N warnings)" — warnings are expected, errors are not
npm run typecheck    # → clean, exit 0
npm run build        # → must finish with "✨ Build complete!"
```

Then smoke-test the built server (routes, sitemap, robots) — see
[`docs/operations.md`](docs/operations.md) for the exact curl script and the reference output.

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
- The remaining warnings are **known and accepted**: ~19 `no-explicit-any` plus one
  `vue/no-v-html` for Contentful rich text. New warnings should be fixed, not added.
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
  Default format is `webp`. Always set `loading="lazy"` except for the first slide above the fold.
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
- JSON-LD is emitted from five different places — `Breadcrumb.vue` (BreadcrumbList),
  `bonsai/index.vue` (ItemList), `index.vue` (ItemList over the Latest Additions showcase —
  a summary page must carry `ItemList`, not `Product`), `bonsai/[slug].vue` (Product, via
  `useJsonld`), `useOrganizationJsonld` (Organization, on `/` and `/contacts`).
- Every page hand-writes its full OG + Twitter + canonical block in `useHead`. There is no
  shared helper — when adding a page, copy the pattern from `app/pages/services.vue`.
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
- `app/stores/loader.ts` starts with `loaderState = true`, so the overlay is visible during the
  first paint until the router's first `afterEach`.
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
- **The `bonsaiInProgress` content type was created by hand in the CMS UI on 22.11.2026**
  (`title` Text, display field + `images` Media, several files). Any *new* content type has to be
  created the same way — the Delivery API is read-only. The fetcher still swallows **every**
  Contentful error and returns `[]`, so `/api/bonsai-in-progress` always answers `200` and the
  section renders nothing while no entry is published (`v-if` on empty `items`). That is
  intentional: a missing announcement must never 500 the homepage. Do not "fix" the empty catch.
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

## Dead code / known debt

Do not rely on these, and do not "fix" them silently — see
[`docs/audit-status.md`](docs/audit-status.md) for the full open/closed list from
`AUDIT_REPORT.md` plus newer findings (N1–N14). **Closed so far:** N1 (duplicate Vercel SDK),
N2 (ESLint not configured), N13 (breadcrumb slug), N14 (type errors) and the determinism half
of N10.

- `useContentfulPreview()` in `server/utils/contentful.ts` is never called; preview mode is
  not wired to any route or query param.
- `shared/utils/contentful-image.ts` accepts `fit` and `q`, but only `w`/`h`/`q` are ever passed.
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
