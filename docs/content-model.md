# Модель контента (Contentful)

Весь редактируемый контент живёт в Contentful. Пространство и окружение задаются через
переменные окружения; клиент создаётся в `server/utils/contentful.ts`.

## Переменные окружения

Nuxt автоматически мапит `runtimeConfig` на переменные `NUXT_*` (camelCase → SCREAMING_SNAKE).

| Переменная | Поле `runtimeConfig` | Default | Видимость |
|---|---|---|---|
| `NUXT_CONTENTFUL_SPACE` | `contentfulSpace` | `''` | только сервер |
| `NUXT_CONTENTFUL_ACCESS_TOKEN` | `contentfulAccessToken` | `''` | только сервер |
| `NUXT_CONTENTFUL_PREVIEW_ACCESS_TOKEN` | `contentfulPreviewAccessToken` | `''` | только сервер |
| `NUXT_CONTENTFUL_ENVIRONMENT` | `contentfulEnvironment` | `'master'` | только сервер |
| `NUXT_PUBLIC_SITE_URL` | `public.siteUrl` | `'https://my-bonsai.eu'` | клиент + сервер |

`.env` лежит в корне, добавлен в `.gitignore` (вместе с `.env.*`, кроме `.env.example`,
которого в репозитории нет). **Токены не должны попадать в коммиты, логи и документацию.**

Токены намеренно объявлены в `runtimeConfig`, а не в `runtimeConfig.public` — так они
физически недоступны клиентскому бандлу. Это правильная настройка, менять не нужно.

> `site.url` в `nuxt.config.ts` (для модулей sitemap/robots) и `runtimeConfig.public.siteUrl`
> (для canonical/OG) — **две независимые копии** одного значения. Менять нужно обе.

## Content types

Структура восстановлена из кода нормализаторов (`server/utils/*.ts`). Поля, не перечисленные
здесь, сервером игнорируются.

### `bonsais` — деревья (основная сущность)

Запрос: `getEntries({ content_type: 'bonsais', limit: 1000 })`.

| Поле Contentful | Тип | → в `NormalizedBonsai` | Обязательность |
|---|---|---|---|
| `fields.title` | Symbol | `title` | **да** — записи без `title` отфильтровываются |
| `fields.images` | Media (массив) | `images: {id, url}[]` | нет (карточка скроет блок изображения) |
| `fields.description` | Text, **внутри markdown** | `description`; на странице дерева — ещё `descriptionHtml` и `descriptionText` | нет |
| `fields.price` | Symbol | `price` (строка, напр. `€1,200`) | нет |
| `fields.videoLink` | Symbol | `videoLink` (YouTube) | нет |
| `fields.style` | Symbol | `style` (свободный текст!) | нет, но критично — см. ниже |
| `fields.age` | Integer | `age` | нет |
| `fields.height` | Integer | `height` (см) | нет |
| `fields.sold` | Boolean | `sold` (default `false`) | нет |
| `metadata.tags[]` | Contentful Tags | `tags: string[]` (берётся `sys.id`) | нет |
| `sys.id` | — | `id` | — |
| `sys.updatedAt` | — | `updatedAt` → `lastmod` в sitemap | — |

**Поле `slug` в Contentful отсутствует.** Слаги вычисляются на сервере — см. раздел ниже.

**`description` — обычное текстовое поле, в которое редакторы пишут markdown.** Поддержка
добавлена 26.12.2026: до этого строка выводилась как есть, и абзацы с маркерами `•`
схлопывались в сплошной текст. Разбирает её `server/utils/markdown.ts` (markdown-it) внутри
`fetchBonsaiBySlug()`:

- `descriptionHtml` — HTML для блока Description на `/bonsai/:slug`, выводится через `v-html`;
- `descriptionText` — тот же текст одной плоской строкой, без синтаксиса, маркеров и переносов:
  он уходит в `meta description`, `og:description`, `twitter:description` и в `description`
  Product JSON-LD;
- в списке `/api/bonsais` обоих полей нет — карточкам каталога описание не показывается,
  а общий payload `bonsais` из-за них заметно вырос бы.

Что настройки парсера значат для редактора:

| Настройка | Эффект |
|---|---|
| `html: false` | сырой HTML экранируется и показывается текстом, а не выполняется |
| `breaks: true` | одиночный Enter даёт перенос строки — два пробела в конце строки не нужны |
| `linkify: true` | голый URL (`https://…`) сам становится ссылкой |
| замена маркеров | `•`, `‣`, `◦`, `●`, `○`, `∙`, `·` в начале строки превращаются в `-`, иначе такой список не распознаётся и схлопывается в абзац |

Ссылки: относительные и ведущие на `my-bonsai.eu` открываются в той же вкладке, внешние —
в новой и с `rel="noopener"`; небезопасные протоколы (`javascript:`) ссылкой не становятся.

**Поле `style` — свободный текст, а не ссылка на другую сущность.** Оно сопоставляется со
списком 14 стилей из `shared/data/styles.ts` по нижнему регистру. Если редактор напишет
`Moyogi ` (с пробелом — нормализация `trim()` есть, это ок) или `Informal upright`
(не совпадает с `title`) — дерево:

- на детальной странице покажет стиль **текстом без ссылки**;
- **не попадёт ни на одну страницу стиля** и не будет учтено в счётчиках `<StyleGuide>`;
- в фильтре «Style» на `/bonsai` появится как отдельный пункт с id = нижний регистр текста
  (метка = тот же текст, т.к. `styleLabel()` не найдёт соответствия и вернёт id как есть).

Допустимые значения (ровно 14, регистр не важен): `Bunjin-gi`, `Chokkan`, `Fukinagashi`,
`Han-kengai`, `Hokidachi`, `Ishizuki`, `Kabudachi`, `Kengai`, `Moyogi`, `Neagari`, `Shakkan`,
`Sharimiki`, `Sokan`, `Yose-ue`.

**Теги (`metadata.tags`)** — это механизм тегов самого Contentful, а не отдельный content type.
В UI они превращаются в фильтр «Type». Метка в фильтре формируется механически:
`id.replace(/[_-]/g, ' ')`, то есть тег `evergreen` даст `evergreen`, тег `outdoor_tree` —
`outdoor tree`. Человеко-читаемых названий тегов в проекте нет.

### `bonsaiInProgress` — анонс «бонсай в работе»

Тип **создан в Contentful вручную 22.11.2026** — Delivery API read-only, создать тип кодом
нельзя, поэтому схема сначала была описана здесь, а потом собрана в CMS. Код написан ровно
под неё:

| Параметр | Значение |
|---|---|
| Content type id | `bonsaiInProgress` |
| `title` | Text / Short text, обязательное, display field |
| `images` | Media, **несколько файлов** (id именно `images`, как у `bonsais`) |

Запрос: `getEntries({ content_type: 'bonsaiInProgress', limit: 3, order: ['-sys.createdAt'] })`
— на главной показываются только три последних анонса.

| Поле Contentful | Тип | → в `NormalizedBonsaiInProgress` | Обязательность |
|---|---|---|---|
| `fields.title` | Text | `title` (через `trim()`) | **да** — записи без `title` отфильтровываются |
| `fields.images` | Media (массив) | `images: {id, url}[]` | нет (карточка отрендерится без фото) |
| `sys.id` | — | `id` | — |

Особенности:

- **Слагов и страниц у таких записей нет.** Карточка не кликабельна, в sitemap не попадает,
  `fetchBonsaiBySlug` про них ничего не знает.
- `price`, `sold`, `style`, `age`, `height` не предусмотрены намеренно: это анонс, а не товар.
- Фетчер ловит **любую** ошибку Contentful и возвращает `[]`, поэтому `/api/bonsai-in-progress`
  всегда отвечает `200`, а блок на главной просто не рендерится (`v-if` на пустой `items`).
  Приём появился, когда типа ещё не существовало и Contentful отвечал `400` на неизвестный
  `content_type`; поведение сохранено намеренно — отсутствие анонса не должно ронять главную.
- Записи нужно **публиковать**: черновики Delivery API не отдаёт.
- На 23.11.2026 опубликована одна запись — `Will be super bonsai`, 2 фото (961×1280 и 640×640).
  Фото вертикальные, поэтому бокс карточки в `BonsaiShowcase` имеет `aspect-ratio: 3 / 4`.

### `articles` — статьи раздела `/articles`

⚠️ **Тип нужно создать вручную в CMS UI** — Delivery API read-only, кодом схему не завести
(тот же порядок, что и для `bonsaiInProgress`). Код написан ровно под эту схему:

| Параметр | Значение |
|---|---|
| Content type id | `articles` |
| `title` | Text / Short text, обязательное, display field |
| `image` | Media, **один файл** (id именно `image`, как у `services`) |
| `text` | Rich text — тело статьи |
| `description` | Text, **необязательное** — готовый анонс вместо автоматически собранного |

Запрос: `getEntries({ content_type: 'articles', limit: 1000, order: ['sys.createdAt'] })`.

| Поле Contentful | Тип | → в `NormalizedArticle` | Обязательность |
|---|---|---|---|
| `fields.title` | Text | `title` (через `trim()`), основа slug | **да** — записи без `title` отфильтровываются |
| `fields.image` | Media (одиночное) | `image: {id, url} \| null` | нет (карточка и страница рендерятся без фото) |
| `fields.text` | Rich Text | `text` — рендерится `RichText.vue` | нет |
| `fields.description` | Text | → `excerpt` (приоритет перед автоанонсом) | нет |
| `sys.id` | — | `id`; последние 4 символа — суффикс slug при коллизии | — |
| `sys.createdAt` | — | `createdAt` — **дата публикации** | — |
| `sys.updatedAt` | — | `updatedAt` → `dateModified` и `lastmod` в sitemap | — |

Особенности:

- **Поля даты в CMS нет намеренно.** Дата публикации — это `sys.createdAt`: она появляется
  сама и не может разъехаться с реальным порядком записей. Побочный эффект — опубликовать
  статью «задним числом» нельзя.
- **`excerpt`** идёт в карточки, `og:description`, `meta description` и `description` в
  JSON-LD. Берётся из `fields.description`, а если оно пустое — из первого непустого абзаца
  `text`, обрезанного до 160 символов по границе слова (`server/utils/article.ts`).
- **Слаги считаются по той же схеме, что и у деревьев**: `makeUniqueSlug(title, sys.id, used)`
  плюс `order: ['sys.createdAt']`, то есть чистый slug достаётся самой старой записи группы,
  а остальные получают суффикс из собственных последних 4 символов `sys.id`
  (`juniper`, `juniper-QEGg`). Переименование статьи меняет её URL — см. раздел о слагах.
- **Список и карточка отдают разные payload'ы.** `/api/articles` — `NormalizedArticleSummary`
  (без `text`), `/api/articles/{slug}` — полный `NormalizedArticle`. Иначе rich text всех
  статей уезжал бы в payload главной, где показывается только три карточки.
- **Привязка «статья → стиль» выводится из текста, в CMS её нет.** `normalizeArticle()`
  рекурсивно обходит rich text, берёт `data.uri` у узлов `hyperlink` (константа
  `INLINES.HYPERLINK`, а не `BLOCKS` — ссылка является inline-узлом) и разбирает адрес через `new URL(uri, site)`.
  С 28.12.2026 принимаются только ссылки с тем же origin, что у `public.siteUrl`,
  и точным путём `/bonsai/style/<slug>`. Завершающий слеш, query и якорь допустимы.
  Путь внутри query, чужой домен и дополнительные сегменты отбрасываются.
  Каждый slug сверяется со `stylesData`: битая или внешняя ссылка привязку не создаёт.
  Результат — поле `styles: string[]` на `NormalizedArticle`; в саммари его нет, пользуется им
  только `/api/articles/by-style/:slug` (подборка на страницах стилей). Побочный эффект:
  убрал редактор ссылку из текста — статья ушла со страницы стиля.
- Фетчер ловит **любую** ошибку Contentful и возвращает `[]` — тот же приём, что у
  `bonsaiInProgress`. Пока тип не создан, Delivery API отвечает `400` на неизвестный
  `content_type`, а `/articles`, блок на главной и sitemap обязаны быть пустыми, а не 500.
- Записи нужно **публиковать**: черновики Delivery API не отдаёт.

### `mainPage` — контент главной страницы

Запрос: `getEntries({ content_type: 'mainPage', limit: 1 })` — берётся первая запись.

| Поле | Тип | Назначение |
|---|---|---|
| `fields.text` | Rich Text | Рендерится компонентом `RichText.vue` |

Главная страница состоит из **двух** частей: статического блока `<StyleGuide>` (ссылки на
14 стилей, генерируется из кода) и rich-text-контента из CMS, который идёт **после** него.
Если записи нет или `text` пуст — показывается «Content not found».

Поддерживаемые узлы Rich Text (кастомные рендереры):

- `BLOCKS.EMBEDDED_ASSET` → `<img>` с параметрами `w=1600&q=80&fm=webp`, `loading="lazy"`,
  `decoding="async"`, alt из `fields.file.title`.
- `INLINES.HYPERLINK` → `<a>`; протоколы ограничены списком `http:`, `https:`, `mailto:`, `tel:` —
  всё остальное рендерится как текст без ссылки. **Внутренние** ссылки (относительные и ведущие
  на `siteUrl`) выводятся без `target`, внешние — с `target="_blank" rel="noopener"`. Правка от
  01.12.2026: раньше новая вкладка открывалась для всех ссылок подряд, из-за чего внутренние
  переходы в тексте статей (и на главной) уводили читателя с сайта.

Остальные блоки (заголовки, параграфы, списки, цитаты) рендерятся стандартным
`documentToHtmlString` и стилизуются через `:deep()` в `RichText.vue`.

### `gallery` — галерея

Запрос: `getEntries({ content_type: 'gallery', limit: 100 })`.

| Поле | Тип | → |
|---|---|---|
| `fields.image` | Media (**массив**, несмотря на название в единственном числе) | `images: {id,url}[]` |
| `fields.description` | Text | `description` |

Каждая запись галереи = один «экспонат» со своим Swiper-слайдером, если изображений несколько.
`description` используется как alt-текст; при пустом описании alt будет
`Bonsai gallery image {номер}`.

### `services` — услуги

Запрос: `getEntries({ content_type: 'services', limit: 100 })`.

| Поле | Тип | → |
|---|---|---|
| `fields.title` | Symbol | `title` |
| `fields.description` | Text, **внутри markdown** | `descriptionHtml` (готовый HTML) |
| `fields.price` | Symbol | `price` |
| `fields.image` | Media (**одиночное**, не массив) | `imageUrl: string` (только URL, без id) |

Единственный content type, где изображение нормализуется до строки, а не до объекта.

**`description` — markdown, как у деревьев** (поддержка с 26.12.2026). Редакторы пишут абзацы,
списки через `-` и `__bold__`. Разбирает его тот же `server/utils/markdown.ts` (markdown-it)
и так же **вне** `defineCachedFunction`: в кэше лежит сырой список (`fetchServices()`), а
`fetchServicesWithHtml()` отдаёт наружу `descriptionHtml`. Отличие от дерева — сырой
`description` в payload не остаётся: у услуг один потребитель (`/services`), исходник ему не
нужен. Плоский текст (`markdownToPlainText`) здесь тоже не нужен — `meta description` страницы
услуг написан в коде и из CMS не берётся.

### `contacts` — контакты

Запрос: `getEntries({ content_type: 'contacts', limit: 100 })`.

| Поле | Тип | → |
|---|---|---|
| `fields.type` | Symbol | `type` — метка, напр. `Phone number`, `e-mail`, `Instagram`, `WhatsApp` |
| `fields.content` | Symbol | `content` — само значение, напр. `353873395697 Andrii` или `@mybonsai` |

**Ссылок в CMS нет** — href выводится эвристикой `contactHref(type, content)` из
`shared/utils/contact-link.ts`. Её используют `app/pages/contacts.vue` и блок
`<BonsaiContacts>` в карточке дерева. Правила (по подстрокам в `type`,
регистронезависимо, порядок проверок именно такой):

| `type` содержит | Результат |
|---|---|
| `phone` / `tel` / `mobile` | `tel:` + все цифровые группы значения, слитые в одну строку, **со знаком `+`** (`+353873395697`) |
| `mail` | `mailto:` + значение как есть |
| `instagram` | `https://instagram.com/{username}` (из `@user` или полного URL) |
| `whatsapp` / `wa` | `https://wa.me/{handle}` из номера, готовой ссылки `https://wa.me/35387` или `https://api.whatsapp.com/send?phone=35387`. После домена остаётся один слеш |
| `facebook` | `https://facebook.com/{handle}` |
| `web` / `site` / `social` | значение как есть, с добавлением `https://` при необходимости |
| (fallback) содержит `@` | `mailto:` |
| (fallback) начинается с `http` / `www.` | как есть / с `https://` |
| иначе | ссылки нет, просто текст |

`+` в `tel:` добавляется с 19.12.2026: в CMS номер лежит без плюса (`353873395697 Andrii`),
а ссылка без `+` не работает у посетителей из-за границы и расходилась с `telephone` в
Organization JSON-LD, где `+` ставился всегда. Номер собирается из **всех** цифровых групп
значения (группы из одной цифры игнорируются), поэтому редактор может писать и слитно
`353873395697 Andrii`, и с пробелами `+353 87 339 5697` — href получится одинаковым.
Имя контакта (`Andrii`) в href не попадает.

Внешние ссылки (`http(s)://`) получают `target="_blank" rel="noopener"`.

Кроме `contactHref()` модуль отдаёт `contactChannel(type, content)` — тот же набор правил,
но возвращающий канал (`phone` / `email` / `whatsapp` / `instagram` / `facebook` / `link` /
`text`): по нему `<BonsaiContacts>` выбирает иконку, подпись и порядок кнопок, — а также
`contactPhone()` и `contactHandle()` для разбора номера и имени аккаунта.

`useOrganizationJsonld()` с 19.12.2026 зовёт те же `contactPhone()` и `contactHref()`,
поэтому правила живут в одном файле и разметка не расходится с видимыми ссылками
(закрыт пункт N7). Отличается только набор каналов: в `contactPoint` уходят `phone` и
`mail`, в `sameAs` — `instagram` и `whatsapp`.

## Генерация слагов (критично)

Слаги деревьев **не хранятся в CMS** и вычисляются при каждом построении списка
(`server/utils/bonsai.ts`):

```ts
slugify(title)                  // lowercase → NFD → убрать диакритику → [^a-z0-9\s-] → '-' → схлопнуть → обрезать
makeUniqueSlug(title, id, used) // если такой slug уже есть в этом проходе — добавить последние 4 символа sys.id: larix-QEGg
```

Примеры: `Abies Nordmanniana` → `abies-nordmanniana`; `Mugo pine` → `mugo-pine`;
второй и третий `Larix` → `larix-QEGg` и `larix-lx9V`.

Следствия, о которых нужно помнить:

1. **Переименование дерева в Contentful меняет его URL.** Старый адрес начнёт отдавать 404,
   а Google уже проиндексировал старый. Перед переименованием стоит подумать о редиректе.
2. **Порядок записей определяет, кто получит чистый slug — и он зафиксирован.** Множество
   `usedSlugs` заполняется в порядке ответа Contentful. Если несколько деревьев дают одну
   slug-базу, первое получает чистый slug, остальные — суффикс из последних 4 символов
   собственного `sys.id`.

   С 22.11.2026 в `getEntries` задан `order: ['sys.createdAt']`, поэтому распределение
   детерминировано: **чистый slug достаётся самой старой записи**. Раньше порядка не было,
   и одна и та же запись получала то чистый slug, то суффиксный — на проде это наблюдалось
   вживую: `cedrus-LM2l` и `cedrus-g2Jj` периодически менялись местами.

   Отсюда два практических следствия:
   - **Добавление дерева безопасно.** Новая запись получает суффикс из собственного id —
     существующие URL не сдвигаются.
   - **Удаление дерева безопасно для остальных.** Суффикс принадлежит записи, а не месту
     в списке, поэтому чужие URL остаются на месте. 404 начнёт отдавать только адрес
     удалённого дерева — если он был проиндексирован, нужен 301.

   ⚠️ **Не менять id-суффикс на порядковый номер** (`larix-2`, `larix-3`). Такой вариант был
   реализован 22.11.2026 и в тот же день отменён: удаление дерева из середины группы
   перенумеровывает остальные и ломает их проиндексированные URL.

   Две ловушки, подтверждённые экспериментально:
   - `order` обязан быть **массивом**. Строка `'sys.createdAt'` работает в рантайме, но
     `npm run typecheck` падает с `TS2322`.
   - Суффиксов `.asc` / `.desc` у Contentful **нет**: `'sys.createdAt.asc'` отдаёт
     `400 InvalidQuery`. Убывание задаётся минусом — `'-sys.createdAt'`.

   Суффиксы сохраняют **регистр** `sys.id` (`cedrus-g2Jj`) — такие URL уже проиндексированы,
   приведение к нижнему регистру их сломает. Побочный эффект: `/bonsai/cedrus-g2jj` отдаёт
   404, потому что `fetchBonsaiBySlug` сравнивает слаги с учётом регистра.

   По данным на 22.11.2026: **32 записи, 21 уникальный заголовок, 21 чистый slug
   и 11 с id-суффиксом.** Семь баз оспариваются 18 записями (`larix`, `taxus-baccata`,
   `juniper-blue-alps`, `juniper-media-pfitzeriana-aurea` — по 3; `abies-nordmanniana`,
   `prunus-lusitanica`, `cedrus` — по 2). Полный разбор, таблицы смены URL и свойства
   схемы — N10 в [`audit-status.md`](audit-status.md).

3. **Семантический дискриминатор вместо `sys.id` невозможен.** Идея «брать `style` или `age`»
   проверена по живым данным и не работает: в группе `juniper-blue-alps` все три дерева —
   Moyogi с возрастом 18/8/8 и высотой 30/40/30, ни одно поле группу не разделяет.
   Но главное — эти поля **изменяемые**: правка высоты с 30 на 32 см молча поменяла бы URL.
   `sys.id` не меняется никогда.

4. **`title` нормализуется через `trim()`.** В CMS встречались заголовки с пробелом в конце
   (`"Larix "`, `"Taxus Baccata "`, `"Juniper Blue Alps "`). На slug это не влияло —
   `slugify` сам обрезает пробелы, — но пробел утекал в `<title>`, OG-теги, JSON-LD
   и sitemap. После `trim` записей с `title !== title.trim()` в выдаче нет.

5. **`fetchBonsaiBySlug(slug)` вынужден загружать весь список** и искать в нём — запросить
   у Contentful запись по вычисляемому слагу невозможно. Проблема смягчена кэшем на 5 минут.

6. Диакритика убирается (`Ångström` → `angstrom`), всё, что не латиница и не цифры,
   удаляется полностью: название кириллицей даст **пустой slug**. Такие записи сломают URL —
   названия должны быть латиницей.

## Изображения

### Резолв ассетов

Contentful возвращает связанные медиа-объекты не внутри `fields`, а в
`response.includes.Asset`, а в поле лежит ссылка `{ sys: { type: 'Link', id } }`.
`normalizeImage(image, includes)` в `server/utils/contentful.ts` занимается именно этим:

```ts
const asset = image.sys.type === 'Link' ? includes.find(i => i.sys.id === image.sys.id) : image
if (!asset?.fields?.file?.url) return null
return { id: asset.sys.id, url: `https:${asset.fields.file.url}` }   // URL протокол-относительный
```

Записи без валидного файла молча отбрасываются (`filter(Boolean)`), поэтому `images` может
быть пустым массивом — компоненты это проверяют (`v-if="bonsai.images.length"`).

### Оптимизация — через Contentful Images API, не через `@nuxt/image`

Модуль `@nuxt/image` подключён в `nuxt.config.ts`, но `<NuxtImg>` / `<NuxtPicture>` в проекте
**не используются**. Вместо этого URL дополняется query-параметрами самого Contentful:

```ts
import { contentfulImageUrl } from '#shared/utils/contentful-image'

contentfulImageUrl(url, { w: 600, h: 450 })          // → ...jpg?w=600&h=450&fm=webp
contentfulImageUrl(url, { w: 1600, q: 80 })          // → ...jpg?w=1600&q=80&fm=webp
```

Параметры: `w`, `h`, `fit` (`crop|scale|pad|fill|thumb`), `q`, `fm` (`webp|jpg|png|avif`).
`fm` добавляется **всегда**, по умолчанию `webp`. Если в URL уже есть `?`, используется `&`.

Фактические размеры в коде:

| Место | Параметры | `loading` |
|---|---|---|
| `BonsaiCard.vue` | `w: 600, h: 450` | `lazy` |
| `BonsaiShowcase.vue` (ветка `linked`) | через `BonsaiCard`, своих `<img>` нет | `lazy` |
| `BonsaiShowcase.vue` (анонс) | `w: 900, h: 1200` | `lazy` |
| `bonsai/[slug].vue` (слайдер) | `w: 1200, h: 900` | `eager` для первого слайда, `lazy` для остальных |
| `gallery.vue` | `w: 900` | `lazy` |
| `services.vue` | `w: 800, h: 533` | `lazy` |
| `RichText.vue` (embedded asset) | `w: 1600, q: 80` | `lazy` |
| `ArticleCard.vue` | `w: 800, h: 600` | `lazy` |
| `articles/[slug].vue` (обложка) | `w: 1600, q: 80` | `eager` |
| `articles/[slug].vue` (`og:image`) | `w: 1200, h: 630, fit: 'crop'` | — (это meta-тег, не `<img>`) |

Статичные изображения в `public/` (`header-*.webp`, `decor-icon.svg`, иконки) оптимизированы
вручную заранее; `Header.vue` отдаёт их через `<picture>` с медиа-запросами.

`fit` до появления раздела статей не передавался ни разу — при `w` и `h` без `fit` Contentful
использует поведение по умолчанию (вписывание с сохранением пропорций), поэтому итоговое
кадрирование определяет `object-fit` в CSS (`cover` / `contain`). Единственное исключение —
OG-превью статьи: соцсети иначе обрезают картинку `1.91/1` по своему усмотрению. Карточка
статьи кроп **не** использует — обложка показывается целиком (`object-fit: contain` в боксе
`4/3`, который держит сетку ровной): `fit=crop` резал середину кадра.
⚠️ Не «уточняйте» отсутствие `fit` до `fit=scale`: измерено 01.12.2026 на живой обложке
2752×1536 — `w=800&h=600` отдаёт 800×447 (целиком), а `fit=scale` и `fit=crop` обе дают
800×600, то есть `scale` тоже кадрирует.

## Кэширование и свежесть контента

| Контент | TTL | Как форсировать обновление |
|---|---|---|
| Деревья (`bonsais`) | 5 минут | перезапуск сервера / ожидание |
| Анонсы «в работе» (`bonsaiInProgress`) | 5 минут | то же |
| Статьи (`articles`) | 5 минут | то же |
| Главная, галерея, услуги, контакты | 15 минут | то же |

Кэш `defineCachedFunction` живёт в процессе Nitro. На serverless-платформе (Vercel) каждый
инстанс имеет свой кэш, а инстансы пересоздаются — фактически контент может обновиться и
быстрее, но и «прогреть» кэш заново придётся каждому инстансу.

Плюс поверх этого работает кэш `useFetch` на клиенте (по `key`) — в рамках одной сессии
повторный заход на `/bonsai` не сделает новый запрос к API.

## Как добавить новое дерево

1. В Contentful создать запись типа `bonsais`.
2. Заполнить `title` **латиницей** — из него получится URL.
3. `style` — ровно одно из 14 допустимых значений (см. список выше).
4. Добавить изображения, при желании `description`, `price`, `age`, `height`, `videoLink`.
5. Проставить теги Contentful (`evergreen` / `deciduous` и т.п.) — они попадут в фильтр «Type».
6. Продано дерево → выставить `sold`. Оно останется в каталоге с плашкой SOLD, зачёркнутой
   ценой и `availability: OutOfStock` в Schema.org, а в выдаче отсортируется в конец.
7. Подождать до 5 минут (кэш), затем проверить `/bonsai/{slug}` и появление URL в
   `/main-sitemap.xml`.

## Как добавить новую статью

1. В Contentful создать запись типа `articles` (тип создаётся вручную один раз — см. выше).
2. Заполнить `title` **латиницей** — из него получится URL. Переименование позже сменит адрес.
3. Добавить `image` (один файл) и `text` (Rich text).
4. При желании заполнить `description` — тогда в карточках и в meta description будет он,
   а не автоматически собранный первый абзац.
5. **Опубликовать** запись: черновики Delivery API не отдаёт.
6. Дата публикации проставится сама (`sys.createdAt`), отдельного поля нет.
7. Подождать до 5 минут (кэш), затем проверить `/articles/{slug}`, блок «Latest Articles»
   на главной и появление URL в `/main-sitemap.xml`.

## Как добавить новую страницу стиля

1. `shared/data/styles.ts` → добавить запись в `stylesData` с полями
   `slug`, `title`, `metaTitle`, `metaDescription`, `description`.
2. `app/components/StyleGuide.vue` → добавить короткий текст в локальный объект
   `descriptions` внутри `getShortDescription()`. **Это отдельный источник данных** —
   `shortDescription` в `styles.ts` отсутствует.
3. `public/llms.txt` → добавить строку со ссылкой на новый стиль (файл ведётся вручную).
4. Sitemap, breadcrumb, фильтр «Style» и canonical подхватят стиль автоматически
   (всё строится из `getAllStyles()`).
5. Пересобрать и проверить `/bonsai/style/{slug}` и его наличие в `/main-sitemap.xml`.

## Очистка текста при чтении

Все семь типов контента проходят через cleanContentfulFields из server/utils/contentful.ts
до кеширования и формирования HTML, описаний и SEO. Общая функция cleanText из
shared/utils/clean-text.ts удаляет невидимые вставки, включая управляющие символы
направления письма и лишние селекторы варианта. Сохраняются переводы строк и
форматирование Markdown. Проверены английские тексты, кириллица и составные эмодзи.
При добавлении новых письменностей проверьте необходимые им управляющие символы.

Очищаются и вложенные узлы Rich Text. Системные поля, идентификаторы и адреса
ссылок и медиа не переписываются. Исходные записи Contentful остаются как есть.
