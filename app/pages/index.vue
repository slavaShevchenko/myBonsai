<template>
  <div>
    <BonsaiShowcase
      title="Latest Additions"
      intro="Newly added bonsai trees for sale — each one photographed individually, so you see the exact specimen that will arrive. These trees are hand-cultivated over many years and grown for outdoor cultivation, so they overwinter well in Irish and European climates. Age, height, style and price in EUR are listed on every tree page, and each bonsai is one of a kind, sold only once. Delivery across Ireland and Europe."
      :items="latestBonsais"
      linked
    />

    <StyleGuide />

    <BonsaiShowcase
      title="Bonsai in Progress"
      intro="These bonsai are still in training — wired, pruned and repotted, not yet offered for sale. We publish them as an announcement so you can follow how a raw specimen develops into a finished bonsai over the seasons. Once a tree is ready it moves to the catalog with its style, age and price in EUR. Interested in one of them? Contact us by phone, email or social media and we will let you know as soon as it becomes available."
      :items="inProgressBonsais"
    />

    <ArticleShowcase
      title="Latest Articles"
      intro="Care guides and notes from our nursery: watering and feeding through the seasons, pruning and wiring, repotting and soil mixes, and what outdoor bonsai need to get through an Irish or European winter."
      :items="latestArticles"
    />

    <div v-if="pending" class="page-loader">Loading...</div>

    <RichText v-else-if="page?.text" :document="page.text" />

    <div v-else class="page-loader">Content not found</div>
  </div>
</template>

<script setup lang="ts">
const config = useRuntimeConfig()

useHead({
  title: 'Buy Bonsai Trees in Ireland & Europe',
  meta: [
    {
      name: 'description',
      content: 'Buy outdoor bonsai trees with delivery across Ireland and Europe. Premium specimens grown for Irish and European climates, expert care and bonsai services.',
    },
    { property: 'og:title', content: 'Buy Bonsai Trees in Ireland & Europe' },
    { property: 'og:description', content: 'Premium outdoor bonsai trees with delivery across Ireland and Europe. Hardy specimens grown for Irish and European climates, expert care and professional services.' },
    { property: 'og:type', content: 'website' },
    { property: 'og:url', content: `${config.public.siteUrl}/` },
    { property: 'og:image', content: `${config.public.siteUrl}/header-desktop.webp` },
    { property: 'og:site_name', content: 'My Bonsai' },
    { property: 'og:locale', content: 'en_IE' },
    { name: 'twitter:card', content: 'summary_large_image' },
    { name: 'twitter:title', content: 'Buy Bonsai Trees in Ireland & Europe' },
    { name: 'twitter:description', content: 'Premium Japanese bonsai trees with delivery across Ireland and Europe.' },
    { name: 'twitter:image', content: `${config.public.siteUrl}/header-desktop.webp` },
  ],
  link: [
    {
      rel: 'canonical',
      href: `${config.public.siteUrl}/`,
    },
  ],
})

// Organization JSON-LD — базовая версия без contactPoint
useOrganizationJsonld()

const { data, pending, error } = await useMainPage()

if (error.value) {
  throw createError({ statusCode: 500, statusMessage: 'Failed to load page content' })
}

const page = computed(() => data.value?.page)

// «Последние добавленные»: только доступные деревья, по дате создания записи.
// useBonsais() с явным key — тот же payload, который использует StyleGuide.
const { data: bonsaisData } = await useBonsais()
const latestBonsais = computed(() =>
  (bonsaisData.value?.items ?? [])
    .filter((item) => !item.sold)
    .sort((a, b) => (b.createdAt ?? '').localeCompare(a.createdAt ?? ''))
    .slice(0, 6)
)

// Витрина новинок — список товаров на обзорной странице, для него Google предписывает
// ItemList со ссылками на карточки. Product здесь размечать нельзя: он уже есть на
// /bonsai/[slug], а товарная разметка вдали от страницы товара ломает сниппеты.
// Пустой список не размечаем — при нём и сам блок не рендерится (v-if в BonsaiShowcase).
const latest = latestBonsais.value
const latestItemList = latest.length
  ? {
      '@context': 'https://schema.org',
      '@type': 'ItemList',
      name: 'Latest Additions',
      numberOfItems: latest.length,
      itemListElement: latest.map((bonsai, index) => ({
        '@type': 'ListItem',
        position: index + 1,
        name: bonsai.title,
        url: `${config.public.siteUrl}/bonsai/${bonsai.slug}`,
        image: bonsai.images[0]?.url || '',
      })),
    }
  : null

useHead({
  script: latestItemList
    ? [
        {
          type: 'application/ld+json',
          innerHTML: JSON.stringify(latestItemList),
        },
      ]
    : [],
})

// Анонс «бонсай в работе». Типа bonsaiInProgress в Contentful может ещё не быть —
// тогда items пустой и блок не рендерится; ронять из-за этого главную нельзя.
const { data: inProgressData } = await useBonsaiInProgress()
const inProgressBonsais = computed(() => inProgressData.value?.items ?? [])

// Блок статей. /api/articles уже отдаёт список от новой статьи к старой, поэтому здесь
// только slice. Типа articles в Contentful может ещё не быть — тогда items пустой, секция
// не рендерится, и ронять из-за этого главную нельзя (тот же приём, что у анонса выше).
const { data: articlesData } = await useArticles()
const latestArticles = computed(() => (articlesData.value?.items ?? []).slice(0, 3))
</script>

<style scoped>
.page-loader {
  text-align: center;
  padding: 60px 0;
  font-size: 18px;
  color: var(--text-muted);
}
</style>