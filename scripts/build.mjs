import { build as vite } from 'vite'
import { build as esbuild } from 'esbuild'
import { readFile, mkdir, writeFile, copyFile } from 'node:fs/promises'
import sharp from 'sharp'

await mkdir('public/icons', { recursive: true })
for (const size of [16, 32, 48, 128]) {
  await sharp('src/mark.svg', { density: 300 })
    .resize(size)
    .png()
    .toFile('public/icons/' + size + '.png')
}
await vite({
  build: {
    target: 'chrome120',
    assetsInlineLimit: 6000,
    rolldownOptions: { input: ['index.html', 'popup.html'] },
  },
})
await esbuild({
  entryPoints: ['src/worker.ts'],
  outdir: 'dist',
  bundle: true,
  target: 'chrome120',
  format: 'iife',
  jsx: 'automatic',
  minify: true,
})
const notices = await readFile('NOTICES.txt', 'utf8')
await copyFile('NOTICES.txt', 'dist/NOTICES.txt')
const result = await esbuild({
  entryPoints: ['src/demo.tsx'],
  write: false,
  bundle: true,
  target: 'es2022',
  minify: true,
  format: 'iife',
  jsx: 'automatic',
  outfile: 'preview.js',
  loader: { '.woff2': 'dataurl', '.svg': 'dataurl' },
  define: { 'process.env.NODE_ENV': '"production"' },
})
const css = result.outputFiles.find((f) => f.path.endsWith('.css')).text
const js = result.outputFiles
  .find((f) => f.path.endsWith('.js'))
  .text.replace(/<\/script/gi, '<\\/script')
const page = (await readFile('demo.html', 'utf8'))
  .replace(/<script.*<\/script>/, () => '<script>' + js + '</script>')
  .replace('</head>', () => '<style>' + css + '</style></head>')
await mkdir('preview', { recursive: true })
await writeFile(
  'preview/PriceGuard-Demo.html',
  page.replace('</html>', () => '<!--\n' + notices.replaceAll('--', '- -') + '\n-->\n</html>'),
)
await esbuild({
  entryPoints: ['scripts/catalog.ts'],
  bundle: true,
  format: 'esm',
  platform: 'node',
  target: 'node22',
  outfile: 'tools/catalog.mjs',
})
