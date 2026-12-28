<template>
  <section class="style-guide">
    <h2 class="style-guide__title">Traditional Japanese Bonsai Styles</h2>
    <p class="style-guide__intro">
      Every bonsai in our collection embodies one of 14 classical Japanese styles, each with its own philosophy and aesthetic. 
      From the upright elegance of Chokkan to the dramatic cascade of Kengai, explore the living art forms that have been cultivated for centuries.
    </p>

    <div class="style-guide__grid">
      <NuxtLink
        v-for="style in stylesWithCount"
        :key="style.slug"
        :to="`/bonsai/style/${style.slug}`"
        class="style-guide__card"
      >
        <h3 class="style-guide__card-title">{{ style.title }}</h3>
        <p class="style-guide__card-description">{{ style.shortDescription }}</p>
        <div class="style-guide__card-footer">
          <span class="style-guide__card-count">
            {{ style.available }} available · {{ style.sold }} sold
          </span>
          <span class="style-guide__card-link">View →</span>
        </div>
      </NuxtLink>
    </div>
  </section>
</template>

<script setup lang="ts">
import type { NormalizedBonsai } from '#shared/types/contentful'
import { getAllStyles } from '#shared/data/styles'

const { data } = await useBonsais()
const allBonsais = computed<NormalizedBonsai[]>(() => data.value?.items ?? [])

const stylesWithCount = computed(() => {
  const styles = getAllStyles()
  
  return styles
    .map((style) => {
      const trees = allBonsais.value.filter((bonsai) => {
        if (!bonsai.style) return false
        return bonsai.style.trim().toLowerCase() === style.title.trim().toLowerCase()
      })
      const sold = trees.filter(tree => tree.sold).length

      return {
        ...style,
        available: trees.length - sold,
        sold,
        shortDescription: getShortDescription(style.slug),
      }
    })
    .sort((a, b) => b.available - a.available || b.sold - a.sold)
})

function getShortDescription(slug: string): string {
  const descriptions: Record<string, string> = {
    'bunjin-gi': 'Minimalist literati style with slender trunks and artistic expression.',
    'chokkan': 'Perfectly straight trunk with symmetrical branching, the classic formal upright.',
    'fukinagashi': 'Dramatic windswept trees shaped by persistent coastal or mountain winds.',
    'han-kengai': 'Elegant semi-cascade with branches extending below the pot rim.',
    'hokidachi': 'Broom style with straight trunk and symmetrical, dome-shaped crown.',
    'ishizuki': 'Root-over-rock style mimicking trees in mountain crevices.',
    'kabudachi': 'Multiple trunks from a single base, creating lush, full specimens.',
    'kengai': 'Dramatic cascade style with branches flowing below the pot base.',
    'moyogi': 'Natural informal upright with gentle curves, the most popular style.',
    'neagari': 'Exposed root style creating dramatic stilt-like appearance.',
    'shakkan': 'Dynamic slanted style capturing trees shaped by wind or slope.',
    'sharimiki': 'Deadwood style showcasing exposed wood, age and perseverance.',
    'sokan': 'Twin-trunk style symbolizing parent and child harmony.',
    'yose-ue': 'Forest planting creating miniature woodland landscapes.',
  }
  return descriptions[slug] || ''
}
</script>

<style scoped>
.style-guide {
  max-width: 1200px;
  margin: 0 auto 60px;
}

.style-guide__title {
  font-size: 40px;
  font-weight: 700;
  text-align: center;
  margin-bottom: 24px;
  color: var(--primary-color, #111813);
  letter-spacing: 1px;
}

.style-guide__intro {
  max-width: 800px;
  margin: 0 auto 48px;
  text-align: center;
  font-size: 16px;
  line-height: 1.4;
  color: var(--text-muted, #666);
}

.style-guide__grid {
  display: grid;
  grid-template-columns: repeat(4, 1fr);
  gap: 24px;
}

.style-guide__card {
  background: var(--white-color, #fff);
  padding: 12px;
  border-radius: var(--border-radius-16, 16px);
  box-shadow: 0 2px 10px var(--shadow-light, rgba(0, 0, 0, 0.1));
  text-decoration: none;
  color: inherit;
  transition: transform 0.2s, box-shadow 0.2s;
  display: flex;
  flex-direction: column;
}

.style-guide__card:hover {
  transform: translateY(-4px);
  box-shadow: 0 8px 20px rgba(0, 0, 0, 0.12);
}

.style-guide__card-title {
  font-size: 18px;
  font-weight: 700;
  margin: 0 0 4px 0;
  color: var(--primary-color, #111813);
}

.style-guide__card-description {
  font-size: 14px;
  line-height: 1.4;
  color: var(--text-muted, #666);
  margin: 0 0 8px;
  flex: 1;
}

.style-guide__card-footer {
  display: flex;
  justify-content: space-between;
  align-items: center;
  gap: 8px;
  padding-top: 8px;
  border-top: 1px solid #eee;
}

.style-guide__card-count {
  font-size: 14px;
  font-weight: 600;
  color: var(--accent-color, #BC002D);
}

.style-guide__card-link {
  font-size: 14px;
  color: var(--link-color, #c46c64);
  font-weight: 500;
  transition: color 0.3s ease;
}

.style-guide__card:hover .style-guide__card-link {
  color: var(--accent-color, #BC002D);
}

@media (max-width: 1199px) {
  .style-guide__grid {
    grid-template-columns: repeat(3, 1fr);
  }
}

@media (max-width: 767px) {
  .style-guide__grid {
    grid-template-columns: repeat(2, 1fr);
  }
  
  .style-guide__title {
    font-size: 32px;
  }
  
  .style-guide {
    margin-bottom: 40px;
  }
}

@media (max-width: 559px) {
  .style-guide__grid {
    grid-template-columns: 1fr;
  }
}
</style>
