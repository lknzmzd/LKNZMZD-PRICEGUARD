import { useEffect, useState } from 'react'
import { ExternalLink, Link2, Unlink } from 'lucide-react'
import { beginConnection, forgetWebsite, SITE, validCode } from './site'
export function SiteSettings() {
  const [active, setActive] = useState(false)
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  useEffect(() => {
    void chrome.storage.local
      .get('siteAccess')
      .then((data) => setActive(validCode(data.siteAccess)))
    function changed(data: Record<string, chrome.storage.StorageChange>, area: string) {
      if (area === 'local' && data.siteAccess) setActive(validCode(data.siteAccess.newValue))
    }
    chrome.storage.onChanged.addListener(changed)
    return () => chrome.storage.onChanged.removeListener(changed)
  }, [])
  async function start(disconnect = false) {
    setBusy(true)
    setError('')
    try {
      if (disconnect) {
        await forgetWebsite()
        setActive(false)
      } else await beginConnection()
    } catch {
      setError('Could not update the connection. Reload PriceGuard and try again.')
    } finally {
      setBusy(false)
    }
  }
  return (
    <div className="backups">
      <h3>
        <Link2 />
        Website shortcuts
      </h3>
      <p>
        {active
          ? 'Connected to priceguard.lknzmzd.com in this Chrome profile.'
          : 'Connect priceguard.lknzmzd.com to open PriceGuard from the website.'}{' '}
        The site can open extension screens. Your saved products, prices and alerts stay private.
      </p>
      <div className="actions">
        {active && (
          <button className="primary" onClick={() => chrome.tabs.create({ url: SITE })}>
            <ExternalLink />
            Open website
          </button>
        )}
        <button
          className={active ? 'secondary' : 'primary'}
          disabled={busy}
          onClick={() => start()}
        >
          <Link2 />
          {active ? 'Reconnect' : 'Connect website'}
        </button>
        {active && (
          <button className="secondary" disabled={busy} onClick={() => start(true)}>
            <Unlink />
            Disconnect
          </button>
        )}
      </div>
      {error && <p role="alert">{error}</p>}
    </div>
  )
}
