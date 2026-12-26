import { defineEventHandler } from 'h3'
import { fetchServicesWithHtml } from '../utils/services'

export default defineEventHandler(async () => {
  const items = await fetchServicesWithHtml()
  return { items }
})