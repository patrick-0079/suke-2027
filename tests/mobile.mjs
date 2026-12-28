import { run, debug, assert, fs, path } from './lib.mjs'
const name = process.argv[2] || 'touch'
await run(
  name,
  async ({ page, root, go, shot, click, act, loc, pause, note }) => {
    await go(debug)
    await shot('home')
    await act('play').tap()
    await page.waitForFunction(() => window.adventure?.playing && !document.getElementById('hud').hidden)
    await page.waitForTimeout(320)
    assert(await loc('#joy').isVisible())
    const middle = async (el) => {
      const b = await loc(el).boundingBox()
      return { x: b.x + b.width * 0.5, y: b.y + b.height * 0.5 }
    }
    const joy = await middle('#joy'),
      jump = await middle('#jump')
    const c = await page.context().newCDPSession(page)
    const input = async (type, touches) =>
      c.send('Input.dispatchTouchEvent', { type, touchPoints: touches.map((o, i) => ({ ...o, id: i + 1 })) })
    const pos = () => page.evaluate(() => adventure.p.here)
    await input('touchStart', [joy])
    let forward = { x: joy.x, y: joy.y - 53 }
    await input('touchMove', [forward])
    await pause(345)
    await input('touchStart', [forward, jump])
    await pause(260)
    let at = await pos()
    await shot('dual', 0)
    await input('touchEnd', [])
    assert(at[1] > 0.27 && at[2] < 35.6, 'two fingers ' + JSON.stringify(at))
    await pause(900)
    let fin = await pos()
    await pause(200)
    let now = await pos()
    assert(Math.abs(fin[2] - now[2]) < 0.066)
    let yaw = await page.evaluate(() => adventure.p.yaw)
    await input('touchStart', [{ x: 530, y: 166 }])
    await input('touchMove', [{ x: 608, y: 174 }])
    await input('touchEnd', [])
    await pause(110)
    assert(Math.abs((await page.evaluate(() => adventure.p.yaw)) - yaw) > 0.15)
    note('摇杆、同时跳跃、松手停下、拖动视角', at)
    await act('guide').tap()
    await loc('#act').waitFor({ state: 'visible' })
    await act('interact').tap()
    await act('ok').tap()
    await page.waitForFunction(() => adventure.s.i === 1)
    await act('camera').tap()
    await loc('#photo').waitFor()
    const zoom = () => page.evaluate(() => adventure.p.len)
    const initial = await zoom()
    await input('touchStart', [
      { x: 314, y: 155 },
      { x: 486, y: 155 },
    ])
    await input('touchMove', [
      { x: 243, y: 155 },
      { x: 567, y: 155 },
    ])
    await pause(140)
    const closeUp = await zoom()
    assert(closeUp < initial * 0.79, 'pinch ' + [initial, closeUp])
    await input('touchMove', [
      { x: 328, y: 155 },
      { x: 469, y: 155 },
    ])
    await input('touchEnd', [])
    await pause(100)
    const wide = await zoom()
    assert(wide > initial * 1.05, 'reverse pinch ' + wide)
    await act('close').tap()
    assert(Math.abs((await zoom()) - initial) < 0.001)
    note('相机双指捏放、拉远和退出还原', [initial, closeUp, wide])
    const sizes = [
      [520, 320],
      [568, 320],
      [320, 568],
      [393, 852],
      [667, 375],
      [812, 375],
      [844, 390],
      [1024, 768],
      [1280, 720],
      [1440, 900],
    ]
    const issues = []
    for (let [w, h] of sizes) {
      const prefix = w + 'x' + h + '-'
      await page.setViewportSize({ width: w, height: h })
      await pause(100)
      const check = async (k, makeImage = false) => {
        await pause(130)
        const result = await page.evaluate((k) => {
          const all = document.querySelectorAll('button:not([disabled]),input,textarea,select,#joy,#sugar')
          const visible = [...all]
            .filter(
              (e) =>
                e.getClientRects().length &&
                !e.closest('[hidden]') &&
                getComputedStyle(e).pointerEvents !== 'none',
            )
            .map((e) => [e, e.getBoundingClientRect()])
          const problem = []
          const name = (e) => e.id || e.getAttribute('data-act') || e.innerText || e.type
          for (let [el, r] of visible) {
            if (!el.closest('#overlay') && !document.getElementById('overlay').hidden) continue
            if (
              r.x < -0.9 ||
              r.right > innerWidth + 0.9 ||
              (!el.closest('.window') && (r.y < -0.9 || r.bottom > innerHeight + 0.9))
            )
              problem.push([name(el), 'out'])
            if (!el.closest('.window') && r.width && r.height) {
              let other = document.elementFromPoint(r.x + r.width * 0.5, r.y + r.height * 0.5)
              if (!el.contains(other)) problem.push([name(el), 'blocked', name(other)])
            }
            for (const [e, b] of visible) {
              if (el === e || el.contains(e) || e.contains(el)) continue
              if (!document.getElementById('overlay').hidden && !e.closest('#overlay')) continue
              const dx = Math.min(r.right, b.right) - Math.max(r.left, b.left),
                dy = Math.min(r.bottom, b.bottom) - Math.max(r.y, b.y)
              if (dx > 3 && dy > 3) problem.push([name(el), name(e), 'overlap', Math.round(dx * dy)])
            }
          }
          if (['moon', 'journal', 'roots'].includes(k)) {
            const a = document.querySelector('.window')
            if (a && a.scrollHeight > a.clientHeight + 2)
              problem.push(['panel height', a.scrollHeight - a.clientHeight])
          }
          for (let win of document.querySelectorAll('.window'))
            if (win.scrollWidth > win.clientWidth + 2)
              problem.push(['overflowX', win.scrollWidth - win.clientWidth])
          return problem
        }, k)
        if (result.length) issues.push([prefix + k, result])
        if (makeImage || result.length) await shot(prefix + k, 50)
      }
      const tiny = w === 520 || w === 320 || w === 812
      await page.evaluate(() => {
        let f = adventure
        f.title()
      })
      await check('title', tiny)
      await act('play').tap()
      await page.waitForFunction(() => adventure.playing)
      await page.evaluate(() => {
        let f = adventure
        f.s.i = 0
        f.p.teleport([-100, 0, 36])
        f.w.invalidate()
        document.getElementById('notice').hidden = true
      })
      await check('start', tiny)
      await page.evaluate(() => {
        let f = adventure
        f.s.i = 13
        f.w.invalidate()
        f.p.teleport([9, 0.45, -38])
        f.updateHud()
      })
      await check('active', tiny)
      for (const [k, fn] of [
        ['journal', () => adventure.journal.open()],
        ['growth', () => adventure.journal.open(1)],
        ['notes', () => adventure.journal.open(2)],
        ['leaves', () => adventure.journal.open(3)],
        ['pause', () => adventure.pause()],
        ['settings', () => adventure.settings()],
        ['help', () => adventure.help()],
        [
          'roots',
          () => {
            let f = adventure
            f.s.i = 6
            f.w.invalidate()
            f.p.teleport([51, 6, 49], 1.57, false)
            f.puzzles.bridge()
          },
        ],
        [
          'other',
          () => {
            let f = adventure
            f.s.i = 17
            f.w.invalidate()
            f.p.teleport([-47, 0, 36], -1.57, false)
            f.puzzles.bridge(true)
          },
        ],
        ['echo', () => adventure.puzzles.listen()],
        ['wind', () => adventure.puzzles.wind(true)],
        [
          'camera',
          () => {
            let f = adventure
            f.s.i = 21
            f.s.stamps = 7
            f.p.teleport([0, 6, -81])
            f.camera()
          },
        ],
        ['moon', () => adventure.moon.open()],
        ['sealed', () => adventure.moon.seal()],
        ['letter', () => adventure.letter()],
        ['card', () => adventure.card()],
        ['show', () => adventure.show(false)],
      ]) {
        await page.evaluate(fn)
        await check(k, tiny && ['journal', 'roots', 'moon', 'camera', 'show'].includes(k))
        await page.evaluate(() => {
          const f = adventure
          if (f.festival.on) f.finish()
          f.close()
        })
      }
      await page.evaluate(() => {
        let f = adventure
        f.s.i = 0
        f.p.teleport([-100, 0, 36])
        f.save()
      })
      note('viewport ' + w + ' × ' + h, issues.filter((x) => x[0].startsWith(prefix)).length)
    }
    await fs.writeFile(path.join(root, 'issues.json'), JSON.stringify(issues, null, 2))
    if (issues.length) console.log('ISSUES', JSON.stringify(issues).slice(0, 1200))
    assert.equal(issues.length, 0)
  },
  { device: { viewport: { width: 812, height: 375 }, isMobile: true, hasTouch: true, deviceScaleFactor: 1 } },
)
