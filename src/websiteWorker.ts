import { fromWebsite, forgetWebsite, screenURL, type SiteRequest } from './site'

let lastOpen = 0
async function handleSite({ action, code }: SiteRequest) {
  if (action === 'pair') {
    const { siteInvite } = (await chrome.storage.session.get('siteInvite')) as {
      siteInvite?: { code: string; until: number }
    }
    if (!siteInvite || siteInvite.code !== code || Date.now() >= siteInvite.until) return false
    await chrome.storage.session.remove('siteInvite')
    const grant = crypto.randomUUID()
    await chrome.storage.local.set({ siteAccess: grant })
    return grant
  }
  if ((await chrome.storage.local.get('siteAccess')).siteAccess !== code) return false
  if (action === 'status') return true
  if (action === 'disconnect') {
    await forgetWebsite()
    return true
  }
  if (Date.now() - lastOpen < 800) return false
  lastOpen = Date.now()
  await chrome.tabs.create({ url: chrome.runtime.getURL(screenURL(action)) })
  return true
}
// Serialize attempts so a temporary code can be redeemed only once.
let pending = Promise.resolve()
chrome.runtime.onMessageExternal.addListener((request: unknown, sender, send) => {
  if (!fromWebsite(sender, request)) return false
  pending = pending
    .then(() => handleSite(request))
    .then(
      (result) => {
        if (typeof result === 'string') send({ ok: true, grant: result })
        else send({ ok: result })
      },
      () => send({ ok: false }),
    )
    .catch(() => {})
  return true
})
