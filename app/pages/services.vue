<template>
  <div>
    <h1 class="main__header">
      <div class="main__header-wrap">
        Services
        <NavigationIcon :size="48" />
      </div>
    </h1>

    <div v-if="pending" class="loader">Loading...</div>

    <div v-else class="services__grid">
      <div v-for="service in services" :key="service.id" class="services__grid-item">
        <div v-if="service.imageUrl" class="services__item-image">
          <img
            :src="contentfulImageUrl(service.imageUrl, { w: 800, h: 533 })"
            :alt="service.title"
            loading="lazy"
          >
        </div>
        <div class="services__item-content">
          <div>
            <div class="services__item-title">{{ service.title }}</div>
            <!-- Описание услуги в CMS — markdown: его разбирает server/utils/markdown.ts.
                 Сырой HTML парсер экранирует (html: false), так что v-html здесь безопасен. -->
            <div class="services__item-description" v-html="service.descriptionHtml" />
          </div>
          <div v-if="service.price" class="services__item-price">
            <span>Price:</span>
            {{ service.price }}
          </div>
        </div>
      </div>

      <BonsaiContacts
        :contacts="contacts"
        :title="pageTitle"
        :url="pageUrl"
        heading="Interested in a service?"
        intro="Tell us what your bonsai needs — care and pruning, repotting, styling, garden design or delivery. We will advise on the approach and the price. Pick the channel that suits you:"
        :message="`Hello! I would like to discuss a bonsai service. Could you advise on the options and price? ${pageUrl}`"
        subject="Bonsai services enquiry"
      />
    </div>
  </div>
</template>

<script setup lang="ts">
import { contentfulImageUrl } from '#shared/utils/contentful-image'
const config = useRuntimeConfig()
const pageUrl = `${config.public.siteUrl}/services`
const pageTitle = 'Bonsai Care & Maintenance Services'
const pageDescription = 'Professional bonsai care, pruning, repotting, styling and maintenance services. Keep your bonsai healthy with expert care.'

useHead({
  title: pageTitle,
  meta: [
    {
      name: 'description',
      content: pageDescription,
    },
    // OpenGraph
    { property: 'og:title', content: pageTitle },
    { property: 'og:description', content: pageDescription },
    { property: 'og:type', content: 'website' },
    { property: 'og:url', content: pageUrl },
    { property: 'og:image', content: `${config.public.siteUrl}/header-desktop.webp` },
    { property: 'og:site_name', content: 'My Bonsai' },
    { property: 'og:locale', content: 'en_IE' },
    // Twitter Card
    { name: 'twitter:card', content: 'summary_large_image' },
    { name: 'twitter:title', content: pageTitle },
    { name: 'twitter:description', content: pageDescription },
    { name: 'twitter:image', content: `${config.public.siteUrl}/header-desktop.webp` },
  ],
  link: [
    {
      rel: 'canonical',
      href: pageUrl,
    },
  ],
})

const { data, pending, error } = await useServices()

if (error.value) {
  throw createError({ statusCode: 500, statusMessage: 'Failed to load services' })
}

const services = computed(() => data.value?.items ?? [])

// Контакты — из того же payload (ключ 'contacts'), что и на /contacts. Ошибку API
// намеренно не пробрасываем: список услуг важнее блока «связаться», а при пустом массиве
// <BonsaiContacts> не рендерится вовсе.
const { data: contactsData } = await useContacts()
const contacts = computed(() => contactsData.value?.items ?? [])

// Вызов обязан стоять ПОСЛЕ await: useOrganizationJsonld сериализует значение один раз при
// setup и дальше не реактивен. Разметка повторяет контакты, которые теперь видны на странице.
useOrganizationJsonld(contacts)
</script>

<style scoped>
.services__grid {
  max-width: 1200px;
  margin: 0 auto;
  position: relative;
  z-index: 2;
}

.services__grid-item {
  display: flex;
  gap: 16px;
  background: var(--white-color);
  padding: 16px;
  border-radius: var(--border-radius-16);
  box-shadow: 0 2px 10px var(--shadow-light);
}

.services__grid-item + .services__grid-item {
  margin-top: 16px;
}

.services__item-image {
  width: 50%;
  max-width: 50%;
  min-width: 50%;
  aspect-ratio: 1.5 / 1;
  overflow: hidden;
  border-radius: var(--border-radius-8);
}

.services__item-image img {
  width: 100%;
  height: 100%;
  object-fit: cover;
}

.services__item-content {
  display: flex;
  flex-direction: column;
  justify-content: space-between;
  gap: 16px;
}

.services__item-title {
  margin-bottom: 8px;
  font-weight: 700;
  font-size: 28px;
  letter-spacing: 1px;
  color: var(--primary-color);
}

.services__item-description {
  color: var(--text-muted);
  font-size: 16px;
  line-height: 1.4;
}

/* Описание — markdown из CMS: абзацы, списки, bold, ссылки, заголовки. Значения те же,
   что в карточке дерева, чтобы один и тот же текст редактора выглядел одинаково.
   Отступы крайних блоков обнуляются, иначе они складываются с gap карточки. */
.services__item-description :deep(p),
.services__item-description :deep(ul),
.services__item-description :deep(ol) {
  margin: 0 0 12px;
}

.services__item-description :deep(> :first-child) {
  margin-top: 0;
}

.services__item-description :deep(> :last-child) {
  margin-bottom: 0;
}

.services__item-description :deep(h1),
.services__item-description :deep(h2),
.services__item-description :deep(h3),
.services__item-description :deep(h4),
.services__item-description :deep(h5),
.services__item-description :deep(h6) {
  margin: 20px 0 8px;
  font-size: 16px;
  font-weight: 700;
  line-height: 1.3;
  color: var(--primary-color, #111813);
}

.services__item-description :deep(strong) {
  font-weight: 700;
  color: var(--primary-color, #111813);
}

.services__item-description :deep(ul),
.services__item-description :deep(ol) {
  padding-left: 22px;
}

.services__item-description :deep(li) {
  margin: 6px 0;
}

.services__item-description :deep(li::marker) {
  color: var(--accent-color, #BC002D);
}

.services__item-description :deep(li > ul),
.services__item-description :deep(li > ol) {
  margin: 6px 0;
}

.services__item-description :deep(a) {
  color: var(--link-color, #c46c64);
  transition: color 0.3s ease;
}

.services__item-description :deep(a:hover) {
  color: var(--accent-color, #BC002D);
  text-decoration: underline;
}

.services__item-price {
  color: var(--text-muted);
}

.services__item-price span {
  font-weight: 700;
  color: var(--accent-color);
}

@media (max-width: 767px) {
  .services__grid-item {
    display: block;
  }
  .services__item-image {
    width: 100%;
    max-width: 100%;
    min-width: 100%;
    margin-bottom: 16px;
  }
  .services__item-title {
    font-size: 24px;
  }
}
</style>