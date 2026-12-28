# My Bonsai

Сайт-каталог бонсай для **[my-bonsai.eu](https://my-bonsai.eu)** — магазина японских бонсай
в Ирландии с доставкой по Ирландии и Европе.

Корзины и оплаты нет: посетитель выбирает дерево и связывается с магазином через страницу
контактов. Проданные деревья остаются в каталоге с плашкой `SOLD`.

Контент (деревья, текст главной, галерея, услуги, контакты) хранится в **Contentful**.
В коде живут только 14 страниц стилей бонсай — они статические ради SEO.

## Стек

Nuxt 4 (SSR) · Vue 3 · TypeScript · Pinia · Swiper · Contentful Delivery API · Nitro · Vercel

## Быстрый старт

```bash
npm install      # .npmrc задаёт legacy-peer-deps=true — это обязательно
npm run dev      # http://localhost:3000
```

### Переменные окружения

В корне нужен файл `.env` (в git не попадает; готового `.env.example` в репозитории пока
нет — состав переменных описан ниже и в `nuxt.config.ts → runtimeConfig`):

```
NUXT_CONTENTFUL_SPACE=
NUXT_CONTENTFUL_ACCESS_TOKEN=
NUXT_CONTENTFUL_PREVIEW_ACCESS_TOKEN=   # объявлена, но не используется
NUXT_CONTENTFUL_ENVIRONMENT=master
NUXT_PUBLIC_SITE_URL=https://my-bonsai.eu
```

Без первых двух любая страница, зависящая от CMS, отдаст 500. Токены доступны только
серверу и не попадают в клиентский бандл.

### Команды

| Команда | Назначение |
|---|---|
| `npm run dev` | дев-сервер на `http://localhost:3000` |
| `npm run build` | прод-сборка в `.output/` |
| `npm run preview` | локальный запуск собранной версии |
| `npm run lint` | ESLint (ошибок быть не должно, warning'и допустимы) |
| `npm run lint:fix` | ESLint с автоисправлением |
| `npm run typecheck` | проверка типов через `nuxt typecheck` / `vue-tsc` |
| `node scripts/print-structure.mjs` | напечатать дерево исходников |

`npm run generate` не используется — сайт работает в SSR.

**Тесты** работают на вымышленных данных без ключей Contentful. Используй Node 24.
Для быстрой проверки запусти `npm test`, для проверки со сборкой — `npm run test:check`.
Для полного прогона один раз выполни `npx playwright install chromium`, затем
`npm run test:all`. [План покрытия и диагностика](docs/operations.md#автоматические-тесты).

Перед первым `npm run lint` на свежем клоне нужно один раз выполнить `npm run dev` или
`npm run build`: конфигурация `eslint.config.mjs` импортируется из `.nuxt/`.

## Структура

```
app/                  Vue-приложение
├── pages/            маршруты: index, bonsai/{index,[slug],style/[slug]}, services, gallery, contacts
├── components/       Header, Navigation, Breadcrumb, Footer, RichText, ImageLightbox,
│                     Loading, StyleGuide, product/{BonsaiCatalog,BonsaiCard,SelectFilter}, svg/
├── composables/      useBonsais, useBonsai, useBonsaiFilters, useMainPage, useGallery,
│                     useServices, useContacts, useJsonld, useOrganizationJsonld
├── layouts/          default.vue
├── plugins/          loader.client.ts
├── stores/           loader.ts (Pinia)
└── assets/css/       variables.css (токены), main.css (глобальные стили)

server/               Nitro
├── api/              /api/{bonsais,bonsais/[slug],main-page,gallery,services,contacts}
│                     + /api/__sitemap__/urls
└── utils/            Contentful-клиент, фетчеры, нормализация, кэш (5–15 мин)

shared/               общий код клиента и сервера (алиас #shared)
├── data/styles.ts    14 стилей бонсай + SEO-тексты
├── types/            NormalizedBonsai, FilterItem
└── utils/            slugify, contentful-image

public/               favicon'ы, шрифт misaki, header-*.webp, decor-icon.svg,
                      llms.txt, _robots.txt, site.webmanifest, файл верификации Google

docs/                 документация проекта (русский) — см. таблицу ниже
nuxt.config.ts        модули, runtimeConfig, site.url, titleTemplate
eslint.config.mjs     обёртка над генерируемым .nuxt/eslint.config.mjs
.npmrc                legacy-peer-deps=true — обязателен, не удалять
```

## Как это работает

```
Contentful → server/utils (fetch + нормализация + кэш) → server/api → composables (useFetch)
           → pages (SEO через useHead) → components
```

Данные запрашиваются на сервере во время SSR и приезжают в браузер вместе с HTML — повторного
запроса на клиенте нет. Ключевая особенность: **слаги деревьев не хранятся в CMS**, они
вычисляются из `title`, поэтому переименование дерева меняет его URL.

## Документация

| Документ | Содержание |
|---|---|
| [`AGENTS.md`](AGENTS.md) | Краткий гайд: команды, конвенции, подводные камни, мёртвый код |
| [`docs/README.md`](docs/README.md) | Оглавление и порядок чтения |
| [`docs/architecture.md`](docs/architecture.md) | Слои, жизненный цикл запроса, кэширование |
| [`docs/content-model.md`](docs/content-model.md) | Contentful: content types, поля, слаги, изображения |
| [`docs/routes-and-pages.md`](docs/routes-and-pages.md) | Все маршруты, фильтры каталога, SEO каждой страницы |
| [`docs/components.md`](docs/components.md) | Справочник компонентов: props, emits, поведение |
| [`docs/seo.md`](docs/seo.md) | Мета-теги, JSON-LD, sitemap, robots, llms.txt |
| [`docs/styling.md`](docs/styling.md) | Токены, брейкпоинты, шрифты, глобальный CSS |
| [`docs/operations.md`](docs/operations.md) | Сборка, окружение, деплой, смоук-тесты, troubleshooting |
| [`docs/audit-status.md`](docs/audit-status.md) | Статус находок аудита + новые известные проблемы |
| [`AUDIT_REPORT.md`](AUDIT_REPORT.md) | Исходный аудит от 12.09.2026 (частично устарел — см. статус) |

Перед правками стоит прочитать `docs/audit-status.md`: примерно половина пунктов старого
аудита уже закрыта, а часть описанного там кода больше не существует.
