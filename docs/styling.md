# Стили и дизайн-система

Отдельной UI-библиотеки нет — весь CSS написан вручную: один глобальный файл с токенами,
один глобальный файл с базовыми стилями, дальше `scoped`-стили в компонентах.

## Как подключается глобальный CSS

```vue
<!-- app/app.vue -->
<style>
@import '~/assets/css/main.css';
</style>
```

Блок **без** `scoped` — именно так стили становятся глобальными. В `nuxt.config.ts` массива
`css` нет.

```css
/* app/assets/css/main.css, первая строка */
@import url('variables.css');
```

Порядок: `app.vue` → `main.css` → `variables.css`.

Файлы:

| Файл | Содержимое |
|---|---|
| `app/assets/css/variables.css` | CSS-переменные (токены) |
| `app/assets/css/main.css` | `@font-face`, reset, `.container`, `.content`, `.main__header`, утилиты, медиа-запросы |

## Дизайн-токены (`variables.css`)

```css
:root {
  --primary-color: #111813;      /* основной текст, почти чёрный с зелёным оттенком */
  --accent-color:  #BC002D;      /* акцент: кнопки, цены, SOLD, линии, активные пункты */
  --link-color:    #c46c64;      /* «мягкие» ссылки (видео, "View →") */
  --text-muted:    #666666;      /* второстепенный текст */
  --text-sold:     #999999;      /* цена проданного дерева */
  --white-color:   #ffffff;      /* фон карточек */
  --shadow-light:  rgba(0,0,0,.1);
  --popup-bg:      rgba(0,0,0,.8);

  --border-radius-16: 16px;      /* карточки */
  --border-radius-8:  8px;       /* изображения, кнопки */
  --border-radius-4:  4px;       /* плашка SOLD */
}
```

Во многих компонентах токены используются с фолбэком: `var(--accent-color, #BC002D)`.
Это дублирование значений — при смене палитры нужно менять и `variables.css`, и дефолты
в компонентах, иначе часть мест не обновится.

### Мёртвые токены

В медиа-запросе `@media (max-width: 767px)` объявлены:

```css
--font-size-base: 16px;
--h1-size: 24px;
--h2-size: 20px;
--content-padding: 24px 16px 0 16px;
```

**Ни один из них нигде не используется.** Те же значения захардкожены в медиа-запросах
`main.css`. Либо начинать их применять, либо удалить.

### Контрастность

| Пара | Контраст | WCAG AA (обычный текст) |
|---|---|---|
| `--text-muted #666` на белом | 5.74:1 | ✅ |
| `#444` (ссылки меню) на белом | 9.29:1 | ✅ |
| `--accent-color #BC002D` на белом | 4.63:1 | ✅ |
| белый на `--accent-color` | 4.63:1 | ✅ |
| **`--link-color #c46c64` на белом** | **3.75:1** | ❌ не проходит (нужно 4.5:1) |

`--link-color` используется для ссылки «Watch video on youtube» на карточке дерева,
«View →» в `StyleGuide`, `--link-color` у ссылки на стиль при наведении. Для обычного
текста 16 px это ниже порога AA. Затемнение до ~`#b0554d` даст около 5:1
(пункт аудита 5.4 открыт).

`--text-sold #999` на белом = 2.85:1 — тоже ниже AA, но это зачёркнутая цена проданного
товара, то есть намеренно приглушённый декоративный элемент.

## Брейкпоинты

Единого источника нет — значения повторяются в медиа-запросах. Фактический набор:

| Ширина | Где встречается | Что меняется |
|---|---|---|
| **1679 px** | `Header`, `BonsaiCatalog` | шапка 400→300 px; сетка каталога 5→4 колонки |
| **1299 px** | `BonsaiCatalog`, `gallery` | каталог 4→3; галерея 3→2 |
| **1199 px** | `bonsai/[slug]`, `Navigation`, `StyleGuide` | детальная страница grid→block; меню переносится; стили 4→3 |
| **991 px** | `BonsaiCatalog` | каталог 3→2 |
| **767 px** | почти везде | главный «мобильный» порог: 1 колонка, базовый шрифт 18→16 px, отступы `.content` 40→16 px, скрывается левая декоративная картинка; `Navigation` из строки становится выезжающей справа панелью + плавающая кнопка-бургер |
| **559 px** | только `StyleGuide` | стили 2→1 колонка |

⚠️ Порог **559 px** используется ровно в одном месте — при изменении системы брейкпоинтов
про него легко забыть.

Базовая (desktop-first) сетка каталога: **5 колонок**, `gap: 24px`.

## Типографика

```css
html, body {
  font-family: system-ui, -apple-system, 'Segoe UI', Roboto, 'Helvetica Neue', Arial, sans-serif;
  font-size: 18px;
  line-height: 1.3;
  color: var(--primary-color);
}
```

На ≤767 px базовый размер снижается до 16 px, `h1` → 24 px, `h2` → 20 px.

**Внешних шрифтов нет** — только системный стек, поэтому `preconnect` к Google Fonts не
нужен и блокирующих запросов к сторонним доменам нет.

### Шрифт `misaki`

```css
@font-face {
  font-family: 'misaki';
  src: url('/fonts/MISAKI-Regular.woff2') format('woff2'),
       url('/fonts/MISAKI-Regular.woff')  format('woff');
  font-weight: normal; font-style: normal; font-display: swap;
}
```

Самохостится из `public/fonts/`. Используется ровно в двух местах:

- `Header.vue` — «My Bonsai» крупно, `text-transform: uppercase`, 128/80/64 px,
  с `-webkit-text-stroke: 3px black` (2 px на планшете);
- `Loading.vue` — слово «loading», 64 px.

`font-display: swap` задан, но `preload` для woff2 нет — шрифт подхватывается только когда
браузер дойдёт до CSS.

Размеры заголовков в компонентах заданы явно, а не через токены:

| Элемент | Размер |
|---|---|
| `.main__header` (глобальный) | 40 px, `font-weight: 700`, `letter-spacing: 1px` |
| `.page-title` (`/bonsai`) | 48 px → 32 px на мобильном |
| `.style-title` (страница стиля) | 48 px → 32 px |
| `.style-guide__title` | 40 px → 32 px |
| `.bonsai-card__title` | 22 px |
| `.services__item-title` | 28 px → 24 px |
| `.error-page__code` | 96 px |

## Компоненты макета

### `.container` и `.content`

```css
.container { display: flex; flex-direction: column; min-height: 100dvh; overflow-x: clip; }
.content   { flex-grow: 1; padding: 40px 40px 0; position: relative; z-index: 10; overflow: clip; }
```

`clip` обрезает декор без создания вложенных областей прокрутки. С `hidden` при переходе
к `#tree-contacts` браузер мог прокрутить сам блок `.content` и спрятать начало страницы
под шапкой. Отступ якоря задан через `scroll-margin-top` (16 px, на мобильном 80 px
с учётом кнопки меню). В E2E проверяются клик по All contacts и открытие прямой ссылки.

`overflow: clip` на `.content` может обрезать выпадающие списки
фильтров, если они упрутся в нижнюю границу контейнера. Сейчас `SelectFilter` открывается
вниз и имеет собственный `overflow-y: auto` при высоте >300 px, так что проблема не
проявляется, но при изменениях это место стоит проверить (пункт аудита 5.7 закрыт только
для `.container`).

### Декоративные изображения

Два `<img src="/decor-icon.svg" width="800" height="800" loading="lazy" aria-hidden="true">`
в `layouts/default.vue`, абсолютно позиционированы по углам `.content`, `opacity: .05`,
повёрнуты на ±45°, `pointer-events: none`, `user-select: none`, `z-index: 1`.

Левое скрывается на ≤767 px. Весь полезный контент обязан иметь `position: relative; z-index: 2`,
чтобы оказаться поверх них — этот паттерн повторяется в `.bonsai-page`, `.gallery__grid`,
`.services__grid`, `.contacts__grid`, `.rich-text`.

⚠️ **`z-index: 2` на контентных контейнерах — обязательная часть раскладки.** Новый блок без
него может оказаться под полупрозрачной декорацией.

Шкала z-index в проекте:

| Значение | Что |
|---|---|
| 1 | `Header`, декоративные изображения |
| 2 | контентные контейнеры, `.main__header` |
| 5 | `Navigation` (строка на десктопе) |
| 10 | `.content` |
| 100 | выпадающий список `SelectFilter` |
| 900 / 950 / 960 | подложка / панель / кнопка-бургер мобильного меню (`Navigation` на ≤767 px) |
| 999 | оверлей `Loading` |
| 1000 / 1001 | `ImageLightbox` / его кнопка закрытия |

### Карточки

Единый визуальный паттерн, повторяющийся в `BonsaiCard`, `BonsaiShowcase`, `ArticleCard`,
`ArticleShowcase`, `StyleGuide`, `gallery`, `services`, `contacts`, `bonsai-detail`,
`article` (страница статьи), плашках пагинации `/articles` и кнопке-бургере мобильного
меню:

```css
background: var(--white-color);
padding: 16px;                        /* 24px у bonsai-detail, 12px у style-guide__card */
border-radius: var(--border-radius-16);
box-shadow: 0 2px 10px var(--shadow-light);
transition: transform .2s, box-shadow .2s;   /* только у кликабельных */
```

Hover у кликабельных карточек: `transform: translateY(-4px)` +
`box-shadow: 0 8px 20px rgba(0,0,0,.12)`.

### `.main__header` + `.main__header-wrap`

Паттерн заголовка страницы с декоративной иконкой:

```html
<h1 class="main__header">
  <div class="main__header-wrap">
    Services
    <NavigationIcon :size="48" />
  </div>
</h1>
```

`main.css` позиционирует `svg` внутри absolutely: `left: 0; top: 20px;
transform: translate(-50%,-50%) rotate(-25deg); z-index: -1; opacity: .2`. Обёртка
`main__header-wrap` нужна только чтобы создать `position: relative` контекст.

Используется на `/services`, `/gallery`, `/contacts`, `/bonsai/:slug`, `error.vue`.
**Не** используется на `/bonsai` и `/bonsai/style/:slug` — там свои классы
(`.page-title`, `.style-title`), поэтому эти заголовки выглядят иначе (без иконки).

## Анимации и доступность

### Transition

Глобальный класс `fade` (используется для оверлея `Loading`):

```css
.fade-enter-active, .fade-leave-active { transition: opacity .2s ease-in-out; }
.fade-enter-from, .fade-leave-to       { opacity: 0; }
```

Локальный `dropdown` в `SelectFilter` — opacity + `translateY(-8px)`, 0.2 s.

`@keyframes spin` в `Loading.vue` — 3 s linear infinite.

### `prefers-reduced-motion`

Обработано глобально в `main.css`:

```css
@media (prefers-reduced-motion: reduce) {
  *, *::before, *::after {
    animation-duration: .01ms !important;
    animation-iteration-count: 1 !important;
    transition-duration: .01ms !important;
    scroll-behavior: auto !important;
  }
}
```

### Skip link

Есть в `layouts/default.vue`:

```html
<a href="#main-content" class="skip-link">Skip to content</a>
...
<div id="main-content" class="content" tabindex="-1">
```

Стили — в `scoped` блоке layout: спрятан через `top: -48px`, при `:focus` выезжает на
`top: 16px`, `z-index: 100`.

⚠️ `z-index: 100` у skip-link совпадает с z-index выпадающего списка `SelectFilter` и
**ниже** `.content` (`z-index: 10`) в своей stacking-последовательности, но поскольку
`.skip-link` — потомок `.container`, а не `.content`, фактически он отображается корректно.
При изменениях раскладки это стоит перепроверить.

### Чего не хватает по доступности

- `SelectFilter` — нет `role="listbox"`/`option`, `aria-activedescendant`, навигации стрелками.
- `ImageLightbox` — нет Tab-focus-trap.
- `Navigation` — landmark `<nav aria-label="Main">` появился 01.12.2026 вместе с мобильным
  меню, но пункты по-прежнему `<div>` вместо `<ul>/<li>`; у открытой панели нет `inert` на
  фоновом контенте (доступность держится на ручном цикле фокуса и подложке).
- `--link-color` не проходит WCAG AA по контрасту.

Подробности — в [`audit-status.md`](audit-status.md).

## Мёртвый CSS в `main.css`

Следующие классы определены глобально, но **не используются ни в одном компоненте**
(остались от дорефакторинговой версии карточки):

```
.bonsai__grid-item      .bonsai__item-title        .bonsai__item-text-title
.bonsai__item-description .bonsai__item-price      .bonsai__item-link (+ :hover, + span)
.bonsai__item-swiper    .bonsai__slider-image (+ img) .bonsai__slider
```

Кроме того, глобальный `.bonsai__grid` (3 колонки, `gap: 16px`, брейкпоинты 1299/767)
переопределён scoped-версией в `BonsaiCatalog.vue` (5 колонок, `gap: 24px`, брейкпоинты
1679/1299/991/767). Scoped-селектор с атрибутом `[data-v-*]` специфичнее, поэтому побеждает
он. Глобальное правило фактически мертво и только вводит в заблуждение.

Ещё в `main.css` есть глобальные `.swiper-button-next/prev` и `.swiper-pagination-bullet`
с акцентным цветом — они дублируются через `:deep()` в `bonsai/[slug].vue` и `gallery.vue`.

Утилитарный класс `.loader` (центрирование + паддинг) определён и в `main.css`, и в
scoped-стилях `BonsaiCatalog.vue` — используются оба, значение совпадает.

## Swiper

Подключается **локально** в двух страницах и одном компоненте, не глобально:

```ts
import { Swiper, SwiperSlide } from 'swiper/vue'
import { Pagination, Navigation } from 'swiper/modules'
import 'swiper/css'
import 'swiper/css/navigation'
import 'swiper/css/pagination'
```

Все три использования (`bonsai/[slug].vue`, `gallery.vue`, `product/BonsaiShowcase.vue`)
идентичны по настройкам: `:modules="[Pagination, Navigation]"`, `:slides-per-view="1"`,
`:navigation="true"`, `:pagination="{ clickable: true }"`.

В витрине анонсов слайпер намеренно скопирован с галерейного — со стрелками и буллетами.
Бокс под фото там `aspect-ratio: 3 / 4`: анонсы снимают на телефон вертикально, и в боксе
4/3 кадр 961×1280 с `object-fit: contain` занимал меньше половины ширины карточки.

Цвет стрелок и буллетов переопределяется на `--accent-color` через `:deep()`.

Такой подход держит ~150 КБ Swiper вне бандла страниц каталога. Дублирование импортов в
трёх файлах осознанно: Swiper плохо поддаётся реэкспорту с сохранением tree-shaking
(пункт аудита 1.5 признан незначительным).

## Соглашения по CSS

- БЭМ-подобные имена: `.block__element`, `.block__element--modifier`
  (`.bonsai-card__spec-value--sold`, `.select-trigger--active`).
- Все стили компонентов — в `<style scoped>`. Глобально только `main.css`/`variables.css`.
- Для проникновения в дочерние компоненты — `:deep(...)` (Swiper, RichText).
- Единицы: `px` для размеров, `dvh`/`dvw` для полноэкранных оверлеев.
- Цвета — через токены с фолбэком `var(--token, #hex)`. Исключения: `#444444` в
  `Navigation`, `#ddd`/`#f5f5f5` в `SelectFilter`, `#eee` в разделителях, `#333` в `Loading`.
  Эти значения не вынесены в токены.
