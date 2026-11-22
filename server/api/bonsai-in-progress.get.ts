import { defineEventHandler } from 'h3'
import { fetchBonsaiInProgress } from '../utils/bonsai-in-progress'

export default defineEventHandler(async () => {
  const items = await fetchBonsaiInProgress()
  return { items }
})
