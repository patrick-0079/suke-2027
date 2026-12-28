import { run, assert, fs, path, prod } from './lib.mjs'
import { createHash } from 'node:crypto'
const folder = process.argv[2] === '--preview' ? 'tmp/qa/guide' : process.argv[2] || 'release'
const guide = path.join(folder, '游戏手册.html')
const file = path.join(folder, path.basename(prod))
const report = JSON.parse(await fs.readFile(path.join(folder, '验收数据.json'), 'utf8'))
assert.equal(
  createHash('sha256')
    .update(await fs.readFile(file))
    .digest('hex'),
  report.sha256,
)
if (process.argv[2] !== '--preview') {
  assert(report.tests.every((t) => t.ok && t.release === report.sha256))
  assert.equal(report.measurements.离线全收集.sha256, report.sha256)
  assert.equal(report.measurements.重启续玩.at(-1).end, 21)
  // Check the distributed bytes too, including the guide copied into the archive.
  for (const local of [guide, file, path.join(folder, '先读我.txt'), path.join(folder, '验收数据.json')]) {
    const value = await fs.readFile(local, 'utf8')
    const oldFeatures =
      /导入存档|导出存档|存档导入|存档导出|导入旅行存档|suke-2027\/moon-post-v1|importFile|旅行存档-|type=["']file["']/.exec(
        value,
      )
    assert.equal(
      oldFeatures?.[0],
      undefined,
      path.basename(local) + ' refers to an obsolete progress file action',
    )
    assert(!value.includes('file:///') && !value.includes('window.adventure=') && !value.includes('__QA__'))
  }
}
await run(
  folder === 'release' ? 'report' : process.argv[2] === '--preview' ? 'guide-review' : 'delivery-check',
  async ({ page, go, loc, key, note, shot, click, save }) => {
    await go(guide)
    assert.equal(await loc('.album figure').count(), 16)
    const files = await page.evaluate(async () => {
      const imgs = [...document.images].filter((i) => i.hasAttribute('src'))
      const names = [
        ...new Set(
          [...document.querySelectorAll('a[href]:not([href^="#"]),video,img[src]')].map(
            (el) => el.getAttribute('href') || el.getAttribute('src'),
          ),
        ),
      ]
      await Promise.all(
        imgs.map((i) => {
          i.loading = 'eager'
          return i.decode()
        }),
      )
      return names
    })
    for (const item of files) {
      assert(!item.includes('..') && !item.includes('://'))
      assert((await fs.stat(path.join(folder, item))).size > 1200)
    }
    note('离线资源和本地链接', files.length)
    const sizes = [
      [1440, 900],
      [1280, 720],
      [1024, 768],
      [812, 375],
      [760, 860],
      [520, 320],
      [390, 850],
      [320, 568],
    ]
    for (const [width, height] of sizes) {
      await page.setViewportSize({ width, height })
      await page.evaluate(() => scrollTo({ top: 0, behavior: 'instant' }))
      const measured = await page.evaluate(() => {
        const b = document.querySelector('.play').getBoundingClientRect()
        return [document.documentElement.scrollWidth, innerWidth, b.height]
      })
      assert(measured[0] <= measured[1] + 1 && measured[2] > 42, JSON.stringify(measured))
      if ([1440, 812, 390, 320].includes(width)) await shot('main-' + width, 70)
      await loc('figure a[data-gallery="01"]').click()
      await loc('#viewer[open]').waitFor()
      await key('ArrowRight')
      assert((await loc('#current').textContent()).startsWith('2 / 17'))
      await key('ArrowLeft')
      await key('ArrowLeft')
      await loc('#picture').evaluate((img) => img.decode())
      const m = await page.evaluate(() => {
        const dialog = document.querySelector('#viewer')
        return [dialog.scrollHeight - dialog.clientHeight, dialog.scrollWidth - dialog.clientWidth]
      })
      assert(m[0] <= 1 && m[1] <= 1, JSON.stringify({ width, height, m }))
      if ([320, 812].includes(width)) await shot('models-' + width, 50)
      await key('Escape')
      await loc('#viewer').waitFor({ state: 'hidden' })
    }
    note('手册、相册和弹出大图', sizes)
    const cdp = await page.context().newCDPSession(page)
    await cdp.send('Emulation.setTouchEmulationEnabled', { enabled: true, maxTouchPoints: 2 })
    const gesture = async (dx, dy = 0, cancel = false) => {
      const el = loc('#picture')
      await el.evaluate((img) => img.decode())
      const rect = await el.boundingBox()
      const x = rect.x + rect.width / 2,
        y = rect.y + rect.height / 2
      const send = (type, touchPoints) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints })
      await send('touchStart', [{ x, y, id: 1 }])
      await send('touchMove', [{ x: x + dx, y: y + dy, id: 1 }])
      await send(cancel ? 'touchCancel' : 'touchEnd', [])
    }
    for (const [width, height] of [
      [320, 568],
      [812, 375],
    ]) {
      await page.setViewportSize({ width, height })
      await loc('figure a[data-gallery="01"]').click()
      await loc('#viewer[open]').waitFor()
      const at = async (n) => assert((await loc('#current').textContent()).startsWith(n + ' / 17'))
      await gesture(-85)
      await at(2)
      await gesture(88)
      await at(1)
      await gesture(8)
      await gesture(-8, 62)
      await gesture(-88, 0, true)
      await at(1)
      await gesture(84)
      await at(17)
      await loc('#closePic').click()
    }
    await cdp.send('Emulation.setTouchEmulationEnabled', { enabled: false })
    await cdp.detach()
    note('竖屏横屏左右滑动翻页、首尾环回、短滑、纵滑和取消', true)
    await page.setViewportSize({ width: 1440, height: 900 })
    await loc('.models .smallLink').click()
    assert((await loc('#current').textContent()).includes('清晨围读'))
    await loc('#closePic').click()
    await loc('.spoiler summary').click()
    assert(await loc('.spoiler p').first().isVisible())
    await loc('.spoiler summary').click()
    assert(!(await loc('.spoiler p').first().isVisible()))
    for (const h of ['views', 'guide', 'checks']) {
      await page.evaluate((h) => document.getElementById(h).scrollIntoView({ behavior: 'instant' }), h)
      await shot(h, 180)
    }
    await page.evaluate(() => scrollTo({ top: 0, behavior: 'instant' }))
    const playback = await loc('video').evaluate(async (v) => {
      v.muted = true
      await v.play()
      v.currentTime = 35
      await new Promise((r) => v.addEventListener('seeked', r, { once: true }))
      v.pause()
      return [v.duration, v.videoWidth, v.videoHeight, v.currentTime, v.error]
    })
    note('本地短片播放与拖动', playback)
    assert.equal(playback[4], null)
    assert(Math.abs(playback[0] - report.video.seconds) < 0.1 && playback[1] === 1600 && playback[2] === 900)
    await shot('film', 60)
    await loc('a.play').click()
    await loc('#startgame').waitFor()
    assert.equal(await page.evaluate(() => typeof window.adventure), 'undefined')
    await click('play')
    await loc('#hud').waitFor()
    await key('f')
    await loc('#act:visible').waitFor()
    await key('e')
    await loc('.story').waitFor()
    await click('ok')
    await page.waitForFunction(() => JSON.parse(localStorage.getItem('suke2027_adventure_v1'))?.i === 1)
    await page.reload()
    await click('play')
    await loc('#hud').waitFor()
    assert.equal((await save()).i, 1)
    note('手册进入游戏、引导、取信、刷新和续玩', true)
    await key('Escape')
    await click('settings')
    assert.equal(await loc('input[type=file]').count(), 0)
    assert.doesNotMatch(await loc('#overlay').innerText(), /导出|导入|存档/)
    await key('Escape')
    await loc('#hud').waitFor()
    await key('Escape')
    await click('title')
    await click('settings')
    assert.equal(await loc('input[type=file]').count(), 0)
    assert.doesNotMatch(await loc('#overlay').innerText(), /导出|导入|存档/)
    await key('Escape')
    assert.match(await loc('#startgame span').innerText(), /继续/)
    await click('play')
    await loc('#hud').waitFor()
    await key('f')
    await loc('#act:visible').filter({ hasText: '准备出发' }).waitFor()
    await key('Escape')
    const another = await save()
    assert.equal(another.i, 1)
    assert(Math.hypot(another.at[0] + 64, another.at[2] - 36) < 4)
    await page.reload()
    await click('play')
    await loc('#hud').waitFor()
    assert.deepEqual((await save()).at, another.at)
    note('设置与标题页续玩，抵达纸渡口后再次刷新', true)
  },
)
