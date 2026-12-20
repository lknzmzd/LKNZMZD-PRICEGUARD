import { useState, type FormEvent, type ReactNode, useEffect, useRef } from 'react'
import { ArrowRight, Plus, X, Check, Truck, ShieldCheck } from 'lucide-react'
import mark from './mark.svg'
import {
  asInput,
  currencies,
  last,
  money,
  parseMoney,
  type Product,
  type Draft,
  type Action,
} from './model'
import type { Offer } from './extract'

export function Brand() {
  return (
    <div className="brand">
      <img src={mark} width={39} height={39} alt="" />
      <div>
        <span>LKNZMZD</span>PriceGuard
      </div>
    </div>
  )
}
export function Switch({
  value,
  label,
  toggle,
  disabled = false,
}: {
  value: boolean
  label: string
  toggle: () => void
  disabled?: boolean
}) {
  return (
    <button
      type="button"
      className={'switch ' + (value ? 'on' : '')}
      role="switch"
      aria-label={label}
      aria-checked={value}
      onClick={toggle}
      disabled={disabled}
    >
      <span />
    </button>
  )
}
export function Modal({
  title,
  children,
  close,
}: {
  title: string
  children: ReactNode
  close: () => void
}) {
  const dialog = useRef<HTMLDialogElement>(null)
  useEffect(() => {
    const el = dialog.current!
    el.showModal()
    return () => el.close()
  }, [])
  return (
    <dialog
      ref={dialog}
      onCancel={close}
      aria-label={title}
      onClick={(e) => {
        if (e.target === dialog.current) close()
      }}
    >
      <div className="dialogbody">
        <div className="row modalhead">
          <h2>{title}</h2>
          <button className="icon" aria-label="Close dialog" onClick={close}>
            <X size={20} />
          </button>
        </div>
        {children}
      </div>
    </dialog>
  )
}
export function Entry({
  p,
  offer,
  url,
  title,
  thumbnail,
  submit,
  close,
  popup = false,
}: {
  p?: Product
  offer?: Offer
  url?: string
  title?: string
  thumbnail?: string
  submit: (a: Action) => Promise<void>
  close?: () => void
  popup?: boolean
}) {
  const [currency, setCurrency] = useState(p?.currency || offer?.currency || 'EUR')
  const point = p ? last(p) : null
  const [price, setPrice] = useState(
    asInput(offer?.price ?? (popup ? null : point?.price), currency),
  )
  const [delivery, setDelivery] = useState(
    asInput(p?.fixed ? point?.delivery : offer ? offer.delivery : point?.delivery, currency),
  )
  const [fixed, setFixed] = useState(p?.fixed ?? false)
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const cost = parseMoney(price, currency),
    fee = parseMoney(delivery, currency)
  async function save(e: FormEvent<HTMLFormElement>) {
    e.preventDefault()
    const fd = new FormData(e.currentTarget)
    function optional(key: string, name: string) {
      const raw = String(fd.get(key) || '').trim()
      if (!raw) return null
      const value = parseMoney(raw, currency)
      if (!value) throw Error('Enter a valid ' + name + ' or leave it blank.')
      return value
    }
    setBusy(true)
    setError('')
    try {
      if (!cost) throw Error('Enter the current item price without a currency symbol.')
      if (delivery.trim() && fee === null)
        throw Error('Enter a valid delivery cost. Use 0 for free delivery.')
      const draft: Draft = {
        name: String(fd.get('name')),
        url: p?.url || String(fd.get('url')).trim(),
        price: cost,
        currency,
        delivery: fee,
        list: optional('list', 'reference price'),
        target: optional('target', 'target'),
        fixed: fixed && fee !== null,
        notify: fd.has('notify'),
        identity: offer?.identity,
        thumbnail: offer ? thumbnail : undefined,
      }
      await submit({
        type: 'save',
        draft,
        id: p?.id,
        version: p?.version,
        source: offer && offer.price === cost ? 'page' : 'manual',
      })
    } catch (err) {
      setError((err as Error).message)
    } finally {
      setBusy(false)
    }
  }
  return (
    <form className="entry" onSubmit={save}>
      <label>
        Product name
        <input
          name="name"
          required
          maxLength={180}
          placeholder="e.g. Studio headphones"
          defaultValue={p?.name || offer?.name || title}
        />
      </label>
      {!p && (
        <label>
          Product link
          <input
            name="url"
            type="url"
            required
            maxLength={2048}
            defaultValue={url}
            readOnly={popup}
            placeholder="https://shop.example/product"
          />
        </label>
      )}
      <div className="fields">
        <label>
          Item price
          <input
            name="price"
            inputMode="decimal"
            value={price}
            placeholder="0.00"
            required
            onChange={(e) => setPrice(e.target.value)}
          />
        </label>
        <label>
          Currency
          <select
            name="currency"
            value={currency}
            disabled={!!p}
            onChange={(e) => setCurrency(e.target.value)}
          >
            {currencies.map((s) => (
              <option key={s}>{s}</option>
            ))}
          </select>
        </label>
      </div>
      <div className="fields">
        <label>
          Delivery
          <input
            name="delivery"
            inputMode="decimal"
            value={delivery}
            placeholder="Unknown"
            onChange={(e) => {
              setDelivery(e.target.value)
              setFixed(!!e.target.value)
            }}
          />
        </label>
        <label>
          Crossed-out price
          <input
            name="list"
            inputMode="decimal"
            placeholder="Optional"
            defaultValue={asInput(offer ? offer.list : point?.list, currency)}
          />
        </label>
      </div>
      {fee === null ? (
        <small>Use 0 for free delivery. Leave blank if the cost is unknown.</small>
      ) : (
        <label className="tick">
          <input type="checkbox" checked={fixed} onChange={(e) => setFixed(e.target.checked)} />
          Keep this delivery cost for online checks
        </label>
      )}
      <div className="row summary">
        <span>
          <Truck size={17} />
          Delivered total
        </span>
        <strong>{!!cost && fee !== null ? money(cost + fee, currency) : 'Unknown'}</strong>
      </div>
      <label>
        Target total ({currency})
        <input
          name="target"
          inputMode="decimal"
          placeholder={
            p?.minDrop ? 'Minimum drop of ' + p.minDrop + '%' : 'Leave blank for any drop'
          }
          defaultValue={asInput(p?.target, currency)}
        />
      </label>
      <label className="tick">
        <input name="notify" type="checkbox" defaultChecked={p?.notify ?? true} />
        Notify me when the price drops
      </label>
      {error && <div role="alert">{error}</div>}
      <div className="actions">
        {close && (
          <button type="button" className="secondary" onClick={close}>
            Cancel
          </button>
        )}
        <button disabled={busy} className="primary">
          {p ? <Check size={17} /> : <Plus size={17} />}
          {p ? 'Save price' : 'Track product'}
          {popup && <ArrowRight size={16} />}
        </button>
      </div>
    </form>
  )
}
export function Target({
  p,
  save,
}: {
  p: Product
  save: (value: number | null, minDrop: number) => Promise<void>
}) {
  const [value, setValue] = useState(asInput(p.target, p.currency))
  const [minDrop, setMinDrop] = useState(String(p.minDrop || ''))
  const [error, setError] = useState('')
  return (
    <form
      className="entry"
      onSubmit={async (e) => {
        e.preventDefault()
        const v = parseMoney(value, p.currency)
        if (value.trim() && !v) return setError('Use a positive number or leave the target blank.')
        try {
          const min = value.trim() ? 0 : Number(minDrop)
          if (!Number.isInteger(min) || min < 0 || min > 99)
            throw Error('Minimum drop must be a whole percentage from 0 to 99.')
          await save(v, min)
        } catch (err) {
          setError((err as Error).message)
        }
      }}
    >
      <p>{p.name}</p>
      <label>
        Target total ({p.currency})
        <input
          inputMode="decimal"
          autoFocus
          value={value}
          placeholder="Any drop"
          onChange={(e) => setValue(e.target.value)}
        />
      </label>
      {!value.trim() && (
        <label>
          Minimum drop (%)
          <input
            inputMode="numeric"
            placeholder="Any drop"
            value={minDrop}
            onChange={(e) => setMinDrop(e.target.value)}
          />
        </label>
      )}
      <small>
        {value.trim()
          ? 'Get an alert when the delivered total crosses down to your target. Delivery must be known.'
          : Number(minDrop) > 0
            ? 'Compare each new reading with the immediately preceding one. Smaller drops do not accumulate.'
            : 'Get an alert for any lower total, or any lower item price if both delivery costs are unknown.'}
      </small>
      {error && <div role="alert">{error}</div>}
      <button className="primary">
        <ShieldCheck size={17} />
        Save alert
      </button>
    </form>
  )
}
