import { type Product, type Point, DAY, last, safeUrl, validMoney } from './model'
import { match } from './online'

export async function feedKey(url: string) {
  const hash = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(safeUrl(url)))
  return Array.from(new Uint8Array(hash), (x) => x.toString(16).padStart(2, '0')).join('') + '.json'
}
export function mergeFeed(p: Product, raw: string) {
  const envelope = JSON.parse(raw)
  if (!Array.isArray(envelope?.entries) || envelope.entries.length > 800 || envelope.url !== p.url)
    throw Error('No matching product in the history feed.')
  const now = last(p).at
  const days = new Set(p.history.map((q) => new Date(q.at).toDateString()))
  const points: Point[] = []
  for (const entry of envelope.entries) {
    if (!entry || !Number.isSafeInteger(entry.at) || entry.at >= now || entry.at < now - 90 * DAY)
      continue
    if (
      !validMoney(entry.price, true) ||
      (entry.list !== null && !validMoney(entry.list, true)) ||
      (entry.delivery !== null && !validMoney(entry.delivery))
    )
      throw Error('Invalid price in feed.')
    const point = match(p, entry, entry.at)
    const key = new Date(point.at).toDateString()
    if (days.has(key)) continue
    days.add(key)
    // The user's present fixed delivery fee cannot be assumed for past dates.
    points.push({ ...point, delivery: entry.delivery, source: 'feed' })
  }
  if (points.length) {
    p.history = [...p.history, ...points].sort((a, b) => a.at - b.at).slice(-800)
    p.version++
  }
  return points.length
}
