import { useEffect, useState } from 'react'
import { createRoot } from 'react-dom/client'
import { ArrowUpRight, CircleCheck, ShoppingBag } from 'lucide-react'
import { type Product, domain, safeUrl } from './model'
import { collect, extract, type Offer } from './extract'
import { call, openWatch } from './bridge'
import { Brand, Entry } from './forms'
import { SITE, beginConnection } from './site'
import './style.css'

async function detect() {
  const [tab] = await chrome.tabs.query({ currentWindow: true, active: true })
  if (tab.id === undefined || !tab.url || !/^https?:/.test(tab.url))
    throw Error('Open a product page to add it, or add a link from your watchlist.')
  if (new URL(tab.url).origin === SITE) return null
  const url = safeUrl(tab.url)
  const [{ result }] = await chrome.scripting.executeScript({
    target: { tabId: tab.id },
    func: collect,
  })
  if (!result || safeUrl(result.url) !== url)
    throw Error('The active page changed. Reopen PriceGuard.')
  const { state } = await call({ type: 'state' })
  const p = state.products.find((item) => item.url === url)
  let offer: Offer | undefined,
    warning = ''
  try {
    offer = extract(result.data, url)
    if (p && (p.currency !== offer.currency || (p.identity && p.identity !== offer.identity)))
      throw Error('Product or currency mismatch. Check the listing before recording any price.')
  } catch (e) {
    warning = (e as Error).message
    offer = undefined
  }
  return { url, p, offer, title: result.data.title, warning, thumbnail: result.thumbnail }
}
function Popup() {
  const [data, setData] = useState<{
    url: string
    p?: Product
    offer?: Offer
    title?: string
    thumbnail?: string
    warning: string
  }>()
  const [isWebsite, setWebsite] = useState(false)
  const [error, setError] = useState(''),
    [saved, setSaved] = useState('')
  useEffect(() => {
    detect().then(
      (result) => (result ? setData(result) : setWebsite(true)),
      (e) => setError(e.message),
    )
  }, [])
  return (
    <div className="popup">
      <div className="row">
        <Brand />
        <button className="textbtn" onClick={() => openWatch(saved || data?.p?.id)}>
          Watchlist <ArrowUpRight size={16} />
        </button>
      </div>
      {isWebsite && !error ? (
        <div className="welcome">
          <CircleCheck />
          <h2>Connect PriceGuard</h2>
          <p>
            Open your watchlist, alerts and settings from this website. The website cannot read your
            shopping history.
          </p>
          <button
            className="primary"
            onClick={() =>
              beginConnection().catch(() => setError('Reopen the extension to connect.'))
            }
          >
            Connect website
          </button>
        </div>
      ) : saved || error ? (
        <div className="welcome">
          {saved ? <CircleCheck /> : <ShoppingBag />}
          <h2>{saved ? 'Saved to watchlist' : 'Track a product'}</h2>
          <p>
            {error ||
              (data?.p?.auto
                ? 'Automatic checks are enabled.'
                : 'Enable online checks in your watchlist to monitor prices between visits.')}
          </p>
          <button className="primary" onClick={() => openWatch(saved)}>
            Open watchlist
          </button>
        </div>
      ) : data ? (
        <>
          <h3>
            {data.p ? 'Update price' : 'Track product'} · {domain(data.url)}
          </h3>
          <p className={data.warning ? 'warning' : ''}>
            {data.warning || 'Check the variant, price and delivery cost before saving.'}
          </p>
          <Entry
            popup
            p={data.p}
            offer={data.offer}
            url={data.url}
            title={data.title}
            thumbnail={data.thumbnail}
            submit={async (a) => {
              const r = await call(a)
              setSaved(r.id!)
            }}
          />
        </>
      ) : (
        <p>Checking this page…</p>
      )}
    </div>
  )
}
createRoot(document.getElementById('root')!).render(<Popup />)
