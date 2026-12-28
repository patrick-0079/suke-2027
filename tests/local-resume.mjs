// Start fresh and resume after a reload in each independent file:// context.
// Use launcher PLAYWRIGHT_BROWSERS_PATH before importing Playwright.
import path from 'node:path'
import { createHash } from 'node:crypto'
process.env.PLAYWRIGHT_BROWSERS_PATH ||= path.resolve('tmp/qa/browsers')
const { run, fs, prod, assert } = await import('./lib.mjs')
const release = createHash('sha256')
  .update(await fs.readFile(prod))
  .digest('hex')
const rows = []
for (const [type, scale] of [
  ['msedge', 1.25],
  ['firefox', 1.5],
  ['webkit', 2],
  ['chromium', 2.5],
  ['msedge', 1],
]) {
  process.env.GAME_ENGINE = type
  await run(
    'local-resume-' + type + '-' + scale,
    async ({ page, go, click, key, loc, save, note, shot, browser }) => {
      await go()
      await click('play')
      await loc('#hud').waitFor()
      await key('f')
      await loc('#act:visible').waitFor()
      await key('e')
      await click('ok')
      await loc('#hud').waitFor()
      await key('Escape')
      await loc('.layer-pause').waitFor()
      const before = await save()
      assert.equal(before.i, 1)
      await page.reload()
      await loc('#startgame').waitFor()
      assert.match(await loc('#startgame span').innerText(), /继续/)
      await click('play')
      await loc('#hud').waitFor()
      const after = await save()
      assert.deepEqual(after, before)
      await key('g')
      await loc('#chart').waitFor()
      const metrics = await page.evaluate(() => {
        const el = document.querySelector('.window')
        const visible = [...el.querySelectorAll('button:not(:disabled)')].filter(
          (b) => b.getClientRects().length,
        )
        const bad = visible.filter((b) => {
          const r = b.getBoundingClientRect()
          return !b.contains(document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2))
        })
        return {
          dpr: devicePixelRatio,
          width: innerWidth,
          height: innerHeight,
          buttons: visible.length,
          missed: bad.map((b) => b.dataset.act),
        }
      })
      assert.equal(metrics.missed.length, 0, JSON.stringify(metrics))
      await shot('map')
      await key('g')
      await key('Escape')
      await click('settings')
      assert.equal(await loc('input[type=file]').count(), 0)
      note('原浏览器刷新续玩与高分屏地图', [type, scale, metrics])
      rows.push({ engine: type, version: browser.version(), ...metrics })
    },
    { device: { viewport: { width: 1280, height: 720 }, deviceScaleFactor: scale } },
  )
}
assert.equal(
  release,
  createHash('sha256')
    .update(await fs.readFile(prod))
    .digest('hex'),
)
await fs.writeFile('tmp/qa/local-resume.json', JSON.stringify({ ok: true, release, rows }, null, 2))
