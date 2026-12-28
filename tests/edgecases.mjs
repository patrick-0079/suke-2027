import { run, assert, debug, prod, saveKey } from './lib.mjs'

const midnight = Date.parse('2027-01-01T00:00:00+08:00')
await run(
  'game-audit/edgecases',
  async ({ page, go, act, loc, key, save, shot, note, errors, network }) => {
    const hud = () => loc('#hud').waitFor()
    const tap = (a) => act(a).tap()
    const clock = (seconds) => page.clock.setFixedTime(new Date(midnight + seconds * 1000))
    const checkpoint = () =>
      page.evaluate((k) => JSON.parse(localStorage.getItem(k + '_checkpoint')), saveKey)
    // Use the actual single-file release for shared storage and browser touch synthesis.
    await go(prod)
    assert.equal(await page.evaluate(() => typeof window.adventure), 'undefined')
    await tap('play')
    await hud()
    const initial = await save()
    const popup = page.waitForEvent('popup')
    await page.evaluate(() => {
      window.open(location.href, '_blank')
    })
    const stale = await popup
    stale.on('pageerror', (e) => errors.push(e.stack))
    stale.on('request', (r) => {
      if (/^https?:/.test(r.url())) network.push(r.url())
    })
    try {
      await stale.locator('#startgame').tap()
      await stale.locator('#hud').waitFor()
      await stale.keyboard.press('Escape')
      await stale.locator('.layer-pause').waitFor()
      assert.deepEqual(await save(), initial)
      await page.bringToFront()
      await tap('guide')
      await loc('#act').waitFor()
      await loc('#route').waitFor({ state: 'hidden' })
      const center = async (sel) => {
        const r = await loc(sel).boundingBox()
        return { x: r.x + r.width / 2, y: r.y + r.height / 2 }
      }
      const cdp = await page.context().newCDPSession(page)
      const touch = (type, ...points) =>
        cdp.send('Input.dispatchTouchEvent', {
          type,
          touchPoints: points.map((p, i) => ({ id: i + 1, ...p })),
        })
      const joy = await center('#joy'),
        use = await center('#act')
      // Dragging off the button must cancel the second finger's action.
      await touch('touchStart', joy)
      await touch('touchStart', joy, use)
      await touch('touchMove', joy, { x: use.x, y: use.y - 74 })
      await touch('touchEnd')
      assert(await loc('#hud').isVisible())
      await touch('touchStart', joy)
      await touch('touchStart', joy, use)
      await touch('touchEnd')
      await loc('.layer-story').waitFor({ timeout: 3500 })
      assert.equal((await save()).i, 0)
      await tap('ok')
      await hud()
      await key('Escape')
      await loc('.layer-pause').waitFor()
      const newer = await save(),
        backup = await checkpoint()
      assert.equal(newer.i, 1)
      assert.equal(backup.i, 1)
      note('摇杆按住时第二指移出取消，轻触取信', true)
      // A paused older tab still runs pagehide when refreshed.
      await stale.reload()
      assert.deepEqual(await save(), newer)
      assert.deepEqual(await checkpoint(), backup)
      assert.deepEqual(await stale.evaluate((k) => JSON.parse(localStorage.getItem(k)), saveKey), newer)
      note('旧标签刷新不会覆盖新进度和检查点', newer.i)
    } finally {
      await stale.close()
    }

    await tap('title')
    const backup = await checkpoint()
    await page.evaluate((k) => localStorage.setItem(k, JSON.stringify({ i: 0 })), saveKey)
    await page.reload()
    await tap('play')
    await hud()
    assert.deepEqual(await save(), backup)
    assert.deepEqual(await checkpoint(), backup)
    note('主档为可解析的残缺 JSON 时恢复完整检查点', backup.i)

    // Only the debug build is used to position the player and accelerate movement.
    await clock(-90)
    await go(debug)
    await tap('play')
    await hud()
    await page.keyboard.down('w')
    await page.waitForFunction(() => adventure.p.speed > 0.1)
    await page.keyboard.down('Control')
    await page.keyboard.up('w')
    await page.keyboard.up('Control')
    const release = await page.evaluate(() => {
      const p = adventure.p,
        from = p.p.clone()
      for (let i = 0; i < 90; i++) p.update(1 / 90)
      return { held: p.keys.has('KeyW'), drift: from.distanceTo(p.p) }
    })
    assert(!release.held && release.drift < 0.3, JSON.stringify(release))
    note('按住 Ctrl 松开 W 后正常减速停步', release)

    // Pause in the first airborne frame, independent of GPU speed.
    await page.evaluate(() => {
      const g = adventure
      g.p.jump()
      g.p.update(1 / 90)
      g.pause()
    })
    assert(!(await page.evaluate(() => adventure.p.grounded)))
    await tap('camera')
    assert(await loc('.layer-pause').isVisible())
    assert(await loc('#notice').isVisible())
    assert.match(await loc('#notice').textContent(), /落地/)
    await tap('close')
    await page.waitForFunction(() => adventure.p.grounded)
    await tap('camera')
    await loc('#photo').waitFor()
    await tap('close')
    await hud()
    note('跳起暂停时提示落地后再拍照，落地可进入和退出相机', true)

    const warp = (i, at) =>
      page.evaluate(
        ([i, at]) => {
          const g = adventure
          Object.assign(g.s, {
            i,
            route: [0, -1, -1, 0],
            draftPath: i >= 18 ? [0, -1, -1, 0] : [],
            heard: i >= 18,
            seen: i === 21,
          })
          g.w.invalidate()
          g.p.teleport(at)
          g.resume()
          g.save()
        },
        [i, at],
      )
    const startGlide = async (i) => {
      await warp(i, [79, 18, 6])
      await key('e')
      await loc('#journey').waitFor()
    }
    await startGlide(9)
    await tap('land')
    await hud()
    assert.equal((await save()).i, 10)
    assert.equal((await save()).landing, false)
    assert.doesNotMatch(await loc('#notice').textContent(), /三个风圈/)
    await startGlide(9)
    await page.evaluate(() => {
      const p = adventure.p
      for (let i = 0; i < 800 && p.ride; i++) p.update(1 / 90)
    })
    await hud()
    assert.equal((await save()).landing, true)
    assert.match(await loc('#notice').textContent(), /三个风圈/)
    await startGlide(21)
    await key('Escape')
    await hud()
    assert.equal((await save()).i, 21)
    assert.equal((await save()).landing, true)
    assert.doesNotMatch(await loc('#notice').textContent(), /三个风圈/)
    note('首次跳过不计满圈，完整穿圈后重飞跳过保留记录并按本次提示', true)

    const trackBench = async () => {
      await tap('map')
      await tap('tab-2')
      await tap('side-0')
      await hud()
      return page.evaluate(() => {
        const g = adventure
        for (let i = 0; i < 2500 && g.p.onRoute; i++) g.p.update(1 / 90)
        g.updateHud()
        return g.context()[0]
      })
    }
    await warp(17, [-43, 0, 38])
    assert(await page.evaluate(() => adventure.p.water && !adventure.p.bonus))
    assert.equal(await trackBench(), 'water')
    await tap('interact')
    assert.equal((await save()).bonus, true)
    assert.equal(await trackBench(), 'side0')
    await tap('interact')
    await tap('ok')
    await hud()
    const side = await save()
    assert.equal(side.i, 17)
    assert.equal(side.stamps & 1, 1)
    assert.equal(side.bonus, false)
    assert(await page.evaluate(() => adventure.p.water))
    note('共生桥的水保留给主线，叶凳先取额外露水再领邮票', true)

    await warp(19, [-65, 0, 36])
    const beforeWatch = await save()
    await key('n')
    await loc('#theatre').waitFor()
    await shot('crew-19')
    const positions = await page.evaluate(() => {
      const w = adventure.w
      return [w.hero.base, ...w.crew]
        .filter((a) => a.visible)
        .map((a) => a.position.x)
        .sort((a, b) => a - b)
    })
    assert.equal(positions.length, 4)
    assert(
      positions.slice(1).every((x, i) => x - positions[i] > 1),
      JSON.stringify(positions),
    )
    await tap('skip')
    await hud()
    assert.deepEqual(await save(), beforeWatch)
    note('伙伴跟随阶段观景，四人分开站立，返回保留原进度', positions)

    await warp(20, [0, 6, -86])
    await key('e')
    await tap('seal')
    await tap('wait')
    assert.equal((await save()).watched, false)
    await clock(-4)
    await loc('#theatre').waitFor()
    assert(await page.evaluate(() => adventure.festival.real))
    await clock(2)
    await page.waitForFunction(() => adventure.festival.time >= 2)
    await clock(61)
    await loc('.layer-letter').waitFor()
    const end = await save()
    assert.equal(end.i, 21)
    assert(end.seen && end.watched)
    await page.reload()
    await tap('play')
    await hud()
    assert.equal((await save()).watched, true)
    note('正式守岁结束生成合影，刷新后仍保留观景记录', true)
  },
  { device: { viewport: { width: 812, height: 375 }, isMobile: true, hasTouch: true, deviceScaleFactor: 1 } },
)
