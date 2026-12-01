<template>
  <div class="articles">
    <h1 class="main__header">
      <div class="main__header-wrap">
        Articles
        <NavigationIcon :size="48" />
      </div>
    </h1>

    <p class="articles__description">{{ description }}</p>

    <div v-if="pending" class="loader">Loading...</div>

    <template v-else-if="pagedArticles.length">
      <ArticleShowcase :items="pagedArticles" />

      <nav v-if="totalPages > 1" class="articles__pagination" aria-label="Articles pagination">
        <NuxtLink
          v-if="page > 1"
          :to="pageLink(page - 1)"
          class="articles__pagination-link"
          rel="prev"
        >
          ← Newer
        </NuxtLink>
        <span v-else class="articles__pagination-link articles__pagination-link--disabled">← Newer</span>

        <NuxtLink
          v-for="item in totalPages"
          :key="item"
          :to="pageLink(item)"
          class="articles__pagination-link"
          :class="{ 'articles__pagination-link--current': item === page }"
          :aria-current="item === page ? 'page' : undefined"
        >
          {{ item }}
        </NuxtLink>

        <NuxtLink
          v-if="page < totalPages"
          :to="pageLink(page + 1)"
          class="articles__pagination-link"
          rel="next"
        >
          Older →
        </NuxtLink>
        <span v-else class="articles__pagination-link articles__pagination-link--disabled">Older →</span>
      </nav>
    </template>

    <div v-else class="articles__empty">
      No articles published yet — check back soon. Meanwhile, browse the
      <NuxtLink to="/bonsai">bonsai collection</NuxtLink>.
    </div>
  </div>
</template>

<script setup lang="ts">
import type { NormalizedArticleSummary } from '#shared/types/contentful'

const PER_PAGE = 9

const config = useRuntimeConfig()
const route = useRoute()
const baseUrl = config.public.siteUrl
const pageUrl = `${baseUrl}/articles`

const pageTitle = 'Bonsai Articles, Care Guides & Growing Tips'
const description = 'Practical guides from our bonsai nursery in Ireland: watering and feeding through the seasons, pruning and wiring, repotting and soil mixes, and how outdoor bonsai overwinter in Irish and European climates.'

// Нумерация страниц живёт в query, а не в состоянии: каждый срез списка должен быть
// отдельным индексируемым URL со своим canonical. Мусор вроде ?page=abc или ?page=01
// нормализуется к первой странице и схлопывается её canonical — дублей в индексе не будет.
const page = computed(() => {
  const raw = route.query.page
  if (raw === undefined) return 1
  const parsed = Number(raw)
  return Number.isInteger(parsed) && parsed > 0 ? parsed : 1
})

const canonicalUrl = computed(() => (page.value > 1 ? `${pageUrl}?page=${page.value}` : pageUrl))

useHead({
  title: pageTitle,
  meta: [
    { name: 'description', content: description },
    { property: 'og:title', content: pageTitle },
    { property: 'og:description', content: description },
    { property: 'og:type', content: 'website' },
    { property: 'og:url', content: canonicalUrl },
    { property: 'og:image', content: `${baseUrl}/header-desktop.webp` },
    { property: 'og:site_name', content: 'My Bonsai' },
    { property: 'og:locale', content: 'en_IE' },
    { name: 'twitter:card', content: 'summary_large_image' },
    { name: 'twitter:title', content: pageTitle },
    { name: 'twitter:description', content: description },
    { name: 'twitter:image', content: `${baseUrl}/header-desktop.webp` },
  ],
  link: [{ rel: 'canonical', href: canonicalUrl }],
})

const { data, pending, error } = await useArticles()

if (error.value) {
  throw createError({ statusCode: 500, statusMessage: 'Failed to load articles' })
}

const articles = computed<NormalizedArticleSummary[]>(() => data.value?.items ?? [])
const totalPages = computed(() => Math.max(1, Math.ceil(articles.value.length / PER_PAGE)))

// Срез за пределами списка — запрошенного контента не существует, отдаём честный 404.
if (articles.value.length && page.value > totalPages.value) {
  throw createError({ statusCode: 404, statusMessage: 'Articles page not found' })
}

const pagedArticles = computed(() =>
  articles.value.slice((page.value - 1) * PER_PAGE, page.value * PER_PAGE)
)

function pageLink(target: number) {
  return target <= 1 ? '/articles' : { path: '/articles', query: { page: String(target) } }
}

// ItemList — список статей на обзорной странице. Геттер, а не JSON.stringify один раз:
// разметка обязана совпадать с видимыми карточками и после клиентского перехода на ?page=2.
useHead(() => ({
  script: pagedArticles.value.length
    ? [
        {
          type: 'application/ld+json',
          innerHTML: JSON.stringify({
            '@context': 'https://schema.org',
            '@type': 'ItemList',
            name: 'Bonsai Articles',
            description,
            numberOfItems: pagedArticles.value.length,
            itemListElement: pagedArticles.value.map((article, index) => ({
              '@type': 'ListItem',
              position: index + 1,
              name: article.title,
              url: `${baseUrl}/articles/${article.slug}`,
              ...(article.image ? { image: article.image.url } : {}),
            })),
          }),
        },
      ]
    : [],
}))
</script>

<style scoped>
.articles {
  max-width: 1200px;
  margin: 0 auto;
  position: relative;
  z-index: 2;
}

.articles__description {
  max-width: 800px;
  margin: -8px auto 40px;
  text-align: center;
  font-size: 16px;
  line-height: 1.4;
  color: var(--text-muted, #666);
}

/* Витрина рассчитана на блок главной с большим отступом снизу — со списком
   pagination должен идти сразу за карточками. */
.articles :deep(.articles-showcase) {
  margin-bottom: 24px;
}

.articles__pagination {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: center;
  gap: 8px;
  margin-bottom: 60px;
}

.articles__pagination-link {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  min-width: 40px;
  padding: 8px 12px;
  background: var(--white-color, #fff);
  border-radius: var(--border-radius-8, 8px);
  box-shadow: 0 2px 10px var(--shadow-light, rgba(0, 0, 0, 0.1));
  color: var(--primary-color, #111813);
  font-size: 14px;
  font-weight: 500;
  text-decoration: none;
  transition: color 0.3s ease;
}

.articles__pagination-link:hover {
  color: var(--accent-color, #BC002D);
}

.articles__pagination-link--current {
  color: var(--white-color, #fff);
  background: var(--accent-color, #BC002D);
  font-weight: 700;
}

.articles__pagination-link--current:hover {
  color: var(--white-color, #fff);
}

.articles__pagination-link--disabled {
  color: var(--text-sold, #999);
  box-shadow: none;
  background: transparent;
}

.articles__empty {
  max-width: 800px;
  margin: 0 auto 60px;
  text-align: center;
  font-size: 18px;
  color: var(--text-muted, #666);
}

.articles__empty a {
  color: var(--accent-color, #BC002D);
}

@media (max-width: 767px) {
  .articles__pagination {
    margin-bottom: 40px;
  }
}
</style>
