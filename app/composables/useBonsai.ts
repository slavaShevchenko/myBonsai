import type { NormalizedBonsaiDetail } from '#shared/types/contentful'

interface Response {
  item: NormalizedBonsaiDetail
}

export function useBonsai(slug: string) {
  return useFetch<Response>(`/api/bonsais/${slug}`, {
    key: `bonsai-${slug}`,
    watch: false,
  })
}