<template>
  <div v-if="styleData">
    <div class="style-header">
      <h1 class="style-title">{{ styleData.title }} Bonsai</h1>
      <p class="style-description">{{ styleData.description }}</p>
    </div>

    <BonsaiCatalog
      v-model:selected-tag-id="selectedTagId"
      v-model:selected-style-id="selectedStyleId"
      v-model:selected-availability="selectedAvailability"
      :pending="pending"
      :filtered-bonsais="filteredBonsais"
      :available-tags="availableTags"
      :available-styles="availableStyles"
      :availability-options="availabilityOptions"
      :style-title="styleData.title"
      :has-stock="hasStock"
    />

    <div class="style-articles">
      <ArticleShowcase
        :items="relatedArticles"
        :title="`Articles About ${styleData.title} Bonsai`"
      />
    </div>
  </div>
</template>

<script setup lang="ts">
import type { NormalizedArticleSummary, NormalizedBonsai } from '#shared/types/contentful'
import { getStyleBySlug } from '#shared/data/styles'

const route = useRoute()
const config = useRuntimeConfig()

// Реактивный slug — обновляется при навигации между стилями без перезагрузки
const slug = computed(() => String(route.params.slug || '').toLowerCase())
const styleData = computed(() => getStyleBySlug(slug.value))

if (!styleData.value) {
  throw createError({ statusCode: 404, statusMessage: 'Style not found' })
}

const { data, pending, error } = await useBonsais()

if (error.value) {
  throw createError({ statusCode: 500, statusMessage: 'Failed to load bonsai collection' })
}

const allBonsais = computed<NormalizedBonsai[]>(() => data.value?.items ?? [])

// Остаток по стилю не зависит от временных фильтров посетителя.
const hasStock = computed(() => allBonsais.value.some(tree =>
  !tree.sold && tree.style?.trim().toLowerCase() === slug.value
))
const pageTitle = computed(() => hasStock.value
  ? (styleData.value?.metaTitle ?? '').replace(/\s*\|\s*My Bonsai$/, '')
  : `${styleData.value?.title} Bonsai Style`
)
const pageDescription = computed(() => hasStock.value
  ? styleData.value?.metaDescription ?? ''
  : `Explore the ${styleData.value?.title} bonsai style and contact our grower in Ireland about future availability.`
)
const pageUrl = computed(() => `${config.public.siteUrl}/bonsai/style/${slug.value}`)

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

const {
  selectedTagId,
  selectedStyleId,
  selectedAvailability,
  availableTags,
  availableStyles,
  availabilityOptions,
  filteredBonsais,
} = useBonsaiFilters(allBonsais, { fixedStyle: slug })

// Подборка статей не должна ронять страницу стиля: при ошибке или пустом ответе
// ArticleShowcase просто не отрисуется, каталог останется на месте.
const { data: articlesData } = await useArticlesByStyle(slug)
const relatedArticles = computed<NormalizedArticleSummary[]>(() => articlesData.value?.items ?? [])
</script>

<style scoped>
.style-header {
  max-width: 800px;
  margin: 0 auto 40px;
  text-align: center;
}

.style-title {
  font-size: 48px;
  font-weight: 800;
  margin-bottom: 24px;
  color: var(--primary-color, #111813);
}

.style-description {
  font-size: 18px;
  line-height: 1.6;
  color: var(--text-muted, #666);
}

/* Зазор задаём обёрткой, а не классом на ArticleShowcase: у витрины свой scoped
   shorthand margin, и спор двух одноклассовых селекторов решил бы порядок чанков. */
.style-articles {
  margin-top: 60px;
}

@media (max-width: 767px) {
  .style-title {
    font-size: 32px;
  }
  .style-description {
    font-size: 16px;
  }
  .style-articles {
    margin-top: 40px;
  }
}
</style>