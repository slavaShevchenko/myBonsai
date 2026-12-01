import { defineEventHandler } from 'h3'
import { fetchArticleSummaries } from '../utils/article'

export default defineEventHandler(async () => {
  const items = await fetchArticleSummaries()
  return { items }
})
