import type { NormalizedArticle } from '#shared/types/contentful'

interface Response {
  item: NormalizedArticle
}

export function useArticle(slug: string) {
  return useFetch<Response>(`/api/articles/${slug}`, {
    key: `article-${slug}`,
    watch: false,
  })
}
