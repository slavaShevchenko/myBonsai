<template>
  <!-- v-if на корне — сужение типа для vue-tsc: setup бросает 404, когда статьи нет,
       но computed не сохраняет это сужение внутри шаблона. -->
  <div v-if="article" class="article-page">
    <h1 class="main__header">
      <div class="main__header-wrap">
        {{ article.title }}
        <NavigationIcon :size="48" />
      </div>
    </h1>

    <article class="article">
      <div class="article__meta">
        <time :datetime="article.createdAt">{{ formatLongDate(article.createdAt) }}</time>
      </div>

      <div v-if="article.image" class="article__hero">
        <img
          :src="contentfulImageUrl(article.image.url, { w: 1600, q: 80 })"
          :alt="article.title"
          loading="eager"
        >
      </div>

      <div class="article__body">
        <RichText v-if="article.text" :document="article.text" />
      </div>

      <NuxtLink to="/articles" class="article__back">
        <span>←</span> Back to articles
      </NuxtLink>
    </article>

    <ArticleShowcase
      title="Other Articles"
      :items="otherArticles"
    />
  </div>
</template>

<script setup lang="ts">
import { contentfulImageUrl } from '#shared/utils/contentful-image'
import { formatLongDate } from '#shared/utils/format-date'

// Крошки рендерятся в layouts/default.vue ДО <slot />, поэтому meta заполняем в middleware,
// а не в setup — иначе в SSR-HTML уходит сырой slug (тот же приём, что на /bonsai/[slug]).
// key по пути обязателен: блок «Other Articles» ведёт со статьи на статью, а маршрут при этом
// не меняется, то есть без нового key компонент не пересоздаётся и данные остаются от
// прошлой статьи.
definePageMeta({
  key: (route) => route.path,
  middleware: async (to) => {
    const slug = to.params.slug
    if (typeof slug !== 'string' || !slug) return

    const { data } = await useArticle(slug)
    const title = data.value?.item?.title
    if (title) to.meta.breadcrumbTitle = title
  },
})

const route = useRoute()
const config = useRuntimeConfig()
const baseUrl = config.public.siteUrl
const slug = route.params.slug as string

const { data, error } = await useArticle(slug)
const article = computed(() => data.value?.item ?? null)

// Дальше по setup'у статья гарантированно есть — иначе уходим в 404.
// Локальная const нужна, чтобы TS сохранил сужение типа внутри замыканий.
const current = article.value
if (error.value || !current) {
  throw createError({ statusCode: 404, statusMessage: 'Article not found' })
}

const pageUrl = `${baseUrl}/articles/${current.slug}`

// OG-превью кадрируем под рекомендуемый Facebook формат 1.91:1 — иначе соцсети
// обрежут вертикальное фото по своему усмотрению. q обязателен: обложка — PNG,
// и без качества превью весило около мегабайта на каждый шар ссылки.
const ogImage = current.image
  ? contentfulImageUrl(current.image.url, { w: 1200, h: 630, fit: 'crop', q: 70 })
  : null

useHead({
  title: current.title,
  meta: [
    { name: 'description', content: current.excerpt },
    { property: 'og:title', content: current.title },
    { property: 'og:description', content: current.excerpt },
    { property: 'og:type', content: 'article' },
    { property: 'og:url', content: pageUrl },
    ...(ogImage
      ? [
          { property: 'og:image', content: ogImage },
          { name: 'twitter:image', content: ogImage },
        ]
      : []),
    { property: 'og:site_name', content: 'My Bonsai' },
    { property: 'og:locale', content: 'en_IE' },
    { property: 'article:published_time', content: current.createdAt },
    ...(current.updatedAt
      ? [{ property: 'article:modified_time', content: current.updatedAt }]
      : []),
    { name: 'twitter:card', content: 'summary_large_image' },
    { name: 'twitter:title', content: current.title },
    { name: 'twitter:description', content: current.excerpt },
  ],
  link: [{ rel: 'canonical', href: pageUrl }],
})

useJsonld(() => ({
  '@context': 'https://schema.org',
  '@type': 'Article',
  headline: current.title,
  description: current.excerpt,
  ...(current.image ? { image: [current.image.url] } : {}),
  datePublished: current.createdAt,
  dateModified: current.updatedAt ?? current.createdAt,
  inLanguage: 'en-IE',
  author: { '@type': 'Organization', name: 'My Bonsai', url: baseUrl },
  publisher: {
    '@type': 'Organization',
    name: 'My Bonsai',
    logo: { '@type': 'ImageObject', url: `${baseUrl}/header-desktop.webp` },
  },
  mainEntityOfPage: { '@type': 'WebPage', '@id': pageUrl },
}))

// «Other Articles» — три самые свежие из остальных. Список берётся из того же payload
// (ключ 'articles'), который используют главная и /articles.
const { data: listData } = await useArticles()
const otherArticles = computed(() =>
  (listData.value?.items ?? []).filter((item) => item.slug !== current.slug).slice(0, 3)
)
</script>

<style scoped>
.article-page {
  max-width: 1200px;
  margin: 0 auto;
  position: relative;
  z-index: 2;
}

.article {
  max-width: 800px;
  margin: 0 auto 60px;
  background: var(--white-color, #fff);
  padding: 24px;
  border-radius: var(--border-radius-16, 16px);
  box-shadow: 0 2px 10px var(--shadow-light, rgba(0, 0, 0, 0.1));
}

.article__meta {
  margin-bottom: 16px;
  font-size: 14px;
  color: var(--text-muted, #666);
}

.article__hero {
  margin-bottom: 24px;
  border-radius: var(--border-radius-8, 8px);
  overflow: hidden;
}

.article__hero img {
  width: 100%;
  height: auto;
  display: block;
}

.article__back {
  display: inline-flex;
  align-items: center;
  gap: 8px;
  margin-top: 24px;
  padding-top: 16px;
  border-top: 1px solid #eee;
  color: var(--primary-color, #111813);
  font-weight: 500;
  text-decoration: none;
  transition: color 0.3s ease;
}

.article__back:hover {
  color: var(--accent-color, #BC002D);
}

@media (max-width: 767px) {
  .article {
    padding: 16px;
    margin-bottom: 40px;
  }
}
</style>
