// The site may launch fixed extension screens. It never receives product data.
export const SITE = 'https://priceguard.lknzmzd.com'
export const SITE_ACTIONS = ['watchlist', 'add', 'alerts', 'settings'] as const
export type Destination = (typeof SITE_ACTIONS)[number]
export const isDestination = (value: unknown): value is Destination =>
  SITE_ACTIONS.some((action) => action === value)
export const validCode = (value: unknown): value is string =>
  typeof value === 'string' &&
  /^[a-f0-9]{8}-[a-f0-9]{4}-4[a-f0-9]{3}-[89ab][a-f0-9]{3}-[a-f0-9]{12}$/.test(value)
export type SiteRequest = { action: 'pair' | 'disconnect' | 'status' | Destination; code: string }
export function fromWebsite(
  sender: chrome.runtime.MessageSender,
  input: unknown,
): input is SiteRequest {
  if (sender.id || !sender.tab || sender.frameId !== 0 || sender.origin !== SITE || !sender.url)
    return false
  try {
    const url = new URL(sender.url)
    if (url.origin !== SITE || url.pathname !== '/' || url.username || url.password) return false
  } catch {
    return false
  }
  if (!input || typeof input !== 'object' || Array.isArray(input)) return false
  const { code, action } = input as SiteRequest
  return (
    Object.keys(input).length === 2 &&
    validCode(code) &&
    (['pair', 'disconnect', 'status'].includes(action) || isDestination(action))
  )
}
export function screenURL(action: Destination) {
  if (!isDestination(action)) throw Error('Unknown screen')
  return action === 'watchlist' ? 'index.html' : 'index.html?view=' + action
}
export async function beginConnection() {
  const code = crypto.randomUUID()
  await chrome.storage.session.set({ siteInvite: { code, until: Date.now() + 300000 } })
  await chrome.tabs.create({ url: SITE + '/#connect=' + chrome.runtime.id + '.' + code })
}
export async function forgetWebsite() {
  await chrome.storage.session.remove('siteInvite')
  await chrome.storage.local.remove('siteAccess')
}
