# Сборка, окружение, деплой

## Установка зависимостей

```bash
npm install
```

В корне лежит `.npmrc` с единственной строкой:

```
legacy-peer-deps=true
```

Это **обязательная** настройка, а не случайность: в `package.json` объявлены
`vue-router: ^5.2.0` и `pinia: ^4.0.3` при `nuxt: ^4.5.2`, и без
`legacy-peer-deps` npm падает на конфликте peer-зависимостей. Не удалять файл и не
запускать установку с `--no-legacy-peer-deps`.

Менеджер пакетов — npm, в репозитории лежит `package-lock.json`.

`postinstall` запускает `nuxt prepare`, который генерирует `.nuxt/` (типы, tsconfig'и,
автоимпорты). Без него IDE будет показывать несуществующие ошибки импортов.

## Команды

| Команда | Что делает |
|---|---|
| `npm run dev` | дев-сервер на `http://localhost:3000` с HMR и devtools |
| `npm run build` | прод-сборка в `.output/` (SSR, nitro preset `node-server`) |
| `npm run preview` | локальный запуск собранного `.output/` |
| `npm run lint` | ESLint по всему репозиторию |
| `npm run lint:fix` | то же с автоисправлением форматирования |
| `npm run typecheck` | `nuxt typecheck` — проверка типов через `vue-tsc` |
| `npm run generate` | статическая генерация — **не используется**, сайт работает в SSR |
| `node .output/server/index.mjs` | прямой запуск сервера; порт задаётся `PORT=<n>` |
| `node scripts/print-structure.mjs` | печатает дерево исходников (глубина ≤3, исключает `node_modules`, `.nuxt`, `.output`, `.git`, `dist`, `.cache`, `.data`) |

`scripts/print-structure.mjs` не привязан ни к одному npm-скрипту — запускать напрямую.

## Линт и проверка типов

Настроены 22.11.2026 (до этого их не было вовсе — см. N2 в [`audit-status.md`](audit-status.md)).

```bash
npm run lint        # ожидается: ✖ N problems (0 errors, N warnings)
npm run typecheck   # ожидается: чисто, exit 0
```

### Как устроен ESLint

`'@nuxt/eslint'` зарегистрирован в `nuxt.config.ts → modules`, конфигурация —
`eslint.config.mjs` в корне:

```js
import withNuxt from './.nuxt/eslint.config.mjs'
export default withNuxt({ ignores: [...] }, { rules: {...} })
```

Отсюда первое следствие: **конфиг импортируется из `.nuxt/`, которого нет на свежем клоне.**
Перед `npm run lint` нужно один раз выполнить `npm run dev` или `npm run build`, иначе Nuxt
не сгенерирует `eslint.config.mjs` и линт упадёт с ошибкой импорта.

Ослаблены три правила, каждое с комментарием в конфиге:

| Правило | Значение | Причина |
|---|---|---|
| `vue/multi-word-component-names` | `off` | Автоимпорт с `pathPrefix: false` уже гарантирует уникальность имён; `Header`, `Footer`, `Loading` — осознанная конвенция |
| `vue/no-multiple-template-root` | `off` | Правило из набора `vue2-essential`. Во Vue 3 несколько корневых узлов легальны, `layouts/default.vue` на этом построен |
| `@typescript-eslint/no-explicit-any` | `warn` | `any` остался на границе с Contentful; warning оставляет долг видимым, не блокируя lint |

**Эталонный результат на 22.11.2026: `0 errors, 18 warnings`**
(17 × `no-explicit-any` + 1 × `vue/no-v-html` за rich-text из Contentful).
Ошибок быть не должно; новые warning'и лучше чинить, а не добавлять.

### Как устроен typecheck

`npm run typecheck` → `nuxt typecheck` → `vue-tsc`. Проверяются сгенерированные
`.nuxt/tsconfig.*.json`, в которых включены `strict: true` **и `noUncheckedIndexedAccess: true`**.

Практические следствия, на которые спотыкаются чаще всего:

- `arr[0]` имеет тип `T | undefined`, даже если длина массива проверена. Нужны `?.` или `?? fallback`.
- `computed` не сохраняет сужение типа через `if (!x) throw` — внутри замыкания TS снова
  видит `T | null`. Лечится локальной `const` после гарда.
- В `server/` нельзя импортировать автоимпорты Nitro из `#imports` (`TS2305`):
  `defineSitemapEventHandler`, `asSitemapUrl`, `defineCachedFunction`, `useRuntimeConfig` —
  глобальные, они объявлены в `.nuxt/types/nitro-imports.d.ts`.

⚠️ **TypeScript закреплён на 5.x** (`^5.9.3`). `npm install -D typescript` без версии тянет
`typescript@7`, на котором `typescript-eslint` падает с
«typescript-eslint does not support TS 7.0». Обновлять только после проверки совместимости.

### Что ловит только сборка

```bash
npm run build      # должно закончиться "✨ Build complete!"
```

Сборка прогоняет транспиляцию и Vite-бандлинг: ловит синтаксические ошибки, несуществующие
импорты и ошибки в шаблонах Vue. Проверку типов она **не** заменяет — `build` проходит и с
неверными типами, поэтому `typecheck` нужен отдельно.

## Автоматические тесты

Проверено на Node 24.18.0 и npm 11.16.0. Для серверных тестов нужен Node с
`node:module.registerHooks`. Используй Node 24, в том числе в CI. На свежем клоне
выполни `npm ci`. Команда устанавливает devDependencies и запускает `nuxt prepare`.
Ключи Contentful для автоматических тестов не нужны.

| Команда | Когда запускать |
|---|---|
| `npm test` | После правки функции, компонента или страницы. Vitest без сборки |
| `npm test -- tests/unit/views.test.mjs` | Только страницы и компоненты |
| `npm run test:coverage` | Измерить покрытие и проверить пороги |
| `npm run test:check` | ESLint → проверка типов → Vitest с покрытием → сборка → серверные тесты |
| `npm run test:ssr` | Повторить проверки существующей сборки без открытия порта |
| `npm run test:e2e` | Проверить существующую сборку в Chromium |
| `npm run test:all` | Весь `test:check`, затем Playwright |

Для браузерных тестов один раз после установки или обновления Playwright выполни
`npx playwright install chromium`. На Linux в CI используется
`npx playwright install --with-deps chromium`. В `.github/workflows/tests.yml` полный
прогон настроен на push и pull request, доступ к репозиторию только на чтение.

### План покрытия по рискам

| Область | Что проверяем | Где искать проверки |
|---|---|---|
| Индексируемые URL | Диакритика, удаление дубля, регистр суффикса, порядок CMS, все 14 стилей, четыре 301 с живыми целями, 404 | `unit/shared.test.mjs`, `unit/server.test.mjs`, `ssr/site.test.mjs` |
| Contentful и API | Параметры SDK, типы контента, вложенные и потерянные медиа, необязательные поля, анонсы, подробные ответы, ошибки коллекций | `unit/server.test.mjs`, `ssr/fallback.test.mjs` |
| Каталог | Счётчики без собственного фильтра, сочетания условий, переходы по стилям, SOLD, рекомендации, стабильная сортировка | `unit/app.test.mjs`, `unit/views.test.mjs` |
| Связь с магазином | Каналы, номера, сообщения о доступности и о похожем дереве, URL и тема письма, контакты в Organization | `unit/shared.test.mjs`, `unit/views.test.mjs`, `ssr/site.test.mjs` |
| Статьи и услуги | UTC, разбиение по 9, обновление ItemList, смена статей, ссылки на стили, порядок услуг, Markdown, Rich Text, экранирование | `unit/`, `ssr/site.test.mjs` |
| Интерфейс | Блоки главной, загрузка, состояния ошибок, таймеры Pinia, меню и клавиатура, лайтбокс и прокрутка | `unit/app.test.mjs`, `unit/views.test.mjs` |
| SSR и SEO | Заголовки, canonical, Open Graph, Twitter, JSON-LD, крошки, robots, llms, полный набор URL в XML, маркеры SDK Vercel | `ssr/site.test.mjs`, `ssr/bundle.test.mjs` |
| Браузер | Выбор дерева и связь, проданные деревья, смена стилей, пагинация и статьи, Swiper, мобильное меню, возврат из 404 | `e2e/shop.spec.mjs` |

Пути в таблице указаны от `tests/`. Для регрессии сначала воспроизведи ошибку на
наиболее узком уровне. Изменения SEO проверяй также в серверном HTML, изменения
переходов и фокуса — в Chromium.

### Как устроено окружение

1. **Vitest** компилирует Vue через `@vitejs/plugin-vue`. В `tests/unit/setup.mjs`
   заданы автоимпорты и заглушка кеша. В тестах страниц Vue Test Utils монтирует
   компоненты в happy-dom. NuxtLink, Swiper и транспорт запросов заменены.
   Для проверки фильтров и таймеров используются настоящие Vue и Pinia.
2. **Серверные проверки** запускают `node --test`. В `tests/ssr/request.mjs` на время
   импорта `.output/server/index.mjs` перехватывается `Server.listen`.
   `node-mock-http` вызывает полученный обработчик Nitro внутри процесса. Проверяются
   реальные маршруты, сериализация и SSR до гидратации. Для сценария недоступной
   CMS используется отдельный процесс со своим кешем. Перед разбором HTML удаляются
   встроенные стили из-за ограничения парсера happy-dom.
3. **Playwright** сам запускает сборку на `127.0.0.1:3197`. Чужой сервер на этом
   порту не используется. Изображения тестового домена подменяются локальным SVG,
   внешние запросы браузера блокируются. Контакты проверяются по ссылкам без отправки
   писем, сообщений и звонков.

Для двух последних уровней `tests/register.mjs` заменяет импорт SDK `contentful`
только внутри процесса тестов. В `tests/cms.mjs` задан каталог из 9 деревьев и 11
статей. Вместе с 14 стилями и 6 статическими страницами он даёт ровно 40 URL.
При изменении фикстур сверяй ожидаемые адреса и связанные проверки. Не копируй
рабочие токены в тесты. Обычная сборка и запуск сайта используют настоящий SDK.

### Покрытие и ограничения

28.12.2026 прошли 139 тестов Vitest, 67 проверок сборки и 7 сценариев Playwright
в Chromium. Для запуска E2E потребовалось разрешение на запуск вне песочницы.
На странице 404 нет общего лоадера, поэтому перед нажатием Browse bonsai тест
дожидается окончания гидратации Nuxt. Видимая кнопка в SSR ещё не гарантирует
готовность обработчика клика.

| Метрика V8 | Результат | Минимум |
|---|---:|---:|
| Строки | 100% (978 из 978) | 99% |
| Инструкции | 99,19% | 98% |
| Функции | 99,07% | 98% |
| Ветви | 92,84% | 92% |

`vitest.config.mjs` задаёт общие пороги. При снижении ниже любого из них
`test:coverage` завершается с ошибкой. Открой `coverage/index.html` для просмотра
непройденных ветвей по файлам. Для машинного чтения есть `coverage/coverage-summary.json`.
Учитываются Vue-файлы в `app/`, TS в composables, plugins, stores, server, shared/data
и shared/utils. V8 считает исполняемый код. CSS, декларации типов, конфигурация
Nuxt и результаты отдельных процессов SSR и Playwright в проценты не входят.

Проценты не характеризуют качество вёрстки, доступность реальных изображений,
доставку сообщений, истечение TTL кеша, изменения данных Contentful и работу
Safari/Firefox. Для проверки реальных записей нужен отдельный смоук-тест ниже.

### Диагностика

- Нет `.output/server/index.mjs` или отображается старая версия — выполни `npm run build`.
- Ошибка `Expected Nitro node-server build` — проверь preset и формат сборки.
  После обновления Nitro или SDK проверь, что импорт `contentful` остаётся внешним.
- `EPERM` при открытии порта или запуске Chromium — выполни `npm run test:check`
  и отдельно запусти браузерную часть в среде с разрешённым localhost.
- Для отладки браузера используй `npm run test:e2e -- --headed`. При падении
  сценария открой сохранённую трассировку через `npx playwright show-trace <путь-к-trace.zip>`.
  Команда `npm run test:e2e -- --list` только перечисляет сценарии.
- Предупреждения Vue Router об отсутствующих маршрутах в тестах `/unknown` и
  `/sitemap.xml` ожидаемы. Код ответа должен быть 404.

## Смоук-тест собранного сервера

После `npm run build` стоит прогнать проверки маршрутов. Скрипт ниже запускает сервер,
опрашивает ключевые URL и гасит процесс **в рамках одной команды** — это важно, потому что
фоновый процесс, запущенный из отдельного вызова, обычно умирает вместе с оболочкой.

```bash
PORT=3112 node .output/server/index.mjs > /tmp/mb.log 2>&1 & SRV=$!
sleep 6

# Статусы маршрутов
for p in / /bonsai /bonsai/style/moyogi /bonsai/style/nope /articles "/articles?page=2" /articles/nope /services /gallery /contacts /api/bonsai-in-progress /api/articles /llms.txt; do
  printf "%-28s %s\n" "$p" "$(curl -s -o /dev/null -w '%{http_code}' "http://localhost:3112$p")"
done

# SEO-артефакты
echo "robots:";        curl -s http://localhost:3112/robots.txt
echo "sitemap URLs:";  curl -s http://localhost:3112/main-sitemap.xml | grep -o '<loc>' | wc -l
echo "sitemap.xml:";   curl -s -o /dev/null -w '%{http_code}\n' http://localhost:3112/sitemap.xml

kill $SRV
```

### Эталонные результаты (сборка от 22.11.2026, 32 дерева в CMS)

```
/                            200
/bonsai                      200
/bonsai/style/moyogi         200
/bonsai/style/nope           404
/articles                    200
/articles?page=2             200 (или 404, если статей меньше 10)
/articles/nope               404
/services                    200
/gallery                     200
/contacts                    200
/llms.txt                    200
/favicon.svg                 200
/api/nonexistent             404
/api/bonsai-in-progress      200  {"items":[…]}  ← записи типа bonsaiInProgress (на 23.11.2026 одна)
/api/articles                200  {"items":[…]}  ← записи типа articles, без поля text
/api/articles/nope           404
/robots.txt                  200
/sitemap.xml                 404   (ожидаемо — sitemap переименован)
/main-sitemap.xml            200

robots.txt:
# START nuxt-robots (indexable)
User-agent: *
Allow: /

Sitemap: https://my-bonsai.eu/main-sitemap.xml
# END nuxt-robots

sitemap URL count: 52 + N  (32 дерева + 14 стилей + 6 статических страниц + N статей)
```

Количество деревьев и статей в CMS меняется, поэтому сверять нужно не абсолютное число,
а структуру: `<loc>` = деревья + 14 стилей + N статей + 6 статических страниц, и
`/sitemap.xml` обязан отдавать 404.

`/api/articles` ведёт себя как `/api/bonsai-in-progress`: фетчер глотает любую ошибку
Contentful и возвращает `[]`, поэтому ответ `200 {"items":[]}` — норма, если тип `articles`
в CMS ещё не создан или статьи не опубликованы. `/articles` при этом отдаёт 200 с пустым
состоянием, а блок «Latest Articles» на главной не рендерится. На число `<loc>` пустой
раздел добавляет ровно один URL — сам `/articles` (его модуль находит как статический маршрут).

То же с `/api/bonsai-in-progress`: элементов столько, сколько **опубликованных** записей типа
`bonsaiInProgress` (не больше трёх — `limit: 3`). Ответ `200 {"items":[]}` тоже норма —
фетчер глотает любую ошибку Contentful, а блок на главной при пустом списке не рендерится.
Анонсы не попадают в sitemap, на число `<loc>` они не влияют.

```
<title> дерева:   Abies Nordmanniana | My Bonsai
<title> главной:  Buy Bonsai Trees in Ireland &amp; Europe | My Bonsai
```

Крошки на странице дерева — название, а не slug (проверка N13):

```
/bonsai/abies-nordmanniana
  visible: Home / Bonsai / Abies Nordmanniana
  jsonld : ["1:Home","2:Bonsai","3:Abies Nordmanniana"]
```

301-редиректы миграции URL — 4 правила, полный список и способ проверки в разделе
«Миграция URL и 301-редиректы»:

```
/bonsai/cedrus-LM2l                           301 -> /bonsai/cedrus
/bonsai/taxus-baccata-6vq4                    301 -> /bonsai/taxus-baccata
/bonsai/juniper-blue-alps-UZ5q                301 -> /bonsai/juniper-blue-alps
/bonsai/juniper-media-pfitzeriana-aurea-Ge0U  301 -> /bonsai/juniper-media-pfitzeriana-aurea
```

Отклонение числа URL в sitemap от 51 означает, что изменилось количество деревьев в CMS —
это нормально, но стоит свериться. Появление двойного суффикса в `<title>` — признак
регрессии в `titleTemplate`.

В логе сервера при запросе несуществующего маршрута печатается предупреждение
`[VUE_ROUTER_R0004] No match found for location with path "..."` (дважды — серверный и
клиентский проход). Это штатное поведение для 404, а не ошибка.

## Переменные окружения

`.env` в корне проекта, в git **не** попадает (`.gitignore` содержит `.env` и `.env.*`
с исключением `!.env.example`, но самого `.env.example` в репозитории нет — это стоит
исправить, создав файл-образец без реальных значений).

| Переменная | Обязательна | Default |
|---|---|---|
| `NUXT_CONTENTFUL_SPACE` | **да** | — |
| `NUXT_CONTENTFUL_ACCESS_TOKEN` | **да** | — |
| `NUXT_CONTENTFUL_PREVIEW_ACCESS_TOKEN` | нет | — (не используется) |
| `NUXT_CONTENTFUL_ENVIRONMENT` | нет | `master` |
| `NUXT_PUBLIC_SITE_URL` | нет | `https://my-bonsai.eu` |

Без первых двух **любая** страница, зависящая от CMS, упадёт в 500, а сборка при этом
пройдёт успешно (данные запрашиваются в рантайме, а не на этапе билда). То есть
`npm run build` не проверяет наличие окружения — проверять нужно смоук-тестом.

Токены доступны только серверу (`runtimeConfig`, не `runtimeConfig.public`) и не попадают
в клиентский бандл.

## Сборка и архитектура платформы

В конце сборки выводится предупреждение:

```
[@nuxt/image] ℹ sharp binaries have been included in your build for darwin-arm64.
                Make sure you deploy to the same architecture.
```

Модуль `@nuxt/image` кладёт в `.output` нативные бинарники `sharp` под архитектуру
**сборочной машины**. Локально это `darwin-arm64`; деплой на `linux-x64` требует сборки
в linux-окружении (что Vercel и делает сам). Если собирать вручную и переносить `.output`
на другую архитектуру — обработка изображений сломается в рантайме.

Объём `.output` ≈ **24.2 MB** (9.89 MB gzip), значительную часть занимает именно `sharp`.
При этом `<NuxtImg>` в коде не используется — см. ниже.

## Деплой

Явной конфигурации деплоя в репозитории **нет**: ни `vercel.json`, ни `nitro.preset` в
`nuxt.config.ts`, ни Dockerfile. Сборка даёт стандартный nitro `node-server`
(`.output/server/index.mjs`).

Косвенные признаки Vercel: подключены `@vercel/analytics` и `@vercel/speed-insights`,
в git-истории есть коммиты `feat: add Vercel Analytics and Speed Insights` и
`feat: add Vercel Analytics/Speed Insights with legacy-peer-deps`.

На Vercel проект поднимается автоматически по детекту фреймворка Nuxt: build command
`npm run build`, output `.output`, Node-рантайм. Все переменные `NUXT_*` нужно задать в
настройках проекта Vercel.

Домен — `https://my-bonsai.eu`; он зашит в трёх местах, которые должны совпадать:

1. `nuxt.config.ts → runtimeConfig.public.siteUrl` (canonical, OG, Organization JSON-LD);
2. `nuxt.config.ts → site.url` (sitemap, robots.txt);
3. `public/llms.txt` и `Footer.vue` — абсолютные ссылки, прописанные вручную.

## Миграция URL и 301-редиректы

Слаги деревьев **вычисляются из `title`**, а не хранятся, поэтому любое изменение заголовков,
порядка выдачи или алгоритма уникализации меняет URL. Все редиректы живут в
`nuxt.config.ts → routeRules`.

**22.11.2026 — фиксация порядка выдачи.** В `server/utils/bonsai.ts` появился
`order: ['sys.createdAt']`: чистый slug теперь всегда получает самая старая запись группы.
Раньше порядок не был задан, и одна и та же запись получала то чистый slug, то суффиксный —
на проде это наблюдалось вживую: `cedrus-LM2l` и `cedrus-g2Jj` периодически менялись местами.
Четыре суффиксных URL, живых и проиндексированных на момент правки, исчезли — их записи
выиграли чистый slug:

```ts
'/bonsai/cedrus-LM2l':                          { redirect: { to: '/bonsai/cedrus', statusCode: 301 } },
'/bonsai/taxus-baccata-6vq4':                   { redirect: { to: '/bonsai/taxus-baccata', statusCode: 301 } },
'/bonsai/juniper-blue-alps-UZ5q':               { redirect: { to: '/bonsai/juniper-blue-alps', statusCode: 301 } },
'/bonsai/juniper-media-pfitzeriana-aurea-Ge0U': { redirect: { to: '/bonsai/juniper-media-pfitzeriana-aurea', statusCode: 301 } },
```

Ещё четыре «чистых» URL (`/bonsai/cedrus`, `/bonsai/taxus-baccata`,
`/bonsai/juniper-blue-alps`, `/bonsai/juniper-media-pfitzeriana-aurea`) остались живыми, но
стали указывать на другое дерево той же породы. Редирект для них не нужен и вреден —
адрес не исчез, поменялось содержимое.

Остальные 11 суффиксных URL (`larix-QEGg`, `larix-lx9V`, `cedrus-g2Jj`, `taxus-baccata-fnxd`,
`taxus-baccata-MDcd`, `abies-nordmanniana-ER5w`, `prunus-lusitanica-uTLw`,
`juniper-blue-alps-OkZd`, `juniper-blue-alps-tYLg`, `juniper-media-pfitzeriana-aurea-b6Di`,
`juniper-media-pfitzeriana-aurea-5EKz`) не изменились: суффикс выводится из `sys.id` самой
записи и от порядка выдачи не зависит.

В тот же день дискриминатор пробовали заменить порядковым номером в группе
(`larix-QEGg` → `larix-2`) — и **отменили**: удаление дерева из середины группы
перенумеровало бы остальные URL. Правка не коммитилась и не деплоилась, числовые слаги
на проде никогда не отдавались (проверено: `/bonsai/larix-2` → `404`), поэтому редиректов
после неё не осталось.

**Все 4 правила нельзя удалять** — адреса проиндексированы Google и могут быть в соцсетях.
Цель каждого правила обязана оставаться живой.

Проверка (правила лучше парсить прямо из конфига, чтобы не сверять список руками):

```bash
# все 4 обязаны отдать 301, Location должен совпасть с `to`, а цель — отдать 200
grep -oE "'/bonsai/[^']+': \{ redirect: \{ to: '/bonsai/[^']+'" nuxt.config.ts
for p in <список from>; do
  printf '%-48s %s -> %s\n' "$p" \
    "$(curl -s -o /dev/null -w '%{http_code}' $X$p)" \
    "$(curl -s -o /dev/null -w '%{redirect_url}' $X$p)"
done
```

Эталон на 22.11.2026: `4/4` редиректа корректны, `32/32` актуальных слага отдают `200`,
слагов с id-суффиксом — `11`, с числовым суффиксом — `0`, в sitemap `51 <loc>` и ни одного
устаревшего слага.

### Как безопасно менять URL в будущем

1. Зафиксировать текущую карту `sys.id → slug → title` **до** правки:
   ```bash
   curl -s $X/api/bonsais | jq -r '.items[] | [.id, .slug, .title] | @tsv' | sort > old.tsv
   ```
2. Внести изменение, пересобрать, снять ту же карту в `new.tsv`.
3. Diff'ить **по `sys.id`**, а не по заголовку или слагу: для каждой записи, чей slug
   изменился, проверить, существует ли старый slug в новом множестве. Если нет — добавить
   `routeRules` с 301 на новый адрес этой же записи.
4. Проверить, что цели всех уже существующих редиректов по-прежнему живы: запись могла
   переехать второй раз.
5. Убедиться, что в sitemap нет устаревших слагов.

Отдельно стоит опросить **прод**: редирект нужен только тем адресам, которые реально отдают
`200` сейчас. Так блок из 4 правил был сверен с живым сайтом — три кандидата
(`prunus-lusitanica-wfuW`, `abies-nordmanniana-114q`, `larix-sfEq`) уже отдавали `404`
и в правила не попали.

```bash
for p in /bonsai/larix-QEGg /bonsai/cedrus-LM2l /bonsai/prunus-lusitanica-wfuW; do
  printf '%-40s ' "$p"; curl -s -o /dev/null -w '%{http_code}\n' "https://my-bonsai.eu$p"
done
```

### Когда суффиксы сдвинутся сами

- **Добавление дерева** — безопасно: новая запись получает суффикс из собственного `sys.id`,
  чужие URL не двигаются.
- **Удаление дерева** — безопасно для остальных, в этом и смысл id-суффикса: `404` начнёт
  отдавать только адрес удалённой записи. Если он был проиндексирован — добавить 301.
- **Переименование дерева** — меняет URL всегда, потому что slug выводится из `title`.
- **Переименование** — меняет базу слага, как и раньше.

## Vercel Analytics: подключение (дубль устранён 22.11.2026)

**Как было.** Клиентский чанк `.output/public/_nuxt/DaRi52Ft.js` (67 420 байт) содержал
**две независимые копии** SDK `@vercel/analytics` версии 2.0.1 (два разных набора
минифицированных имён с одной и той же строкой версии) и две копии `@vercel/speed-insights`.

Причина — аналитика была подключена двумя способами одновременно:

1. Модули в `nuxt.config.ts`:
   ```ts
   modules: [..., '@vercel/analytics', '@vercel/speed-insights']
   ```
   Nuxt резолвит их в `@vercel/analytics/nuxt`, который через `addTemplate` + `addPlugin`
   создаёт клиентский плагин `#build/vercel-analytics.client.ts`, вызывающий
   `injectAnalytics()` из `@vercel/analytics/nuxt/runtime`.
2. Ручной плагин `app/plugins/vercel.client.ts`:
   ```ts
   import { inject } from '@vercel/analytics'
   import { injectSpeedInsights } from '@vercel/speed-insights'
   export default defineNuxtPlugin(() => { inject(); injectSpeedInsights() })
   ```
   Он импортировал **корневой** экспорт пакета (фреймворк-независимую сборку).

Два разных входа одного пакета бандлер не дедуплицирует — отсюда две копии.

Двойного учёта статистики при этом не было: SDK содержит собственную защиту
`document.querySelector('script[src*="va.vercel-scripts.com..."]')`, и второй вызов не
добавлял повторный тег. Плата шла только за дублирующийся JavaScript у каждого посетителя.

**Что сделано.** `app/plugins/vercel.client.ts` **удалён**; единственный способ подключения —
модули в `nuxt.config.ts` (документированный Vercel способ для Nuxt).

Выбор обоснован историей git: плагин появился в `2833a01` (13.09.2026), а модули — позже,
в `474000f added modules`. На плагин не было ни одного импорта, то есть это заброшенный
первый вариант подключения, а не осознанная вторая линия.

**Проверка после пересборки** (выполнено):

```bash
npm run build
grep -ro '`@vercel/analytics`' .output/public/_nuxt/*.js | wc -l         # было 2 → стало 1
grep -ro '`@vercel/speed-insights`' .output/public/_nuxt/*.js | wc -l    # было 2 → стало 1
```

Отдельно проверено, что инъекция не потерялась — набор URL в бандле до и после правки
идентичен:

```
va.vercel-scripts.com/v1/script.debug.js
va.vercel-scripts.com/v1/speed-insights/script.debug.js
va.vercel-scripts.com/v1/speed-insights/script.js
```

> **Не заводите ручной плагин с `inject()` / `injectSpeedInsights()` обратно** — это
> вернёт дубль. Любую правку этой области проверяйте счётчиком маркеров выше.
> Имя чанка (`DaRi52Ft.js`) после пересборки меняется, поэтому в командах используется
> маска `*.js`, а не конкретный файл.

## `@nuxt/image`: подключён, но не используется

Модуль зарегистрирован в `modules`, однако `<NuxtImg>` и `<NuxtPicture>` в проекте
не встречаются ни разу. Оптимизация изображений делается вручную через
`contentfulImageUrl()` (Contentful Images API).

Модуль при этом не бесплатен: тянет `sharp` и даёт ~значительную часть объёма `.output`
плюс предупреждение про архитектуру при каждой сборке.

Варианты: либо начать использовать `<NuxtImg>` с contentful-провайдером, либо убрать модуль
из `modules` и из зависимостей, оставив текущий ручной подход. Решение не принято —
см. [`audit-status.md`](audit-status.md).

## Кэш контента в рантайме

| Данные | TTL | Где задан |
|---|---|---|
| Деревья | 5 минут | `server/utils/bonsai.ts` |
| Анонсы «в работе» | 5 минут | `server/utils/bonsai-in-progress.ts` |
| Статьи | 5 минут | `server/utils/article.ts` |
| Главная, галерея, услуги, контакты | 15 минут | `page.ts`, `gallery.ts`, `services.ts`, `contacts.ts` |

Кэш `defineCachedFunction` живёт в процессе. На serverless каждый инстанс греет свой кэш
заново, поэтому первый запрос к холодному инстансу идёт в Contentful (200–500 мс),
а последующие в пределах TTL — из кэша.

Практическое следствие для редактора: после правки в Contentful изменения появятся на сайте
в течение 5–15 минут без деплоя.

## Поиск и устранение неисправностей

| Симптом | Причина | Что делать |
|---|---|---|
| `npm install` падает на peer deps | не применён `.npmrc` | ставить из корня проекта; проверить, что `.npmrc` на месте |
| IDE ругается на `#shared/...`, `useFetch`, компоненты | не сгенерирован `.nuxt/` | `npm run postinstall` (или `npx nuxt prepare`) |
| Все страницы отдают 500 | нет `.env` с токенами Contentful | задать `NUXT_CONTENTFUL_SPACE` и `NUXT_CONTENTFUL_ACCESS_TOKEN` |
| Контент изменился в CMS, а сайт старый | кэш 5–15 минут | подождать или перезапустить сервер |
| `/sitemap.xml` 404 | так задумано | использовать `/main-sitemap.xml` |
| `/articles` пустой, хотя статья есть в CMS | запись не опубликована, или тип `articles` создан с другими id полей | в CMS нажать Publish; сверить id полей со схемой в [`content-model.md`](content-model.md) (`title`, `image`, `text`, `description`) |
| В тексте статьи пропал список или другой блок | `nodeType` не совпадает с константой `BLOCKS`/`INLINES` — список это `unordered-list`, а не `ul` | брать структуру из реального ответа Contentful, неизвестные узлы рендерер молча выбрасывает |
| Страница стиля не находится, хотя стиль есть в CMS | `fields.style` не совпадает ни с одним из 14 `title` в `shared/data/styles.ts` | привести значение к одному из допустимых |
| URL дерева изменился и старый даёт 404 | слаги вычисляются из `title` | переименование дерева меняет URL — нужен 301 в `routeRules`, см. «Миграция URL» |
| `TS2322` на `order: 'sys.createdAt'` | SDK типизирует `order` как массив | писать `order: ['sys.createdAt']` |
| `400 InvalidQuery: path "sys.createdAt.asc" is not recognized` | у Contentful нет суффиксов `.asc`/`.desc` | `sys.createdAt` (возраст.) или `-sys.createdAt` (убыв.) |
| Крошка на странице дерева показывает slug | `route.meta.breadcrumbTitle` заполняется слишком поздно | заполнять в middleware из `definePageMeta`, а не в setup страницы |
| Дерево с не-латинским названием не открывается | `slugify()` удаляет всё кроме `[a-z0-9\s-]`, slug получается пустым | название должно быть латиницей |
| Аналитика Vercel не работает | ручной плагин удалён намеренно | подключение только через модули в `nuxt.config.ts`; см. раздел «Vercel Analytics» |
| `npm run lint` падает на импорте `./.nuxt/eslint.config.mjs` | Nuxt ещё не подготовлен | сначала `npm run dev` или `npm run build` |
| Линт: «typescript-eslint does not support TS 7.0» | установлен `typescript@7` | `npm install -D typescript@5` |
| `TS2532 Object is possibly 'undefined'` на `arr[0]` | в tsconfig включён `noUncheckedIndexedAccess` | добавить `?.` или `?? fallback` |
| `TS2305` на импорте из `#imports` в `server/` | это автоимпорт Nitro, он глобальный | убрать строку импорта |
| Сборка на mac, деплой на linux, изображения не работают | бинарники `sharp` под не ту архитектуру | собирать в целевой архитектуре |
| Выпадающий список фильтра обрезается | `.content { overflow: hidden }` в `main.css` | проверить stacking/overflow при изменении раскладки |

## Проверка перед коммитом

Запусти `npm run test:all` по [инструкции](#автоматические-тесты). Если менялись
модель Contentful, окружение или индексируемые адреса, дополнительно выполни
[смоук-тест собранного сервера](#смоук-тест-собранного-сервера) с реальной CMS.
Проверяй запуск, запросы и остановку фонового сервера в одной оболочке.

Если менялись SEO-метаданные — дополнительно проверить `<title>`, canonical и JSON-LD
в HTML нужной страницы. Если менялась логика фильтров — открыть `/bonsai` и
`/bonsai/style/moyogi` и проверить, что смена стиля реально navigирует, а счётчики
в выпадающих списках пересчитываются.

## Проверка опубликованного каталога

На Node 24 запусти `node scripts/check-catalog.mjs` для публичного сайта или укажи
базовый URL как аргумент для локальной сборки. Скрипт читает только публичные API,
не печатает контактные данные и не отправляет сообщения. Проверяет формат ссылок,
повторные характеристики, наличие фото, цены, тегов и невидимые символы в описаниях.
Сверка листвы по тексту эвристическая. Предупреждения проверяйте с владельцем
перед редактированием CMS. Работоспособность конкретного аккаунта по URL не доказать.
