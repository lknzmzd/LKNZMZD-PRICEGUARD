import './websiteWorker'
import {
  change,
  empty,
  lookup,
  noticeText,
  originPattern,
  feedRoot,
  record,
  type State,
  type Product,
} from './model'
import { restore } from './transfer'
import { fetchText, match, readHtml } from './online'
import type { Command, Result } from './bridge'
import { feedKey, mergeFeed } from './feed'

const alarm = 'pg:check'
const ensure = async () => {
  if (!(await chrome.alarms.get(alarm))) await chrome.alarms.create(alarm, { periodInMinutes: 15 })
}
chrome.runtime.onInstalled.addListener(ensure)
chrome.runtime.onStartup.addListener(ensure)
void ensure()
void chrome.storage.local.setAccessLevel({ accessLevel: 'TRUSTED_CONTEXTS' })
const read = async (): Promise<State> =>
  ((await chrome.storage.local.get('watch')).watch as State | undefined) ?? empty()
let writes = Promise.resolve()
function transaction(fn: (state: State) => string | void | Promise<string | void>) {
  const next = writes.then(async () => {
    const state = await read()
    const previous = state.alerts[0]?.id
    const id = await fn(state)
    await chrome.storage.local.set({ watch: state })
    const count = state.alerts.filter((n) => !n.read).length
    await chrome.action.setBadgeBackgroundColor({ color: '#265ae9' }).catch(() => {})
    await chrome.action.setBadgeText({ text: count ? String(count) : '' }).catch(() => {})
    const n = state.alerts[0]
    if (state.desktop && n && !n.read && n.id !== previous) {
      const p = lookup(state, n.product)
      await chrome.notifications
        .create('pg:' + p.id, {
          type: 'basic',
          iconUrl: 'icons/128.png',
          title: (n.target ? 'Target reached · ' : 'Price drop · ') + p.name,
          message: noticeText(n, p),
        })
        .catch(() => {})
    }
    return { state, id: id || undefined }
  })
  writes = next.then(
    () => {},
    () => {},
  )
  return next
}
const allowed = (origin: string) => chrome.permissions.contains({ origins: [origin] })
async function releaseUnused(url: string) {
  let origin: string
  try {
    origin = originPattern(url)
  } catch {
    return
  }
  if (!(await read()).products.some((p) => p.auto && originPattern(p.url) === origin))
    await chrome.permissions.remove({ origins: [origin] }).catch(() => {})
}
const checking = new Map<string, Promise<boolean>>()
function check(p: Product) {
  const pending = checking.get(p.id)
  if (pending) return pending
  const task = (async () => {
    let offer: ReturnType<typeof readHtml> | undefined,
      problem = ''
    try {
      const live = (await read()).products.find((q) => q.id === p.id)
      if (!live?.auto || live.version !== p.version) return false
      if (!(await allowed(originPattern(p.url))))
        throw Error('Store permission was removed. Turn automatic checks off and on to reconnect.')
      offer = readHtml(await fetchText(p.url), p.url)
      match(p, offer)
    } catch (e) {
      problem =
        e instanceof TypeError
          ? 'Could not reach this shop. Check your connection or open the listing.'
          : (e as Error).message
    }
    let success = false
    await transaction((state) => {
      const current = state.products.find((item) => item.id === p.id)
      if (!current?.auto || current.version !== p.version) return
      current.attempted = Date.now()
      if (problem || !offer) {
        current.error = problem
        return
      }
      record(state, current, match(current, offer))
      if (offer.identity) current.identity = offer.identity
      success = true
    })
    return success
  })().finally(() => checking.delete(p.id))
  checking.set(p.id, task)
  return task
}
async function scan(id?: string, scheduled = false) {
  const state = await read()
  const queue = state.products
    .filter(
      (p) =>
        p.auto &&
        (!id || p.id === id) &&
        (!scheduled || Date.now() - (p.attempted || 0) >= state.hours * 3600000 - 30000),
    )
    .sort((a, b) => (a.attempted ?? 0) - (b.attempted ?? 0))
    .slice(0, scheduled ? 20 : 80)
  if (!queue.length) return 'Enable online checks for a product first.'
  let done = 0
  const origins = new Map<string, Product[]>()
  for (const p of queue) {
    const host = new URL(p.url).origin
    origins.set(host, [...(origins.get(host) ?? []), p])
  }
  const batches = [...origins.values()]
  async function run() {
    while (batches.length) {
      for (const p of batches.shift()!) {
        if (await check(p)) done++
      }
    }
  }
  await Promise.all([run(), run(), run()])
  return done === queue.length
    ? done === 1
      ? 'Price checked.'
      : done + ' prices checked.'
    : done + ' of ' + queue.length + ' updated. Review flagged products.'
}
chrome.alarms.onAlarm.addListener((a) => {
  if (a.name === alarm) void scan(undefined, true)
})
chrome.notifications.onClicked.addListener((id) => {
  if (!id.startsWith('pg:')) return
  void chrome.tabs.create({
    url: chrome.runtime.getURL('index.html') + '#' + encodeURIComponent(id.slice(3)),
  })
  void chrome.notifications.clear(id)
  void transaction((state) => {
    const latest = state.alerts.find((n) => n.product === id.slice(3))
    if (latest) latest.read = true
  })
})
chrome.permissions.onRemoved.addListener(({ origins }) => {
  if (!origins?.length) return
  void transaction(async (state) => {
    for (const p of state.products.filter((p) => p.auto)) {
      if (!(await allowed(originPattern(p.url)))) {
        p.auto = false
        p.version++
        p.error = 'Automatic checks stopped because access was removed.'
      }
    }
  })
})
async function handle(cmd: Command): Promise<Result> {
  if (cmd.type === 'state') return { state: await read() }
  if (cmd.type === 'restore') {
    let message = ''
    const result = await transaction((state) => {
      message = restore(state, cmd.raw)
    })
    return { ...result, message }
  }
  if (cmd.type === 'check') {
    const message = await scan(cmd.id)
    return { state: await read(), message }
  }
  if (cmd.type === 'history') {
    const base = feedRoot(cmd.endpoint)
    if (!(await allowed(originPattern(base)))) throw Error('History access was not approved.')
    try {
      const item = lookup(await read(), cmd.id)
      const payload = await fetchText(base + (await feedKey(item.url)), 500000)
      let count = 0
      const result = await transaction((state) => {
        count = mergeFeed(lookup(state, cmd.id), payload)
      })
      return {
        ...result,
        message: count + ' earlier ' + (count === 1 ? 'day' : 'days') + ' added.',
      }
    } finally {
      await releaseUnused(base)
    }
  }
  let release = ''
  const result = await transaction(async (state) => {
    if (cmd.type === 'toggle' && cmd.key === 'auto') {
      const url = lookup(state, cmd.id).url
      if (cmd.value && !(await allowed(originPattern(url))))
        throw Error('Approve store access to enable checks.')
      if (!cmd.value) release = url
    }
    if (cmd.type === 'delete') release = lookup(state, cmd.id).url
    return change(state, cmd)
  })
  if (release) await releaseUnused(release)
  if (cmd.type === 'toggle' && cmd.key === 'auto' && cmd.value) {
    const message = await scan(cmd.id)
    return { state: await read(), message }
  }
  return result
}
chrome.runtime.onMessage.addListener((cmd: Command, sender, send) => {
  if (sender.id !== chrome.runtime.id || !sender.url?.startsWith(chrome.runtime.getURL('')))
    return false
  handle(cmd).then(send, (e) => send({ error: e.message }))
  return true
})
