import { test, expect } from '@playwright/test'
import { writeFile, readdir, readFile } from 'node:fs/promises'
import { join, resolve } from 'node:path'
import { promisify } from 'node:util'
import { execFile } from 'node:child_process'
test('scheduled collector writes a static history and appends the next observation', async ({}, info) => {
  const input = info.outputPath('links.json'),
    folder = info.outputPath('history')
  const url = 'https://shop.example/blue?size=2'
  await writeFile(input, JSON.stringify([url]))
  const mock = info.outputPath('prices.mjs')
  await writeFile(
    mock,
    `globalThis.fetch=async()=>new Response('<title>Blue</title><meta property="product:price:currency" content="EUR"><meta property="product:price:amount" content="12.34">')`,
  )
  for (let i = 0; i < 2; i++)
    await promisify(execFile)(process.execPath, [
      '--import',
      mock,
      resolve('tools/catalog.mjs'),
      input,
      folder,
    ])
  const [name] = await readdir(folder)
  expect(name).toMatch(/^[a-f0-9]{64}\.json$/)
  const catalog = JSON.parse(await readFile(join(folder, name), 'utf8'))
  expect(catalog.url).toBe(url)
  expect(catalog.entries).toHaveLength(2)
  expect(catalog.entries[1].price).toBe(1234)
})
