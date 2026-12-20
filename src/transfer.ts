import {
  asInput,
  create,
  empty,
  safeUrl,
  total,
  validMoney,
  validDrop,
  type Point,
  type Product,
  type State,
} from './model'

export const MAX_BACKUP = 8 * 1024 * 1024
const format = 'priceguard.watchlist.v1'
export function backup(state: State) {
  const products = state.products.map(
    ({ url, name, currency, fixed, history, identity, target, notify, minDrop }) => ({
      url,
      name,
      currency,
      fixed,
      history,
      identity,
      target,
      notify,
      minDrop: minDrop ?? 0,
    }),
  )
  return JSON.stringify({ format, products })
}

function validateHistory(input: unknown): Point[] {
  if (!Array.isArray(input) || !input.length || input.length > 800)
    throw Error('Each product must have 1–800 readings.')
  let previous = 0
  return input.map((row) => {
    if (
      !row ||
      !Number.isSafeInteger(row.at) ||
      row.at <= previous ||
      row.at > Date.now() ||
      !validMoney(row.price, true) ||
      (row.delivery !== null && !validMoney(row.delivery)) ||
      (row.list !== null && !validMoney(row.list, true)) ||
      !['manual', 'page', 'online', 'demo', 'feed'].includes(row.source)
    ) {
      throw Error('A price, source or timestamp in the backup is invalid.')
    }
    const { price, delivery, list, at, source } = row
    previous = at
    return { price, delivery, list, at, source }
  })
}

// Build a separate list first. An invalid record cannot cause a partial restore.
export function readBackup(raw: string, current: State) {
  if (typeof raw !== 'string' || new TextEncoder().encode(raw).length > MAX_BACKUP)
    throw Error('Choose a PriceGuard backup of up to 8 MB.')
  let data
  try {
    data = JSON.parse(raw)
  } catch {
    throw Error('Choose a valid PriceGuard JSON file.')
  }
  if (data?.format !== format || !Array.isArray(data.products) || data.products.length > 80)
    throw Error('Unsupported PriceGuard backup.')
  const temp = empty()
  const urls = new Set(current.products.map((p) => p.url))
  let skipped = 0
  for (const entry of data.products) {
    if (
      !entry ||
      typeof entry.url !== 'string' ||
      typeof entry.name !== 'string' ||
      typeof entry.currency !== 'string' ||
      typeof entry.notify !== 'boolean' ||
      typeof entry.fixed !== 'boolean' ||
      (entry.identity !== undefined &&
        (typeof entry.identity !== 'string' || entry.identity.length > 1024)) ||
      !validDrop(entry.minDrop ?? 0) ||
      (entry.target !== null && entry.minDrop > 0)
    )
      throw Error('A product or alert rule in this backup is invalid.')
    const { name, currency, notify, fixed, identity, target } = entry
    const history = validateHistory(entry.history)
    const { price, delivery, list, at, source } = history.at(-1)!
    const url = safeUrl(entry.url)
    // An imported watch always gets a new ID and starts with online checks disabled.
    const staging = empty()
    const item = create(
      staging,
      { url, name, currency, notify, fixed, identity, target, price, delivery, list },
      source,
      at,
    )
    if (urls.has(url)) {
      skipped++
      continue
    }
    urls.add(url)
    item.history = history
    item.minDrop = entry.minDrop ?? 0
    temp.products.push(item)
  }
  if (temp.products.length + current.products.length > 80)
    throw Error('This backup would exceed the 80-product limit. Remove some watches first.')
  return { products: temp.products, skipped }
}
export function restore(state: State, raw: string) {
  const { products, skipped } = readBackup(raw, state)
  state.products.unshift(...products)
  return products.length + ' imported · ' + skipped + ' duplicates skipped'
}

// Protect formula-like values when the CSV is opened in spreadsheet software.
const cell = (value: string) => {
  const literal = /^[\s\u0000-\u001f]*[=+@\-]/.test(value) ? "'" + value : value
  return '"' + literal.replaceAll('"', '""') + '"'
}
export function historyCSV(p: Product) {
  const header = [
    'Product',
    'Product URL',
    'Recorded (UTC)',
    'Currency',
    'Item price',
    'Delivery',
    'Delivered total',
    'Reference price',
    'Source',
  ]
  const rows = p.history.map((q) => [
    p.name,
    p.url,
    new Date(q.at).toISOString(),
    p.currency,
    ...[q.price, q.delivery, total(q), q.list].map((value) => asInput(value, p.currency)),
    q.source,
  ])
  return '\uFEFF' + [header, ...rows].map((row) => row.map(cell).join(',')).join('\r\n') + '\r\n'
}
export function saveLocal(name: string, text: string, mime: string) {
  const link = document.createElement('a')
  link.download = name
  link.href = URL.createObjectURL(new Blob([text], { type: mime + ';charset=utf-8' }))
  try {
    link.click()
  } finally {
    setTimeout(() => URL.revokeObjectURL(link.href), 30000)
  }
}
