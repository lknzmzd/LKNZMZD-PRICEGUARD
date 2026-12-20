import { renderToStaticMarkup } from 'react-dom/server'
import {
  ArrowDownRight,
  ArrowRight,
  ArrowUpRight,
  Bell,
  Bookmark,
  Check,
  ChevronDown,
  CirclePlay,
  Download,
  FileText,
  Link2,
  Menu,
  Plus,
  Puzzle,
  Settings2,
  ShieldCheck,
  SlidersHorizontal,
  Truck,
  X,
  type LucideIcon,
} from 'lucide-react'
import { Illustration } from '../src/art'

const github = 'https://github.com/lknzmzd/LKNZMZD-PRICEGUARD'
const external = { target: '_blank', rel: 'noreferrer' }
function Brand() {
  return (
    <a className="brand" href="/" aria-label="PriceGuard home">
      <img src="/mark.svg" width="38" height="38" alt="" />
      PriceGuard
    </a>
  )
}
function ChromeIcon() {
  return (
    <svg viewBox="0 0 32 32" width="21" height="21" fill="none" aria-hidden="true">
      <path fill="#ed493e" d="M2.14 8A16 16 0 0 1 29.86 8H16a8 8 0 0 0-6.93 12Z" />
      <path fill="#fabc10" d="M29.86 8A16 16 0 0 1 16 32l6.93-12A8 8 0 0 0 16 8Z" />
      <path fill="#24a466" d="M16 32A16 16 0 0 1 2.14 8l6.93 12a8 8 0 0 0 13.86 0Z" />
      <circle cx="16" cy="16" r="7.5" stroke="white" strokeWidth="2" fill="#287cf5" />
    </svg>
  )
}
function Header() {
  return (
    <header>
      <div className="wrap bar">
        <Brand />
        <nav id="nav" aria-label="Main">
          <a href="#shortcuts">Shortcuts</a>
          <a href="#how">How it works</a>
          <a href="#faq">FAQ</a>
          <a href="/privacy/">Privacy</a>
        </nav>
        <button className="button outline connection" data-connect="">
          <Puzzle size={17} />
          <span>Connect extension</span>
        </button>
        <button id="open-nav" aria-label="Menu" aria-expanded="false" aria-controls="nav">
          <Menu />
        </button>
      </div>
    </header>
  )
}
function DownloadLink({ label = 'Download for Chrome' }: { label?: string }) {
  return (
    <a className="button blue" href="/downloads/PriceGuard-Chrome.zip" data-download="">
      <Download size={19} />
      {label}
    </a>
  )
}
function Sample() {
  return (
    <div className="visual">
      <div className="bubble b1" />
      <div className="bubble b2" />
      <div className="dots" />
      <article className="sample" aria-label="Sample price history">
        <div className="item">
          <div className="headphones">
            <Illustration index={0} />
          </div>
          <div className="specs">
            <span className="mini">Wireless headphones</span>
            <strong>WH-1000XM5</strong>
            <div className="money">
              €249.00{' '}
              <span>
                <ArrowDownRight size={16} />
                10.8%
              </span>
            </div>
          </div>
          <div className="saved">
            <Bookmark size={18} fill="currentColor" />
          </div>
        </div>
        <div className="fees">
          <span>
            <Truck size={16} /> Delivery €4.99
          </span>
          <span>
            Total <b>€253.99</b>
          </span>
        </div>
        <div className="chart-head">
          <b>Price history</b>
          <div className="segments" role="group" aria-label="Price history period">
            {[7, 30, 90].map((days) => (
              <button key={days} data-days={days} aria-pressed={days === 30}>
                {days}D
              </button>
            ))}
          </div>
        </div>
        <div className="graph">
          <svg
            viewBox="0 0 400 148"
            role="img"
            aria-label="Example price trend"
            tabIndex={0}
            id="trend"
          >
            <defs>
              <linearGradient id="area" x1="0" x2="0" y1="0" y2="1">
                <stop stopColor="#4281ff" stopOpacity=".23" />
                <stop offset="1" stopColor="#4281ff" stopOpacity=".01" />
              </linearGradient>
            </defs>
            {[320, 300, 280, 260, 240].map((v, i) => (
              <g key={v}>
                <text x="0" y={i * 27 + 13}>
                  €{v}
                </text>
                <path d={'M42 ' + (i * 27 + 9) + 'h350'} stroke="#dce4f0" strokeDasharray="4 4" />
              </g>
            ))}
            <path id="shade" fill="url(#area)" />
            <path
              id="line"
              stroke="#2862f5"
              strokeLinecap="round"
              strokeLinejoin="round"
              strokeWidth="3"
              fill="none"
            />
            <g id="mark">
              <circle r="8" fill="#3166ff" opacity=".16" />
              <circle r="5" stroke="white" strokeWidth="1.7" fill="#245afa" />
            </g>
            <text id="range" x="42" y="140">
              30 days ago
            </text>
            <text x="391" y="140" textAnchor="end">
              Today
            </text>
          </svg>
        </div>
        <div className="sample-bottom">
          <span>Sample data</span>
          <output id="reading" aria-live="polite">
            30-day low · €249
          </output>
        </div>
      </article>
      <div className="alert-float">
        <div className="alert-icon">
          <Bell size={23} strokeWidth={2} fill="#b5f2d9" />
          <i />
        </div>
        <div>
          <b>Price dropped!</b>
          <span>Down €30.00 since your last check</span>
        </div>
      </div>
    </div>
  )
}
function Hero() {
  return (
    <section className="mast">
      <div className="wrap hero">
        <div className="pitch">
          <div className="label">
            <ChromeIcon />
            Chrome extension
            <span />
            vVERSION_HERE
          </div>
          <h1>
            Know when the
            <br />
            <em>price is right.</em>
          </h1>
          <p>
            Track prices, see the total with delivery, and spot misleading discounts before you buy.
          </p>
          <div className="ctas">
            <DownloadLink />
            <a className="button white" href="/demo/">
              <CirclePlay size={20} />
              Try the demo
            </a>
          </div>
          <div className="promises">
            <span>
              <Check />
              Free to use
            </span>
            <span>
              <Check />
              No account
            </span>
            <span>
              <Check />
              Stored locally
            </span>
          </div>
        </div>
        <Sample />
      </div>
    </section>
  )
}
const actions: [string, LucideIcon, string, string][] = [
  ['watchlist', Bookmark, 'Watchlist', 'Review prices and trends'],
  ['add', Plus, 'Add a product', 'Track a new product link'],
  ['alerts', Bell, 'Price alerts', 'See drops and targets'],
  ['settings', Settings2, 'Settings', 'Manage checks and backups'],
]
function Actions() {
  return (
    <section id="shortcuts" className="wrap shortcuts">
      <div className="section-title">
        <div>
          <h2>Extension shortcuts</h2>
          <p>Open PriceGuard in this Chrome profile.</p>
        </div>
        <button id="status" data-connect="">
          <i />
          <span>Connect extension</span>
          <ChevronDown size={15} />
        </button>
      </div>
      <div className="cards">
        {actions.map(([key, Glyph, title, desc]) => (
          <button className={'tile ' + key} data-open={key} key={key}>
            <span className="tile-icon">
              <Glyph size={23} />
            </span>
            <ArrowUpRight size={19} className="arrow" />
            <b>{title}</b>
            <span>{desc}</span>
          </button>
        ))}
      </div>
    </section>
  )
}
function Walkthrough() {
  return (
    <section className="walk" id="how">
      <div className="wrap walkgrid">
        <div>
          <span className="eyebrow">HOW IT WORKS</span>
          <h2>
            From the product page
            <br />
            to a price alert.
          </h2>
          <ol className="steps">
            <li>
              <b>Save a product</b>
              <p>
                Open a listing and click PriceGuard. Check the variant, price and delivery cost
                before saving.
              </p>
            </li>
            <li>
              <b>Choose when to hear from us</b>
              <p>
                Watch for any drop, set a minimum percentage, or pick a target total that includes
                delivery.
              </p>
            </li>
            <li>
              <b>Check the deal</b>
              <p>
                Allow automatic checks for a shop while Chrome runs. Compare today’s price with
                observations from the last 30 days.
              </p>
            </li>
          </ol>
          <button className="link" data-install="">
            Installation guide <ArrowRight size={17} />
          </button>
        </div>
        <div className="calculator">
          <h3>
            <SlidersHorizontal size={20} /> Is it really cheaper?
          </h3>
          <p>Change the amounts to compare two offers.</p>
          <div className="matrix">
            <span />
            <b>Before</b>
            <b>Now</b>
            {['Item price', 'Delivery'].map((label, i) => (
              <div className="fields" key={label}>
                <span>{label}</span>
                {['before', 'now'].map((period, j) => (
                  <label key={period}>
                    €
                    <input
                      type="text"
                      inputMode="decimal"
                      maxLength={12}
                      data-calc=""
                      aria-label={label + ' ' + period}
                      defaultValue={['99.00', '89.00', '0.00', '12.00'][i * 2 + j]}
                    />
                  </label>
                ))}
              </div>
            ))}
            <span>Total</span>
            <b id="before">€99.00</b>
            <b id="now">€101.00</b>
          </div>
          <output id="summary" aria-live="polite">
            You pay €2.00 more with delivery.
          </output>
        </div>
      </div>
    </section>
  )
}
function FAQ() {
  const items = [
    [
      'What does the website connection allow?',
      'The shortcuts open four screens inside the extension. The website cannot read your watchlist, request store access, change alerts or save products. Disconnect in the website menu or in PriceGuard settings.',
    ],
    [
      'How do I install the Chrome extension?',
      'Download the ZIP and extract it to a permanent folder. In desktop Chrome 120 or later, open chrome://extensions, turn on Developer mode, select Load unpacked and choose the folder containing manifest.json.',
    ],
    [
      'Which shops work with PriceGuard?',
      'PriceGuard reads structured prices on supported product pages. Sites with several offers, login-only prices or dynamic listings may require you to enter the price manually. Check the selected variant and destination.',
    ],
    [
      'How are discounts checked?',
      'After at least three earlier days of observations, PriceGuard compares the advertised reduction with the reduction from the lowest item price observed in the preceding 30 days. A gap of five percentage points or more prompts a closer look.',
    ],
    [
      'Will alerts arrive when Chrome is closed?',
      'Checks run while Chrome is running and the store has your permission. Sleep, offline periods and browser scheduling can delay a check. You can also record a price by hand.',
    ],
    [
      'Where is my watchlist stored?',
      'Your products and alerts stay in local extension storage in this Chrome profile. Back up your watchlist in Settings before removing the extension. The demo uses sample data in memory.',
    ],
  ]
  return (
    <section className="wrap faq" id="faq">
      <div>
        <span className="eyebrow">SUPPORT</span>
        <h2>Common questions</h2>
        <a className="link" href={github + '/issues'} {...external}>
          Get help on GitHub <ArrowUpRight size={16} />
        </a>
      </div>
      <div>
        {items.map(([q, a]) => (
          <details key={q}>
            <summary>
              {q}
              <ChevronDown size={17} />
            </summary>
            <p>{a}</p>
          </details>
        ))}
      </div>
    </section>
  )
}
function Dialogs() {
  return (
    <>
      <dialog id="install" aria-labelledby="install-title">
        <button className="close" aria-label="Close" data-close="">
          <X size={20} />
        </button>
        <span className="tile-icon">
          <Puzzle />
        </span>
        <h2 id="install-title">Install PriceGuard</h2>
        <p>Use desktop Chrome 120 or newer. This is the unpacked version.</p>
        <ol>
          <li>Download and extract the ZIP. Keep the folder in a permanent location.</li>
          <li>
            Open <code>chrome://extensions</code> and switch on <b>Developer mode</b>.
          </li>
          <li>
            Choose <b>Load unpacked</b> and select the folder with <code>manifest.json</code>.
          </li>
        </ol>
        <DownloadLink label="Download ZIP" />
        <button className="link" data-connect="">
          Connect after installing <ArrowRight size={16} />
        </button>
      </dialog>
      <dialog id="connect" aria-labelledby="connect-title">
        <button className="close" aria-label="Close" data-close="">
          <X size={20} />
        </button>
        <span className="tile-icon">
          <Link2 />
        </span>
        <h2 id="connect-title">Connect extension</h2>
        <p id="connect-info"></p>
        <div id="instructions">
          <ol>
            <li>
              In Chrome, open the PriceGuard extension and select <b>Watchlist</b>.
            </li>
            <li>
              Go to <b>Settings → Connect website</b>.
            </li>
            <li>Confirm on the page that opens within five minutes.</li>
          </ol>
          <button className="link" data-install="">
            Get the Chrome extension <ArrowRight size={16} />
          </button>
        </div>
        <button id="confirm" className="button blue" hidden>
          <Link2 size={18} />
          Connect PriceGuard
        </button>
        <div id="manage" hidden>
          <button className="button blue" data-open="watchlist">
            Open watchlist <ArrowRight size={17} />
          </button>
          <button id="unlink" className="link">
            Disconnect website
          </button>
        </div>
        <p id="pair-error" role="alert" hidden />
      </dialog>
      <div className="toast" role="status" id="toast" hidden />
    </>
  )
}
function Footer() {
  return (
    <footer>
      <div className="wrap foot">
        <Brand />
        <span>by LKNZMZD</span>
        <a href="/privacy/">
          <ShieldCheck size={16} /> Privacy
        </a>
        <a href="/downloads/SHA256SUMS">
          <FileText size={16} /> Checksums
        </a>
        <a href={github} {...external}>
          GitHub <ArrowUpRight size={15} />
        </a>
      </div>
    </footer>
  )
}
function Layout({
  content,
  title,
  assets = false,
}: {
  content: React.ReactNode
  title: string
  assets?: boolean
}) {
  return (
    <html lang="en">
      <head>
        <meta charSet="utf-8" />
        <meta name="viewport" content="width=device-width, initial-scale=1" />
        <title>{title}</title>
        <meta
          name="description"
          content="Track product prices and delivery costs in Chrome. Check discounts against price history and get price-drop alerts with PriceGuard."
        />
        <link rel="icon" href="/mark.svg" type="image/svg+xml" />
        <link rel="stylesheet" href="/home.css" />
        {assets && <script defer src="/home.js" />}
      </head>
      <body>{content}</body>
    </html>
  )
}
const render = (page: React.ReactNode) => '<!doctype html>' + renderToStaticMarkup(page)
export function site(version: string) {
  const home = render(
    <Layout
      title="PriceGuard — Price tracker for Chrome"
      assets
      content={
        <>
          <Header />
          <main>
            <Hero />
            <Actions />
            <Walkthrough />
            <FAQ />
          </main>
          <Footer />
          <Dialogs />
        </>
      }
    />,
  )
  return home.replace('VERSION_HERE', version)
}
export function subpage(title: string, html: string) {
  return render(
    <Layout
      title={title + ' · PriceGuard'}
      content={
        <>
          <header>
            <div className="wrap bar">
              <Brand />
              <a href="/" className="button outline">
                Back to home
              </a>
            </div>
          </header>
          <main className="wrap document" dangerouslySetInnerHTML={{ __html: html }} />
          <Footer />
        </>
      }
    />,
  )
}
