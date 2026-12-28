import { test } from 'node:test'
import assert from 'node:assert/strict'
import { unavailable } from '../cms.mjs'
import { request } from './request.mjs'

// Отдельный процесс node:test со своим кешем Nitro.
unavailable.add('articles')
unavailable.add('bonsaiInProgress')

test('недоступные коллекции не ломают главную', async () => {
  const response = await request('/')
  assert.equal(response.status, 200)
  const html = await response.text()
  assert.match(html, /Latest Additions/)
  assert.doesNotMatch(html, /class="articles-showcase"|class="showcase__slider"/)
  for (const path of ['/api/articles', '/api/bonsai-in-progress', '/api/articles/by-style/moyogi']) {
    const result = await request(path)
    assert.equal(result.status, 200)
    assert.deepEqual(await result.json(), { items: [] })
  }
})

test('пустой список, отсутствующая статья и sitemap без статей', async () => {
  const list = await request('/articles')
  assert.equal(list.status, 200)
  assert.match(await list.text(), /No articles published yet/)
  assert.equal((await request('/articles/guide-1')).status, 404)
  const sitemap = await (await request('/main-sitemap.xml')).text()
  assert.match(sitemap, /\/articles<\/loc>/)
  assert.doesNotMatch(sitemap, /\/articles\/guide-/)
})
