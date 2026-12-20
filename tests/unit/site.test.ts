import { describe, it, expect, vi } from 'vitest'
import { SITE, SITE_ACTIONS, fromWebsite, screenURL } from '../../src/site'
import { readFileSync } from 'node:fs'

const top: chrome.runtime.MessageSender = {
  origin: SITE,
  url: SITE + '/',
  frameId: 0,
  tab: { id: 5 } as chrome.tabs.Tab,
}
const code = crypto.randomUUID()
const request = { code, action: 'watchlist' }
describe('website shortcuts', () => {
  it('permits only the configured site in a top-level tab', () => {
    const manifest = JSON.parse(readFileSync('public/manifest.json', 'utf8'))
    expect(manifest.externally_connectable).toEqual({ matches: [SITE + '/*'] })
    expect(fromWebsite(top, request)).toBe(true)
    for (const changed of [
      { frameId: 1 },
      { tab: undefined },
      { id: 'other-extension' },
      { url: 'invalid' },
      { url: SITE + '/demo/' },
      { origin: 'null' },
      { origin: SITE + ':5021' },
      { url: 'http://priceguard.lknzmzd.com/' },
      { url: SITE + '.example.org/' },
      { url: SITE.replace('https://', 'https://user@') },
    ]) {
      expect(fromWebsite({ ...top, ...changed }, request)).toBe(false)
    }
  })
  it('accepts a fixed command with a UUID and no other data', () => {
    for (const action of ['pair', 'status', 'disconnect', ...SITE_ACTIONS])
      expect(fromWebsite(top, { code, action })).toBe(true)
    for (const input of [
      null,
      [],
      {},
      request.action,
      { ...request, code: 'anything' },
      { ...request, url: 'https://example.com' },
      { action: 'state', code },
      { action: 'restore', code },
      { action: 'check', code },
      { action: 'add?url=x', code },
      { action: ['status'], code },
    ])
      expect(fromWebsite(top, input)).toBe(false)
    expect(SITE_ACTIONS.map(screenURL)).toEqual([
      'index.html',
      'index.html?view=add',
      'index.html?view=alerts',
      'index.html?view=settings',
    ])
    expect(() => screenURL('other' as never)).toThrow()
  })
  it('redeems once, rejects expired invitations and revokes shortcuts without changing a watch', async () => {
    const watch = { products: ['private'] }
    const store = (values: Record<string, unknown>) => ({
      values,
      get: async (key: string) => ({ [key]: values[key] }),
      remove: async (key: string) => {
        delete values[key]
      },
      set: async (input: Record<string, unknown>) => Object.assign(values, input),
    })
    const local = store({ watch }),
      session = store({ siteInvite: { code, until: Date.now() - 1 } })
    const create = vi.fn()
    let receive!: (
      input: unknown,
      sender: chrome.runtime.MessageSender,
      send: (res: any) => void,
    ) => boolean
    vi.stubGlobal('chrome', {
      runtime: {
        onMessageExternal: {
          addListener: (cb: typeof receive) => {
            receive = cb
          },
        },
        getURL: (path: string) => 'chrome-extension://test/' + path,
      },
      storage: { local, session },
      tabs: { create },
    })
    try {
      await import('../../src/websiteWorker')
      const send = (action: string, key: string = code) =>
        new Promise<{ ok: boolean; grant?: string }>((resolve) => {
          if (!receive({ action, code: key }, top, resolve)) throw Error('Rejected by protocol')
        })
      expect(await send('pair')).toEqual({ ok: false })
      await session.set({ siteInvite: { code, until: Date.now() + 300000 } })
      const [first, duplicate] = await Promise.all([send('pair'), send('pair')])
      expect(first).toMatchObject({ ok: true, grant: expect.any(String) })
      expect(first.grant).not.toEqual(code)
      expect(duplicate).toEqual({ ok: false })
      expect(await send('status')).toEqual({ ok: false })
      expect(await send('status', first.grant)).toEqual({ ok: true })
      expect(await send('add', first.grant)).toEqual({ ok: true })
      expect(await send('settings', first.grant)).toEqual({ ok: false })
      expect(create).toHaveBeenCalledExactlyOnceWith({
        url: 'chrome-extension://test/index.html?view=add',
      })
      expect(await send('disconnect', first.grant)).toEqual({ ok: true })
      expect(await send('status', first.grant)).toEqual({ ok: false })
      expect(local.values).toEqual({ watch })
    } finally {
      vi.unstubAllGlobals()
    }
  })
})
