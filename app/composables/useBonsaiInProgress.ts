import type { NormalizedBonsaiInProgress } from '#shared/types/contentful'

interface Response {
  items: NormalizedBonsaiInProgress[]
}

export function useBonsaiInProgress() {
  return useFetch<Response>('/api/bonsai-in-progress', {
    key: 'bonsai-in-progress',
  })
}
