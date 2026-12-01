<template>
  <section v-if="items.length" class="articles-showcase">
    <h2 v-if="title" class="articles-showcase__heading">{{ title }}</h2>
    <p v-if="intro" class="articles-showcase__intro">{{ intro }}</p>

    <div class="articles-showcase__grid">
      <ArticleCard
        v-for="item in items"
        :key="item.id"
        :article="item"
      />
    </div>
  </section>
</template>

<script setup lang="ts">
import type { NormalizedArticleSummary } from '#shared/types/contentful'

defineProps<{
  items: NormalizedArticleSummary[]
  title?: string
  intro?: string
}>()
</script>

<style scoped>
/* z-index обязателен: иначе блок уезжает под decor-icon.svg из layouts/default.vue */
.articles-showcase {
  max-width: 1200px;
  margin: 0 auto 60px;
  position: relative;
  z-index: 2;
}

.articles-showcase__heading {
  font-size: 40px;
  font-weight: 700;
  text-align: center;
  margin-bottom: 24px;
  color: var(--primary-color, #111813);
  letter-spacing: 1px;
}

.articles-showcase__intro {
  max-width: 800px;
  margin: 0 auto 48px;
  text-align: center;
  font-size: 16px;
  line-height: 1.4;
  color: var(--text-muted, #666);
}

.articles-showcase__grid {
  display: grid;
  grid-template-columns: repeat(3, 1fr);
  gap: 24px;
}

@media (max-width: 1199px) {
  .articles-showcase__grid {
    grid-template-columns: repeat(2, 1fr);
  }
}

@media (max-width: 767px) {
  .articles-showcase__heading {
    font-size: 32px;
  }

  .articles-showcase {
    margin-bottom: 40px;
  }
}

@media (max-width: 559px) {
  .articles-showcase__grid {
    grid-template-columns: 1fr;
  }
}
</style>
