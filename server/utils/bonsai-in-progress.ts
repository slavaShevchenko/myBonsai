import type { NormalizedBonsaiInProgress } from '#shared/types/contentful'
import { cleanContentfulFields, useContentful, normalizeImage, type RawImage, type AssetImage } from './contentful'

const CONTENT_TYPE = 'bonsaiInProgress'

const fetchBonsaiInProgressRaw = async (): Promise<NormalizedBonsaiInProgress[]> => {
  const client = useContentful()

  try {
    const response = await client.getEntries({
      content_type: CONTENT_TYPE,
      // На главной показываем только три последних анонса — остальное тащить незачем.
      limit: 3,
      // order обязан быть массивом: SDK типизирует его как string[], одиночную строку
      // typecheck не принимает. Убывание — через минус, суффикса '.desc' у Contentful нет.
      order: ['-sys.createdAt'],
    })

    const includes = ((response as any).includes?.Asset ?? []) as RawImage[]

    return response.items
      .map((entry: any) => {
        const fields = cleanContentfulFields(entry.fields ?? {})

        const images = (fields.images ?? [])
          .map((image: RawImage) => normalizeImage(image, includes))
          .filter((image: AssetImage | null): image is AssetImage => image !== null)

        return {
          id: entry.sys.id,
          title: (fields.title ?? '').trim(),
          images,
        }
      })
      .filter((item) => item.title)
  } catch {
    // Пока тип CONTENT_TYPE в Contentful не создан, Delivery API отвечает 400 на неизвестный
    // content_type. Анонс в этом случае просто не рендерится — ронять главную нельзя.
    return []
  }
}

export const fetchBonsaiInProgress = defineCachedFunction(fetchBonsaiInProgressRaw, {
  maxAge: 60 * 5, // 5 минут
  name: 'fetchBonsaiInProgress',
})
