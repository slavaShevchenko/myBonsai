<template>
  <div>
    <div class="filters">
      <SelectFilter
        :items="availableTags"
        :model-value="selectedTagId"
        all-label="All Types"
        label="Type"
        @update:model-value="$emit('update:selectedTagId', $event)"
      />

      <SelectFilter
        :items="availableStyles"
        :model-value="selectedStyleId"
        all-label="All Styles"
        label="Style"
        @update:model-value="$emit('update:selectedStyleId', $event)"
      />

      <SelectFilter
        :items="availabilityOptions"
        :model-value="selectedAvailability"
        all-label="All Bonsai"
        label="Availability"
        @update:model-value="$emit('update:selectedAvailability', $event)"
      />
    </div>

    <div v-if="pending" class="loader">Loading...</div>

    <template v-else>
      <div v-if="!filteredBonsais.length || !hasStock" class="empty" role="status">
        <template v-if="hasStock">
          <p>No trees match these filters. Try another type or availability.</p>
          <button type="button" class="empty__action" @click="clearFilters">Clear filters</button>
        </template>
        <template v-else>
          <p>
            {{ styleTitle ? `No ${styleTitle} bonsai are available right now.` : 'No bonsai are available right now.' }}
            <template v-if="filteredBonsais.length">You can still explore previously sold trees below.</template>
          </p>
          <NuxtLink class="empty__action" to="/contacts">
            {{ styleTitle ? `Ask about ${styleTitle}` : 'Ask about upcoming trees' }}
          </NuxtLink>
        </template>
        <NuxtLink v-if="styleTitle" class="empty__action" to="/bonsai?availability=available">
          Browse available bonsai
        </NuxtLink>
      </div>
      <div v-if="filteredBonsais.length" class="bonsai__grid">
        <BonsaiCard
          v-for="bonsai in filteredBonsais"
          :key="bonsai.id"
          :bonsai="bonsai"
        />
      </div>
    </template>
  </div>
</template>

<script setup lang="ts">
import type { NormalizedBonsai } from '#shared/types/contentful'
import type { FilterItem } from '#shared/types/filter'

defineProps<{
  pending: boolean
  filteredBonsais: NormalizedBonsai[]
  availableTags: FilterItem[]
  availableStyles: FilterItem[]
  availabilityOptions: FilterItem[]
  selectedTagId: string | null
  selectedStyleId: string | null
  selectedAvailability: string | null
  styleTitle?: string
  hasStock: boolean
}>()

const emit = defineEmits<{
  'update:selectedTagId': [value: string | null]
  'update:selectedStyleId': [value: string | null]
  'update:selectedAvailability': [value: string | null]
}>()

function clearFilters() {
  emit('update:selectedTagId', null)
  emit('update:selectedAvailability', null)
}
</script>

<style scoped>
.filters {
  display: flex;
  flex-wrap: wrap;
  gap: 24px;
  justify-content: center;
  margin-bottom: 32px;
}

.bonsai__grid {
  display: grid;
  grid-template-columns: repeat(5, 1fr);
  gap: 24px;
}

.loader,
.empty {
  text-align: center;
  padding: 60px 0;
  font-size: 18px;
  color: var(--text-muted, #666);
}

.empty {
  margin-bottom: 24px;
  background: #f3f6f2;
  border-radius: 12px;
  padding: 24px 12px;
}

.empty p {
  margin: 0 0 12px;
}

.empty__action {
  display: inline-block;
  background: transparent;
  border: none;
  padding: 12px;
  font: inherit;
  font-weight: 600;
  color: #205438;
  text-decoration: underline;
  text-underline-offset: 4px;
  cursor: pointer;
}

@media (max-width: 1679px) {
  .bonsai__grid {
    grid-template-columns: repeat(4, 1fr);
  }
}

@media (max-width: 1299px) {
  .bonsai__grid {
    grid-template-columns: repeat(3, 1fr);
  }
}

@media (max-width: 991px) {
  .bonsai__grid {
    grid-template-columns: repeat(2, 1fr);
  }
}

@media (max-width: 767px) {
  .bonsai__grid {
    grid-template-columns: 1fr;
  }
  .filters {
    display: block;
  }
}
</style>