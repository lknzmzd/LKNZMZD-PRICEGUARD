// Load the exact built assets and service worker with a controlled Chrome API boundary.
// These tests run without an installed extension or network access.
import { test, expect } from '@playwright/test'
import { readFile } from 'node:fs/promises'
import { resolve } from 'node:path'

const base = 'https://guard.example/'
const site = 'https://shop.example/headphones'
const pageHTML = (price, currency = 'EUR', sku = 'black') =>
  '<title>Studio</title><script type="application/ld+json">' +
  JSON.stringify({
    '@type': 'Product',
    name: 'Studio',
    sku,
    offers: {
      price,
      priceCurrency: currency,
      shippingDetails: { shippingRate: { value: 5, currency: 'EUR' } },
    },
  }) +
  '</script>'
async function mount(page) {
  const events = { requests: [], errors: [] }
  page.on('pageerror', (e) => events.errors.push(e.message))
  let html = pageHTML('99.95')
  events.offer = (...args) => {
    html = pageHTML(...args)
  }
  await page.route('**/*', async (route) => {
    const url = route.request().url()
    if (url === site) {
      events.requests.push(url)
      return route.fulfill({
        contentType: 'text/html',
        headers: { 'Access-Control-Allow-Origin': '*' },
        body: html,
      })
    }
    if (!url.startsWith(base)) return route.abort()
    const file = resolve('dist', new URL(url).pathname.slice(1))
    if (file.endsWith('.html')) {
      const body = (await readFile(file, 'utf8')).replace(
        '<head>',
        '<head><script src="/worker.js"></script>',
      )
      return route.fulfill({ contentType: 'text/html', body })
    }
    await route.fulfill({ path: file })
  })
  await page.addInitScript(
    ({ html, site, base }) => {
      const event = () => {
        const f = new Set()
        return {
          addListener: (cb) => f.add(cb),
          removeListener: (cb) => f.delete(cb),
          emit: (...args) => f.forEach((cb) => cb(...args)),
        }
      }
      const storage = {
        setAccessLevel: async () => {},
        get: async () => JSON.parse(localStorage.watch || '{}'),
        set: async (v) => {
          localStorage.watch = JSON.stringify(v)
          chrome.storage.onChanged.emit({ watch: { newValue: structuredClone(v.watch) } }, 'local')
        },
      }
      window.pg = { notifications: [], badge: '', grants: [], deny: false, created: [] }
      const pg = window.pg
      Object.assign(window.chrome ?? (window.chrome = {}), {
        storage: { local: storage, onChanged: event() },
        permissions: {
          onRemoved: event(),
          request: async ({ origins }) => {
            if (pg.deny) return false
            pg.grants.push(...origins)
            return true
          },
          contains: async ({ origins }) => origins.every((o) => pg.grants.includes(o)),
          remove: async ({ origins }) => {
            pg.grants = pg.grants.filter((g) => !origins.includes(g))
            chrome.permissions.onRemoved.emit({ origins })
            return true
          },
        },
        alarms: {
          get: async () => null,
          create: async (a, settings) => (pg.alarm = { name: a, ...settings }),
          onAlarm: event(),
        },
        action: {
          setBadgeText: async ({ text }) => {
            pg.badge = text
          },
          setBadgeBackgroundColor: async () => {},
        },
        notifications: {
          create: async (id, options) => pg.notifications.push({ id, ...options }),
          clear: async () => {},
          onClicked: event(),
        },
        scripting: {
          executeScript: async ({ func }) => {
            const doc = new DOMParser().parseFromString(html, 'text/html')
            const run = Function('document', 'location', 'return (' + func.toString() + ')()')
            return [{ result: run(doc, { href: site }) }]
          },
        },
        tabs: {
          query: async () => [{ id: 123, url: site }],
          create: async ({ url }) => pg.created.push(url),
        },
        runtime: {
          id: 'priceguard',
          onMessage: event(),
          onMessageExternal: event(),
          onInstalled: event(),
          onStartup: event(),
          getURL: (path) => base + path,
          sendMessage: (cmd) =>
            new Promise((resolve) =>
              chrome.runtime.onMessage.emit(cmd, { id: 'priceguard', url: location.href }, resolve),
            ),
        },
      })
    },
    { html, site, base },
  )
  await page.goto(base + 'popup.html')
  await expect(page.getByLabel('Product name')).toHaveValue('Studio')
  await expect(page.locator('.summary')).toContainText('€104.95')
  await page.getByRole('button', { name: 'Track product' }).click()
  await expect(page.getByText('Saved to watchlist')).toBeVisible()
  await page.goto(base + 'index.html')
  await expect(page.locator('.hero')).toContainText('Studio')
  await expect(page.locator('.breakdown')).toContainText('€104.95')
  return events
}

test('built popup and worker request only one store, react to drops, preserve a good price and release access', async ({
  page,
}) => {
  const events = await mount(page)
  expect(events.requests).toHaveLength(0)
  expect(await page.evaluate(() => window.pg.alarm)).toEqual({
    name: 'pg:check',
    periodInMinutes: 15,
  })
  const toggle = page.getByRole('switch', { name: 'Automatic checks' })
  await page.evaluate(() => (window.pg.deny = true))
  await toggle.click()
  await expect(page.getByRole('status')).toContainText('Access declined')
  expect(events.requests).toHaveLength(0)
  await page.evaluate(() => (window.pg.deny = false))
  await toggle.click()
  await expect(toggle).toHaveAttribute('aria-checked', 'true')
  await expect(page.getByRole('status')).toContainText('Price checked')
  expect(await page.evaluate(() => window.pg.grants)).toEqual(['https://shop.example/*'])
  expect(events.requests).toHaveLength(1)
  events.offer(80)
  await page.getByText('Check now').click()
  await expect(page.locator('.breakdown')).toContainText('€85.00')
  await expect(page.locator('nav b')).toHaveText('1')
  const pg = await page.evaluate(() => window.pg)
  expect(pg.notifications).toHaveLength(1)
  expect(pg.notifications[0].message).toContain('€104.95 to €85.00')
  expect(pg.badge).toBe('1')
  await page.evaluate(() => chrome.notifications.onClicked.emit(window.pg.notifications[0].id))
  expect(await page.evaluate(() => window.pg.created[0])).toContain('index.html#')
  await expect(page.locator('nav b')).toHaveCount(0)
  await expect.poll(() => page.evaluate(() => window.pg.badge)).toBe('')
  await page.getByText('Check now').click()
  await expect(toggle).toBeEnabled()
  expect(await page.evaluate(() => window.pg.notifications.length)).toBe(1)
  events.offer(79, 'USD')
  await page.getByText('Check now').click()
  await expect(page.locator('.monitor .warning')).toContainText('currency')
  await expect(page.locator('.breakdown')).toContainText('€85.00')
  await toggle.click()
  await expect(toggle).toHaveAttribute('aria-checked', 'false')
  await expect.poll(() => page.evaluate(() => window.pg.grants.length)).toBe(0)
  expect(events.errors).toEqual([])
})

test('alarm skips fresh prices, then performs a due check with desktop alerts disabled', async ({
  page,
}) => {
  const events = await mount(page)
  await page.getByRole('switch', { name: 'Automatic checks' }).click()
  await expect(page.getByRole('status')).toContainText('Price checked')
  await page.getByText('Settings', { exact: true }).click()
  await page.getByRole('switch', { name: 'Desktop notifications' }).click()
  await page.locator('nav').getByText('Watchlist').click()
  await page.evaluate(() => chrome.alarms.onAlarm.emit(window.pg.alarm))
  expect(events.requests).toHaveLength(1)
  events.offer('69')
  await page.evaluate(() => {
    const v = JSON.parse(localStorage.watch)
    v.watch.products[0].attempted = 0
    localStorage.watch = JSON.stringify(v)
    chrome.alarms.onAlarm.emit(window.pg.alarm)
  })
  await expect(page.locator('.price strong')).toHaveText('€69.00')
  expect(events.requests).toHaveLength(2)
  await expect(page.locator('nav b')).toHaveText('1')
  expect(await page.evaluate(() => window.pg.notifications)).toHaveLength(0)
  await page.evaluate(() => chrome.permissions.remove({ origins: window.pg.grants }))
  await expect(page.getByRole('switch', { name: 'Automatic checks' })).toHaveAttribute(
    'aria-checked',
    'false',
  )
  expect(events.errors).toEqual([])
})
test('catalog import fills past days once, keeps today and releases the temporary grant', async ({
  page,
}) => {
  const events = await mount(page)
  const entries = [1, 2, 3].map((d) => ({
    at: Date.now() - 86400000 * d,
    price: 12999,
    delivery: 0,
    list: null,
    identity: 'sku:black',
    name: 'Studio',
    currency: 'EUR',
  }))
  await page.route('https://catalog.example/**', async (route) => {
    expect(route.request().url()).toMatch(
      /^https:\/\/catalog\.example\/prices\/[a-f0-9]{64}\.json$/,
    )
    await route.fulfill({
      json: { entries, url: site },
      headers: { 'Access-Control-Allow-Origin': '*' },
    })
  })
  await page.getByRole('button', { name: 'Product actions' }).click()
  await page.getByText('Import shop history', { exact: true }).click()
  await page.getByLabel('Catalog folder').fill('https://catalog.example/prices/')
  await page.getByText('Import earlier prices', { exact: true }).click()
  await expect(page.getByRole('status')).toContainText('3 earlier days added.')
  await expect(page.locator('.stats')).toContainText('€129.99')
  await expect(page.locator('.price strong')).toHaveText('€99.95')
  expect(await page.evaluate(() => window.pg.grants)).toHaveLength(0)
  expect(events.errors).toEqual([])
})
test('the installed worker imports a backup locally with online checks disabled', async ({
  page,
}) => {
  const events = await mount(page)
  const raw = await page.evaluate(() => {
    const watch = JSON.parse(localStorage.watch).watch.products[0]
    return JSON.stringify({
      format: 'priceguard.watchlist.v1',
      products: [{ ...watch, url: 'https://other.example/tea', name: 'Tea', auto: true }],
    })
  })
  await page.getByText('Settings', { exact: true }).click()
  await page
    .getByLabel('Choose backup')
    .setInputFiles({ name: 'test.json', mimeType: 'application/json', buffer: Buffer.from(raw) })
  await page.getByText('Import 1 product').click()
  await expect(page.getByRole('status')).toContainText('1 imported')
  await page.reload()
  await expect(page.locator('.product')).toHaveCount(2)
  await expect(page.locator('.hero')).toContainText('Tea')
  await expect(page.getByRole('switch', { name: 'Automatic checks' })).toHaveAttribute(
    'aria-checked',
    'false',
  )
  expect(events.requests).toHaveLength(0)
  expect(await page.evaluate(() => window.pg.grants)).toHaveLength(0)
  expect(events.errors).toEqual([])
})
