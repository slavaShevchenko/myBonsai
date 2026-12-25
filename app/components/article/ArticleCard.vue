<template>
  <NuxtLink :to="`/articles/${article.slug}`" class="article-card">
    <div v-if="article.image" class="article-card__image">
      <!-- Обложки лежат в Contentful как PNG: без q webp уходит почти без потерь (~340 КБ),
           avif q70 даёт ~29 КБ. <source> с type — фолбэк на webp для браузеров без AVIF. -->
      <picture>
        <source
          type="image/avif"
          :srcset="contentfulImageUrl(article.image.url, { w: 800, h: 600, fm: 'avif', q: 70 })"
        >
        <img
          :src="contentfulImageUrl(article.image.url, { w: 800, h: 600, q: 70 })"
          :alt="article.title"
          loading="lazy"
        >
      </picture>
    </div>
    <div class="article-card__body">
      <time class="article-card__date" :datetime="article.createdAt">
        {{ formatLongDate(article.createdAt) }}
      </time>
      <h3 class="article-card__title">{{ article.title }}</h3>
      <p v-if="article.excerpt" class="article-card__excerpt">{{ article.excerpt }}</p>
      <!-- Корень карточки уже <NuxtLink>, поэтому «Read» — span, а не ссылка:
           вложенные <a> ломают HTML. -->
      <span class="article-card__link">Read <span>→</span></span>
    </div>
  </NuxtLink>
</template>

<script setup lang="ts">
import type { NormalizedArticleSummary } from '#shared/types/contentful'
import { contentfulImageUrl } from '#shared/utils/contentful-image'
import { formatLongDate } from '#shared/utils/format-date'

defineProps<{
  article: NormalizedArticleSummary
}>()
</script>

<style scoped>
.article-card {
  background: var(--white-color, #fff);
  border-radius: var(--border-radius-16, 16px);
  overflow: hidden;
  box-shadow: 0 2px 10px rgba(0, 0, 0, 0.08);
  transition: transform 0.2s, box-shadow 0.2s;
  display: flex;
  flex-direction: column;
  color: inherit;
  text-decoration: none;
}

.article-card:hover {
  transform: translateY(-4px);
  box-shadow: 0 8px 20px rgba(0, 0, 0, 0.12);
}

.article-card__image {
  aspect-ratio: 16 / 9;
  overflow: hidden;
}

/* picture по умолчанию inline: без явного бокса height:100% у <img> не на что опереться */
.article-card__image picture {
  display: block;
  width: 100%;
  height: 100%;
}

/* contain, а не cover: обложка статьи показывается целиком — кадрирование по центру
   обрезало середину вертикальных фото. Бокс остаётся 4:3, чтобы сетка была ровной. */
.article-card__image img {
  width: 100%;
  height: 100%;
  object-fit: contain;
  display: block;
}

.article-card__body {
  padding: 16px;
  flex: 1;
  display: flex;
  flex-direction: column;
}

.article-card__date {
  margin-bottom: 4px;
  font-size: 13px;
  line-height: 1;
  color: var(--text-muted);
}

.article-card__title {
  font-size: 22px;
  font-weight: 700;
  margin: 0 0 8px;
  color: var(--primary-color);
}

.article-card__excerpt {
  margin: 0 0 12px;
  font-size: 14px;
  line-height: 1.4;
  color: var(--text-muted);
  /* Карточки в ряду должны оставаться одной высоты независимо от длины анонса */
  display: -webkit-box;
  -webkit-line-clamp: 3;
  line-clamp: 3;
  -webkit-box-orient: vertical;
  overflow: hidden;
}

.article-card__link {
  display: inline-flex;
  gap: 4px;
  margin-top: auto;
  color: var(--link-color);
  font-weight: 500;
  user-select: none;
  transition: color 0.3s ease;
}

.article-card__link span {
  transition: transform 0.3s ease;
}

.article-card:hover .article-card__link {
  color: var(--accent-color);
}

.article-card:hover .article-card__link span {
  transform: translateX(4px);
}
</style>
