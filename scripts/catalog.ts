// Run from a scheduler with a curated list of public product URLs. No HTTP listener.
import { mkdir, readFile, rename, writeFile } from 'node:fs/promises'
import { join } from 'node:path'
import { feedKey } from '../src/feed'
import { fetchText, readHtml } from '../src/online'
import { safeUrl } from '../src/model'
import type { Offer } from '../src/extract'
const [source, folder] = process.argv.slice(2)
if (!source || !folder) throw Error('Usage: node tools/catalog.mjs products.json ./catalog')
const urls: unknown = JSON.parse(await readFile(source, 'utf8'))
if (!Array.isArray(urls) || !urls.every((x) => typeof x === 'string'))
  throw Error('Use an array of public product URLs.')
await mkdir(folder, { recursive: true })
for (const input of new Set<string>(urls)) {
  try {
    const url = safeUrl(input)
    const file = join(folder, await feedKey(url))
    const entry = { ...readHtml(await fetchText(url), url), at: Date.now() }
    let entries: (Offer & { at: number })[] = []
    try {
      entries = JSON.parse(await readFile(file, 'utf8')).entries
    } catch (e) {
      if ((e as NodeJS.ErrnoException).code !== 'ENOENT') throw e
    }
    if (entries.some((e) => e.currency !== entry.currency || e.identity !== entry.identity))
      throw Error('Identity or currency changed. Review before continuing.')
    const result = { url, entries: [...entries, entry].slice(-800) }
    await writeFile(file + '.tmp', JSON.stringify(result))
    await rename(file + '.tmp', file)
    console.log('Recorded', new URL(url).hostname, entry.name)
  } catch (e) {
    console.error('Skipped listing:', (e as Error).message)
    process.exitCode = 1
  }
}
