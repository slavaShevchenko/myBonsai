import { cleanText } from '#shared/utils/clean-text'
import { createClient, type ContentfulClientApi, type Entry, type Asset } from 'contentful'

let client: ContentfulClientApi<undefined> | null = null

export function useContentful() {
  if (!client) {
    const config = useRuntimeConfig()
    client = createClient({
      space: config.contentfulSpace,
      accessToken: config.contentfulAccessToken,
      environment: config.contentfulEnvironment || 'master',
    })
  }

  return client
}

export function useContentfulPreview() {
  const config = useRuntimeConfig()
  return createClient({
    space: config.contentfulSpace,
    accessToken: config.contentfulPreviewAccessToken,
    environment: config.contentfulEnvironment || 'master',
    host: 'preview.contentful.com',
  })
}

// У SDK встречаются общие и циклические ссылки. Очищаем копию полей,
// включая Rich Text и вложенные подписи, не затрагивая идентификаторы и адреса.
export function cleanContentfulFields<T>(fields: T): T {
  const seen = new WeakMap<object, unknown>()
  function visit(value: unknown): unknown {
    if (typeof value === 'string') return cleanText(value)
    if (!value || typeof value !== 'object') return value
    if (seen.has(value)) return seen.get(value)

    const result = Array.isArray(value) ? [] : {}
    seen.set(value, result)
    for (const [key, child] of Object.entries(value)) {
      const keep = ['sys', 'metadata', 'uri', 'url', 'videoLink'].includes(key)
      Object.defineProperty(result, key, {
        value: keep ? child : visit(child), enumerable: true, writable: true, configurable: true,
      })
    }
    return result
  }

  return visit(fields) as T
}

// Унифицированная нормализация изображений из Contentful
export interface RawImage {
  sys: {
    id: string
    type?: string
  }
  fields?: {
    file?: {
      url?: string
    }
  }
}

export interface AssetImage {
  id: string
  url: string
}

export function normalizeImage(image: RawImage, includes: RawImage[]): AssetImage | null {
  const asset = image.sys.type === 'Link'
    ? includes.find((item) => item.sys.id === image.sys.id)
    : image

  if (!asset?.fields?.file?.url) {
    return null
  }

  return {
    id: asset.sys.id,
    url: `https:${asset.fields.file.url}`,
  }
}

export type { Entry, Asset }