import fs from 'node:fs/promises'
import path from 'node:path'
import { pathToFileURL } from 'node:url'
import { chromium, firefox, webkit } from 'playwright'
import sharp from 'sharp'
import assert from 'node:assert/strict'
export { fs, path, sharp, assert }
export const prod = 'release/今晚换我们画月亮.html'
export const debug = 'tmp/qa/debug.html'
export const saveKey = 'suke2027_adventure_v1'
export const prefsKey = 'suke2027_prefs_v1'
export async function run(name, fn, options = {}) {
  const type = process.env.GAME_ENGINE || 'msedge'
  const root = path.resolve('tmp/qa', type === 'msedge' ? '' : 'compat/' + type, name)
  await fs.mkdir(root, { recursive: true })
  const log = [],
    errors = [],
    network = [],
    warnings = []
  const browser =
    type === 'firefox'
      ? await firefox.launch({ headless: true })
      : type === 'webkit'
        ? await webkit.launch({ headless: true })
        : await chromium.launch({
            channel:
              options.channel ||
              (type === 'msedge' ? 'msedge' : type === 'chromium' ? 'chromium' : undefined),
            headless: true,
            args: options.autoplay === false ? [] : ['--autoplay-policy=no-user-gesture-required'],
          })
  const page = await browser.newPage({
    viewport: { width: 1366, height: 768 },
    acceptDownloads: true,
    offline: true,
    ...options.device,
  })
  page.setDefaultTimeout(type === 'msedge' ? 16500 : 45000)
  page.on('console', (m) => {
    if (m.type() === 'error' || m.type() === 'warning') {
      const content = m.text().slice(0, 480)
      if (m.type() === 'error' || type === 'msedge') {
        errors.push(content)
        console.warn(content.slice(0, 200))
      } else if (!warnings.includes(content)) {
        warnings.push(content)
        if (warnings.length <= 4) console.warn(content.slice(0, 200))
      }
    }
  })
  page.on('pageerror', (e) => {
    errors.push(e.stack)
    console.error(String(e))
  })
  page.on('request', (r) => {
    if (/^https?:/.test(r.url())) network.push(r.url())
  })
  const loc = (s) => page.locator(s)
  const act = (a) => loc('[data-act="' + a + '"]:visible').first()
  const click = async (a) => act(a).click()
  const key = async (k) => page.keyboard.press(k)
  const pause = (ms) => page.waitForTimeout(ms)
  const shot = async (n, ms = 260) => {
    await pause(ms)
    await page.screenshot({ path: path.join(root, n + '.png'), timeout: 12000 })
  }
  const note = (title, data) => {
    log.push({ title, data })
    console.log(title, JSON.stringify(data ?? '').slice(0, 280))
  }
  const save = () => page.evaluate((k) => JSON.parse(localStorage.getItem(k) || 'null'), saveKey)
  const go = async (file = prod) => page.goto(pathToFileURL(path.resolve(file)).href)
  let ok = false
  try {
    await fn({ browser, page, root, loc, act, go, click, key, pause, shot, note, save, network, errors })
    assert.equal(network.length, 0)
    assert.equal(errors.length, 0)
    ok = true
    await fs.rm(path.join(root, 'failed.png'), { force: true })
  } catch (e) {
    try {
      await shot('failed', 0)
      console.error(
        'last UI',
        await page
          .locator('body')
          .innerText()
          .then((t) => t.slice(0, 350)),
      )
    } catch {}
    throw e
  } finally {
    await fs.writeFile(
      path.join(root, 'log.json'),
      JSON.stringify({ ok, log, errors, warnings, network, type, engine: browser.version() }, null, 2),
    )
    await browser.close()
  }
}
