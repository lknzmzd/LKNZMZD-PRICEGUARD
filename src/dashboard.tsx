import { useEffect, useRef, useState, type ComponentType } from 'react'
import {
  ArrowDownRight,
  ArrowUpRight,
  ArrowLeft,
  Bell,
  BellOff,
  Bookmark,
  Check,
  ChevronRight,
  CircleAlert,
  Clock3,
  Download,
  Ellipsis,
  ExternalLink,
  History,
  Package,
  PenLine,
  Plus,
  RefreshCw,
  RotateCcw,
  Search,
  Settings,
  ShieldCheck,
  SlidersHorizontal,
  Tag,
  Trash2,
  TrendingDown,
  Truck,
  X,
  Zap,
} from 'lucide-react'
import {
  type State,
  type Product,
  last,
  assess,
  money,
  domain,
  delta,
  noticeText,
  reached,
  shippingOffset,
  total,
  originPattern,
  feedRoot,
  amount,
} from './model'
import { type Command, type Result } from './bridge'
import { Brand, Entry, Modal, Switch, Target } from './forms'
import { Chart } from './Chart'
import { Backup } from './Backup'
import { saveLocal, historyCSV } from './transfer'
import { SiteSettings } from './SiteSettings'
import './style.css'

type Action = Command | { type: 'reset' } | { type: 'drop'; id: string }
type Props = {
  initial: State
  send: (a: Action) => Promise<Result>
  Art?: ComponentType<{ index: number }>
}
type View = 'Watchlist' | 'Alerts' | 'Settings'
type Dialog =
  | 'add'
  | 'record'
  | 'target'
  | 'delete'
  | 'history'
  | 'clear'
  | 'feed'
  | 'reset'
  | 'discount'
  | null
type Filter = 'All products' | 'Price drops' | 'Target reached' | 'Needs review' | 'Alerts off'
const when = (time: number) =>
  new Date(time).toLocaleString('en-GB', {
    day: 'numeric',
    month: 'short',
    hour: '2-digit',
    minute: '2-digit',
  })
const relative = (time: number) => {
  const n = Math.max(0, Math.floor((Date.now() - time) / 60000))
  return n === 0
    ? 'just now'
    : n < 60
      ? n + ' min ago'
      : n < 1440
        ? Math.floor(n / 60) + 'h ago'
        : when(time)
}
const pct = (v: number) => Number(Math.abs(v).toFixed(1)) + '%'
function Trend({ p }: { p: Product }) {
  const movement = delta(p)
  if (!movement)
    return <span className="still">{p.history.length === 1 ? 'New' : 'No change'}</span>
  const down = movement.difference < 0
  return (
    <span
      className={'trend ' + (down ? 'down' : 'up')}
      title={'Last change in ' + (last(p).delivery === null ? 'item price' : 'delivered price')}
    >
      {down ? <ArrowDownRight /> : <ArrowUpRight />}
      {pct(movement.percent)}
    </span>
  )
}
function Discount({ p, more }: { p: Product; more: boolean }) {
  const a = assess(p),
    fmt = (v: number) => money(v, p.currency)
  const warning = a.kind === 'invalid' || a.kind === 'caution'
  const title =
    a.kind === 'early'
      ? 'Building history'
      : a.kind === 'invalid'
        ? 'Check the list price'
        : a.kind === 'caution'
          ? 'Discount may be overstated'
          : a.kind === 'low'
            ? 'New observed low'
            : a.claimed === null
              ? 'No discount to compare'
              : 'No unusual discount'
  const Icon = warning ? CircleAlert : a.kind === 'early' ? Clock3 : ShieldCheck
  return (
    <div className={'discount ' + (warning ? 'amber' : a.kind === 'early' ? 'gray' : 'green')}>
      <Icon size={20} />
      <div>
        <h4>{title}</h4>
        <p>
          {a.kind === 'early'
            ? 'We need prices from at least 3 earlier days to compare this offer.'
            : a.kind === 'invalid'
              ? 'The crossed-out price is at or below the current price.'
              : a.kind === 'caution'
                ? 'The store shows ' +
                  pct(a.claimed!) +
                  ' off. ' +
                  (a.actual! > 0
                    ? 'That’s ' + pct(a.actual!) + ' below the previous low of ' + fmt(a.low!) + '.'
                    : 'We previously saw ' + fmt(a.low!) + ' or less.')
                : 'Previous low in the last 30 days was ' + fmt(a.low!) + '.'}
        </p>
        {more && (
          <>
            <p>
              Current item price <b>{fmt(last(p).price)}</b>
              {last(p).list !== null && (
                <>
                  {' '}
                  · Reference price <b>{fmt(last(p).list!)}</b>
                </>
              )}
            </p>
            <p>
              PriceGuard uses the lowest item price observed on {a.days} earlier{' '}
              {a.days === 1 ? 'day' : 'days'} within the last 30 days. Delivery is excluded. It
              flags a gap of at least five percentage points between the advertised discount and the
              reduction from that low.
            </p>
            <p>
              Prices between checks, other variants and coupon offers may differ. This comparison
              cannot establish whether a store misled shoppers.
            </p>
          </>
        )}
      </div>
    </div>
  )
}
export function Dashboard({ initial, send, Art }: Props) {
  const demo = !!Art
  const [state, setState] = useState(initial)
  const [selected, setSelected] = useState(
    initial.products.find((p) => p.id === location.hash.slice(1))?.id ||
      initial.products[0]?.id ||
      '',
  )
  const launch = demo ? null : new URLSearchParams(location.search).get('view')
  const [view, setView] = useState<View>(
      launch === 'alerts' ? 'Alerts' : launch === 'settings' ? 'Settings' : 'Watchlist',
    ),
    [dialog, setDialog] = useState<Dialog>(launch === 'add' ? 'add' : null)
  const [search, setSearch] = useState(''),
    [filter, setFilter] = useState<Filter>('All products')
  const [menu, setMenu] = useState(false),
    [busy, setBusy] = useState(false)
  const [toast, setToast] = useState(''),
    [error, setError] = useState(''),
    [endpoint, setEndpoint] = useState('')
  const [mobile, setMobile] = useState(!!location.hash)
  const [editing, setEditing] = useState<Product>()
  const menuRef = useRef<HTMLDivElement>(null)
  const { products, alerts } = state
  useEffect(() => {
    if (demo) return
    function changed(changes: Record<string, chrome.storage.StorageChange>, area: string) {
      if (area === 'local' && changes.watch?.newValue) setState(changes.watch.newValue as State)
    }
    chrome.storage.onChanged.addListener(changed)
    return () => chrome.storage.onChanged.removeListener(changed)
  }, [demo])
  useEffect(() => {
    if (!toast) return
    const t = setTimeout(() => setToast(''), 3600)
    return () => clearTimeout(t)
  }, [toast])
  useEffect(() => {
    const outside = (e: PointerEvent) => {
      if (!menuRef.current?.contains(e.target as Node)) setMenu(false)
    }
    const key = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setMenu(false)
    }
    document.addEventListener('pointerdown', outside)
    document.addEventListener('keydown', key)
    return () => {
      document.removeEventListener('pointerdown', outside)
      document.removeEventListener('keydown', key)
    }
  }, [])
  const filtered = products.filter((p) => {
    if (!(p.name + ' ' + domain(p.url)).toLowerCase().includes(search.toLowerCase().trim()))
      return false
    switch (filter) {
      case 'Price drops':
        return (delta(p)?.difference ?? 0) < 0
      case 'Target reached':
        return reached(p)
      case 'Needs review':
        return !!p.error || !!shippingOffset(p) || ['invalid', 'caution'].includes(assess(p).kind)
      case 'Alerts off':
        return !p.notify
      default:
        return true
    }
  })
  const item = filtered.find((p) => p.id === selected) ?? filtered[0]
  const p = dialog && dialog !== 'add' && editing ? editing : item
  const unread = alerts.filter((n) => !n.read).length
  const anyOnline = products.some((p) => p.auto)
  const clearFilter = () => {
    setSearch('')
    setFilter('All products')
  }
  function select(id: string) {
    setSelected(id)
    setView('Watchlist')
    setMobile(true)
    window.scrollTo(0, 0)
  }
  function show(d: Dialog) {
    setMenu(false)
    setError('')
    setEditing(d ? item : undefined)
    setDialog(d)
  }
  const close = () => show(null)
  const message = (text: string) => {
    setToast('')
    setTimeout(() => setToast(text), 0)
  }
  async function run(a: Action, label?: string) {
    const r = await send(a)
    setState(r.state)
    if (r.message || label) message(r.message || label!)
    return r
  }
  async function perform(a: Action, label?: string, dismiss = false) {
    setBusy(true)
    setError('')
    setMenu(false)
    try {
      if (!demo) {
        const url =
          a.type === 'toggle' && a.key === 'auto' && a.value
            ? products.find((q) => q.id === a.id)?.url
            : a.type === 'history'
              ? feedRoot(a.endpoint)
              : ''
        if (url && !(await chrome.permissions.request({ origins: [originPattern(url)] })))
          throw Error('Access declined. No online check was made.')
      }
      await run(a, label)
      if (dismiss) close()
      if (a.type === 'reset' || a.type === 'delete') {
        clearFilter()
        setMobile(false)
        setSelected('')
      }
    } catch (e) {
      if (dialog) setError((e as Error).message)
      else message((e as Error).message)
    } finally {
      setBusy(false)
    }
  }
  const icon = (q: Product, large = false) => (
    <span className={'thumb ' + (large ? 'large ' : '') + 'art' + q.illustration}>
      {Art && q.illustration !== undefined ? (
        <Art index={q.illustration} />
      ) : q.thumbnail ? (
        <img className="thumbimg" src={q.thumbnail} alt="" />
      ) : (
        <b className="monogram" title={domain(q.url)}>
          {domain(q.url).slice(0, 2).toUpperCase()}
        </b>
      )}
    </span>
  )
  const fmt = (v: number) => money(v, p.currency)
  const cur = p && last(p)
  const move = p && delta(p)
  const offset = p && shippingOffset(p)
  const toolbar = (
    <div className="actions">
      {p && demo && filtered.length > 0 ? (
        <button className="secondary" onClick={() => perform({ type: 'drop', id: p.id })}>
          <TrendingDown />
          Simulate drop
        </button>
      ) : !demo && anyOnline ? (
        <button className="secondary" disabled={busy} onClick={() => perform({ type: 'check' })}>
          <RefreshCw className={busy ? 'spin' : ''} />
          {busy ? 'Checking…' : 'Check prices'}
        </button>
      ) : null}
      <button className="primary" onClick={() => show('add')}>
        <Plus />
        Add product
      </button>
    </div>
  )
  return (
    <>
      <header>
        <div className="wrap">
          <Brand />
          <nav>
            {(['Watchlist', 'Alerts', 'Settings'] as View[]).map((v, i) => {
              const Glyph = [Bookmark, Bell, Settings][i]
              return (
                <button
                  key={v}
                  aria-current={view === v ? 'page' : undefined}
                  onClick={() => {
                    setView(v)
                    setMobile(false)
                    setMenu(false)
                  }}
                >
                  <Glyph />
                  {v}
                  {i === 1 && unread > 0 && <b>{unread}</b>}
                </button>
              )
            })}
          </nav>
          {demo ? (
            <div className="demo">
              <i />
              Demo data
              <button
                className="icon"
                title="Reset demo"
                aria-label="Reset demo"
                onClick={() => show('reset')}
              >
                <RotateCcw size={16} />
              </button>
            </div>
          ) : (
            <div className="local">
              <ShieldCheck size={17} />
              Saved locally
            </div>
          )}
        </div>
      </header>
      <main className={'wrap ' + (mobile ? 'focused' : '')}>
        {view === 'Watchlist' ? (
          <>
            <div className="title row">
              <h1>
                Watchlist <span>{products.length}</span>
              </h1>
              {toolbar}
            </div>
            {products.length === 0 ? (
              <section className="panel welcome">
                <Bookmark />
                <h2>Start your watchlist</h2>
                <p>
                  {demo
                    ? 'Add a product to try tracking a price.'
                    : 'Open a product page and click the PriceGuard extension. You can also enter a link and price here.'}
                </p>
                <button className="primary" onClick={() => show('add')}>
                  <Plus />
                  Add your first product
                </button>
              </section>
            ) : (
              <div className="workspace">
                <aside className="panel">
                  <div className="searchbox">
                    <label>
                      <Search size={18} />
                      <input
                        aria-label="Search products"
                        placeholder="Search products"
                        value={search}
                        onChange={(e) => setSearch(e.target.value)}
                      />
                      {search && (
                        <button
                          className="icon"
                          aria-label="Clear search"
                          onClick={() => setSearch('')}
                        >
                          <X size={15} />
                        </button>
                      )}
                    </label>
                    <label
                      className={'filter ' + (filter !== 'All products' ? 'active' : '')}
                      title={filter}
                    >
                      <SlidersHorizontal size={18} />
                      <select
                        aria-label="Filter products"
                        value={filter}
                        onChange={(e) => setFilter(e.target.value as Filter)}
                      >
                        {[
                          'All products',
                          'Price drops',
                          'Target reached',
                          'Needs review',
                          'Alerts off',
                        ].map((v) => (
                          <option key={v}>{v}</option>
                        ))}
                      </select>
                    </label>
                  </div>
                  {filter !== 'All products' && (
                    <button className="chip" onClick={() => setFilter('All products')}>
                      {filter}
                      <X size={14} />
                    </button>
                  )}
                  <div className="items">
                    {filtered.map((q) => (
                      <button
                        key={q.id}
                        className={'product ' + (item?.id === q.id ? 'selected' : '')}
                        onClick={() => select(q.id)}
                        aria-pressed={item?.id === q.id}
                      >
                        {icon(q)}
                        <span className="productname">
                          <b>{q.name}</b>
                          <small>
                            {q.error ? <span className="bad">Check failed</span> : domain(q.url)}
                            {!q.notify && <BellOff size={12} />}
                          </small>
                        </span>
                        <span className="cost">
                          <b>{money(amount(last(q)), q.currency)}</b>
                          <Trend p={q} />
                        </span>
                      </button>
                    ))}
                    {!filtered.length && (
                      <div className="welcome">
                        <Search />
                        <h3>No matching products</h3>
                        <button className="textbtn" onClick={clearFilter}>
                          Clear filters
                        </button>
                      </div>
                    )}
                  </div>
                  <div className="foot">
                    <Truck size={15} />
                    Prices include delivery when known
                  </div>
                </aside>
                {item ? (
                  <div className="detail">
                    <div className="mobilebar">
                      <button className="textbtn back" onClick={() => setMobile(false)}>
                        <ArrowLeft />
                        All products
                      </button>
                      {demo && (
                        <button
                          className="textbtn"
                          onClick={() => perform({ type: 'drop', id: p.id })}
                        >
                          <TrendingDown />
                          Simulate drop
                        </button>
                      )}
                    </div>
                    <section className="panel mainpanel">
                      <div className="hero">
                        {icon(p, true)}
                        <div className="productheading">
                          <h2>{p.name}</h2>
                          <div className="shop">
                            {demo ? (
                              <span>{domain(p.url)}</span>
                            ) : (
                              <a href={p.url} rel="noreferrer" target="_blank">
                                {domain(p.url)}
                                <ExternalLink size={13} />
                              </a>
                            )}
                            <i />
                            Updated {relative(cur.at)}
                          </div>
                          <div className="price">
                            <strong>{fmt(cur.price)}</strong>
                            {cur.list !== null && cur.list > cur.price && (
                              <>
                                <s>{fmt(cur.list)}</s>
                                <span className="discountpct">
                                  −{pct((1 - cur.price / cur.list) * 100)}
                                </span>
                              </>
                            )}
                          </div>
                        </div>
                        <div className="more" ref={menuRef}>
                          <button
                            className="icon line"
                            aria-label="Product actions"
                            aria-expanded={menu}
                            onClick={() => setMenu(!menu)}
                          >
                            <Ellipsis size={21} />
                          </button>
                          {menu && (
                            <div className="menu">
                              <button onClick={() => show('record')}>
                                <PenLine />
                                Record price
                              </button>
                              <button onClick={() => show('history')}>
                                <History />
                                View all readings
                              </button>
                              {!demo && (
                                <button onClick={() => show('feed')}>
                                  <Download />
                                  Import shop history
                                </button>
                              )}
                              <button
                                onClick={() => {
                                  saveLocal('PriceGuard-History.csv', historyCSV(p), 'text/csv')
                                  setMenu(false)
                                }}
                              >
                                <Download /> Export history CSV
                              </button>
                              <button className="bad" onClick={() => show('delete')}>
                                <Trash2 />
                                Remove product
                              </button>
                            </div>
                          )}
                        </div>
                      </div>
                      <div className="breakdown">
                        <div>
                          <Truck />
                          Delivery{' '}
                          <b>
                            {cur.delivery === null
                              ? 'Unknown'
                              : cur.delivery === 0
                                ? 'Free'
                                : fmt(cur.delivery)}
                          </b>
                        </div>
                        <div>
                          Total{' '}
                          <strong>{cur.delivery === null ? 'Unknown' : fmt(total(cur)!)}</strong>
                        </div>
                      </div>
                      {!demo && (
                        <div className="monitor">
                          <div className="row">
                            <div className="auto">
                              <Switch
                                label="Automatic checks"
                                disabled={busy}
                                value={p.auto}
                                toggle={() =>
                                  perform(
                                    { type: 'toggle', id: p.id, key: 'auto', value: !p.auto },
                                    'Automatic checks paused.',
                                  )
                                }
                              />
                              <b>Automatic checks</b>
                            </div>
                            <div className="actions">
                              <button className="textbtn" onClick={() => show('record')}>
                                <PenLine />
                                Record price
                              </button>
                              {p.auto && (
                                <button
                                  className="textbtn"
                                  disabled={busy}
                                  onClick={() => perform({ type: 'check', id: p.id })}
                                >
                                  <RefreshCw />
                                  Check now
                                </button>
                              )}
                            </div>
                          </div>
                          <small>
                            {p.auto
                              ? 'Checking this product every ' +
                                state.hours +
                                'h while Chrome runs. ' +
                                (p.fixed
                                  ? 'Using your fixed delivery cost.'
                                  : 'Delivery follows the store listing.')
                              : 'Allow price checks on ' +
                                domain(p.url) +
                                ' without cookies while Chrome runs.'}
                          </small>
                          {p.error && <p className="warning">{p.error}</p>}
                        </div>
                      )}
                      {offset && (
                        <div className="shipping-warning">
                          <CircleAlert size={18} />
                          <span>
                            <b>Delivery cancels the saving</b> The item fell by {fmt(offset.saving)}
                            , but delivery rose by {fmt(offset.extraDelivery)}.{' '}
                            {offset.difference
                              ? 'You pay ' + fmt(offset.difference) + ' more.'
                              : 'The total is unchanged.'}
                          </span>
                        </div>
                      )}
                      <Chart key={p.id} p={p} />
                    </section>
                    <div className="lower">
                      <section className="panel smallpanel">
                        <button className="row cardlink" onClick={() => show('discount')}>
                          <span>
                            <Tag />
                            Discount check
                          </span>
                          <ChevronRight size={17} />
                        </button>
                        <Discount p={p} more={false} />
                      </section>
                      <section className="panel smallpanel">
                        <div className="row">
                          <h3>
                            <Bell />
                            Price alert
                          </h3>
                          <Switch
                            label="Price alert"
                            value={p.notify}
                            toggle={() =>
                              perform(
                                { type: 'toggle', id: p.id, key: 'notify', value: !p.notify },
                                p.notify ? 'Alerts paused.' : 'Alerts enabled.',
                              )
                            }
                          />
                        </div>
                        <button className="target" onClick={() => show('target')}>
                          <span>
                            {p.target === null ? 'Alert on' : 'Target total'}
                            <strong>
                              {p.target === null
                                ? p.minDrop
                                  ? 'At least ' + p.minDrop + '% off'
                                  : 'Any price drop'
                                : fmt(p.target)}
                            </strong>
                          </span>
                          <PenLine size={16} />
                        </button>
                        <small>
                          {!p.notify
                            ? 'Alerts are paused.'
                            : p.target !== null
                              ? cur.delivery === null
                                ? 'Add delivery to use this target.'
                                : reached(p)
                                  ? 'Target reached'
                                  : fmt(amount(cur) - p.target) + ' above target'
                              : p.minDrop
                                ? 'Compared with the previous reading.'
                                : move
                                  ? 'Watching for the next drop.'
                                  : 'Waiting for another reading.'}
                        </small>
                      </section>
                    </div>
                  </div>
                ) : (
                  <section className="panel welcome noresults">
                    <Package />
                    <p>Try a different product name or filter.</p>
                  </section>
                )}
              </div>
            )}
          </>
        ) : view === 'Alerts' ? (
          <>
            <div className="row title">
              <h1>
                Alerts <span>{alerts.length}</span>
              </h1>
              {!!alerts.length && (
                <div className="actions">
                  <button
                    className="secondary"
                    disabled={!unread}
                    onClick={() => perform({ type: 'read' })}
                  >
                    <Check />
                    Mark all as read
                  </button>
                  <button className="secondary" onClick={() => show('clear')}>
                    Clear
                  </button>
                </div>
              )}
            </div>
            <section className="panel list">
              {alerts.map((n) => {
                const q = products.find((q) => q.id === n.product)
                return q ? (
                  <button
                    key={n.id}
                    className={'alertrow ' + (n.read ? '' : 'unread')}
                    onClick={() => {
                      void perform({ type: 'read', id: n.id })
                      clearFilter()
                      select(n.product)
                    }}
                  >
                    {icon(q)}
                    <span>
                      <b>{q.name}</b>
                      <small>
                        {n.target ? 'Target reached. ' : ''}
                        {noticeText(n, q)}
                      </small>
                    </span>
                    <time>{when(n.at)}</time>
                    <ChevronRight size={17} />
                  </button>
                ) : null
              })}
              {!alerts.length && (
                <div className="welcome">
                  <Bell />
                  <h2>No alerts yet</h2>
                  <p>Price drops and targets you reach will appear here.</p>
                </div>
              )}
            </section>
          </>
        ) : (
          <>
            <div className="title">
              <h1>Settings</h1>
            </div>
            <section className="panel settings">
              <div className="row">
                <div>
                  <h3>Desktop notifications</h3>
                  <p>
                    {demo
                      ? 'In this demo, alerts only appear in the Alerts tab.'
                      : 'Display the product name and price on this device. Chrome and system notification settings apply.'}
                  </p>
                </div>
                <Switch
                  label="Desktop notifications"
                  value={state.desktop}
                  toggle={() =>
                    perform({ type: 'preferences', desktop: !state.desktop, hours: state.hours })
                  }
                />
              </div>
              <div className="row">
                <div>
                  <h3>Check interval</h3>
                  <p>Only products with automatic checks enabled are checked while Chrome runs.</p>
                </div>
                <select
                  aria-label="Check interval"
                  value={state.hours}
                  onChange={(e) =>
                    perform({
                      type: 'preferences',
                      desktop: state.desktop,
                      hours: Number(e.target.value),
                    })
                  }
                >
                  {[1, 3, 6, 12, 24].map((h) => (
                    <option key={h} value={h}>
                      {h} {h === 1 ? 'hour' : 'hours'}
                    </option>
                  ))}
                </select>
              </div>
              {!demo && <SiteSettings />}
              <Backup
                state={state}
                importFile={async (raw) => {
                  await run({ type: 'restore', raw })
                  clearFilter()
                }}
              />
              <div>
                <h3>Data and privacy</h3>
                <p>
                  {demo
                    ? 'These are fictional prices. All changes stay in this tab and disappear on reload.'
                    : 'Your watchlist and alerts are stored on this device. Online checks request only the saved product link, without cookies. Remove a product to delete its prices and alerts. Optional catalog imports send a hash of the product link to the host you choose.'}
                </p>
                {demo && (
                  <button className="secondary" onClick={() => show('reset')}>
                    <RotateCcw />
                    Reset demo
                  </button>
                )}
              </div>
              <div>
                <h3>How prices are compared</h3>
                <p>
                  Switch the chart between item prices and delivered totals. Missing delivery costs
                  leave gaps. Watchlist changes and alerts compare delivered totals. If both
                  delivery costs are unknown, only item prices are compared. A target needs a known
                  total. Check the shipping destination, additional taxes and fees at checkout.
                </p>
              </div>
            </section>
          </>
        )}
        <footer>
          <span>
            <ShieldCheck size={15} />
            {demo
              ? 'Interactive demo · Sample prices only'
              : 'Private watchlist · Stored on this device'}
          </span>
          <span>LKNZMZD PriceGuard · v1.2.0</span>
        </footer>
      </main>
      {dialog && (
        <Modal
          close={close}
          title={
            {
              add: 'Add product',
              record: 'Record price',
              target: 'Price alert',
              history: 'Price readings',
              delete: 'Remove product?',
              clear: 'Clear all alerts?',
              feed: 'Import shop history',
              reset: 'Reset demo?',
              discount: 'Discount check',
            }[dialog]
          }
        >
          {(dialog === 'add' || dialog === 'record') && (
            <Entry
              p={dialog === 'record' ? p : undefined}
              close={close}
              submit={async (a) => {
                const r = await run(a, dialog === 'record' ? 'Price saved.' : 'Product added.')
                close()
                clearFilter()
                select(r.id!)
              }}
            />
          )}
          {dialog === 'target' && (
            <Target
              p={p}
              save={async (value, minDrop) => {
                await run({ type: 'target', id: p.id, value, minDrop }, 'Price alert saved.')
                close()
              }}
            />
          )}
          {dialog === 'discount' && <Discount p={p} more />}
          {dialog === 'history' && (
            <>
              <button
                className="textbtn export"
                onClick={() => saveLocal('PriceGuard-History.csv', historyCSV(p), 'text/csv')}
              >
                <Download />
                Export history CSV
              </button>
              <div className="table">
                <table>
                  <thead>
                    <tr>
                      <th>Date</th>
                      <th>Item</th>
                      <th>Delivery</th>
                      <th>Total</th>
                    </tr>
                  </thead>
                  <tbody>
                    {p.history
                      .slice()
                      .reverse()
                      .map((q) => (
                        <tr key={q.at}>
                          <td>
                            {when(q.at)}
                            <small>{q.source}</small>
                          </td>
                          <td>{fmt(q.price)}</td>
                          <td>{q.delivery === null ? '—' : fmt(q.delivery)}</td>
                          <td>{q.delivery === null ? '—' : fmt(amount(q))}</td>
                        </tr>
                      ))}
                  </tbody>
                </table>
              </div>
            </>
          )}
          {dialog === 'feed' && (
            <form
              className="entry"
              onSubmit={(e) => {
                e.preventDefault()
                void perform({ type: 'history', endpoint, id: p.id }, undefined, true)
              }}
            >
              <p>
                Use a trusted PriceGuard catalog to fill missing days from the last 90 days. The
                host receives a hash of your product link and could identify it. Existing readings
                stay unchanged.
              </p>
              <label>
                Catalog folder
                <input
                  type="url"
                  required
                  placeholder="https://example.com/prices/"
                  value={endpoint}
                  onChange={(e) => setEndpoint(e.target.value)}
                />
              </label>
              <button disabled={busy} className="primary">
                <Download />
                Import earlier prices
              </button>
            </form>
          )}
          {['clear', 'delete', 'reset'].includes(dialog) && (
            <>
              <p>
                {dialog === 'clear'
                  ? 'This deletes every alert. Your watchlist stays intact.'
                  : dialog === 'delete'
                    ? 'Remove ' + p.name + ' and delete all of its readings and alerts?'
                    : 'This restores the sample products and removes your demo changes.'}
              </p>
              <div className="actions">
                <button className="secondary" onClick={close}>
                  Cancel
                </button>
                <button
                  className="primary danger"
                  onClick={() =>
                    perform(
                      dialog === 'delete'
                        ? { type: 'delete', id: p.id }
                        : dialog === 'clear'
                          ? { type: 'clear' }
                          : { type: 'reset' },
                      'Done.',
                      true,
                    )
                  }
                >
                  {dialog === 'delete' ? 'Remove' : dialog === 'clear' ? 'Clear alerts' : 'Reset'}
                </button>
              </div>
            </>
          )}
          {error && <div role="alert">{error}</div>}
        </Modal>
      )}
      {toast && (
        <div className="toast" role="status">
          <Zap size={17} />
          {toast}
          <button className="icon" aria-label="Dismiss" onClick={() => setToast('')}>
            <X size={16} />
          </button>
        </div>
      )}
    </>
  )
}
