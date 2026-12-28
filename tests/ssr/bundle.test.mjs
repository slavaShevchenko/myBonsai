import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readdirSync, readFileSync } from 'node:fs'

test('клиентская сборка — один экземпляр каждого SDK Vercel, без маркеров фикстур и Markdown', () => {
  const folder = '.output/public/_nuxt/'
  const js = readdirSync(folder).filter(file => file.endsWith('.js'))
    .map(file => readFileSync(folder + file, 'utf8')).join('\n')
  for (const sdk of ['analytics', 'speed-insights']) {
    const marker = '`@vercel/' + sdk + '`'
    assert.equal(js.split(marker).length - 1, 1, marker)
  }
  for (const marker of ['markdown-it', 'Welcome to our nursery', 'Missing fixture collection:']) {
    assert.equal(js.includes(marker), false, marker)
  }
})
