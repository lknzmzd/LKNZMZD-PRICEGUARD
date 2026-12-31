import { build } from 'esbuild'
import { readFile, mkdir, writeFile, rm, copyFile, readdir, stat } from 'node:fs/promises'
import { zipSync, unzipSync } from 'fflate'
import { marked } from 'marked'
import { createRequire } from 'node:module'

const folder = 'site-dist'
const write = (name, value) => writeFile(folder + '/' + name, value)
const read = (name) => readFile(folder + '/' + name)
const version = JSON.parse(await readFile('package.json', 'utf8')).version
const manifest = JSON.parse(await readFile('dist/manifest.json', 'utf8'))
if (version !== manifest.version) throw Error('Rebuild PriceGuard before packaging the website.')
await rm(folder, { recursive: true, force: true })
for (const dir of ['demo', 'privacy', 'downloads'])
  await mkdir(folder + '/' + dir, { recursive: true })
const require = createRequire(import.meta.url)
const template = '../preview/page.cjs'
await build({
  entryPoints: ['website/page.tsx'],
  bundle: true,
  jsx: 'automatic',
  format: 'cjs',
  platform: 'node',
  packages: 'external',
  outfile: 'preview/page.cjs',
})
const { site, subpage } = require(template)
const home = site(version)
const privacy = subpage('Privacy', marked.parse(await readFile('PRIVACY.md', 'utf8')))
await write('index.html', lknzmzdPublicSeo(home))
await write('privacy/index.html', privacy)
await write(
  '404.html',
  subpage(
    'Page unavailable',
    '<h1>Page unavailable</h1><p>We could not find this page. <a href="/">Go to PriceGuard</a></p>',
  ),
)
await build({
  entryPoints: ['website/client.ts'],
  bundle: true,
  minify: true,
  format: 'iife',
  target: 'es2022',
  outfile: folder + '/home.js',
})
await build({
  entryPoints: ['website/home.css'],
  bundle: false,
  minify: true,
  outfile: folder + '/home.css',
})
for (const [src, dest] of [
  ['website/_headers', '_headers'],
  ['src/mark.svg', 'mark.svg'],
  ['NOTICES.txt', 'NOTICES.txt'],
  ['node_modules/@fontsource-variable/inter/files/inter-latin-wght-normal.woff2', 'inter.woff2'],
  ...['PriceGuard-Chrome.zip', 'PriceGuard-Demo.html', 'SHA256SUMS'].map((s) => [
    'downloads/' + s,
    'downloads/' + s,
  ]),
])
  await copyFile(src, folder + '/' + dest)
// Serve the interactive demo with external scripts so the site needs no unsafe-inline exceptions.
const demo = await readFile('preview/PriceGuard-Demo.html', 'utf8')
const script = demo.match(/<script>([\s\S]*?)<\/script>/i)?.[1]
const css = demo.match(/<style>([\s\S]*?)<\/style>/i)?.[1]
if (!script || !css) throw Error('Demo bundle missing')
await write('demo/app.js', script)
await write(
  'demo/app.css',
  css +
    '\n.homeLink{display:block;text-align:center;padding:8px 0;color:#1b50c8;font-size:13px;font-weight:600;background:#eff4ff}',
)
await write(
  'demo/index.html',
  demo
    .replace('<script>' + script + '</script>', '<script defer src="/demo/app.js"></script>')
    .replace('<style>' + css + '</style>', '<link rel="stylesheet" href="/demo/app.css">')
    .replace('<body>', '<body><a class="homeLink" href="/">← Back to PriceGuard</a>'),
)
await write('robots.txt', "User-agent: *\nAllow: /\nDisallow: /downloads/\nSitemap: https://priceguard.lknzmzd.com/sitemap.xml\n")
await write('sitemap.xml', "<?xml version=\"1.0\" encoding=\"UTF-8\"?>\n<urlset xmlns=\"http://www.sitemaps.org/schemas/sitemap/0.9\">\n  <url><loc>https://priceguard.lknzmzd.com/</loc></url>\n</urlset>\n")
const packed = {}
for (const path of (await readdir(folder, { recursive: true })).sort()) {
  if (!(await stat(folder + '/' + path)).isFile()) continue
  const key = path.replaceAll('\\', '/')
  packed[key] = await read(key)
}
const archive = zipSync(packed, { level: 9, mtime: new Date(2020, 0, 1) })
const files = unzipSync(archive)
for (const name of [
  'index.html',
  '_headers',
  'privacy/index.html',
  'demo/index.html',
  'downloads/PriceGuard-Chrome.zip',
  ...Object.keys(packed),
]) {
  if (!packed[name]?.length || !packed[name].equals(files[name]))
    throw Error('Invalid Cloudflare archive ' + name)
}
await writeFile('downloads/PriceGuard-Cloudflare.zip', archive)
// Local, self-contained preview. Keep this archive-independent file out of Cloudflare's public root.
const encoded = (name, mime) => 'data:' + mime + ';base64,' + packed[name].toString('base64')
const inline = (s) =>
  s
    .replace(
      /<link rel="stylesheet" href="\/home.css"\s*\/?>/g,
      () =>
        '<style>' +
        packed['home.css']
          .toString()
          .replace('/inter.woff2', encoded('inter.woff2', 'font/woff2')) +
        '</style>',
    )
    .replaceAll('/mark.svg', encoded('mark.svg', 'image/svg+xml'))
    .replaceAll('href="/"', 'href="#top"')
const previewJS = `const targets=${JSON.stringify({
  '/demo/': demo,
  '/privacy/': inline(privacy)
    .replace('<header>', '<header hidden>')
    .replace(/<footer>[\s\S]*?<\/footer>/, ''),
  '/downloads/SHA256SUMS': packed['downloads/SHA256SUMS'].toString(),
})};
for(const a of document.querySelectorAll('a[href]')){
 const path=a.getAttribute('href');
 if(targets[path]){a.href=URL.createObjectURL(new Blob([targets[path]],{type:path.includes('SHA256')?'text/plain':'text/html'}));a.target='_blank';a.rel='noopener'}
}
`
const merged = inline(home)
  .replaceAll(
    'href="/downloads/PriceGuard-Chrome.zip"',
    'download="PriceGuard-Chrome.zip" href="' +
      encoded('downloads/PriceGuard-Chrome.zip', 'application/zip') +
      '"',
  )
  .replace(/<script[^>]*src="\/home.js"[^>]*><\/script>/, '')
const embedded = merged.replace(
  '</body>',
  () =>
    '<script>(()=>{' +
    previewJS.replace(/<\/script/gi, '<\\/script') +
    '})();' +
    packed['home.js'].toString().replace(/<\/script/gi, '<\\/script') +
    '</script></body>',
)
await writeFile('preview/PriceGuard-Website.html', embedded)
console.log('Cloudflare website ready in ' + folder + ' · ' + Object.keys(packed).length + ' files')


// Public homepage metadata; never applied to demo, private, or workspace routes.
function lknzmzdPublicSeo(html) {
  const head = html.split(/<\/head>/i)[0];
  const tags = [["name","author","Ilkin Azimzade"],["name","description","Track product prices, compare delivery costs, and get price-drop alerts. A LKNZMZD project by Ilkin Azimzade."],["property","og:type","website"],["property","og:site_name","LKNZMZD"],["property","og:title","LKNZMZD PriceGuard"],["property","og:description","Track product prices, compare delivery costs, and get price-drop alerts. A LKNZMZD project by Ilkin Azimzade."],["property","og:url","https://priceguard.lknzmzd.com/"],["name","twitter:card","summary"],["name","twitter:title","LKNZMZD PriceGuard"],["name","twitter:description","Track product prices, compare delivery costs, and get price-drop alerts. A LKNZMZD project by Ilkin Azimzade."]];
  const additions = tags.filter(([key, name]) => !new RegExp('\\b' + key + '\\s*=\\s*["\\\']' + name + '["\\\']', 'i').test(head)).map(([key, name, value]) => '<meta ' + key + '="' + name + '" content="' + value + '">');
  if (!/\brel\s*=\s*["']canonical["']/i.test(head)) additions.push("<link rel=\"canonical\" href=\"https://priceguard.lknzmzd.com/\">");
  return html.replace(/<\/head>/i, () => additions.join('\n') + '\n</head>');
}
