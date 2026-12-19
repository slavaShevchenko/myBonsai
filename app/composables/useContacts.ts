import type { NormalizedContact } from '#shared/types/contentful'

interface Response {
  items: NormalizedContact[]
}

export function useContacts() {
  return useFetch<Response>('/api/contacts', {
    key: 'contacts',
  })
}
