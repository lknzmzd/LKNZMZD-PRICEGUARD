import { currencies, digits, parseMoney, safeUrl, validMoney } from './model'
export type Metadata = { ld: string[]; meta: Record<string, string>; title: string }
export type Offer = {
  name: string
  currency: string
  price: number
  delivery: number | null
  list: number | null
  identity?: string
}
type Obj = Record<string, unknown>
const obj = (v: unknown): Obj =>
  typeof v === 'object' && v !== null && !Array.isArray(v) ? (v as Obj) : {}
const many = (v: unknown): unknown[] => (Array.isArray(v) ? v : v == null ? [] : [v])
const clean = (v: unknown) =>
  typeof v === 'string' || typeof v === 'number'
    ? String(v).replace(/\s+/g, ' ').trim().slice(0, 180)
    : ''
const code = (v: unknown) => clean(v).toUpperCase()
const isType = (o: Obj, t: string) =>
  many(o['@type']).some((v) => clean(v).split('/').pop()?.toLowerCase() === t)
function price(v: unknown, cur: string) {
  const value = clean(v)
  // Structured decimal amounts can include trailing precision like "29.9900".
  if (/^\d+\.\d+$/.test(value)) {
    if (!currencies.includes(cur) || value.split('.')[1].replace(/0+$/, '').length > digits(cur))
      return null
    return parseMoney(Number(value), cur)
  }
  return parseMoney(value, cur)
}
function make(
  name: string,
  currency: string,
  value: unknown,
  shipping: unknown,
  list: unknown,
  identity?: string,
): Offer {
  if (!currencies.includes(currency))
    throw Error('Missing or unsupported currency. Enter the price manually.')
  const amount = price(value, currency)
  if (!validMoney(amount, true))
    throw Error('No single product price found. Record the price manually.')
  const before = price(list, currency)
  if (!name) throw Error('The shop did not include a product name.')
  return {
    name,
    currency,
    price: amount,
    delivery: price(shipping, currency),
    list: before || null,
    identity,
  }
}
function checkStock(value: unknown) {
  if (/out.?of.?stock|sold.?out|discontinued|unavailable/i.test(clean(value)))
    throw Error('This item is unavailable. The last known price is unchanged.')
}
export function identify(name: string, sku: unknown) {
  const stable = clean(sku)
  return stable
    ? 'sku:' + stable
    : 'name:' + name.normalize('NFKC').toLowerCase().replace(/\s+/g, ' ').trim()
}
// Only choose a variant when one published URL exactly identifies the selected page.
function exactURL(value: unknown, pageUrl?: string) {
  if (typeof value !== 'string' || !value.trim() || !pageUrl) return false
  try {
    return safeUrl(new URL(value, pageUrl).href) === safeUrl(pageUrl)
  } catch {
    return false
  }
}
export function extract(data: Metadata, pageUrl?: string): Offer {
  const products: Obj[] = [],
    refs = new Map<string, Obj>()
  for (const payload of data.ld) {
    let decoded: unknown
    try {
      decoded = JSON.parse(payload)
    } catch {
      continue
    }
    const todo = many(decoded)
    while (todo.length) {
      const o = obj(todo.pop())
      const id = clean(o['@id'])
      if (id && Object.keys(o).length > 1) refs.set(id, o)
      if (isType(o, 'product')) products.push(o)
      todo.push(...many(o['@graph']).slice(0, 1000), ...many(o.mainEntity).slice(0, 1000))
    }
  }
  const resolve = (v: unknown) => refs.get(clean(obj(v)['@id'])) || obj(v)
  const m = data.meta
  const metaList =
    m['product:original_price:amount'] ||
    m['product:regular_price:amount'] ||
    m['og:price:standard_amount']
  const listed = m['product:price:amount'] || m['og:price:amount'] || m.price
  const sale = m['product:sale_price:amount']
  const currency = code(
    m['product:price:currency'] ||
      m['og:price:currency'] ||
      m.pricecurrency ||
      m['product:sale_price:currency'],
  )
  const title = clean(m['og:title'] || data.title)
  const selected = products.length > 1 ? products.filter((p) => exactURL(p.url, pageUrl)) : products
  if (products.length > 1 && selected.length !== 1)
    throw Error('Multiple products found. Enter the selected variant manually.')
  if (selected.length === 1) {
    const p = selected[0],
      offers = many(p.offers).map(resolve)
    const matching = offers.length > 1 ? offers.filter((o) => exactURL(o.url, pageUrl)) : offers
    if (offers.length > 1 && matching.length !== 1)
      throw Error('Multiple offers found. Enter the selected variant manually.')
    const o = matching[0] ?? {}
    if (o.validForMemberTier) throw Error('This price is limited to members. Check it manually.')
    if (isType(o, 'aggregateoffer'))
      throw Error('Only a price range was found. Enter the selected offer manually.')
    checkStock(o.availability || m['product:availability'] || m.availability)
    const specs = many(o.priceSpecification).map(resolve)
    const regular = specs.find((s) =>
      /listprice|strikethroughprice|regularprice/i.test(clean(s.priceType)),
    )
    const actual = specs.filter((s) => !s.priceType && !s.validForMemberTier)
    const unit = actual.length === 1 ? actual[0] : {}
    const cur = code(o.priceCurrency || unit.priceCurrency || currency)
    const shipping = many(o.shippingDetails)
    const rate = resolve(resolve(shipping.length === 1 ? shipping[0] : null).shippingRate)
    const delivery = !rate.currency || code(rate.currency) === cur ? rate.value : null
    const name = clean(p.name) || title
    const value = o.price ?? unit.price
    const fromMeta =
      products.length <= 1 &&
      offers.length <= 1 &&
      currency === cur &&
      code(m['product:original_price:currency'] || cur) === cur &&
      price(value, cur) === price(sale ?? listed, cur)
    const list =
      regular && (!regular.priceCurrency || code(regular.priceCurrency) === cur)
        ? regular.price
        : fromMeta
          ? sale
            ? listed
            : metaList
          : undefined
    if (value == null && (products.length > 1 || offers.length > 1))
      throw Error('The selected offer has no price. Record it manually.')
    if (value != null)
      return make(
        name,
        cur,
        value,
        delivery,
        list,
        identify(
          name,
          offers.length > 1
            ? o.sku || o.gtin || p.sku || p.gtin || p.productID
            : p.sku || o.sku || p.gtin || p.productID,
        ),
      )
  }
  checkStock(m['product:availability'] || m.availability)
  if (m['product:sale_price:currency'] && code(m['product:sale_price:currency']) !== currency)
    throw Error('The sale currency does not match the listed price.')
  if (!listed && !sale)
    throw Error('No structured product price found. Enter the details manually.')
  const shipping =
    code(m['product:shipping_cost:currency'] || currency) === currency
      ? m['product:shipping_cost:amount']
      : undefined
  const reference =
    code(m['product:original_price:currency'] || currency) === currency ? metaList : undefined
  return make(
    title,
    currency,
    sale ?? listed,
    shipping,
    sale ? listed : reference,
    identify(title, m['product:retailer_item_id'] || m.sku),
  )
}
// This function is injected by Chrome as a standalone function, without module imports.
export function collect() {
  const data: Metadata = { title: document.title.slice(0, 180), meta: {}, ld: [] }
  const elements = document.querySelectorAll(
    'script[type="application/ld+json" i],meta,[itemprop="price" i],[itemprop="priceCurrency" i],[itemprop="sku" i],[itemprop="availability" i]',
  )
  let size = 0
  for (const node of elements) {
    if (node.tagName === 'SCRIPT') {
      const text = node.textContent || ''
      size += text.length
      if (size <= 2000000 && data.ld.length < 60) data.ld.push(text)
    } else {
      const k = (
        node.getAttribute('property') ||
        node.getAttribute('itemprop') ||
        node.getAttribute('name') ||
        ''
      ).toLowerCase()
      if (!/^(?:product:|og:price|og:title$|price$|pricecurrency$|sku$|availability$)/.test(k))
        continue
      const value = (
        node.getAttribute('content') ||
        node.getAttribute('href') ||
        node.textContent ||
        ''
      )
        .trim()
        .slice(0, 260)
      if (!value) continue
      if (
        k in data.meta &&
        data.meta[k] !== value &&
        (k === 'price' || k.endsWith(':amount') || k === 'pricecurrency')
      )
        data.meta[k] = 'ambiguous'
      else data.meta[k] = value
    }
  }
  // Reuse a public product thumbnail only when the exact image is already on the page.
  // Cross-origin canvas restrictions apply. No image request is made.
  let thumbnail: string | undefined
  try {
    const src = document.querySelector('meta[property="og:image"]')?.getAttribute('content')
    const expected = src ? new URL(src, document.baseURI).href : ''
    const img =
      expected &&
      Array.from(document.images).find(
        (i) => i.complete && i.naturalWidth && i.currentSrc === expected,
      )
    if (img) {
      const canvas = document.createElement('canvas')
      canvas.width = canvas.height = 144
      const scale = 144 / Math.max(img.naturalWidth, img.naturalHeight)
      const w = img.naturalWidth * scale,
        h = img.naturalHeight * scale
      canvas.getContext('2d')?.drawImage(img, (144 - w) / 2, (144 - h) / 2, w, h)
      const uri = canvas.toDataURL('image/webp', 0.75)
      if (uri.startsWith('data:image/webp;base64,') && uri.length <= 11500) thumbnail = uri
    }
  } catch {
    /* Keep the local placeholder when the browser restricts canvas access. */
  }
  return { data, url: location.href, thumbnail }
}
