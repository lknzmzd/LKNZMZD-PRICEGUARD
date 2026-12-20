import { parse, type DefaultTreeAdapterTypes as T } from 'parse5'
import { extract, type Metadata, type Offer } from './extract'
import { originPattern, type Product, last, type Point } from './model'
export function readHtml(html: string, pageUrl?: string) {
  const data: Metadata = { title: '', ld: [], meta: {} }
  const remaining: T.Node[] = [parse(html)]
  while (remaining.length) {
    const node = remaining.pop()!
    if ('tagName' in node) {
      const attr: Record<string, string> = Object.fromEntries(
        node.attrs.map((a) => [a.name, a.value]),
      )
      const text = () =>
        node.childNodes
          .map((n) => ('value' in n ? n.value : ''))
          .join('')
          .trim()
      if (
        node.tagName === 'script' &&
        attr.type?.toLowerCase() === 'application/ld+json' &&
        data.ld.length < 60
      )
        data.ld.push(text())
      if (node.tagName === 'title' && !data.title) data.title = text().slice(0, 180)
      const k = (attr.property || attr.itemprop || attr.name || '').toLowerCase()
      if (
        (node.tagName === 'meta' || attr.itemprop) &&
        /^(?:product:|og:price|og:title$|price$|pricecurrency$|sku$|availability$)/.test(k)
      ) {
        const value = (attr.content || attr.href || text()).trim().slice(0, 260)
        if (value) {
          if (
            k in data.meta &&
            data.meta[k] !== value &&
            (k === 'price' || k.endsWith(':amount') || k === 'pricecurrency')
          )
            data.meta[k] = 'ambiguous'
          else data.meta[k] = value
        }
      }
    }
    if ('childNodes' in node)
      for (let i = node.childNodes.length - 1; i >= 0; i--) remaining.push(node.childNodes[i])
  }
  return extract(data, pageUrl)
}
export async function fetchText(url: string, limit = 4000000) {
  originPattern(url)
  const response = await fetch(url, {
    credentials: 'omit',
    cache: 'no-store',
    redirect: 'error',
    referrerPolicy: 'no-referrer',
    signal: AbortSignal.timeout(14000),
  })
  if (!response.ok || !response.body)
    throw Error(
      'The shop returned HTTP ' + response.status + '. Open the product to check it manually.',
    )
  const reader = response.body.getReader(),
    decoder = new TextDecoder()
  let text = '',
    length = 0
  try {
    while (true) {
      const part = await reader.read()
      if (part.done) break
      length += part.value.byteLength
      if (length > limit) throw Error('This page is too large for a background check.')
      text += decoder.decode(part.value, { stream: true })
    }
  } finally {
    await reader.cancel().catch(() => {})
  }
  return text + decoder.decode()
}
export function match(p: Product, offer: Offer, at = Date.now()): Point {
  if (offer.currency !== p.currency)
    throw Error('The shop changed currency. Check this listing manually.')
  if (p.identity && offer.identity !== p.identity)
    throw Error('Product or variant changed. Check this listing manually.')
  if (!p.identity && offer.name.trim().toLowerCase() !== p.name.trim().toLowerCase())
    throw Error('Name differs from the saved product. Verify it from the shop page.')
  return {
    at,
    price: offer.price,
    delivery: p.fixed ? last(p).delivery : offer.delivery,
    list: offer.list,
    source: 'online',
  }
}
