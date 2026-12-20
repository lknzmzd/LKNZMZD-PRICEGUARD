import { serveWebsite } from './serveWebsite'
import { SITE } from '../../src/site'
import { test, expect, chromium } from '@playwright/test'
import { resolve } from 'node:path'
test('full Chromium loads the unpacked build with a working alarm, worker and persistent watchlist', async () => {
  test.skip(process.env.PRICEGUARD_SHELL === '1', 'Headless shell lacks an extension system')
  const dist = resolve('dist')
  const ctx = await chromium.launchPersistentContext('', {
    channel: 'chromium',
    executablePath: process.env.CHROMIUM_PATH || undefined,
    args: ['--disable-extensions-except=' + dist, '--load-extension=' + dist],
  })
  try {
    const sw =
      ctx.serviceWorkers()[0] || (await ctx.waitForEvent('serviceworker', { timeout: 12000 }))
    const base = sw.url()
    expect(new URL(base).protocol).toBe('chrome-extension:')
    const page = await ctx.newPage()
    await page.goto(new URL('/index.html', base).href)
    await expect(page.getByText('Start your watchlist')).toBeVisible()
    await page.getByText('Add product', { exact: true }).click()
    await page.getByLabel('Product name').fill('Test product')
    await page.getByLabel('Product link').fill('https://shop.example/tea')
    await page.getByLabel('Item price').fill('12.34')
    await page.getByText('Track product').click()
    await expect(page.locator('.hero')).toContainText('€12.34')
    await page.reload()
    await expect(page.locator('.hero')).toContainText('€12.34')
    expect(await sw.evaluate(async () => !!(await chrome.alarms.get('pg:check')))).toBe(true)
    expect(await sw.evaluate(async () => (await chrome.permissions.getAll()).origins)).toEqual([])

    await serveWebsite(ctx)
    await page.locator('nav').getByText('Settings').click()
    const connecting = ctx.waitForEvent('page')
    await page.getByText('Connect website', { exact: true }).click()
    const site = await connecting
    await expect(site.locator('#confirm')).toBeVisible()
    await expect(site).toHaveURL(SITE + '/')
    await site.locator('#confirm').click()
    await expect(site.locator('#status')).toContainText('Connected')
    expect(await site.evaluate(() => JSON.stringify(localStorage))).not.toContain('Test product')
    const opening = ctx.waitForEvent('page')
    await site.locator('.tile[data-open="add"]').click()
    const launched = await opening
    await expect(launched).toHaveURL(new URL('/index.html?view=add', base).href)
    await expect(launched.getByLabel('Product name')).toHaveValue('')
    await launched.close()
    await site.bringToFront()
    await site.locator('#status').click()
    await site.locator('#unlink').click()
    await expect(site.locator('#status')).toContainText('Connect extension')
    await expect(page.getByText('Connect website', { exact: true })).toBeVisible()
    expect(
      await sw.evaluate(async () => (await chrome.storage.local.get('siteAccess')).siteAccess),
    ).toBeUndefined()
    expect(await sw.evaluate(async () => (await chrome.permissions.getAll()).origins)).toEqual([])
  } finally {
    await ctx.close()
  }
})
