<template>
  <div class="bonsai-page">
    <div v-if="pending" class="loader">Loading...</div>

    <div v-else-if="!bonsai" class="not-found">
      <h1 class="main__header">
        <div class="main__header-wrap">
          Bonsai not found
          <NavigationIcon :size="48" />
        </div>
      </h1>
      <div class="not-found__text">
        Go back to <NuxtLink to="/bonsai">Catalog</NuxtLink>
      </div>
    </div>

    <div v-else>
      <h1 class="main__header">
        <div class="main__header-wrap">
          {{ pageTitle }}
          <NavigationIcon :size="48" />
        </div>
      </h1>

      <div class="bonsai-detail">
        <div ref="offer" class="bonsai-detail__offer">
          <div class="bonsai-detail__summary">
            <span v-if="bonsai.price" class="price-value" :class="{ 'price-value--sold': bonsai.sold }">{{ bonsai.price }}</span>
            <span v-else-if="!bonsai.sold">Price on request</span>
            <span class="stock" :class="{ 'stock--sold': bonsai.sold }">{{ bonsai.sold ? 'Sold' : 'Available' }}</span>
          </div>
          <div v-if="primary" class="bonsai-detail__actions">
            <a
              class="enquiry-link"
              :href="primary.href"
              :target="primary.external ? '_blank' : undefined"
              :rel="primary.external ? 'noopener' : undefined"
            >
              <ContactIcon :channel="primary.channel" :size="22" />
              {{ primary.label }}
            </a>
            <a class="contact-options" href="#tree-contacts">All contacts</a>
          </div>
        </div>

        <div class="bonsai-detail__image">
          <Swiper
            v-if="bonsai.images.length"
            :modules="[Pagination, Navigation]"
            :slides-per-view="1"
            :navigation="true"
            :pagination="{ clickable: true }"
            class="bonsai-detail__slider"
          >
            <SwiperSlide v-for="(img, index) in bonsai.images" :key="img.id">
              <div
                class="bonsai-detail__slider-image"
                @click="popupImage = img.url"
              >
                <img
                  :src="contentfulImageUrl(img.url, { w: 1200, h: 900 })"
                  :alt="bonsai.title"
                  :loading="index === 0 ? 'eager' : 'lazy'"
                >
                <span v-if="bonsai.sold" class="bonsai-detail__sold">SOLD</span>
              </div>
            </SwiperSlide>
          </Swiper>
        </div>

        <div class="bonsai-detail__info">
          <div class="bonsai-detail__row">
            <div v-if="bonsai.style" class="bonsai-detail__section">
              <div class="bonsai-detail__label">Style:</div>
              <NuxtLink
                v-if="styleSlug"
                :to="`/bonsai/style/${styleSlug}`"
                class="bonsai-detail__value bonsai-detail__value--link"
              >
                {{ bonsai.style }}
              </NuxtLink>
              <div v-else class="bonsai-detail__value">{{ bonsai.style }}</div>
            </div>
            <div v-if="bonsai.age" class="bonsai-detail__section">
              <div class="bonsai-detail__label">Age:</div>
              <div class="bonsai-detail__value">{{ bonsai.age }} years</div>
            </div>
            <div v-if="bonsai.height" class="bonsai-detail__section">
              <div class="bonsai-detail__label">Height:</div>
              <div class="bonsai-detail__value">{{ bonsai.height }} cm</div>
            </div>
          </div>

          <div v-if="bonsai.descriptionHtml" class="bonsai-detail__section bonsai-detail__section--description">
            <div class="bonsai-detail__label">Description:</div>
            <!-- Описание в CMS — markdown: его разбирает server/utils/markdown.ts,
                 сырой HTML парсер экранирует, так что v-html здесь безопасен. -->
            <div class="bonsai-detail__value bonsai-detail__value--markdown" v-html="bonsai.descriptionHtml" />
          </div>

          <a
            v-if="bonsai.videoLink"
            :href="bonsai.videoLink"
            target="_blank"
            rel="noopener"
            class="bonsai-detail__video"
          >
            Watch video on youtube <span>→</span>
          </a>

          <NuxtLink :to="catalogUrl" class="bonsai-detail__back">
            <span>←</span> Back to catalog
          </NuxtLink>
        </div>
      </div>

      <BonsaiContacts
        id="tree-contacts"
        :contacts="contacts"
        :title="bonsai.title"
        :url="pageUrl"
        :sold="bonsai.sold"
      />

      <BonsaiShowcase
        linked
        :items="similar"
        title="Similar Bonsai"
        intro="Other available trees that come closest to this one — same species, style or foliage."
      />
    </div>

    <div v-if="primary && pastOffer && !popupImage" class="mobile-enquiry">
      <strong>{{ tree.sold ? 'Sold' : tree.price || 'Available' }}</strong>
      <a
        class="enquiry-link"
        :href="primary.href"
        :target="primary.external ? '_blank' : undefined"
        :rel="primary.external ? 'noopener' : undefined"
      >
        <ContactIcon :channel="primary.channel" :size="20" />
        {{ primary.label }}
      </a>
    </div>

    <ImageLightbox
      v-model="popupImage"
      :alt="bonsai?.title || 'Bonsai image'"
      aria-label="Enlarged bonsai image"
    />
  </div>
</template>

<script setup lang="ts">
import { contentfulImageUrl } from '#shared/utils/contentful-image'
import { primaryContact } from '#shared/utils/enquiry'
import { getStyleSlugByTitle } from '#shared/data/styles'
import { Swiper, SwiperSlide } from 'swiper/vue'
import { Pagination, Navigation } from 'swiper/modules'
import 'swiper/css'
import 'swiper/css/navigation'
import 'swiper/css/pagination'

// Крошки рендерятся в layouts/default.vue ДО <slot />, поэтому их computed отрабатывает
// раньше setup'а этой страницы и не видит присвоенный здесь заголовок — в SSR-HTML уходил
// slug. Middleware выполняется до рендера, поэтому meta заполняем в нём.
// Ключ у useBonsai явный, так что запрос ниже переиспользует тот же payload.
definePageMeta({
  middleware: async (to) => {
    const slug = to.params.slug
    if (typeof slug !== 'string' || !slug) return

    const { data } = await useBonsai(slug)
    const title = data.value?.item?.title
    if (title) to.meta.breadcrumbTitle = title
  },
})

const route = useRoute()
const config = useRuntimeConfig()
const slug = route.params.slug as string

const { data, pending, error } = await useBonsai(slug)
const bonsai = computed(() => data.value?.item ?? null)

// Дальше по setup'у дерево гарантированно есть — иначе уходим в 404.
// Локальная const нужна, чтобы TS сохранил сужение типа внутри computed.
const tree = bonsai.value
if (error.value || !tree) {
  throw createError({ statusCode: 404, statusMessage: 'Bonsai not found' })
}

const styleSlug = computed(() =>
  tree.style ? getStyleSlugByTitle(tree.style) : undefined
)

const pageUrl = `${config.public.siteUrl}/bonsai/${slug}`
const mainImage = tree.images[0]?.url
// И H1, и <title> (через titleTemplate добавится "| My Bonsai") собираются по одной схеме:
// "Abies Nordmanniana Bonsai — 35 Years, 55 cm, Shakkan Style". age, height и style в CMS
// необязательные, поэтому отсутствующее значение просто выпадает из строки, а не оставляет
// пустой хвост или лишнюю запятую.
const specs = [
  tree.age ? `${tree.age} ${tree.age === 1 ? 'Year' : 'Years'}` : '',
  tree.height ? `${tree.height} cm` : '',
  tree.style ? `${tree.style} Style` : '',
].filter(Boolean)
const pageTitle = [`${tree.title} Bonsai`, specs.join(', ')].filter(Boolean).join(' — ')
// В мета-описание и в разметку уходит плоский текст описания: markdown-маркеры, переносы
// строк и маркеры списков Google показывает в сниппете как есть.
const pageDescription = tree.descriptionText || `Premium bonsai: ${tree.title}. ${tree.price ?? ''}`.trim()

const schemaPrice = computed(() => {
  if (!tree.price) return 0
  const match = String(tree.price).match(/(\d+(?:[.,]\d+)?)/)
  const value = match?.[1]
  return value ? Number(value.replace(',', '.')) : 0
})

useHead({
  title: pageTitle,
  meta: [
    { name: 'description', content: pageDescription },
    { property: 'og:title', content: pageTitle },
    { property: 'og:description', content: pageDescription },
    { property: 'og:type', content: 'product' },
    { property: 'og:url', content: pageUrl },
    ...(mainImage
      ? [
          { property: 'og:image', content: mainImage },
          { name: 'twitter:image', content: mainImage },
        ]
      : []),
    { name: 'twitter:card', content: 'summary_large_image' },
    { name: 'twitter:title', content: pageTitle },
    { name: 'twitter:description', content: pageDescription },
  ],
  link: [{ rel: 'canonical', href: pageUrl }],
})

useJsonld(() => ({
  '@context': 'https://schema.org',
  '@type': 'Product',
  name: tree.title,
  image: tree.images.map((img) => img.url),
  description: tree.descriptionText ?? '',
  brand: { '@type': 'Brand', name: 'My Bonsai' },
  offers: {
    '@type': 'Offer',
    priceCurrency: 'EUR',
    price: schemaPrice.value,
    availability: tree.sold
      ? 'https://schema.org/OutOfStock'
      : 'https://schema.org/InStock',
    url: pageUrl,
  },
}))

// Контакты берём из того же payload (ключ 'contacts'), что и страница /contacts: они
// кормят и видимый блок «связаться», и Organization JSON-LD — разметка повторяет то,
// что реально показано на странице. Вызов useOrganizationJsonld обязан стоять ПОСЛЕ
// await: композабл сериализует значение один раз при setup и дальше не реактивен.
// Ошибку /api/contacts намеренно не пробрасываем — карточка дерева должна отдаваться
// и без контактов.
const { data: contactsData } = await useContacts()
const contacts = computed(() => contactsData.value?.items ?? [])

const primary = computed(() => primaryContact(contacts.value, {
  title: tree.title, url: pageUrl, sold: tree.sold,
}))

useOrganizationJsonld(contacts)

// Подборка «похожих» считается на клиенте и сервере из общего payload каталога
// (ключ 'bonsais'), поэтому ни SSR, ни гидратация не делают новых запросов.
const { similar } = useSimilarBonsais(bonsai)

// При прямом входе нет предыдущей выборки. В SSR оставляем обычную ссылку.
const catalogUrl = ref('/bonsai')
onMounted(() => {
  const back = window.history.state?.back
  if (typeof back === 'string' && /^\/bonsai(?:\/style\/[a-z0-9-]+)?(?:\?|$)/i.test(back)) {
    catalogUrl.value = back
  }
})

const popupImage = ref<string | null>(null)
const offer = ref<HTMLElement | null>(null)
const pastOffer = ref(false)
let observer: IntersectionObserver | undefined

onMounted(() => {
  if (!offer.value || !window.IntersectionObserver) return
  observer = new IntersectionObserver(([entry]) => {
    // Кнопка может находиться ниже экрана при первом открытии.
    pastOffer.value = (entry?.boundingClientRect.bottom ?? 1) <= 0
  })
  observer.observe(offer.value)
})

onBeforeUnmount(() => observer?.disconnect())
</script>

<style scoped>
.bonsai-page {
  max-width: 1200px;
  margin: 0 auto;
  position: relative;
  z-index: 2;
}

#tree-contacts {
  scroll-margin-top: 16px;
}

.not-found {
  text-align: center;
}

.not-found__text {
  font-size: 18px;
}

.not-found__text a {
  color: var(--accent-color, #BC002D);
  text-decoration: none;
}

.bonsai-detail {
  display: grid;
  /* minmax(0, …) обязателен: min-content грид-колонки иначе считается по содержимому,
     а у Swiper обёртка — flex-ряд, чей min-content равен сумме ширин слайдов.
     На деревьях с 2+ фото колонка растягивала слайды, Swiper по ResizeObserver
     пересчитывал их и растягивал колонку снова — лейаут уходил в предел браузера
     (33.5 млн px). С одним слайдом петля вырождается и не видна. */
  grid-template-columns: minmax(0, 1fr) minmax(0, 1fr);
  grid-template-areas: "image offer" "image info";
  grid-template-rows: auto 1fr;
  gap: 20px 32px;
  background: var(--white-color, #fff);
  padding: 24px;
  border-radius: var(--border-radius-16, 16px);
  box-shadow: 0 2px 10px var(--shadow-light, rgba(0,0,0,0.1));
}

.bonsai-detail__image {
  grid-area: image;
  min-width: 0;
}

.bonsai-detail__offer {
  grid-area: offer;
  padding-bottom: 16px;
  border-bottom: 1px solid #eee;
}

.bonsai-detail__summary,
.bonsai-detail__actions {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 10px 16px;
}

.bonsai-detail__actions {
  margin-top: 12px;
}

.stock {
  font-size: 15px;
  font-weight: 600;
  color: #22623f;
}

.stock--sold {
  color: var(--accent-color);
}

.enquiry-link {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 8px;
  min-height: 46px;
  padding: 8px 16px;
  border-radius: 8px;
  background: #205438;
  color: white;
  font-weight: 600;
  text-decoration: none;
  text-align: center;
}

.enquiry-link:hover {
  background: #153c28;
}

.contact-options {
  padding: 10px 0;
  color: var(--primary-color);
  text-underline-offset: 4px;
}

.bonsai-detail__slider {
  width: auto;
  max-width: 100%;
  user-select: none;
}

.bonsai-detail__slider-image {
  position: relative;
  width: 100%;
  overflow: hidden;
  border-radius: var(--border-radius-8, 8px);
  cursor: zoom-in;
}

.bonsai-detail__slider-image img {
  width: 100%;
  height: 100%;
  object-fit: cover;
  object-position: center;
  display: block;
}

.bonsai-detail__sold {
  position: absolute;
  top: 12px;
  right: 12px;
  background: var(--accent-color, #BC002D);
  color: var(--white-color, #fff);
  padding: 4px 12px;
  border-radius: var(--border-radius-4, 4px);
  font-size: 12px;
  font-weight: 700;
  letter-spacing: 1px;
}

.bonsai-detail__info {
  grid-area: info;
  display: flex;
  flex-direction: column;
  gap: 20px;
}

.bonsai-detail__row {
  display: flex;
  gap: 4px 16px;
  flex-wrap: wrap;
}

.bonsai-detail__section {
  display: flex;
  align-items: center;
  gap: 8px;
  flex-wrap: wrap;
}

.bonsai-detail__section--description {
  flex: 1 1 auto;
  flex-direction: column;
  align-items: flex-start;
}

.bonsai-detail__label {
  font-weight: 700;
  color: var(--primary-color, #111813);
  font-size: 16px;
  line-height: 1;
}

.bonsai-detail__value {
  color: var(--text-muted, #666);
  font-size: 16px;
  line-height: 1.4;
  flex: 1;
}

.bonsai-detail__value--link {
  color: var(--link-color, #c46c64);
  text-decoration: none;
  transition: color 0.3s ease;
}

.bonsai-detail__value--link:hover {
  color: var(--accent-color, #BC002D);
  text-decoration: underline;
}

/* Описание — markdown из CMS: абзацы, списки, ссылки, цитаты, код, таблицы, картинки.
   Отступы крайних блоков обнуляются, иначе они складываются с gap секции. */
.bonsai-detail__value--markdown {
  /* align-items: flex-start у .bonsai-detail__section--description сжимает блок
     до содержимого, а спискам и таблицам нужна вся ширина колонки. */
  align-self: stretch;
}

.bonsai-detail__value--markdown :deep(p),
.bonsai-detail__value--markdown :deep(ul),
.bonsai-detail__value--markdown :deep(ol),
.bonsai-detail__value--markdown :deep(blockquote),
.bonsai-detail__value--markdown :deep(pre),
.bonsai-detail__value--markdown :deep(table) {
  margin: 0 0 12px;
}

.bonsai-detail__value--markdown :deep(> :first-child) {
  margin-top: 0;
}

.bonsai-detail__value--markdown :deep(> :last-child) {
  margin-bottom: 0;
}

.bonsai-detail__value--markdown :deep(h1),
.bonsai-detail__value--markdown :deep(h2),
.bonsai-detail__value--markdown :deep(h3),
.bonsai-detail__value--markdown :deep(h4),
.bonsai-detail__value--markdown :deep(h5),
.bonsai-detail__value--markdown :deep(h6) {
  margin: 20px 0 8px;
  font-size: 16px;
  font-weight: 700;
  line-height: 1.3;
  color: var(--primary-color, #111813);
}

.bonsai-detail__value--markdown :deep(strong) {
  font-weight: 700;
  color: var(--primary-color, #111813);
}

.bonsai-detail__value--markdown :deep(ul),
.bonsai-detail__value--markdown :deep(ol) {
  padding-left: 22px;
}

.bonsai-detail__value--markdown :deep(li) {
  margin: 6px 0;
}

.bonsai-detail__value--markdown :deep(li::marker) {
  color: var(--accent-color, #BC002D);
}

.bonsai-detail__value--markdown :deep(li > ul),
.bonsai-detail__value--markdown :deep(li > ol) {
  margin: 6px 0;
}

.bonsai-detail__value--markdown :deep(a) {
  color: var(--link-color, #c46c64);
  transition: color 0.3s ease;
}

.bonsai-detail__value--markdown :deep(a:hover) {
  color: var(--accent-color, #BC002D);
  text-decoration: underline;
}

.bonsai-detail__value--markdown :deep(blockquote) {
  padding-left: 16px;
  border-left: 3px solid var(--accent-color, #BC002D);
  font-style: italic;
}

.bonsai-detail__value--markdown :deep(code) {
  padding: 2px 6px;
  border-radius: var(--border-radius-4);
  background: rgba(17, 24, 19, 0.06);
  font-size: 14px;
}

.bonsai-detail__value--markdown :deep(pre) {
  padding: 12px 16px;
  border-radius: var(--border-radius-8);
  background: rgba(17, 24, 19, 0.06);
  overflow-x: auto;
}

.bonsai-detail__value--markdown :deep(pre code) {
  padding: 0;
  background: none;
}

.bonsai-detail__value--markdown :deep(img) {
  display: block;
  max-width: 100%;
  height: auto;
  border-radius: var(--border-radius-8);
}

.bonsai-detail__value--markdown :deep(table) {
  width: 100%;
  border-collapse: collapse;
}

.bonsai-detail__value--markdown :deep(th),
.bonsai-detail__value--markdown :deep(td) {
  padding: 8px 12px;
  border: 1px solid rgba(17, 24, 19, 0.12);
  text-align: left;
}

.bonsai-detail__value--markdown :deep(th) {
  font-weight: 700;
  color: var(--primary-color, #111813);
}

.bonsai-detail__value--markdown :deep(hr) {
  margin: 20px 0;
  border: none;
  border-top: 1px solid rgba(17, 24, 19, 0.12);
}

.price-value {
  font-size: 24px;
  font-weight: 700;
  color: var(--accent-color);
}

.bonsai-detail__video {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  color: var(--link-color, #c46c64);
  text-decoration: none;
  transition: color 0.3s ease;
  user-select: none;
  font-weight: 500;
  margin-top: 8px;
}

.bonsai-detail__video span {
  transition: transform 0.3s ease;
}

.bonsai-detail__video:hover {
  color: var(--accent-color, #BC002D);
}

.bonsai-detail__video:hover span {
  transform: translateX(4px);
}

.bonsai-detail__back {
  display: inline-flex;
  align-items: center;
  gap: 8px;
  color: var(--primary-color, #111813);
  text-decoration: none;
  font-weight: 500;
  margin-top: auto;
  padding-top: 16px;
  border-top: 1px solid #eee;
  transition: color 0.3s ease;
}

.bonsai-detail__back:hover {
  color: var(--accent-color, #BC002D);
}

:deep(.swiper-button-next),
:deep(.swiper-button-prev) {
  color: var(--accent-color, #BC002D);
}

:deep(.swiper-pagination-bullet) {
  background: var(--accent-color, #BC002D);
}

.price-value.price-value--sold {
  text-decoration: line-through;
  color: var(--text-muted);
}

@media (max-width: 1199px) {
  .bonsai-detail {
    display: block;
    padding: 16px;
  }
  .bonsai-detail__image {
    margin: 16px 0;
  }
}

.mobile-enquiry {
  display: none;
}

@media (max-width: 767px) {
  /* Оставляем место под плавающую кнопку меню. */
  #tree-contacts {
    scroll-margin-top: 80px;
  }

  .bonsai-page:has(.mobile-enquiry) {
    padding-bottom: calc(90px + env(safe-area-inset-bottom));
  }

  .mobile-enquiry {
    position: fixed;
    inset: auto 0 0;
    z-index: 20;
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 12px;
    background: var(--white-color);
    box-shadow: 0 -3px 16px rgba(0, 0, 0, 0.12);
    padding: 10px 16px calc(10px + env(safe-area-inset-bottom));
  }

  .mobile-enquiry strong {
    max-width: 35%;
    overflow-wrap: anywhere;
  }

  .mobile-enquiry .enquiry-link {
    flex: 1;
    font-size: 15px;
    padding-inline: 8px;
  }

  .bonsai-page .main__header {
    font-size: 25px;
    line-height: 1.2;
    margin-bottom: 16px;
  }

  .bonsai-detail__actions {
    gap: 4px 12px;
    font-size: 14px;
  }
}
</style>