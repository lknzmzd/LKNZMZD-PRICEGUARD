import { describe, it, expect, vi } from 'vitest'
import {
  DAY,
  create,
  empty,
  change,
  record,
  assess,
  total,
  last,
  originPattern,
  feedRoot,
  parseMoney,
  safeUrl,
  delta,
  type Draft,
} from '../../src/model'
import { readHtml, match, fetchText } from '../../src/online'
import { feedKey, mergeFeed } from '../../src/feed'

const t = Date.UTC(2026, 6, 12, 12)
const url = 'https://shop.example/item?size=M'
const draft: Draft = {
  url,
  name: 'Headphones',
  currency: 'EUR',
  price: 10000,
  list: 18000,
  delivery: 399,
  notify: true,
  fixed: false,
  target: null,
}
const make = (o: Partial<Draft> = {}) => {
  const state = empty(),
    p = create(state, { ...draft, ...o }, 'manual', t)
  const add = (price: number, delivery: number | null = 399, days = 1) =>
    record(state, p, { ...last(p), price, delivery, at: last(p).at + DAY * days })
  return { state, p, add }
}
describe('Amounts in minor units', () => {
  it.each([
    ['1.234,56', 'EUR', 123456],
    ['1,234.56', 'USD', 123456],
    ['1200', 'JPY', 1200],
    ['9.2', 'EUR', 920],
    ['5,124', 'KWD', 5124],
    ['0', 'AZN', 0],
    ['3,000,000', 'TRY', 300000000],
    ['1 234,99', 'PLN', 123499],
    ['199.00', 'JPY', 199],
  ] as const)('reads %s in %s', (s, c, expected) => expect(parseMoney(s, c)).toBe(expected))
  it.each(['-1', '1,2.4', '€39', '1.2.3', '2e4', '19.3456', '0.001', 'NaN', '999999999999'])(
    'rejects %s',
    (s) => expect(parseMoney(s, 'EUR')).toBeNull(),
  )
  it('distinguishes unknown and free delivery', () => {
    const { p, add } = make({ delivery: null })
    expect(total(last(p))).toBeNull()
    expect(add(1000, 0)).toBeUndefined()
    expect(total(last(p))).toBe(1000)
    expect(delta(p)).toBeNull()
    expect(add(800, null)).toBeUndefined()
    expect(add(700, null)).toMatchObject({ itemOnly: true, before: 800, after: 700 })
  })
})
describe('Like-for-like alerts', () => {
  it('includes rising shipping charges and ignores repeated prices', () => {
    const { state, add } = make()
    add(9900, 499)
    add(9850, 600)
    expect(state.alerts).toHaveLength(0)
    add(9850, 0)
    add(9850, 0)
    expect(state.alerts).toHaveLength(1)
    expect(state.alerts[0]).toMatchObject({ before: 10450, after: 9850 })
  })
  it('targets fire once per downward crossing', () => {
    const { state, p, add } = make({ target: 9500 })
    add(9200)
    add(9101)
    add(9050)
    add(10000)
    add(9000)
    expect(state.alerts).toHaveLength(2)
    expect(state.alerts[1].target).toBe(true)
    change(state, { type: 'toggle', key: 'notify', id: p.id, value: false })
    add(15000)
    add(6000)
    expect(state.alerts).toHaveLength(2)
    change(state, { type: 'delete', id: p.id })
    expect(state.alerts).toHaveLength(0)
  })
  it('does not compare an item-only price with a delivered target', () => {
    const { add } = make({ target: 9500, delivery: null })
    expect(add(6000, null)).toBeUndefined()
  })
  it('requires three distinct prior days and excludes stale comparisons', () => {
    const { p, add } = make()
    add(10000, 500, 0.01)
    add(9900)
    add(9800)
    expect(assess(p).kind).toBe('early')
    add(9600)
    expect(assess(p)).toMatchObject({ days: 3, kind: 'caution', low: 9800 })
    add(9600, 0, 31)
    expect(assess(p).kind).toBe('early')
  })
  it('recognises a genuine low and inconsistent reference price', () => {
    const { p, add } = make({ list: 10000 })
    add(10000)
    add(10000)
    add(8500)
    expect(assess(p).kind).toBe('low')
    add(11000)
    expect(assess(p).kind).toBe('invalid')
  })
  it('prevents duplicates, stale edits, bad targets and mixed currencies', () => {
    const { state, p, add } = make()
    expect(() => create(state, { ...draft, url: url + '&utm_medium=ad' }, 'manual')).toThrow(
      /already/,
    )
    add(9000)
    expect(() =>
      change(state, { type: 'save', draft, id: p.id, version: 1, source: 'manual' }),
    ).toThrow(/changed/)
    expect(() => change(state, { type: 'target', id: p.id, value: -2 })).toThrow()
    expect(() =>
      change(state, {
        type: 'save',
        draft: { ...draft, currency: 'USD' },
        id: p.id,
        version: p.version,
        source: 'manual',
      }),
    ).toThrow(/currency/)
  })
})
const json = (value: unknown) =>
  '<script type="application/ld+json">' + JSON.stringify(value) + '</script>'
const product = {
  '@type': 'Product',
  name: 'Headphones',
  sku: 'A',
  offers: {
    '@type': 'Offer',
    price: '29.9900',
    priceCurrency: 'EUR',
    shippingDetails: { shippingRate: { value: 0, currency: 'EUR' } },
    priceSpecification: { priceType: 'https://schema.org/StrikethroughPrice', price: 50 },
  },
}
describe('Store checks', () => {
  it('handles graphs, offer references, free shipping, list prices and bad siblings', () => {
    const data = readHtml(
      '<script type="application/ld+json">broken</script>' +
        json({
          '@graph': [
            { ...product, offers: { '@id': '#offer' } },
            { ...product.offers, '@id': '#offer' },
          ],
        }),
    )
    expect(data).toMatchObject({ price: 2999, delivery: 0, list: 5000, identity: 'sku:A' })
  })
  it('reads sale metadata and decodes entities', () => {
    const data = readHtml(
      '<title>Boots &amp; More</title><meta property="product:price:amount" content="100"><meta property="product:price:currency" content="usd"><meta property="product:sale_price:amount" content="80">',
    )
    expect(data).toMatchObject({
      price: 8000,
      delivery: null,
      list: 10000,
      currency: 'USD',
      name: 'Boots & More',
    })
  })
  it('does not guess regional shipping or mix currencies', () => {
    const rate = { shippingRate: { value: 4, currency: 'USD' } }
    for (const shippingDetails of [rate, [rate, rate]]) {
      const o = readHtml(json({ ...product, offers: { ...product.offers, shippingDetails } }))
      expect(o.delivery).toBeNull()
    }
  })
  it('rejects ambiguous products, prices, unavailable stock and price ranges', () => {
    const offers = product.offers
    for (const html of [
      json([product, product]),
      json({ ...product, offers: [offers, offers] }),
      json({ ...product, offers: { ...offers, availability: 'https://schema.org/OutOfStock' } }),
      json({ ...product, offers: { ...offers, '@type': 'AggregateOffer' } }),
      '<h1>Only 30!</h1>',
      '<title>Shop</title><meta itemprop="priceCurrency" content="EUR"><meta itemprop="price" content="4"><meta itemprop="price" content="8">',
    ])
      expect(() => readHtml(html)).toThrow()
  })
  it('guards currency and SKU and honors a fixed delivery fee', () => {
    const { p } = make({ identity: 'sku:A', fixed: true }),
      o = readHtml(json(product))
    expect(match(p, o).delivery).toBe(399)
    expect(() => match(p, { ...o, identity: 'sku:B' })).toThrow(/variant/)
    expect(() => match(p, { ...o, currency: 'USD' })).toThrow(/currency/)
  })
  it('preserves variants, strips trackers and blocks unsuitable URLs', () => {
    expect(safeUrl(url + '&utm_source=abc&fbclid=foo#blue')).toBe(url + '#blue')
    expect(originPattern(url)).toBe('https://shop.example/*')
    for (const bad of [
      'file:///tmp/x',
      'javascript:print()',
      'https://user:pass@shop.example/',
      'https://127.0.0.1/',
      'http://shop.example/',
      'https://shop.example/checkout',
      url + '&token=s',
    ])
      expect(() => originPattern(bad)).toThrow()
  })
  it('makes bounded credentialless requests and rejects HTTP failures', async () => {
    const request = vi.spyOn(globalThis, 'fetch')
    try {
      request.mockResolvedValueOnce(new Response('hello'))
      expect(await fetchText(url)).toBe('hello')
      expect(request).toHaveBeenCalledWith(
        url,
        expect.objectContaining({
          credentials: 'omit',
          redirect: 'error',
          referrerPolicy: 'no-referrer',
        }),
      )
      request.mockResolvedValueOnce(new Response('oversized'))
      await expect(fetchText(url, 3)).rejects.toThrow(/large/)
      request.mockResolvedValueOnce(new Response('', { status: 429 }))
      await expect(fetchText(url)).rejects.toThrow(/429/)
    } finally {
      request.mockRestore()
    }
  })
})
describe('Optional catalog', () => {
  it('uses stable file keys with no raw link', async () => {
    expect(await feedKey(url)).toMatch(/^[a-f0-9]{64}\.json$/)
    expect(await feedKey(url + '&gclid=ad')).toEqual(await feedKey(url))
    expect(feedRoot('https://catalog.example/prices')).toBe('https://catalog.example/prices/')
  })
  it('imports only missing prior dates and never overwrites newer local readings', () => {
    const { p } = make({ identity: 'sku:A' })
    const entries = [-1, 0, 1, 1, 2, 91].map((days) => ({
      ...readHtml(json(product)),
      at: t - days * DAY,
    }))
    const payload = JSON.stringify({ entries, url })
    expect(mergeFeed(p, payload)).toBe(2)
    expect(mergeFeed(p, payload)).toBe(0)
    expect(last(p).price).toBe(10000)
    expect(() => mergeFeed(p, JSON.stringify({ entries, url: 'https://other.example/' }))).toThrow()
    expect(() =>
      mergeFeed(p, JSON.stringify({ entries: [{ ...entries[2], currency: 'USD' }], url })),
    ).toThrow()
  })
})
it('rejects fractional cents in structured prices instead of treating them as thousands', () => {
  expect(() =>
    readHtml(json({ ...product, offers: { ...product.offers, price: '18.245' } })),
  ).toThrow()
})
it('ignores a shipping fee in another currency on a metadata-only page', () => {
  expect(
    readHtml(
      '<title>Boots</title><meta property="product:price:amount" content="100"><meta property="product:price:currency" content="USD"><meta property="product:shipping_cost:amount" content="10"><meta property="product:shipping_cost:currency" content="EUR">',
    ).delivery,
  ).toBeNull()
})
it('rejects catalog credentials or query tokens before requesting access', () => {
  for (const root of [
    'https://u:p@shop.example/',
    'https://catalog.example/?id=123',
    'https://catalog.example/#section',
  ])
    expect(() => feedRoot(root)).toThrow()
})
