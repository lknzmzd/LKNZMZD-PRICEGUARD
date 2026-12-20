import { it, expect, describe } from 'vitest'
import { readFileSync } from 'node:fs'
import { backup, historyCSV, readBackup, restore } from '../../src/transfer'
import {
  create,
  empty,
  change,
  record,
  shippingOffset,
  DAY,
  last,
  type Draft,
} from '../../src/model'
import { series } from '../../src/series'
import { readHtml } from '../../src/online'

const draft: Draft = {
  url: 'https://shop.example/p?color=blue',
  name: 'Blue boots',
  currency: 'EUR',
  price: 10000,
  list: 14000,
  delivery: 0,
  fixed: false,
  notify: true,
  target: null,
  identity: 'sku:blue',
}
const make = () => {
  const state = empty(),
    p = create(state, draft, 'manual', Date.now() - 29 * DAY)
  function add(price: number, delivery: number | null = 0) {
    return record(state, p, { at: last(p).at + DAY, price, delivery, list: null, source: 'manual' })
  }
  return { state, p, add }
}
describe('Delivery and percentage rules', () => {
  it('only alerts on a sufficient single-step drop', () => {
    const { state, p, add } = make()
    change(state, { type: 'target', id: p.id, value: null, minDrop: 10 })
    expect(add(9500)).toBeUndefined()
    expect(add(9000)).toBeUndefined()
    expect(add(8100, 1)).toBeUndefined()
    expect(add(7000)).toMatchObject({ after: 7000, target: false })
    expect(state.alerts).toHaveLength(1)
  })
  it('handles the exact threshold and old watches without a percentage rule', () => {
    const { state, p, add } = make()
    expect(add(9999)).toBeDefined()
    add(10000)
    change(state, { type: 'target', id: p.id, value: null, minDrop: 5 })
    expect(add(9500)).toBeDefined()
    change(state, { type: 'target', id: p.id, value: 9499 })
    expect(add(9499)).toMatchObject({ target: true })
  })
  it('rejects invalid or conflicting rules without mutating the item', () => {
    const { state, p } = make()
    for (const n of [-1, 0.5, 100, NaN])
      expect(() => change(state, { type: 'target', id: p.id, value: null, minDrop: n })).toThrow()
    expect(() => change(state, { type: 'target', id: p.id, value: 500, minDrop: 1 })).toThrow()
    expect(p.version).toBe(1)
  })
  it('recognizes when delivery offsets a lower price, even after repeat checks', () => {
    const { p, add } = make()
    add(9500, 800)
    add(9500, 800)
    expect(shippingOffset(p)).toEqual({ saving: 500, extraDelivery: 800, difference: 300 })
    add(8000, 900)
    expect(shippingOffset(p)).toBeNull()
  })
  it('preserves gaps for unknown delivery and uses only known totals in statistics', () => {
    const { p, add } = make()
    add(8500, null)
    add(8000, 200)
    const s = series(p, 30, true)
    expect(s.groups).toHaveLength(2)
    expect(s.missing).toBe(1)
    expect(s.stats).toEqual({ lowest: 8200, avg: 9100, highest: 10000 })
    expect(series(p, 30, false).stats?.lowest).toBe(8000)
    add(7900, null)
    expect(series(p, 1, true).stats).toBeNull()
  })
})
describe('Watchlist portability', () => {
  it('restores a fresh manual copy with settings, prices and no network permissions', () => {
    const { state, p, add } = make()
    p.auto = true
    p.minDrop = 12
    p.thumbnail = 'data:image/webp;base64,abc'
    add(8000, 500)
    const raw = backup(state)
    expect(raw).not.toContain('thumbnail')
    const out = empty()
    restore(out, raw)
    expect(out.products[0]).toMatchObject({
      auto: false,
      minDrop: 12,
      history: p.history,
      identity: 'sku:blue',
    })
    expect(out.products[0].id).not.toBe(p.id)
    expect(out.alerts).toEqual([])
    expect(readBackup(raw, out).skipped).toBe(1)
    restore(out, raw)
    expect(out.products).toHaveLength(1)
  })
  it('does not trust backup IDs, artwork or auto status', () => {
    const input = JSON.parse(backup(make().state))
    Object.assign(input.products[0], {
      id: 'forged',
      auto: true,
      thumbnail: 'https://tracking.example/',
    })
    const [watch] = readBackup(JSON.stringify(input), empty()).products
    expect(watch.auto).toBe(false)
    expect(watch.id).not.toEqual('forged')
    expect(watch.thumbnail).toBeUndefined()
  })
  it('rejects the entire restore when one entry is invalid', () => {
    const state = empty(),
      data = JSON.parse(backup(make().state))
    for (const patch of [
      { url: 'javascript:alert(1)' },
      { history: [] },
      { currency: 'BOGUS' },
      { minDrop: 200 },
      { history: [{ ...data.products[0].history[0], price: -1 }] },
    ]) {
      const raw = JSON.stringify({
        ...data,
        products: [
          data.products[0],
          { ...data.products[0], url: 'https://shop.example/new', ...patch },
        ],
      })
      expect(() => restore(state, raw)).toThrow()
      expect(state.products).toEqual([])
    }
    expect(() => restore(state, 'bad json')).toThrow()
    expect(() => restore(state, '{}')).toThrow()
  })
  it('exports safe spreadsheet cells with quoted characters and explicit free shipping', () => {
    const { p, add } = make()
    p.name = ' =SUM(1,2) "boots"'
    add(9700, null)
    const csv = historyCSV(p)
    expect(csv).toContain('"\' =SUM(1,2) ""boots"""')
    expect(csv).toContain('"100.00","0.00","100.00","140.00"')
    expect(csv).toContain('"97.00","","",""')
  })
})
describe('Variant selection', () => {
  const blue = { url: '/p?color=blue', price: 20, priceCurrency: 'EUR', sku: 'blue' }
  const red = { url: '/p?color=red', price: 30, priceCurrency: 'EUR', sku: 'red' }
  const page = (offers: object[]) =>
    '<script type="application/ld+json">' +
    JSON.stringify({ '@type': 'Product', name: 'Boots', sku: 'group', offers }) +
    '</script>'
  it('selects a unique matching URL and variant SKU even when the offer order changes', () => {
    expect(readHtml(page([red, blue]), draft.url)).toMatchObject({
      price: 2000,
      identity: 'sku:blue',
    })
    expect(readHtml(page([blue, red]), draft.url + '&utm_campaign=promo').price).toBe(2000)
  })
  it('keeps duplicates, missing variants and membership prices out of automatic checks', () => {
    expect(() => readHtml(page([blue, blue]), draft.url)).toThrow(/Multiple/)
    expect(() => readHtml(page([red, blue]), draft.url + 'x')).toThrow(/Multiple/)
    expect(() => readHtml(page([{ ...blue, validForMemberTier: 'gold' }]), draft.url)).toThrow(
      /members/,
    )
  })
})
it('keeps versions aligned and installs with no fixed host permissions', () => {
  const load = (path: string) => JSON.parse(readFileSync(path, 'utf8'))
  const manifest = load('public/manifest.json')
  expect(manifest.version).toBe(load('package.json').version)
  expect(manifest.version).toBe(load('package-lock.json').version)
  expect(manifest.host_permissions).toBeUndefined()
  expect(manifest.content_scripts).toBeUndefined()
  expect(manifest.permissions.sort()).toEqual([
    'activeTab',
    'alarms',
    'notifications',
    'scripting',
    'storage',
  ])
})
