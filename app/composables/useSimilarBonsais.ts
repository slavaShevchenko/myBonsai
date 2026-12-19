import type { NormalizedBonsai } from '#shared/types/contentful'
import { slugify } from '#shared/utils/slugify'

// Похожесть считаем в первую очередь по названию, но у названий в этом каталоге есть
// ботаническая структура: первое слово — род (Larix, Cedrus), остальные — вид и сорт.
// Род даёт самую большую прибавку, совпадение прочих слов уточняет внутри рода
// («Pinus Mugo» ближе к «Pinus Winter Gold», чем к «Pinus Sylvestries»).
// Когда по названию совпадений нет — род представлен только проданными деревьями, —
// выручают следующие по силе признаки: стиль формовки и тип листвы (tags).
const GENUS_WEIGHT = 1
const STYLE_WEIGHT = 0.5
const FOLIAGE_WEIGHT = 0.25

// Токены названия берём через slugify(): там уже есть Unicode-нормализация (NFD,
// диакритика, регистр, кавычки), своя у поиска не нужна.
function titleTokens(title: string): string[] {
  return slugify(title).split('-').filter(Boolean)
}

// Коэффициент Дайса — доля общих слов двух названий, 0..1. Симметричный и не зависит
// от длины названия, в отличие от простого счётчика совпадений.
function diceCoefficient(a: string[], b: string[]): number {
  if (!a.length || !b.length) return 0

  const tokens = new Set(b)
  let shared = 0
  for (const token of a) {
    if (tokens.has(token)) shared++
  }

  return (2 * shared) / (a.length + b.length)
}

function similarityScore(a: NormalizedBonsai, b: NormalizedBonsai): number {
  const tokensA = titleTokens(a.title)
  const tokensB = titleTokens(b.title)

  let score = diceCoefficient(tokensA, tokensB)
  if (tokensA[0] && tokensA[0] === tokensB[0]) score += GENUS_WEIGHT

  const styleA = (a.style ?? '').toLowerCase()
  const styleB = (b.style ?? '').toLowerCase()
  if (styleA && styleA === styleB) score += STYLE_WEIGHT

  if (a.tags.some((tag) => b.tags.includes(tag))) score += FOLIAGE_WEIGHT

  return score
}

export function useSimilarBonsais(current: MaybeRef<NormalizedBonsai | null>, limit = 3) {
  // Тот же payload (ключ 'bonsais'), что у каталога и главной: переход из каталога
  // на дерево не делает повторный запрос.
  const { data } = useBonsais()

  const similar = computed<NormalizedBonsai[]>(() => {
    const self = unref(current)
    if (!self) return []

    return (data.value?.items ?? [])
      .filter((bonsai) => !bonsai.sold && bonsai.slug !== self.slug)
      .map((bonsai) => ({ bonsai, score: similarityScore(self, bonsai) }))
      .filter((entry) => entry.score > 0)
      // sort стабилен, поэтому при равном счёте сохраняется порядок CMS
      // (order: ['sys.createdAt']) — подборка детерминирована от рендера к рендеру.
      .sort((x, y) => y.score - x.score)
      .slice(0, limit)
      .map((entry) => entry.bonsai)
  })

  return { similar }
}
