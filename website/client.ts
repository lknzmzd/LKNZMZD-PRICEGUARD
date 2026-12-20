import { SITE, isDestination, validCode, type SiteRequest } from '../src/site'
import { money, parseMoney } from '../src/model'

const get = <T extends HTMLElement = HTMLElement>(id: string) => document.getElementById(id) as T
const select = (css: string) => document.querySelectorAll<HTMLElement>(css)
const pair = get<HTMLDialogElement>('connect'),
  install = get<HTMLDialogElement>('install')
const confirm = get<HTMLButtonElement>('confirm')
const localKey = 'priceguard.link.v1'
type Link = { id: string; code: string }
const production = location.origin === SITE && location.pathname === '/' && window.top === window
function parseLink(text: string | null): Link | undefined {
  if (!text) return
  const parts = text.split('.')
  if (parts.length === 2 && /^[a-p]{32}$/.test(parts[0]) && validCode(parts[1]))
    return { id: parts[0], code: parts[1] }
}
function stored() {
  if (!production) return
  try {
    return parseLink(localStorage.getItem(localKey))
  } catch {
    return
  }
}
let active = stored(),
  invite: Link | undefined,
  busy = false
let timeout: number
function toast(message: string) {
  const box = get('toast')
  box.textContent = message
  box.hidden = false
  clearTimeout(timeout)
  timeout = window.setTimeout(() => (box.hidden = true), 4200)
}
function show(dialog: HTMLDialogElement) {
  if (dialog.open) return
  for (const el of [install, pair]) if (el.open) el.close()
  dialog.showModal()
}
function closeMenu() {
  get('nav').classList.remove('visible')
  get('open-nav').setAttribute('aria-expanded', 'false')
}
get('open-nav').addEventListener('click', () => {
  const expanded = get('nav').classList.toggle('visible')
  get('open-nav').setAttribute('aria-expanded', String(expanded))
})
select('nav a').forEach((el) => el.addEventListener('click', closeMenu))
document.addEventListener('keydown', (e) => {
  if (e.key === 'Escape') closeMenu()
})
select('[data-install]').forEach((el) => el.addEventListener('click', () => show(install)))
select('[data-download]').forEach((el) =>
  el.addEventListener('click', () => {
    if (!install.open) show(install)
  }),
)
select('[data-close]').forEach((el) =>
  el.addEventListener('click', () => el.closest('dialog')?.close()),
)
for (const el of [install, pair])
  el.addEventListener('click', (e) => {
    if (e.target === el) {
      const box = el.getBoundingClientRect()
      if (
        e.clientX < box.left ||
        e.clientX > box.right ||
        e.clientY < box.top ||
        e.clientY > box.bottom
      )
        el.close()
    }
  })

function update() {
  document.body.classList.toggle('linked', !!active)
  document.querySelector('.connection span')!.textContent = active
    ? 'Open watchlist'
    : 'Connect extension'
  document.querySelector('#status span')!.textContent = active ? 'Connected' : 'Connect extension'
}
function connection(message = '') {
  const pending = !!invite
  get('instructions').hidden = pending || !!active
  get('manage').hidden = pending || !active
  confirm.hidden = !pending
  get('connect-title').textContent = pending
    ? 'Allow website shortcuts?'
    : active
      ? 'Extension connected'
      : 'Connect extension'
  get('connect-info').textContent = pending
    ? 'This lets PriceGuard open four screens in your extension. It cannot read your products, alerts or price history.'
    : active
      ? 'Shortcuts are available in this Chrome profile. Disconnecting leaves your saved products intact.'
      : production
        ? 'Start in PriceGuard 1.2 or newer. No account or extension ID is needed.'
        : 'This is a preview. Website shortcuts work only at priceguard.lknzmzd.com in desktop Chrome. The demo and downloads work here.'
  get('pair-error').hidden = !message
  get('pair-error').textContent = message
  show(pair)
}
async function request(link: Link, action: SiteRequest['action']) {
  if (!production || !window.chrome?.runtime?.sendMessage)
    throw Error('Use desktop Chrome with PriceGuard installed.')
  let timer: number | undefined
  try {
    const result = await Promise.race([
      chrome.runtime.sendMessage(link.id, { code: link.code, action }),
      new Promise<never>((_, reject) => {
        timer = window.setTimeout(() => reject(Error('Timeout')), 4500)
      }),
    ])
    return result as { ok?: boolean; grant?: string }
  } finally {
    window.clearTimeout(timer)
  }
}
function clear() {
  active = undefined
  if (production)
    try {
      localStorage.removeItem(localKey)
    } catch {
      /* Storage blocked */
    }
  update()
}
async function launch(route: string) {
  if (busy || !isDestination(route)) return
  if (!active) {
    connection()
    return
  }
  busy = true
  try {
    const response = await request(active, route)
    if (!response?.ok) {
      const check = await request(active, 'status')
      if (check?.ok) {
        toast('Wait a moment before opening another screen.')
        return
      }
      throw Error('Disconnected')
    }
    pair.close()
    toast('Opened in PriceGuard.')
  } catch {
    clear()
    connection('The extension is unavailable. Reconnect from Settings in the extension.')
  } finally {
    busy = false
  }
}
select('[data-open]').forEach((b) =>
  b.addEventListener('click', (e) => {
    if (e.isTrusted) void launch(b.dataset.open!)
  }),
)
select('[data-connect]').forEach((b) =>
  b.addEventListener('click', (e) => {
    if (!e.isTrusted) return
    if (active && b.classList.contains('connection') && !invite) void launch('watchlist')
    else connection()
  }),
)
confirm.addEventListener('click', async (e) => {
  if (!invite || busy || !e.isTrusted) return
  busy = true
  confirm.disabled = true
  const pending = invite
  try {
    const result = await request(pending, 'pair')
    if (!result?.ok || !validCode(result.grant)) throw Error('Pairing declined')
    invite = undefined
    active = { id: pending.id, code: result.grant }
    try {
      localStorage.setItem(localKey, active.id + '.' + active.code)
    } catch {
      await request(active, 'disconnect').catch(() => {})
      clear()
      connection('Enable storage for this site and reconnect.')
      return
    }
    update()
    pair.close()
    get('shortcuts').scrollIntoView()
    toast('Connected. Choose a shortcut to get started.')
  } catch {
    invite = undefined
    connection(
      'This link expired or the extension is unavailable. Start a fresh connection from PriceGuard settings.',
    )
  } finally {
    busy = false
    confirm.disabled = false
  }
})
get('unlink').addEventListener('click', async (e) => {
  if (!active || busy || !e.isTrusted) return
  busy = true
  let done = false
  try {
    done = !!(await request(active, 'disconnect'))?.ok
  } catch {
    /* Also remove the local copy. */
  }
  clear()
  pair.close()
  busy = false
  toast(
    done
      ? 'Website disconnected.'
      : 'Website link removed. Check PriceGuard settings to revoke access.',
  )
})
async function refresh() {
  if (busy || !production || invite) return
  const saved = stored()
  if (!saved) {
    clear()
    return
  }
  try {
    if (!(await request(saved, 'status'))?.ok) throw Error()
    if (stored()?.code === saved.code) {
      active = saved
      update()
    }
  } catch {
    if (stored()?.code === saved.code) clear()
  }
}
if (location.hash.startsWith('#connect=')) {
  if (production) invite = parseLink(location.hash.slice(9))
  history.replaceState(null, '', location.pathname)
  connection(invite ? '' : 'Use Connect website in PriceGuard settings to get a new link.')
}
update()
window.addEventListener('focus', refresh)
window.addEventListener('storage', (e) => {
  if (e.key === localKey) {
    active = stored()
    update()
    if (pair.open && !invite) connection()
  }
})
void refresh()

// The public illustration is interactive but deliberately independent of any watchlist.
const sample = [
  299, 299, 289, 289, 289, 299, 309, 309, 299, 289, 289, 279, 279, 269, 269, 279, 289, 289, 279,
  269, 259, 259, 269, 279, 279, 269, 269, 279, 279, 249,
]
const chart = get('trend'),
  dot = get('mark')
let values: number[] = [],
  at = -1,
  days = 30
const y = (price: number) => 9 + (320 - price) * 1.35
const x = (i: number) => 42 + (349 * i) / (values.length - 1)
function drawMark(i = -1) {
  at = i
  const j = i < 0 ? values.length - 1 : i
  dot.setAttribute('transform', 'translate(' + x(j) + ' ' + y(values[j]) + ')')
  get('reading').textContent =
    i === -1 ? days + '-day low · €' + Math.min(...values) : 'Day ' + (j + 1) + ' · €' + values[j]
}
function graph(n: number) {
  days = n
  values =
    n === 90
      ? [
          ...Array.from({ length: 60 }, (_, i) =>
            Math.round(300 + Math.sin(i * 0.48) * 7 + Math.sin(i * 0.2) * 9),
          ),
          ...sample,
        ]
      : sample.slice(-n)
  const line = values.map((p, i) => (i ? 'L' : 'M') + x(i) + ' ' + y(p)).join(' ')
  get('line').setAttribute('d', line)
  get('shade').setAttribute('d', line + ' L391 117 L42 117Z')
  get('range').textContent = n - 1 + ' days ago'
  chart.setAttribute(
    'aria-label',
    n +
      ' day sample item price. Lowest €' +
      Math.min(...values) +
      ', highest €' +
      Math.max(...values) +
      '. Use the arrow keys to explore.',
  )
  select('[data-days]').forEach((b) =>
    b.setAttribute('aria-pressed', String(Number(b.dataset.days) === n)),
  )
  drawMark()
}
select('[data-days]').forEach((b) =>
  b.addEventListener('click', () => graph(Number(b.dataset.days))),
)
chart.addEventListener('pointermove', (e) => {
  const rect = chart.getBoundingClientRect(),
    pos = (((e.clientX - rect.left) / rect.width) * 400 - 42) / 349
  drawMark(Math.max(0, Math.min(values.length - 1, Math.round(pos * (values.length - 1)))))
})
chart.addEventListener('pointerleave', () => drawMark())
chart.addEventListener('blur', () => drawMark())
chart.addEventListener('keydown', (e) => {
  if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') {
    e.preventDefault()
    drawMark(
      Math.max(
        0,
        Math.min(
          values.length - 1,
          (at === -1 ? values.length - 1 : at) + (e.key === 'ArrowLeft' ? -1 : 1),
        ),
      ),
    )
  }
})
graph(30)
const fields = Array.from(document.querySelectorAll<HTMLInputElement>('[data-calc]'))
function calculate() {
  const v = fields.map((f) => parseMoney(f.value, 'EUR'))
  const output = get('summary')
  const amount = (a: number) => (v[a] === null || v[a + 2] === null ? null : v[a]! + v[a + 2]!)
  const old = amount(0),
    now = amount(1)
  const fmt = (n: number) => money(n, 'EUR')
  get('before').textContent = old === null ? '—' : fmt(old)
  get('now').textContent = now === null ? '—' : fmt(now)
  output.classList.toggle('good', old !== null && now !== null && now < old)
  output.textContent =
    old === null || now === null
      ? 'Enter each amount. Use 0 for free delivery.'
      : old === now
        ? 'The delivered price is unchanged.'
        : old < now
          ? 'You pay ' + fmt(now - old) + ' more with delivery.'
          : 'You save ' + fmt(old - now) + ' with delivery.'
}
fields.forEach((f) => f.addEventListener('input', calculate))
calculate()
