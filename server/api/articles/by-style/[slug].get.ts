import { defineEventHandler, getRouterParam, createError } from 'h3'
import { fetchArticlesByStyle } from '../../../utils/article'

export default defineEventHandler(async (event) => {
  const slug = getRouterParam(event, 'slug')
  if (!slug) {
    throw createError({ statusCode: 400, statusMessage: 'Missing slug' })
  }

  // Неизвестный или пустой стиль — не ошибка: вернётся пустой список, и блок на странице
  // стиля просто не отрисуется. Каталог при этом обязан остаться живым.
  const items = await fetchArticlesByStyle(slug)

  return { items }
})
