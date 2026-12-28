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
app/composables/*.ts  useBonsais, useBonsai, useBonsaiInProgress, useArticles, useArticle, useGallery, useServices, useContacts, useMainPage
      │
      ▼
app/pages/*.vue       useHead (SEO) + логика страницы
      │
      ▼
app/components/*.vue  BonsaiCatalog / BonsaiCard / BonsaiShowcase / ArticleCard / ArticleShowcase /
                      SelectFilter / RichText / ImageLightbox …
```

Общий код клиента и сервера — в `shared/` (алиас `#shared`): данные стилей, типы, slugify,
хелпер для URL изображений Contentful и форматтер дат.

## Ключевые команды

```bash
npm install        # .npmrc: legacy-peer-deps=true — обязательно
npm run dev        # http://localhost:3000
npm run build      # продуцирует .output/
npm run preview    # запускает .output/
npm run lint       # ESLint: 0 errors, warning'и допустимы
npm run typecheck  # vue-tsc: должно быть чисто
```

**Тесты** работают на вымышленных данных без ключей Contentful. Используй Node 24.
Для быстрой проверки запусти `npm test`, для проверки со сборкой — `npm run test:check`.
Для полного прогона один раз выполни `npx playwright install chromium`, затем
`npm run test:all`. [План покрытия и диагностика](operations.md#автоматические-тесты).

`eslint.config.mjs` импортируется из `.nuxt/`, поэтому на свежем клоне перед `npm run lint`
нужно один раз выполнить `npm run dev` или `npm run build`.

## Проверенные факты (сборка от 01.12.2026)

- `npm run lint` → `0 errors, 20 warnings`; `npm run typecheck` → чисто, exit 0.
- `npm run build` завершается успешно, объём `.output` ≈ 24.3 MB.
- Все маршруты отдают ожидаемые коды: `/`, `/bonsai`, `/bonsai/style/moyogi`, `/articles`,
  `/articles?page=2`, `/services`, `/gallery`, `/contacts`, `/llms.txt` → **200**;
  `/bonsai/style/nope`, `/articles/nope`, `/articles?page=` вне диапазона и любой неизвестный
  путь → **404**.
- В `/main-sitemap.xml` **52 URL** = 32 дерева + 14 страниц стилей + 6 статических страниц
  (`/`, `/bonsai`, `/articles`, `/services`, `/gallery`, `/contacts` — их добавляет сам
  `@nuxtjs/sitemap`). Страницы статей добавятся, когда в Contentful появится тип `articles`
  и первые опубликованные записи — пока их **0**.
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
