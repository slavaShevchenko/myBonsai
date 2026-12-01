import type { NormalizedArticleSummary } from '#shared/types/contentful'

interface Response {
  items: NormalizedArticleSummary[]
}

export function useArticles() {
  return useFetch<Response>('/api/articles', {
    key: 'articles',
  })
}
