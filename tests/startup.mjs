import { chromium } from 'playwright'
import { prod, fs, path, assert, saveKey } from './lib.mjs'
import { pathToFileURL } from 'node:url'
import { createHash } from 'node:crypto'
const folder = 'tmp/qa/startup'
await fs.mkdir(folder, { recursive: true })
const game = pathToFileURL(path.resolve(prod)).href
const hash = async () =>
  createHash('sha256')
    .update(await fs.readFile(prod))
    .digest('hex')
const sha256 = await hash()
const browser = await chromium.launch({ channel: 'msedge', headless: true, args: ['--disable-webgl'] })
const errors = [],
  network = []
try {
  const ctx = await browser.newContext({ offline: true })
  const page = await ctx.newPage()
  page.on('pageerror', (e) => errors.push(e.message))
  page.on('request', (r) => {
    if (/^https?:/.test(r.url())) network.push(r.url())
  })
  const sizes = [
    [1280, 720],
    [568, 320],
    [320, 568],
  ]
  const saved = () => page.evaluate((key) => localStorage.getItem(key), saveKey)
  await page.goto(game)
  const before = await saved()
  for (const [width, height] of sizes) {
    await page.setViewportSize({ width, height })
    await page.locator('#startgame').click()
    await page.locator('[data-act=reload]').waitFor({ state: 'visible' })
    assert.match(await page.locator('#overlay').innerText(), /WebGL 2/)
    await page.screenshot({ path: path.join(folder, width + '-noWebGL.png') })
    const loaded = page.waitForEvent('load')
    await page.locator('[data-act=reload]').click()
    await loaded
    await page.locator('#startgame').waitFor()
    assert.equal(await saved(), before)
  }
  assert.deepEqual(errors, [])
  assert.deepEqual(network, [])
  assert.equal(await hash(), sha256)
  console.log('缺少 WebGL 2 时提示、重试和存档保持', sizes)
  await fs.writeFile(
    path.join(folder, 'log.json'),
    JSON.stringify({ sha256, ok: true, sizes, network, errors }),
  )
} finally {
  await browser.close()
}
