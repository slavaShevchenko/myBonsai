<template>
  <section v-if="items.length" class="showcase">
    <h2 v-if="title" class="showcase__heading">{{ title }}</h2>
    <p v-if="intro" class="showcase__intro">{{ intro }}</p>

    <div class="showcase__grid">
      <!-- linked: обычные карточки каталога — с ценой, стилем, возрастом, высотой и плашкой SOLD.
           Корень BonsaiCard уже <NuxtLink>, поэтому вложенных ссылок здесь быть не должно. -->
      <BonsaiCard
        v-for="item in linkedItems"
        :key="item.id"
        :bonsai="item"
      />

      <!-- некликабельный анонс: своей страницы у записи нет, зато показываем все фото -->
      <article
        v-for="item in staticItems"
        :key="item.id"
        class="showcase__card"
      >
        <div class="showcase__media">
          <Swiper
            v-if="item.images.length"
            :modules="[Pagination, Navigation]"
            :slides-per-view="1"
            :navigation="true"
            :pagination="{ clickable: true }"
            class="showcase__slider"
          >
            <SwiperSlide v-for="img in item.images" :key="img.id">
              <img
                :src="contentfulImageUrl(img.url, { w: 900, h: 1200 })"
                :alt="item.title"
                loading="lazy"
              >
            </SwiperSlide>
          </Swiper>
        </div>
        <h3 class="showcase__name">{{ item.title }}</h3>
      </article>
    </div>
  </section>
</template>

<script setup lang="ts">
import type { NormalizedBonsai, NormalizedBonsaiInProgress } from '#shared/types/contentful'
import { contentfulImageUrl } from '#shared/utils/contentful-image'
import { Swiper, SwiperSlide } from 'swiper/vue'
import { Pagination, Navigation } from 'swiper/modules'
import 'swiper/css'
import 'swiper/css/navigation'
import 'swiper/css/pagination'

const props = defineProps<{
  items: NormalizedBonsai[] | NormalizedBonsaiInProgress[]
  title?: string
  intro?: string
  linked?: boolean
}>()

// Один компонент на два источника данных: дереву нужен полный NormalizedBonsai (BonsaiCard
// рендерит цену/стиль/возраст), анонсу — только title и images. Разведение по двум computed
// убирает из шаблона приведения типов.
const linkedItems = computed(() => (props.linked ? props.items as NormalizedBonsai[] : []))
const staticItems = computed(() => (props.linked ? [] : props.items as NormalizedBonsaiInProgress[]))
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
}

/* Пропорции под портретное фото: анонсы снимают на телефон вертикально, а в боксе 4/3
   такой кадр с object-fit: contain занимал меньше половины ширины карточки. */
.showcase__media {
  display: flex;
  justify-content: center;
  align-items: center;
  aspect-ratio: 3 / 4;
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
  padding-bottom: 24px;
  user-select: none;
}

.showcase__name {
  font-size: 22px;
  font-weight: 700;
  margin: 0;
  padding: 16px;
  color: var(--primary-color, #111813);
}

.showcase :deep(.swiper-button-next),
.showcase :deep(.swiper-button-prev) {
  color: var(--accent-color, #BC002D);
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
