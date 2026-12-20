import { test, expect } from '@playwright/test'
import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { pathToFileURL } from 'node:url'
import { SITE, SITE_ACTIONS } from '../../src/site'
import { serveWebsite } from './serveWebsite'
const id = 'abcdefghijklmnopabcdefghijklmnop'
const invite = crypto.randomUUID()
const grant = crypto.randomUUID()
test('the public chart, calculator, download, demo and privacy page work under the production CSP', async ({
  page,
  context,
}) => {
  await serveWebsite(context)
  const errors: string[] = [],
    external: string[] = []
  page.on('pageerror', (err) => errors.push(err.message))
  page.on('console', (e) => {
    if (e.type() === 'error') errors.push(e.text())
  })
  page.on('request', (req) => {
    if (!req.url().startsWith(SITE + '/')) external.push(req.url())
  })
  await page.goto(SITE)
  await page.locator('[data-days="90"]').click()
  await expect(page.locator('#reading')).toHaveText('90-day low · €249')
  await page.locator('#trend').press('ArrowLeft')
  await expect(page.locator('#reading')).toHaveText('Day 89 · €279')
  await page.locator('[data-days="7"]').click()
  await expect(page.locator('#reading')).toHaveText('7-day low · €249')
  await expect(page.locator('#summary')).toContainText('€2.00 more')
  const delivery = page.getByLabel('Delivery now')
  await delivery.fill('4,00')
  await expect(page.locator('#summary')).toContainText('save €6.00')
  await delivery.fill('10.00')
  await expect(page.locator('#summary')).toContainText('unchanged')
  await delivery.clear()
  await expect(page.locator('#now')).toHaveText('—')
  await expect(page.locator('#summary')).toContainText('Enter each amount')
  const wait = page.waitForEvent('download')
  await page.getByText('Download for Chrome').click()
  const file = await wait
  expect(file.suggestedFilename()).toBe('PriceGuard-Chrome.zip')
  expect(
    readFileSync(await file.path()).equals(readFileSync('downloads/PriceGuard-Chrome.zip')),
  ).toBe(true)
  await expect(page.locator('#install')).toBeVisible()
  await page.getByText('Connect after installing').click()
  await expect(page.locator('#instructions')).toBeVisible()
  await page.keyboard.press('Escape')
  await page.getByText('Try the demo').click()
  await page.locator('.title').getByText('Simulate drop').click()
  await expect(page.locator('.breakdown')).toContainText('€229.09')
  await page.getByText('Back to PriceGuard').click()
  await page.locator('nav').getByText('Privacy').click()
  await expect(page.getByRole('heading', { name: 'Website shortcuts' })).toBeVisible()
  await page.getByText('Back to home').click()
  expect(errors).toEqual([])
  expect(external).toEqual([])
})
test('pairing needs confirmation, strips the invite and sends only the four fixed shortcuts', async ({
  page,
  context,
}) => {
  await serveWebsite(context)
  const calls: { to: string; action: string; code: string }[] = []
  await page.exposeFunction(
    'sendToPriceGuard',
    (to: string, input: { action: string; code: string }) => {
      calls.push({ to, ...input })
      return input.action === 'pair'
        ? { ok: input.code === invite, grant }
        : { ok: input.code === grant }
    },
  )
  await page.addInitScript(() => {
    const root = window as any
    root.chrome ??= {}
    root.chrome.runtime = { sendMessage: (...args: unknown[]) => root.sendToPriceGuard(...args) }
  })
  await page.goto(SITE + '/#connect=' + id + '.' + invite)
  await expect(page.locator('#confirm')).toBeVisible()
  expect(page.url()).toBe(SITE + '/')
  expect(calls).toEqual([])
  await page.locator('#confirm').click()
  await expect(page.locator('#status')).toContainText('Connected')
  expect(calls[0]).toEqual({ to: id, action: 'pair', code: invite })
  await page.reload()
  await expect.poll(() => calls.some((c) => c.action === 'status')).toBe(true)
  for (const action of SITE_ACTIONS) {
    await page.locator('.tile[data-open="' + action + '"]').click()
    await expect.poll(() => calls.at(-1)).toEqual({ to: id, action, code: grant })
  }
  await page.locator('#status').click()
  await page.locator('#unlink').click()
  await expect(page.locator('#status')).toContainText('Connect extension')
  expect(calls.at(-1)).toEqual({ to: id, action: 'disconnect', code: grant })
  expect(await page.evaluate(() => localStorage.length)).toBe(0)
  await page.locator('.tile[data-open="alerts"]').click()
  await expect(page.locator('#instructions')).toBeVisible()
  await page.goto(SITE + '/?retry#connect=' + id + '.' + crypto.randomUUID())
  await page.locator('#confirm').click()
  await expect(page.locator('#pair-error')).toContainText('expired')
  expect(await page.evaluate(() => localStorage.length)).toBe(0)
})
test('preview origins and the offline copy keep the demo usable and pairing disabled', async ({
  page,
  context,
}) => {
  const origin = 'https://preview.example'
  await serveWebsite(context, origin)
  await page.goto(origin + '/#connect=' + id + '.' + invite)
  await expect(page.locator('#confirm')).toBeHidden()
  await expect(page.locator('#connect-info')).toContainText('preview')
  await page.goto(pathToFileURL(resolve('preview/PriceGuard-Website.html')).href)
  await page.locator('.connection').click()
  await expect(page.locator('#connect-info')).toContainText('preview')
  await page.keyboard.press('Escape')
  const wait = context.waitForEvent('page')
  await page.getByText('Try the demo').click()
  const demo = await wait
  await expect(demo.locator('.title').getByText('Simulate drop')).toBeVisible()
})
test('mobile and desktop layouts keep the chart reading clear and navigation usable', async ({
  context,
  page,
}) => {
  await serveWebsite(context)
  await page.goto(SITE)
  await page.evaluate(() => document.fonts.ready)
  for (const width of [320, 360, 390, 768, 920, 1120, 1440]) {
    await page.setViewportSize({ width, height: 820 })
    expect(await page.evaluate(() => document.body.scrollWidth), String(width)).toBeLessThanOrEqual(
      width,
    )
    expect(
      await page.evaluate(
        () =>
          document.querySelector('#reading')!.getBoundingClientRect().bottom <=
          document.querySelector('.alert-float')!.getBoundingClientRect().top,
      ),
      String(width),
    ).toBe(true)
  }
  await page.setViewportSize({ width: 360, height: 800 })
  await page.locator('#open-nav').click()
  await page.locator('nav').getByText('Shortcuts').click()
  await expect(page.locator('#open-nav')).toHaveAttribute('aria-expanded', 'false')
  await page.locator('.tile[data-open="settings"]').click()
  await expect(page.locator('#instructions')).toBeVisible()
})
