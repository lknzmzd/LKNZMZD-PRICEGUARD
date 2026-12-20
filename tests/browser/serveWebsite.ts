import type { BrowserContext } from '@playwright/test'
import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { SITE } from '../../src/site'

// Exercise the actual static output with the production origin and CSP without making a DNS request.
export async function serveWebsite(ctx: BrowserContext, origin = SITE) {
  const csp = readFileSync('site-dist/_headers', 'utf8').match(/Content-Security-Policy: (.+)/)![1]
  await ctx.route(origin + '/**', (route) => {
    const url = new URL(route.request().url())
    const path = url.pathname + (url.pathname.endsWith('/') ? 'index.html' : '')
    return route.fulfill({
      path: resolve('site-dist', '.' + path),
      headers: {
        ...(path.endsWith('.zip')
          ? { 'Content-Disposition': 'attachment; filename="PriceGuard-Chrome.zip"' }
          : {}),
        'Content-Security-Policy': csp,
        'X-Content-Type-Options': 'nosniff',
      },
    })
  })
}
