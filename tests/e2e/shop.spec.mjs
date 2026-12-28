import { test, expect } from '@playwright/test'
import { site } from '../cms.mjs'

test.beforeEach(async ({ page, baseURL }) => {
  await page.route('**/*', route => {
    const url = new URL(route.request().url())
    if (url.hostname === 'images.example.org') {
      return route.fulfill({ contentType: 'image/svg+xml', body: '<svg xmlns="http://www.w3.org/2000/svg" width="300" height="400"><rect width="300" height="400" fill="green"/></svg>' })
    }
    if (url.origin !== baseURL) return route.abort()
    return route.continue()
  })
})

async function open(page, path) {
  await page.goto(path)
  await expect(page.locator('.loading')).toBeHidden()
}

async function select(page, label, value) {
  const filter = page.locator('.select-filter').filter({ has: page.getByText(label, { exact: true }) })
  await filter.locator('.select-trigger').click()
  await filter.locator('.select-option').filter({ hasText: value }).click()
}

test('главная → дерево → связь с магазином', async ({ page }) => {
  await open(page, '/')
  await expect(page.locator('.bonsai-card')).toHaveCount(6)
  await page.locator('.bonsai-card').first().click()
  await expect(page).toHaveURL(/\/bonsai\/oak$/)
  await expect(page.locator('.loading')).toBeHidden()
  await expect(page.locator('h1')).toContainText('Oak')
  await expect(page.locator('.bonsai-contacts a[href^="tel:"]')).toHaveAttribute('href', 'tel:+353871234567')
  const mail = new URL(await page.locator('a[href^="mailto:"]').getAttribute('href'))
  expect(mail.searchParams.get('body')).toContain(site + '/bonsai/oak')
  await expect(page.locator('.bonsai-card__sold')).toHaveCount(0)
})

test('фильтр проданных и запрос похожего дерева', async ({ page }) => {
  await open(page, '/bonsai')
  await select(page, 'Availability', 'Sold')
  await expect(page.locator('.bonsai-card')).toHaveCount(2)
  await page.locator('[href="/bonsai/cedrus-g2Jj"]').click()
  await expect(page.locator('.bonsai-contacts__title')).toHaveText('This bonsai is sold')
  const wa = new URL(await page.locator('.bonsai-contacts a[href^="https://wa.me/"]').getAttribute('href'))
  expect(wa.searchParams.get('text')).toContain('similar')
  expect(wa.searchParams.get('text')).toContain('/bonsai/cedrus-g2Jj')
})

test('каталог → стиль → другой стиль → каталог', async ({ page }) => {
  await open(page, '/bonsai')
  await select(page, 'Style', 'Moyogi')
  await expect(page.locator('.article-card')).toHaveCount(6)
  await select(page, 'Style', 'Chokkan')
  await expect(page.locator('h1')).toHaveText('Chokkan Bonsai')
  await expect(page.locator('.article-card')).toHaveCount(3)
  await expect(page.locator('.bonsai-card')).toHaveCount(4)
  await select(page, 'Style', 'All Styles')
  await expect(page.locator('.bonsai-card')).toHaveCount(9)
})

test('пагинация, JSON-LD и переход со статьи на статью', async ({ page }) => {
  await open(page, '/articles')
  await page.locator('a[rel=next]').click()
  await expect(page.locator('.article-card')).toHaveCount(2)
  await expect(page.locator('link[rel=canonical]')).toHaveAttribute('href', site + '/articles?page=2')
  await expect.poll(() => page.locator('script[type="application/ld+json"]').evaluateAll(nodes =>
    nodes.map(n => JSON.parse(n.textContent)).find(s => s['@type'] === 'ItemList')?.numberOfItems
  )).toBe(2)
  await page.locator('.article-card').first().click()
  await expect(page.locator('h1')).toHaveText('Guide 2')
  await page.locator('.article-card').first().click()
  await expect(page.locator('h1')).toHaveText('Guide 11')
  await expect(page.locator('.article__meta time')).toHaveText('11 January 2025')
})

test('галерея — Swiper и закрытие по Escape', async ({ page }) => {
  await open(page, '/gallery')
  await page.locator('.gallery__slider .swiper-button-next').click()
  const slide = page.locator('.gallery__slider .swiper-slide-active img')
  await expect(slide).toHaveAttribute('src', /back\.jpg/)
  await slide.click()
  await expect(page.getByRole('dialog')).toBeVisible()
  await expect(page.getByLabel('Close image preview')).toBeFocused()
  await page.keyboard.press('Escape')
  await expect(page.getByRole('dialog')).toHaveCount(0)
})

test('мобильное меню, Escape и переход к контактам', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 })
  await open(page, '/')
  const toggle = page.getByRole('button', { name: 'Open menu' })
  await toggle.click()
  await expect(page.locator('#site-menu a').first()).toBeFocused()
  await page.keyboard.press('Escape')
  await expect(toggle).toBeFocused()
  await toggle.click()
  await page.locator('#site-menu').getByText('Contacts').click()
  await expect(page.locator('.contacts__grid')).toBeVisible()
  await expect(toggle).toHaveAttribute('aria-expanded', 'false')
})

test('404 → возврат в каталог', async ({ page }) => {
  const response = await page.goto('/articles/not-found')
  expect(response.status()).toBe(404)
  // На странице ошибки нет общего лоадера. Кнопка видна ещё до гидратации Vue.
  await page.waitForFunction(() => document.querySelector('#__nuxt')?.__vue_app__?.$nuxt?.isHydrating === false)
  await page.getByRole('button', { name: /Browse bonsai/ }).click()
  await expect(page).toHaveURL('/bonsai')
  await expect(page.locator('.bonsai-card')).toHaveCount(9)
  await expect(page.locator('.loading')).toBeHidden()
})

test('JSON-LD следует за фильтрами и клиентской навигацией', async ({ page }) => {
  const schema = type => page.locator('script[type="application/ld+json"]').evaluateAll(
    (nodes, name) => nodes.map(n => JSON.parse(n.textContent)).find(s => s['@type'] === name), type
  )
  await open(page, '/bonsai')
  await select(page, 'Availability', 'Available')
  await expect.poll(async () => (await schema('ItemList'))?.numberOfItems).toBe(7)
  await page.locator('.bonsai-card[href="/bonsai/cedrus"]').click()
  await expect.poll(async () => (await schema('BreadcrumbList'))?.itemListElement.at(-1).name).toBe('Cedrus')
  await page.locator('.breadcrumb a[href="/"]').click()
  await expect(page).toHaveURL('/')
  await expect.poll(() => schema('BreadcrumbList')).toBeUndefined()
})

test('на телефоне цена и связь видны сразу и после прокрутки', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 })
  await open(page, '/bonsai/juniper-media-pfitzeriana-aurea')
  const main = page.locator('.bonsai-detail__offer .enquiry-link')
  const bar = page.locator('.mobile-enquiry')
  await expect(page.locator('.price-value')).toBeInViewport()
  await expect(main).toBeInViewport({ ratio: 1 })
  await expect(bar).toBeHidden()
  await page.evaluate(() => window.scrollTo(0, 950))
  await expect(bar).toBeInViewport()
  await expect(bar.locator('a')).toHaveAttribute('href', await main.getAttribute('href'))
  await page.evaluate(() => window.scrollTo(0, document.documentElement.scrollHeight))
  const footer = page.locator('.footer')
  await expect(footer).toBeInViewport({ ratio: 1 })
  const box = await footer.boundingBox()
  expect(box.y + box.height).toBeLessThanOrEqual((await bar.boundingBox()).y)
  await footer.locator('a').click({ trial: true })
  await page.setViewportSize({ width: 1440, height: 900 })
  await expect(bar).toBeHidden()
  await expect(page.locator('.content')).toHaveCSS('padding-bottom', '0px')
  await page.setViewportSize({ width: 390, height: 844 })
  await page.evaluate(() => window.scrollTo(0, 0))
  await expect(bar).toBeHidden()
})

test('тип и наличие сохраняются при перезагрузке, смене стиля и возврате', async ({ page }) => {
  await open(page, '/bonsai')
  await select(page, 'Availability', 'Available')
  await expect(page).toHaveURL(/availability=available/)
  await select(page, 'Type', 'evergreen')
  await expect(page).toHaveURL(/tag=evergreen/)
  await expect(page.locator('.bonsai-card')).toHaveCount(6)
  await page.reload()
  await expect(page.locator('.bonsai-card')).toHaveCount(6)
  await select(page, 'Style', 'Moyogi')
  await expect(page.locator('.bonsai-card')).toHaveCount(4)
  const filtered = '/bonsai/style/moyogi?availability=available&tag=evergreen'
  await expect(page).toHaveURL(filtered)
  await page.locator('.bonsai-card').first().click()
  await expect(page.locator('.bonsai-detail__back')).toBeVisible()
  await page.goBack()
  await expect(page).toHaveURL(filtered)
  await expect(page.locator('.bonsai-card')).toHaveCount(4)
  await page.locator('.bonsai-card').first().click()
  await page.locator('.bonsai-detail__back').click()
  await expect(page).toHaveURL(filtered)
  await expect(page.locator('.bonsai-card')).toHaveCount(4)
})

test('сброс несовместимых фильтров и переход от пустого стиля к доступным', async ({ page }) => {
  await open(page, '/bonsai/style/chokkan?tag=deciduous&availability=sold')
  await page.getByRole('button', { name: 'Clear filters' }).click()
  await expect(page).toHaveURL('/bonsai/style/chokkan')
  await expect(page.locator('.bonsai-card')).toHaveCount(4)
  await open(page, '/bonsai/style/kengai')
  await expect(page).not.toHaveTitle(/for Sale/)
  await page.getByText('Browse available bonsai').click()
  await expect(page.locator('.bonsai-card')).toHaveCount(7)
  await expect(page.locator('.bonsai-card__sold')).toHaveCount(0)
})

for (const width of [390, 1440]) {
  test(`All contacts — прокрутка документа без сдвига содержимого при ширине ${width}`, async ({ page }) => {
    await page.setViewportSize({ width, height: 844 })
    const path = '/bonsai/juniper-media-pfitzeriana-aurea'
    await open(page, path)
    const details = page.locator('.bonsai-detail')
    const offset = () => details.evaluate(el => el.getBoundingClientRect().top + window.scrollY)
    const initial = await offset()
    const check = async () => {
      await expect(page.locator('.loading')).toBeHidden()
      await expect(page.locator('#tree-contacts h2')).toBeInViewport({ ratio: 1 })
      expect(await offset()).toBeCloseTo(initial, 0)
      const box = await page.locator('#tree-contacts').boundingBox()
      expect(box.y).toBeGreaterThanOrEqual(width < 768 ? 64 : 0)
    }
    await page.getByRole('link', { name: 'All contacts' }).click()
    await expect(page).toHaveURL(path + '#tree-contacts')
    await check()
    await open(page, '/bonsai')
    await open(page, path + '#tree-contacts')
    await check()
  })
}
