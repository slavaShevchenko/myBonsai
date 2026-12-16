import type { MaybeRefOrGetter } from 'vue'
import type { NormalizedArticleSummary } from '#shared/types/contentful'

interface Response {
  items: NormalizedArticleSummary[]
}

// И url, и key — геттеры: страница стиля не пересоздаётся при переходе стиль→стиль
// (route.params.slug читается через computed), поэтому со статическим key подборка
// осталась бы от прошлого стиля.
export function useArticlesByStyle(styleSlug: MaybeRefOrGetter<string>) {
  return useFetch<Response>(() => `/api/articles/by-style/${toValue(styleSlug)}`, {
    key: () => `articles-by-style-${toValue(styleSlug)}`,
  })
}
