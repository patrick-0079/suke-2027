import { run, debug, assert, path, sharp, fs } from './lib.mjs'
const name = process.argv[2] || 'portrait'
await run(
  name,
  async ({ go, page, click, loc, key, note, shot, root, pause, save }) => {
    await go(debug)
    await click('play')
    await loc('#hud').waitFor()
    const start = await save()
    const metrics = () =>
      page.evaluate(() => {
        const g = adventure,
          r = g.w.renderer
        return [
          r.domElement.width,
          r.domElement.height,
          r.getPixelRatio(),
          r.info.memory.geometries,
          r.info.memory.textures,
          r.info.programs.length,
        ]
      })
    const size = async (w, h) => {
      await page.setViewportSize({ width: w, height: h })
      await pause(250)
    }
    const capture = async (tag) => {
      const before = await metrics()
      const file = path.join(root, tag + '.png')
      const download = page.waitForEvent('download')
      await key('p')
      await (await download).saveAs(file)
      const q = sharp(file),
        info = await q.metadata()
      assert(info.width && info.height && Math.max(info.width, info.height) >= 1919)
      assert((await q.stats()).entropy > 2.5, 'empty image ' + tag)
      const after = await metrics()
      assert.deepEqual(after.slice(0, 3), before.slice(0, 3))
      return [info.width, info.height]
    }
    await key('p')
    await click('selfie')
    await pause(500)
    assert((await loc('#faceBtn').innerText()).includes('拉远'))
    await click('pose')
    await click('pose')
    await page.waitForFunction(() => adventure.w.hero.cheerful)
    if ((await loc('#lensBtn').getAttribute('aria-pressed')) === 'false') await click('focus')
    await pause(380)
    const md = await capture('soft')
    await click('focus')
    await pause(245)
    await capture('sharp')
    await click('pose')
    await page.waitForFunction(() => !adventure.w.hero.cheerful)
    const row = []
    for (const [w, h] of [
      [320, 568],
      [568, 320],
      [390, 844],
      [768, 1024],
      [1280, 720],
      [2560, 1080],
    ]) {
      await size(w, h)
      const bad = await page.evaluate(() => {
        const controls = [...document.querySelectorAll('#photo button:not([hidden]),#photo .eyeline')],
          errors = []
        for (const a of controls) {
          const A = a.getBoundingClientRect()
          if (A.left < -0.05 || A.top < -0.05 || A.right > innerWidth + 0.05 || A.bottom > innerHeight + 0.05)
            errors.push(a.textContent)
          for (const b of controls) {
            if (a === b) continue
            const B = b.getBoundingClientRect()
            if (A.left < B.right && A.right > B.left && A.top < B.bottom && A.bottom > B.top)
              errors.push(a.textContent + '/' + b.textContent)
          }
        }
        return errors
      })
      assert.deepEqual(bad, [])
      if (w <= 390) row.push(await capture('post-' + w))
    }
    await size(960, 540)
    await click('focus')
    await pause(320)
    await key('Escape')
    await loc('#hud').waitFor()
    assert.deepEqual((await save()).at, start.at)
    assert(await page.evaluate(() => !adventure.p.pose || adventure.p.pose === 'idle'))
    note('看镜头、挥叶、笑脸、两种景深、六种窗口无控件交叠与原位返回', { md, row })
    const counts = []
    for (let i = 0; i < 8; i++) {
      await key('p')
      await click('selfie')
      await page.waitForFunction(() => adventure.w.hero.portrait)
      await pause(100)
      await key('Escape')
      await page.waitForFunction(() => !adventure.w.hero.portrait)
      counts.push(await metrics())
    }
    for (let j = 3; j < 6; j++) assert(counts[7][j] <= counts[1][j] + 1, JSON.stringify(counts))
    note('相机反复开关，渲染资源计数稳定', [counts[1], counts[7]])
    await page.evaluate(() => {
      const g = adventure
      Object.assign(g.s, { i: 21, seen: true, stars: 4095, stamps: 7, stamp: 1 })
      g.w.invalidate()
      g.p.teleport([0, 6, -86], 0, false)
      g.w.weather.night = 0.13
    })
    await key('p')
    await click('groupShot')
    await pause(1410)
    const band = await capture('party')
    await key('Escape')
    await key('n')
    await loc('#theatre').waitFor()
    await page.evaluate(() => (adventure.festival.start = performance.now() - 3.61 * 1000))
    await pause(200)
    const lights = await capture('show')
    await click('skip')
    note('围读合影和烟花截图无界面，保存后继续', { band, lights })
  },
  { device: { viewport: { width: 960, height: 540 }, deviceScaleFactor: 1 } },
)
