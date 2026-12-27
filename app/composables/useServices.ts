interface Service {
  id: string
  title: string
  descriptionHtml: string
  price?: string
  imageUrl?: string
  order: number
}

interface Response {
  items: Service[]
}

export function useServices() {
  return useFetch<Response>('/api/services', {
    key: 'services',
  })
}