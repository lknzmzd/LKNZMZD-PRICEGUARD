import { useRef, useState } from 'react'
import { Download, Upload, Check } from 'lucide-react'
import { backup, MAX_BACKUP, readBackup, saveLocal } from './transfer'
import type { State } from './model'

export function Backup({
  state,
  importFile,
}: {
  state: State
  importFile: (raw: string) => Promise<void>
}) {
  const [pending, setPending] = useState<{
    raw: string
    count: number
    skipped: number
    names: string[]
  }>()
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const picker = useRef<HTMLInputElement>(null)
  async function preview(file: File) {
    setError('')
    setBusy(true)
    setPending(undefined)
    try {
      if (file.size > MAX_BACKUP) throw Error('Choose a backup of up to 8 MB.')
      const raw = await file.text()
      const { products, skipped } = readBackup(raw, state)
      setPending({ raw, count: products.length, skipped, names: products.map((p) => p.name) })
    } catch (e) {
      setError((e as Error).message)
    } finally {
      setBusy(false)
    }
  }
  async function confirm() {
    if (!pending) return
    setBusy(true)
    setError('')
    try {
      await importFile(pending.raw)
      setPending(undefined)
    } catch (e) {
      setError((e as Error).message)
    } finally {
      setBusy(false)
    }
  }
  return (
    <div className="backups">
      <h3>Watchlist backup</h3>
      <p>
        Save product links, price history and alert rules in a local JSON file. Imported products
        start with automatic checks off. Existing watches stay unchanged.
      </p>
      <div className="actions">
        <button
          className="secondary"
          disabled={!state.products.length}
          onClick={() => saveLocal('PriceGuard-Watchlist.json', backup(state), 'application/json')}
        >
          <Download />
          Save backup
        </button>
        <input
          hidden
          ref={picker}
          type="file"
          aria-label="Choose backup"
          accept=".json,application/json"
          onChange={(e) => {
            const file = e.target.files?.[0]
            e.target.value = ''
            if (file) void preview(file)
          }}
        />
        <button className="secondary" disabled={busy} onClick={() => picker.current?.click()}>
          <Upload />
          Import backup
        </button>
      </div>
      {pending && (
        <div className="previewimport">
          <b>
            {pending.count} new · {pending.skipped} duplicates
          </b>
          {!!pending.count && (
            <ul>
              {pending.names.map((name, i) => (
                <li key={i}>{name}</li>
              ))}
            </ul>
          )}
          <div className="actions">
            <button className="secondary" disabled={busy} onClick={() => setPending(undefined)}>
              Cancel
            </button>
            {!!pending.count && (
              <button className="primary" disabled={busy} onClick={confirm}>
                <Check />
                Import {pending.count} {pending.count === 1 ? 'product' : 'products'}
              </button>
            )}
          </div>
        </div>
      )}
      {error && <div role="alert">{error}</div>}
    </div>
  )
}
