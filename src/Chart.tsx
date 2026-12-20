import { useState, useEffect, useRef } from 'react'
import { type Product, money } from './model'
import { series } from './series'

const date = (v: number) =>
  new Date(v).toLocaleDateString('en-GB', { day: 'numeric', month: 'short' })
export function Chart({ p }: { p: Product }) {
  const [delivered, setDelivered] = useState(false)
  const [range, setRange] = useState(30),
    [hover, setHover] = useState<number | null>(null)
  const [width, setWidth] = useState(570)
  const parent = useRef<HTMLDivElement>(null)
  useEffect(() => {
    const observer = new ResizeObserver(([entry]) =>
      setWidth(Math.max(235, entry.contentRect.width)),
    )
    observer.observe(parent.current!)
    return () => observer.disconnect()
  }, [])
  const { end, start, points, groups, stats, missing } = series(p, range, delivered)
  const controls = (
    <div className="row chartcontrols">
      <h3>Price history</h3>
      <div className="seg basis" role="group" aria-label="Price basis">
        {['Item', 'Delivered'].map((name, i) => (
          <button
            key={name}
            aria-pressed={delivered === Boolean(i)}
            onClick={() => {
              setDelivered(Boolean(i))
              setHover(null)
            }}
          >
            {name}
          </button>
        ))}
      </div>
      <div className="seg ranges" role="group" aria-label="Chart range">
        {[7, 30, 90].map((days) => (
          <button
            key={days}
            aria-pressed={range === days}
            onClick={() => {
              setRange(days)
              setHover(null)
            }}
          >
            {days}D
          </button>
        ))}
      </div>
    </div>
  )
  const { lowest, avg, highest } = stats ?? { lowest: 0, avg: 0, highest: 0 }
  const target = delivered ? p.target : null
  const bottomValue = target === null ? lowest : Math.min(lowest, target)
  const topValue = target === null ? highest : Math.max(highest, target)
  const fmt = (v: number) => money(v, p.currency, true)
  const span = topValue - bottomValue || Math.max(4, topValue * 0.08)
  const unit = Math.pow(10, Math.floor(Math.log10(span / 4)))
  let step = ([1, 1.5, 2, 2.5, 3, 4, 5, 6, 8, 10].find((f) => unit * f >= span / 4) ?? 10) * unit
  step = Math.max(1, Math.round(step))
  const min = Math.max(0, Math.floor((bottomValue - step * 0.35) / step) * step)
  const ticks = Math.max(3, Math.ceil((topValue + step * 0.18 - min) / step))
  const max = min + ticks * step
  const pad = Math.min(110, Math.max(fmt(max).length, fmt(min).length) * 7 + 12),
    right = width - 13,
    top = 13,
    bottom = 167
  const x = (t: number) => pad + ((t - start) / (end - start)) * (right - pad)
  const y = (value: number) => bottom - ((value - min) / (max - min)) * (bottom - top)
  const latest = points.at(-1)
  const active = hover === null ? null : points[hover]
  const labels = width < 390 ? 4 : 6
  return (
    <section className="chartblock">
      {controls}
      {delivered && stats && (
        <div className="chartnote">
          {target !== null && <span className="targetkey">Target {fmt(target)}</span>}
          <span>
            {points.length} known {points.length === 1 ? 'total' : 'totals'}
            {missing > 0 ? ' · ' + missing + ' missing delivery' : ''}
          </span>
        </div>
      )}
      <div className="chart" ref={parent}>
        {!stats ? (
          <div className="missingprice">
            <b>No delivery totals for this period</b>
            <span>Record delivery to see the total. Use zero for free delivery.</span>
          </div>
        ) : (
          <>
            <svg
              width="100%"
              height="201"
              viewBox={'0 0 ' + width + ' 201'}
              aria-label={
                (delivered ? 'Delivered total over ' : 'Item price over ') +
                range +
                ' days, from ' +
                fmt(lowest) +
                ' to ' +
                fmt(highest)
              }
              role="img"
              tabIndex={0}
              onPointerMove={(e) => {
                const offset = e.clientX - e.currentTarget.getBoundingClientRect().left
                let i = 0
                points.forEach((q, j) => {
                  if (Math.abs(x(q.at) - offset) < Math.abs(x(points[i].at) - offset)) i = j
                })
                setHover(i)
              }}
              onPointerLeave={() => setHover(null)}
              onBlur={() => setHover(null)}
              onKeyDown={(e) => {
                if (e.key === 'Escape') setHover(null)
                if (['ArrowRight', 'ArrowLeft'].includes(e.key)) {
                  e.preventDefault()
                  setHover(
                    Math.max(
                      0,
                      Math.min(
                        points.length - 1,
                        (hover ?? points.length - 1) + (e.key === 'ArrowRight' ? 1 : -1),
                      ),
                    ),
                  )
                }
              }}
            >
              <defs>
                <linearGradient id="tint" x1="0" x2="0" y1="0" y2="1">
                  <stop stopColor="#4584ff" stopOpacity=".24" />
                  <stop offset="1" stopColor="#4584ff" stopOpacity=".015" />
                </linearGradient>
              </defs>
              {Array.from({ length: ticks + 1 }, (_, i) => {
                const v = min + step * i
                return (
                  <g key={v}>
                    <text x={0} y={y(v) + 4}>
                      {fmt(v)}
                    </text>
                    <line
                      x1={pad}
                      x2={right}
                      y1={y(v)}
                      y2={y(v)}
                      stroke="#e1e6f0"
                      strokeDasharray="4 4"
                    />
                  </g>
                )
              })}
              {Array.from({ length: labels }, (_, i) => {
                const t = start + ((end - start) * i) / (labels - 1)
                return (
                  <text
                    key={i}
                    x={x(t)}
                    y={193}
                    textAnchor={i === labels - 1 ? 'end' : i === 0 ? 'start' : 'middle'}
                  >
                    {i === labels - 1 ? date(end) : date(t)}
                  </text>
                )
              })}
              {groups.map((group) => {
                const first = group[0],
                  tail = group.at(-1)!
                const path = group
                  .map((q, i) => (i ? 'L' : 'M') + x(q.at) + ' ' + y(q.price))
                  .join(' ')
                if (group.length === 1)
                  return (
                    <circle
                      key={first.at}
                      cx={x(first.at)}
                      cy={y(first.price)}
                      r="3.5"
                      fill="#2862f5"
                    />
                  )
                return (
                  <g key={first.at}>
                    <path
                      d={
                        path +
                        'L' +
                        x(tail.at) +
                        ' ' +
                        bottom +
                        'L' +
                        x(first.at) +
                        ' ' +
                        bottom +
                        'Z'
                      }
                      fill="url(#tint)"
                    />
                    <path
                      d={path}
                      fill="none"
                      stroke="#2862f5"
                      strokeWidth="2.8"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                    />
                  </g>
                )
              })}
              {target !== null && (
                <line
                  className="charttarget"
                  x1={pad}
                  x2={right}
                  y1={y(target)}
                  y2={y(target)}
                  stroke="#087e61"
                  strokeWidth="1.7"
                  strokeDasharray="6 4"
                />
              )}
              {latest && latest.at === end && (
                <>
                  <circle cx={right} cy={y(latest.price)} r="9" fill="#3267ff" opacity=".14" />
                  <circle
                    cx={right}
                    cy={y(latest.price)}
                    r="5.2"
                    fill="#245afa"
                    stroke="#fff"
                    strokeWidth="2"
                  />
                </>
              )}
              {active && (
                <>
                  <line
                    x1={x(active.at)}
                    x2={x(active.at)}
                    y1={top}
                    y2={bottom}
                    stroke="#7ea2ed"
                    strokeDasharray="4 4"
                  />
                  <circle
                    cx={x(active.at)}
                    cy={y(active.price)}
                    r="5"
                    strokeWidth="2"
                    fill="#2157f1"
                    stroke="white"
                  />
                </>
              )}
            </svg>
          </>
        )}
        {points.length === 1 && (
          <div className="first">
            One price in this period.
            <br />
            Check again to track changes.
          </div>
        )}
        {active && (
          <div
            className="tooltip"
            style={{
              left: Math.max(0, Math.min(width - 135, x(active.at) - 65)),
              top: y(active.price) > 77 ? y(active.price) - 68 : y(active.price) + 14,
            }}
          >
            {date(active.at)} ·{' '}
            {new Date(active.at).toLocaleTimeString('en-GB', {
              hour: '2-digit',
              minute: '2-digit',
            })}
            <b>{money(active.price, p.currency)}</b>
          </div>
        )}
      </div>
      {stats && (
        <div className="stats">
          {['Lowest', 'Average', 'Highest'].map((s, i) => (
            <div key={s}>
              {s}
              <b>{money([lowest, avg, highest][i], p.currency)}</b>
            </div>
          ))}
        </div>
      )}
    </section>
  )
}
