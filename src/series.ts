import { DAY, last, total, type Product } from './model'
export type Sample = { at: number; price: number }
export function series(p: Product, range: number, delivered: boolean) {
  const end = last(p).at,
    start = end - range * DAY
  const groups: Sample[][] = []
  let group: Sample[] = [],
    missing = 0
  for (const q of p.history) {
    if (q.at <= start) continue
    const price = delivered ? total(q) : q.price
    if (price === null) {
      missing++
      group = []
      continue
    }
    if (!group.length) groups.push(group)
    group.push({ at: q.at, price })
  }
  const points = groups.flat()
  const amounts = points.map((point) => point.price)
  const stats = amounts.length
    ? {
        lowest: Math.min(...amounts),
        highest: Math.max(...amounts),
        avg: Math.round(amounts.reduce((sum, v) => sum + v, 0) / amounts.length),
      }
    : null
  return { groups, points, missing, start, end, stats }
}
