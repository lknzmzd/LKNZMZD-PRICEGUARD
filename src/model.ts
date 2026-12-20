export const DAY = 86400000
export const currencies = [
  ...new Set([
    'EUR',
    'USD',
    'GBP',
    'AZN',
    'TRY',
    'PLN',
    'CHF',
    'CAD',
    'AUD',
    'JPY',
    ...Intl.supportedValuesOf('currency'),
  ]),
]
export function digits(currency: string) {
  return (
    new Intl.NumberFormat('en', { style: 'currency', currency }).resolvedOptions()
      .maximumFractionDigits ?? 2
  )
}
export function validMoney(value: unknown, positive = false): value is number {
  return (
    typeof value === 'number' &&
    Number.isSafeInteger(value) &&
    value >= (positive ? 1 : 0) &&
    value <= 1e12
  )
}
// All observations are integer minor units, including currencies without cents.
export function parseMoney(raw: unknown, currency: string): number | null {
  if (typeof raw !== 'string' && typeof raw !== 'number') return null
  let value = String(raw)
    .trim()
    .replace(/[\u00a0\u202f '’]/g, '')
  if (!/^\d[\d.,]{0,20}$/.test(value) || !currencies.includes(currency)) return null
  const n = digits(currency)
  const last = Math.max(value.lastIndexOf('.'), value.lastIndexOf(','))
  const lastGroup = value.slice(last + 1)
  if (last >= 0) {
    const separator = value[last]
    const before = value.slice(0, last)
    const hasOther = before.includes(separator === ',' ? '.' : ',')
    if (!hasOther && lastGroup.length === 3 && n < 3 && /^[1-9]\d{0,2}([,.]\d{3})*$/.test(before)) {
      value = value.replace(/[,.]/g, '')
    } else {
      if (
        !lastGroup ||
        before.includes(separator) ||
        !/^(\d+|[1-9]\d{0,2}([,.]\d{3})+)$/.test(before)
      )
        return null
      if (lastGroup.length > n && !/^0+$/.test(lastGroup.slice(n))) return null
      value = before.replace(/[,.]/g, '') + '.' + lastGroup
    }
  }
  const [whole, fraction = ''] = value.split('.')
  const result = Number(whole + fraction.padEnd(n, '0').slice(0, n))
  return validMoney(result) ? result : null
}
export function money(value: number, currency: string, short = false) {
  const scale = 10 ** digits(currency)
  return new Intl.NumberFormat('en-US', {
    style: 'currency',
    currency,
    minimumFractionDigits: short && !(value % scale) ? 0 : digits(currency),
  }).format(value / scale)
}
export const asInput = (v: number | null | undefined, currency: string) =>
  v == null ? '' : (v / 10 ** digits(currency)).toFixed(digits(currency))
export const domain = (url: string) => new URL(url).hostname.replace(/^www\./, '')
export function safeUrl(raw: string) {
  let u: URL
  try {
    u = new URL(raw)
  } catch {
    throw Error('Enter a full product URL, including https://.')
  }
  if (!['http:', 'https:'].includes(u.protocol) || u.username || u.password || raw.length > 2048)
    throw Error('Use a regular product link without login details.')
  if (/\/(checkout|orders?|basket|cart|login|account|payment|sign-?in)(\/|$)/i.test(u.pathname))
    throw Error('Use the public product page, outside the cart or checkout.')
  for (const key of [...u.searchParams.keys()]) {
    if (/^(utm_.+|fbclid|gclid|msclkid|dclid)$/i.test(key)) u.searchParams.delete(key)
    else if (
      /(token|session|signature|secret|password|auth|api.?key|email|^sid$|^code$)/i.test(key)
    )
      throw Error('Remove private parameters from the product link.')
  }
  return u.href
}
export function originPattern(raw: string) {
  const u = new URL(safeUrl(raw))
  if (
    u.protocol !== 'https:' ||
    u.port ||
    !u.hostname.includes('.') ||
    /(^[\d.]+$|\.(?:local|lan|internal|localhost|home|localdomain)$)/i.test(u.hostname)
  )
    throw Error('Online checks need a public HTTPS product link using the standard port.')
  return u.origin + '/*'
}
export type Source = 'page' | 'online' | 'manual' | 'demo' | 'feed'
export type Point = {
  at: number
  price: number
  delivery: number | null
  list: number | null
  source: Source
}
export type Draft = {
  url: string
  name: string
  currency: string
  price: number
  delivery: number | null
  list: number | null
  target: number | null
  fixed: boolean
  notify: boolean
  identity?: string
  thumbnail?: string
}
export type Product = Omit<Draft, 'price' | 'delivery' | 'list'> & {
  id: string
  history: Point[]
  auto: boolean
  minDrop?: number
  attempted?: number
  error?: string
  illustration?: number
  version: number
}
export type Notice = {
  id: string
  product: string
  at: number
  before: number
  after: number
  target: boolean
  itemOnly: boolean
  read: boolean
}
export type State = { products: Product[]; alerts: Notice[]; hours: number; desktop: boolean }
export const empty = (): State => ({ products: [], alerts: [], hours: 6, desktop: true })
export const last = (p: Product) => p.history[p.history.length - 1]
export const total = (p: Point) => (p.delivery === null ? null : p.price + p.delivery)
export const amount = (p: Point) => total(p) ?? p.price
export const sameBasis = (a: Point, b: Point) => (a.delivery === null) === (b.delivery === null)
export const reached = (p: Product) => p.target !== null && (total(last(p)) ?? Infinity) <= p.target
export function delta(p: Product) {
  const cur = last(p)
  for (let i = p.history.length - 2; i >= 0; i--) {
    const old = p.history[i]
    if (!sameBasis(old, cur)) return null
    if (amount(old) !== amount(cur))
      return {
        before: amount(old),
        difference: amount(cur) - amount(old),
        percent: (amount(cur) / amount(old) - 1) * 100,
      }
  }
  return null
}
export function validDrop(value: number) {
  return Number.isInteger(value) && value >= 0 && value <= 99
}
export function shippingOffset(p: Product) {
  const cur = last(p)
  if (cur.delivery === null) return null
  for (let i = p.history.length - 2; i >= 0; i--) {
    const old = p.history[i]
    if (old.delivery === null) return null
    if (old.price === cur.price && old.delivery === cur.delivery) continue
    if (old.price <= cur.price || amount(old) > amount(cur)) return null
    return {
      saving: old.price - cur.price,
      extraDelivery: cur.delivery - old.delivery,
      difference: amount(cur) - amount(old),
    }
  }
  return null
}
export function assess(p: Product) {
  const cur = last(p)
  const previous = p.history.filter(
    (q) =>
      q.at >= cur.at - 30 * DAY &&
      q.at < cur.at &&
      new Date(q.at).toDateString() !== new Date(cur.at).toDateString(),
  )
  const days = new Set(previous.map((q) => new Date(q.at).toDateString())).size
  const low = days ? Math.min(...previous.map((q) => q.price)) : null
  const claimed =
    cur.list !== null && cur.list > cur.price ? (1 - cur.price / cur.list) * 100 : null
  const actual = low !== null ? (1 - cur.price / low) * 100 : null
  const gap = claimed !== null && actual !== null ? claimed - actual : 0
  const kind =
    cur.list !== null && cur.list <= cur.price
      ? 'invalid'
      : days < 3
        ? 'early'
        : claimed !== null && gap >= 5 - 1e-9
          ? 'caution'
          : actual !== null && actual > 0
            ? 'low'
            : 'neutral'
  return { days, low, claimed, actual, kind }
}
function verify(d: Draft) {
  const url = safeUrl(d.url)
  if (
    d.thumbnail &&
    (!/^data:image\/webp;base64,[a-zA-Z0-9+/=]+$/.test(d.thumbnail) || d.thumbnail.length > 11500)
  )
    throw Error('Invalid thumbnail.')
  if (!d.name.trim() || d.name.length > 180)
    throw Error('Choose a product name up to 180 characters.')
  if (!currencies.includes(d.currency)) throw Error('Choose a supported currency.')
  if (
    !validMoney(d.price, true) ||
    (d.delivery !== null && !validMoney(d.delivery)) ||
    (d.list !== null && !validMoney(d.list, true)) ||
    (d.target !== null && !validMoney(d.target, true))
  )
    throw Error('Check the price, delivery, reference price and target.')
  if (d.fixed && d.delivery === null)
    throw Error('Enter a delivery cost or turn off fixed delivery.')
  return url
}
export function create(
  state: State,
  d: Draft,
  source: Source,
  at = Date.now(),
  id = crypto.randomUUID() as string,
) {
  const url = verify(d)
  if (state.products.some((p) => p.url === url))
    throw Error('This link is already on your watchlist. Open that product to record a price.')
  if (state.products.length >= 80)
    throw Error('The watchlist is full. Remove an item to add another.')
  const { price, delivery, list, ...info } = d
  const p: Product = {
    ...info,
    url,
    name: d.name.trim(),
    id,
    history: [{ at, price, delivery, list, source }],
    auto: false,
    version: 1,
  }
  state.products.unshift(p)
  return p
}
export function record(state: State, p: Product, q: Point) {
  const old = last(p)
  if (q.at <= old.at) throw Error('This reading is older than the latest price.')
  if (
    !validMoney(q.price, true) ||
    (q.delivery !== null && !validMoney(q.delivery)) ||
    (q.list !== null && !validMoney(q.list, true))
  )
    throw Error('The shop returned an invalid price.')
  p.history.push(q)
  if (p.history.length > 800) p.history.shift()
  p.version++
  delete p.error
  if (!sameBasis(old, q) || amount(q) >= amount(old) || !p.notify) return
  const target = p.target
  if (target === null && (amount(old) - amount(q)) * 100 < (p.minDrop ?? 0) * amount(old)) return
  if (target !== null && (q.delivery === null || amount(old) <= target || amount(q) > target))
    return
  const event: Notice = {
    id: crypto.randomUUID(),
    product: p.id,
    at: q.at,
    before: amount(old),
    after: amount(q),
    target: target !== null,
    itemOnly: q.delivery === null,
    read: false,
  }
  state.alerts.unshift(event)
  state.alerts.splice(150)
  return event
}
export type Action =
  | { type: 'save'; draft: Draft; id?: string; version?: number; source: 'manual' | 'page' }
  | { type: 'preferences'; hours: number; desktop: boolean }
  | { type: 'toggle'; id: string; key: 'notify' | 'auto'; value: boolean }
  | { type: 'target'; id: string; value: number | null; minDrop?: number }
  | { type: 'delete'; id: string }
  | { type: 'read'; id?: string }
  | { type: 'clear' }
export function lookup(state: State, id: string) {
  const p = state.products.find((p) => p.id === id)
  if (!p) throw Error('This product is no longer tracked.')
  return p
}
export function change(state: State, a: Action) {
  switch (a.type) {
    case 'save': {
      const d = a.draft
      if (!a.id) return create(state, d, a.source).id
      const p = lookup(state, a.id)
      if (p.version !== a.version)
        throw Error('This product changed. Reopen it for the latest price.')
      if (verify(d) !== p.url || d.currency !== p.currency)
        throw Error('Track a different link or currency separately.')
      if (p.identity && d.identity && p.identity !== d.identity)
        throw Error('This appears to be a different product or variant.')
      Object.assign(p, {
        name: d.name.trim(),
        target: d.target,
        notify: d.notify,
        fixed: d.fixed,
        identity: p.identity || d.identity,
        thumbnail: d.thumbnail || p.thumbnail,
      })
      if (d.target !== null) p.minDrop = 0
      record(state, p, {
        at: Date.now(),
        price: d.price,
        delivery: d.delivery,
        list: d.list,
        source: a.source,
      })
      return p.id
    }
    case 'preferences':
      if (![1, 3, 6, 12, 24].includes(a.hours)) throw Error('Invalid check interval.')
      state.hours = a.hours
      state.desktop = a.desktop
      break
    case 'toggle': {
      const p = lookup(state, a.id)
      p[a.key] = a.value
      p.version++
      if (a.key === 'auto') {
        delete p.attempted
        delete p.error
      }
      break
    }
    case 'target': {
      const p = lookup(state, a.id)
      if (a.value !== null && !validMoney(a.value, true)) throw Error('Set a positive target.')
      const minimum = a.minDrop ?? 0
      if (!validDrop(minimum) || (a.value !== null && minimum > 0))
        throw Error('Choose a target total or a drop of 1–99%.')
      p.minDrop = minimum
      p.target = a.value
      p.notify = true
      p.version++
      break
    }
    case 'read':
      state.alerts.forEach((n) => {
        if (!a.id || a.id === n.id) n.read = true
      })
      break
    case 'clear':
      state.alerts = []
      break
    case 'delete':
      state.products = state.products.filter((p) => p.id !== a.id)
      state.alerts = state.alerts.filter((n) => n.product !== a.id)
      break
  }
}
export function noticeText(n: Notice, p: Product) {
  const fmt = (v: number) => money(v, p.currency)
  return (
    (n.itemOnly ? 'Item price' : 'Delivered price') +
    ' fell from ' +
    fmt(n.before) +
    ' to ' +
    fmt(n.after) +
    '.'
  )
}

export function feedRoot(base: string) {
  const u = new URL(base)
  originPattern(base)
  if (u.username || u.password || u.search || u.hash)
    throw Error('Use an HTTPS folder without credentials or query parameters.')
  return u.href.replace(/\/?$/, '/')
}
