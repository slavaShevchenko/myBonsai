<template>
  <section v-if="items.length" class="showcase">
    <h2 v-if="title" class="showcase__heading">{{ title }}</h2>
    <p v-if="intro" class="showcase__intro">{{ intro }}</p>

    <div class="showcase__grid">
      <template v-for="(item, index) in items" :key="item.id">
        <!-- linked: карточка ведёт на страницу дерева. Ссылка внутри ссылки недопустима,
             поэтому в этом варианте одно фото и никакой интерактивности кроме самой карточки. -->
        <NuxtLink
          v-if="linked"
          :to="`/bonsai/${item.slug}`"
          class="showcase__card"
        >
          <div class="showcase__media">
            <img
              :src="contentfulImageUrl(item.images[0]?.url ?? '', { w: 600, h: 450 })"
              :alt="item.title"
              :loading="index === 0 ? 'eager' : 'lazy'"
            >
          </div>
          <h3 class="showcase__name">{{ item.title }}</h3>
        </NuxtLink>

        <!-- некликабельный анонс: своей страницы у записи нет, зато показываем все фото -->
        <article v-else class="showcase__card showcase__card--static">
          <div class="showcase__media">
            <Swiper
              v-if="item.images.length"
              :modules="[Pagination]"
              :slides-per-view="1"
              :pagination="{ clickable: true }"
              class="showcase__slider"
            >
              <SwiperSlide v-for="img in item.images" :key="img.id">
                <img
                  :src="contentfulImageUrl(img.url, { w: 600, h: 450 })"
                  :alt="item.title"
                  :loading="index === 0 ? 'eager' : 'lazy'"
                >
              </SwiperSlide>
            </Swiper>
          </div>
          <h3 class="showcase__name">{{ item.title }}</h3>
        </article>
      </template>
    </div>
  </section>
</template>

<script setup lang="ts">
import type { NormalizedImage } from '#shared/types/contentful'
import { contentfulImageUrl } from '#shared/utils/contentful-image'
import { Swiper, SwiperSlide } from 'swiper/vue'
import { Pagination } from 'swiper/modules'
import 'swiper/css'
import 'swiper/css/pagination'

// Минимальная форма, которой достаточно обоим источникам: и NormalizedBonsai (есть slug),
// и NormalizedBonsaiInProgress (slug'а нет — карточка не кликабельна).
interface ShowcaseItem {
  id: string
  title: string
  slug?: string
  images: NormalizedImage[]
}

defineProps<{
  items: ShowcaseItem[]
  title?: string
  intro?: string
  linked?: boolean
}>()
</script>

<style scoped>
/* z-index обязателен: иначе блок уезжает под decor-icon.svg из layouts/default.vue */
.showcase {
  max-width: 1200px;
  margin: 0 auto 60px;
  position: relative;
  z-index: 2;
}

.showcase__heading {
  font-size: 40px;
  font-weight: 700;
  text-align: center;
  margin-bottom: 24px;
  color: var(--primary-color, #111813);
  letter-spacing: 1px;
}

.showcase__intro {
  max-width: 800px;
  margin: 0 auto 48px;
  text-align: center;
  font-size: 16px;
  line-height: 1.4;
  color: var(--text-muted, #666);
}

.showcase__grid {
  display: grid;
  grid-template-columns: repeat(3, 1fr);
  gap: 24px;
}

.showcase__card {
  display: flex;
  flex-direction: column;
  background: var(--white-color, #fff);
  border-radius: var(--border-radius-16, 16px);
  overflow: hidden;
  box-shadow: 0 2px 10px var(--shadow-light, rgba(0, 0, 0, 0.1));
  color: inherit;
  text-decoration: none;
  transition: transform 0.2s, box-shadow 0.2s;
}

.showcase__card:hover {
  transform: translateY(-4px);
  box-shadow: 0 8px 20px rgba(0, 0, 0, 0.12);
}

/* некликабельная карточка не должна притворяться ссылкой */
.showcase__card--static:hover {
  transform: none;
  box-shadow: 0 2px 10px var(--shadow-light, rgba(0, 0, 0, 0.1));
}

.showcase__media {
  display: flex;
  justify-content: center;
  align-items: center;
  aspect-ratio: 4 / 3;
  padding: 16px 16px 0;
  overflow: hidden;
}

.showcase__media img {
  width: 100%;
  height: 100%;
  object-fit: contain;
  display: block;
}

.showcase__slider {
  width: 100%;
  height: 100%;
  user-select: none;
}

.showcase__name {
  font-size: 22px;
  font-weight: 700;
  margin: 0;
  padding: 16px;
  color: var(--primary-color, #111813);
}

.showcase :deep(.swiper-pagination-bullet) {
  background: var(--accent-color, #BC002D);
}

@media (max-width: 1199px) {
  .showcase__grid {
    grid-template-columns: repeat(2, 1fr);
  }
}

@media (max-width: 767px) {
  .showcase__heading {
    font-size: 32px;
  }

  .showcase {
    margin-bottom: 40px;
  }
}

@media (max-width: 559px) {
  .showcase__grid {
    grid-template-columns: 1fr;
  }
}
</style>
