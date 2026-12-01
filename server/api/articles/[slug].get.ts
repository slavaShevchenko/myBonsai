import { defineEventHandler, getRouterParam, createError } from 'h3'
import { fetchArticleBySlug } from '../../utils/article'

export default defineEventHandler(async (event) => {
  const slug = getRouterParam(event, 'slug')
  if (!slug) {
    throw createError({ statusCode: 400, statusMessage: 'Missing slug' })
  }

  const item = await fetchArticleBySlug(slug)
  if (!item) {
    throw createError({ statusCode: 404, statusMessage: 'Article not found' })
  }

  return { success: true, item }
})
