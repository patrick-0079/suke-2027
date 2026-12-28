// Check either an ephemeral loopback site or the deployed Worker.
// Disconnect after the title and keep the browser profile disposable.
import { chromium } from 'playwright'
import { execFileSync } from 'node:child_process'
import { createServer } from 'node:http'
import { once } from 'node:events'
import { createHash } from 'node:crypto'
import { fs, path, prod, assert, saveKey } from './lib.mjs'

const worker = process.argv.includes('--worker')
const root = path.resolve('tmp/qa', worker ? 'worker' : 'hosted')
await fs.mkdir(root, { recursive: true })
const { homepage, version } = JSON.parse(await fs.readFile('package.json', 'utf8'))
const assetsOnly = process.argv.includes('--assets-only')
const base = worker && new URL((assetsOnly ? homepage : process.argv[3]) || homepage)
if (worker) assert(base.href === homepage || /^http:\/\/127\.0\.0\.1:\d+\/$/.test(base.href))
async function readWorker(file, mime) {
  const res = await fetch(new URL(file, base), { redirect: 'error', signal: AbortSignal.timeout(45000) })
  assert.equal(res.status, 200, file)
  assert.match(res.headers.get('content-type'), mime)
  assert.match(res.headers.get('cache-control'), /max-age=0\b|no-cache|no-store/)
  return Buffer.from(await res.arrayBuffer())
}
const game = worker ? await readWorker('/', /^text\/html/) : await fs.readFile(prod)
const sha256 = createHash('sha256').update(game).digest('hex')
if (worker) {
  const release = JSON.parse(await readWorker('/release.json', /^application\/json/))
  const commit = execFileSync('git', ['rev-parse', 'HEAD'], { encoding: 'utf8' }).trim()
  assert.equal(release.version, version)
  assert.equal(release.commit, commit)
  assert.equal(release.sha256, sha256)
  assert.equal(release.source.file, 'source.zip')
  const source = await readWorker('/source.zip', /^application\/zip/)
  assert.equal(createHash('sha256').update(source).digest('hex'), release.source.sha256)
  assert(source.includes('suke-2027/LICENSE') && source.includes('suke-2027/src/main.ts'))
  const notice = await readWorker('/license.txt', /^text\/plain/)
  assert(notice.includes('LicenseRef-MITNC-1.0') && notice.includes('three.js authors'))
  assert(game.includes(notice))
  if (assetsOnly) {
    const built = JSON.parse(await fs.readFile('dist/release.json', 'utf8'))
    assert.deepEqual(release, built)
    assert((await fs.readFile('dist/source.zip')).equals(source))
    assert((await fs.readFile('dist/license.txt')).equals(notice))
  }
  console.log(base.origin, release)
  if (assetsOnly) process.exit(0)
}
const route = '/new-year/' + encodeURIComponent(path.basename(prod))
const report = { ok: false, sha256, requests: 0, blocked: 0, errors: [], stages: [] }
const server = createServer((req, res) => {
  if (req.url === '/favicon.ico') return res.writeHead(204).end()
  if (req.url !== route || req.method !== 'GET') return res.writeHead(404).end()
  res.writeHead(200, {
    'Content-Type': 'text/html; charset=utf-8',
    'Cache-Control': 'no-store',
    'Content-Length': game.length,
  })
  res.end(game)
})
let browser
try {
  if (!worker) {
    server.listen(0, '127.0.0.1')
    await once(server, 'listening')
  }
  const origin = worker ? base.origin : 'http://127.0.0.1:' + server.address().port
  const url = worker ? base.href : origin + route
  browser = await chromium.launch({ channel: 'msedge', headless: true })
  const context = await browser.newContext({ viewport: { width: 1450, height: 804 } })
  const page = await context.newPage()
  const loc = (s) => page.locator(s)
  const button = (k) => loc('[data-act="' + k + '"]:visible').first()
  const key = (k) => page.keyboard.press(k)
  await context.route('**/*', (r) => {
    const uri = r.request().url()
    if (uri === url && r.request().isNavigationRequest()) report.requests++
    if (uri === url || uri === origin + '/favicon.ico' || /^(blob|data):/.test(uri)) return r.continue()
    report.blocked++
    return r.abort()
  })
  page.on('pageerror', (e) => report.errors.push(e.message))
  page.on('console', (e) => {
    if (e.type() === 'error') report.errors.push(e.text())
  })
  const stage = async (n) => {
    await page.waitForFunction(
      ([name, i]) => JSON.parse(localStorage.getItem(name) || 'null')?.i === i,
      [saveKey, n],
    )
    report.stages.push(n)
  }
  const use = async (text) => {
    await key('f')
    await loc('#act:visible').filter({ hasText: text }).waitFor()
    await key('e')
  }
  const response = await page.goto(url)
  assert.equal(response.status(), 200)
  assert.equal(
    createHash('sha256')
      .update(await response.body())
      .digest('hex'),
    sha256,
  )
  await button('play').waitFor()
  await button('credits').click()
  const download = loc('#overlay a[download][href="/source.zip"]')
  if (url === homepage) {
    await download.waitFor({ state: 'visible' })
    assert.match(await download.innerText(), /MITNC-1\.0/)
  } else assert.equal(await download.count(), 0)
  await button('close').first().click()
  await context.setOffline(true)
  assert.equal(await page.evaluate(() => navigator.onLine), false)
  await button('play').click()
  await loc('#hud').waitFor()
  await stage(0)
  await use('取信')
  await button('ok').click()
  await stage(1)
  await use('准备出发')
  await button('ok').click()
  await button('land').click()
  await stage(2)
  await use('接露')
  await stage(3)
  await page.screenshot({ path: path.join(root, 'dew.png') })
  assert.equal(report.requests, 1)
  await context.setOffline(false)
  await page.reload()
  await button('play').filter({ hasText: '继续远行' }).click()
  await loc('#hud').waitFor()
  await stage(3)
  await context.setOffline(true)
  await use('倾叶')
  await stage(4)
  assert.equal(report.requests, 2)
  assert.equal(report.blocked, 0)
  assert.deepEqual(report.errors, [])
  assert.equal(await page.evaluate(() => typeof window.adventure), 'undefined')
  assert.equal(
    createHash('sha256')
      .update(worker ? await readWorker('/', /^text\/html/) : await fs.readFile(prod))
      .digest('hex'),
    sha256,
  )
  await page.screenshot({ path: path.join(root, 'after.png') })
  report.ok = true
  console.log(origin, '网页载入后断网，取信、渡河、接露，恢复连接刷新后再次断网倾叶', report)
} finally {
  try {
    await browser?.close()
  } finally {
    if (server.listening) {
      server.closeAllConnections()
      server.close()
    }
    await fs.writeFile(path.join(root, 'result.json'), JSON.stringify(report, null, 2))
  }
}
