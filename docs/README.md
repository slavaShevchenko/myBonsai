# Документация проекта My Bonsai

Сайт-каталог бонсай **my-bonsai.eu** (Ирландия, доставка по Ирландии и Европе).
Nuxt 4 + Contentful. Корзина и оплата отсутствуют — покупатель выбирает дерево и связывается
с магазином через страницу контактов.

> Краткий агент-гайд (команды, конвенции, gotchas) — в [`../AGENTS.md`](../AGENTS.md).
> Исторический аудит (12.09.2026) — в [`../AUDIT_REPORT.md`](../AUDIT_REPORT.md);
> его актуальный статус и новые находки — в [`audit-status.md`](audit-status.md).

## Порядок чтения

| # | Документ | О чём |
|---|---|---|
| 1 | [`architecture.md`](architecture.md) | Слои приложения, жизненный цикл запроса, поток данных, кэширование |
| 2 | [`content-model.md`](content-model.md) | Contentful: content types, поля, слаги, изображения, env |
| 3 | [`routes-and-pages.md`](routes-and-pages.md) | Все маршруты: источник данных, SEO, используемые компоненты |
| 4 | [`components.md`](components.md) | Справочник компонентов: props, emits, поведение |
| 5 | [`seo.md`](seo.md) | Мета-теги, JSON-LD, sitemap, robots, llms.txt |
| 6 | [`styling.md`](styling.md) | Дизайн-токены, брейкпоинты, шрифты, глобальный CSS |
| 7 | [`operations.md`](operations.md) | Сборка, окружение, деплой, смоук-тесты, troubleshooting |
| 8 | [`audit-status.md`](audit-status.md) | Что из аудита уже исправлено, а что ещё открыто |

## За 60 секунд

```
Contentful CMS
      │  (Delivery API, сервер)
      ▼
server/utils/*.ts     fetch + нормализация + defineCachedFunction (5–15 мин)
      │
      ▼
server/api/*.get.ts   тонкие HTTP-обработчики
      │  (useFetch с явным key → SSR payload)
      ▼
app/composables/*.ts  useBonsais, useBonsai, useBonsaiInProgress, useGallery, useServices, useContacts, useMainPage
      │
      ▼
app/pages/*.vue       useHead (SEO) + логика страницы
      │
      ▼
app/components/*.vue  BonsaiCatalog / BonsaiCard / BonsaiShowcase / SelectFilter / RichText / ImageLightbox …
```

Общий код клиента и сервера — в `shared/` (алиас `#shared`): данные стилей, типы, slugify,
хелпер для URL изображений Contentful.

## Ключевые команды

```bash
npm install        # .npmrc: legacy-peer-deps=true — обязательно
npm run dev        # http://localhost:3000
npm run build      # продуцирует .output/
npm run preview    # запускает .output/
npm run lint       # ESLint: 0 errors, warning'и допустимы
npm run typecheck  # vue-tsc: должно быть чисто
```

**Тестов в проекте нет.** Доступные проверки — `lint`, `typecheck`, `build` плюс смоук-тест
curl'ом (см. [`operations.md`](operations.md)).

`eslint.config.mjs` импортируется из `.nuxt/`, поэтому на свежем клоне перед `npm run lint`
нужно один раз выполнить `npm run dev` или `npm run build`.

## Проверенные факты (сборка от 22.11.2026)

- `npm run lint` → `0 errors, 20 warnings`; `npm run typecheck` → чисто, exit 0.
- `npm run build` завершается успешно, объём `.output` ≈ 24.2 MB.
- Все маршруты отдают ожидаемые коды: `/`, `/bonsai`, `/bonsai/style/moyogi`, `/services`,
  `/gallery`, `/contacts`, `/llms.txt` → **200**; `/bonsai/style/nope` и любой неизвестный
  путь → **404**.
- В `/main-sitemap.xml` **51 URL** = 32 дерева + 14 страниц стилей + 5 статических страниц
  (`/`, `/bonsai`, `/services`, `/gallery`, `/contacts` — их добавляет сам `@nuxtjs/sitemap`).
- `/sitemap.xml` → **404** (sitemap намеренно переименован в `main-sitemap.xml`).
- `<title>` страницы дерева: `Abies Nordmanniana | My Bonsai` — двойного суффикса нет.
- `/robots.txt` генерируется модулем и содержит `Sitemap: https://my-bonsai.eu/main-sitemap.xml`.
- Крошки на странице дерева показывают название, а не slug — и визуально, и в `BreadcrumbList`
  (N13 закрыт).
- Слаги детерминированы: `order: ['sys.createdAt']`, чистый slug получает самая старая запись,
  остальные — суффикс из последних 4 символов собственного `sys.id` (`larix`, `larix-QEGg`,
  `larix-lx9V`). Из 32 деревьев **21** с чистым URL и **11** с id-суффиксом (N10 закрыт по коду).
- **4** адреса, исчезнувших при фиксации порядка выдачи, отдают **301** на новые
  (правила в `routeRules`, `nuxt.config.ts`); все 4 цели живые.
- Записей с хвостовым пробелом в `title` в выдаче API — **0** (`trim` в нормализаторе).
- Маркер `` `@vercel/analytics` `` встречается в клиентском бандле **один** раз (N1 закрыт).
