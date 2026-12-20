import { createRoot } from 'react-dom/client'
import { create, DAY, empty, last, record, change, lookup } from './model'
import { restore } from './transfer'
import { Dashboard } from './dashboard'
import { Illustration } from './art'
import type { Command, Result } from './bridge'

function examples() {
  const state = empty()
  const items: [string, string, number, number, number, number | null, number[]][] = [
    [
      'Sony WH-1000XM5',
      'amazon.de',
      249,
      4.99,
      349,
      240,
      [
        299, 299, 289, 289, 289, 299, 309, 309, 299, 289, 289, 279, 279, 269, 269, 279, 289, 289,
        279, 269, 259, 259, 269, 279, 279, 269, 269, 279, 279, 249,
      ],
    ],
    ['Nike Air Max 90', 'nike.com', 119.99, 0, 149.99, 120, [134.99, 129.99, 129.99, 119.99]],
    ['Apple Watch Series 10', 'apple.com', 399, 0, 449, 379, [429, 409, 409, 379, 399]],
    ['Fujifilm X100VI', 'foto-erhardt.de', 1799, 0, 0, null, [1799]],
    ['Stanley Quencher H2.0', 'stanley1913.com', 42, 3.5, 50, null, [48, 50, 45, 42]],
    ['Marshall Acton III', 'mediamarkt.de', 219, 0, 279, 200, [249, 229, 199, 219]],
  ]
  const now = Date.now() - 3 * 60000
  for (let i = items.length - 1; i >= 0; i--) {
    const [name, shop, v, delivery, list, target, seq] = items[i]
    const cents = (x: number) => Math.round(x * 100)
    const p = create(
      state,
      {
        name,
        url: 'https://' + shop + '/demo-' + i,
        price: cents(v),
        delivery: cents(delivery),
        currency: 'EUR',
        list: cents(list) || null,
        target: target ? cents(target) : null,
        notify: true,
        fixed: false,
      },
      'demo',
      now,
      'example' + i,
    )
    p.illustration = i
    p.history = Array.from({ length: 90 }, (_, j) => {
      const day = 89 - j
      const value =
        day < seq.length
          ? seq[seq.length - 1 - day]
          : seq[0] * (1 + (Math.floor((day + 3) / 6) % 4) * 0.025)
      return { ...last(p), at: now - day * DAY, price: cents(value) }
    })
    if ([1, 4].includes(i))
      state.alerts.unshift({
        id: 'alert' + i,
        product: p.id,
        at: now,
        before: cents(seq[seq.length - 2] + delivery),
        after: cents(v + delivery),
        target: i === 1,
        itemOnly: false,
        read: false,
      })
  }
  return state
}
let state = examples()
async function send(
  a: Command | { type: 'drop'; id: string } | { type: 'reset' },
): Promise<Result> {
  let id: string | undefined,
    message = ''
  const draft = structuredClone(state)
  if (a.type === 'reset') {
    state = examples()
    return { state, message: 'Sample data restored.' }
  }
  if (a.type === 'restore') message = restore(draft, a.raw)
  else if (a.type === 'drop') {
    const p = lookup(draft, a.id),
      old = last(p)
    if (old.price === 1) throw Error('This item is at its lowest possible price.')
    const alert = record(draft, p, {
      ...old,
      price: Math.max(1, Math.floor(old.price * 0.9)),
      at: Date.now(),
      source: 'demo',
    })
    message = alert
      ? 'Price dropped. You have a new alert.'
      : 'Price dropped. No alert matched your settings.'
  } else if (
    a.type === 'history' ||
    a.type === 'check' ||
    (a.type === 'toggle' && a.key === 'auto')
  )
    throw Error('Online checks are available in the Chrome extension.')
  else if (a.type !== 'state') id = change(draft, a) || undefined
  state = draft
  return { state, id, message }
}
createRoot(document.getElementById('root')!).render(
  <Dashboard initial={state} send={send} Art={Illustration} />,
)
