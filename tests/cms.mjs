export const site = 'https://my-bonsai.eu'
export const image = { sys: { id: 'photo' }, fields: { file: { url: '//images.example.org/tree.jpg' } } }
const back = { sys: { id: 'back' }, fields: { file: { url: '//images.example.org/back.jpg' } } }
export const link = { sys: { id: 'photo', type: 'Link' } }
export const text = value => ({ nodeType: 'text', value, marks: [], data: {} })
export const anchor = (uri, label) => ({ nodeType: 'hyperlink', data: { uri }, content: [text(label)] })
export const rich = (...content) => ({
  nodeType: 'document', data: {}, content: [{ nodeType: 'paragraph', data: {}, content }],
})

export function entry(id, fields, day = 1) {
  const createdAt = new Date(Date.UTC(2025, 0, day)).toISOString()
  return { sys: { id, createdAt, updatedAt: '2026-03-04T00:00:00.000Z' }, fields }
}

export const trees = [
  'Cedrus', 'Cedrus ', 'Taxus Baccata', 'Juniper Blue Alps',
  'Juniper Media Pfitzeriana Aurea', 'Pinus', 'Larix', 'Oak', 'Maple',
].map((title, i) => ({
  ...entry(i === 1 ? 'tree-g2Jj' : 'tree-' + i, {
    title, sold: i === 1 || i === 8, style: i % 2 ? 'Chokkan' : 'Moyogi',
    price: '€125,50', age: 12, height: 35, images: [link, back],
    description: '**Outdoor** tree\n\n• Water daily\n• Feed weekly',
  }, i + 1),
  metadata: { tags: [{ sys: { id: i > 6 ? 'deciduous' : 'evergreen' } }] },
}))

const collections = {
  bonsais: trees,
  articles: Array.from({ length: 11 }, (_, i) => entry('post-' + i, {
    title: 'Guide ' + (i + 1), image: link,
    text: rich(text('Training '), anchor('/bonsai/style/' + (i < 3 ? 'chokkan' : 'moyogi'), 'style')),
  }, i + 1)),
  bonsaiInProgress: [entry('training', { title: ' Young pine ', images: [link, back] })],
  mainPage: [entry('home', { text: rich(text('Welcome to our nursery')) })],
  gallery: [entry('garden', { image: [link, back], description: 'Our garden' })],
  services: [
    entry('wire', { title: 'Wiring', order: 2, description: '**Wire** branches', image: link }),
    entry('trim', { title: 'Pruning', order: 1, description: '• Trim shoots' }),
  ],
  contacts: [
    ['Phone', '+353 87 123 4567'], ['Email', 'shop@example.org'],
    ['WhatsApp', 'https://wa.me/353871234567'], ['Instagram', '@nursery'], ['Address', 'Ireland'],
  ].map(([type, content]) => entry(type, { type, content })),
}

export const unavailable = new Set()

export function createClient() {
  return {
    async getEntries({ content_type: type, limit, order }) {
      if (unavailable.has(type)) throw new Error('Missing fixture collection: ' + type)
      const items = structuredClone(collections[type])
      if (order?.[0] === '-sys.createdAt') items.reverse()
      return { items: items.slice(0, limit), includes: { Asset: [image] } }
    },
  }
}
