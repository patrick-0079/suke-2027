import { run, debug, assert, saveKey, fs, path, sharp } from './lib.mjs'
await run('extras', async ({ page, go, click, loc, key, act, save, shot, note, root, pause }) => {
  await go(debug)
  await click('play')
  const hud = () => loc('#hud').waitFor({ state: 'visible' })
  await hud()
  const warp = async (i, at, values = {}) =>
    page.evaluate(
      ([i, at, values]) => {
        const f = adventure
        f.close()
        Object.assign(f.s, { i, ...values })
        f.w.invalidate()
        f.p.teleport(at)
        f.resume()
        f.save()
      },
      [i, at, values],
    )
  const walk = async (at = null, find = '') => {
    const result = await page.evaluate((at) => {
      let f = adventure,
        p = f.p,
        seen = 0
      if (at) p.navigate(at)
      const before = p.here
      while (p.onRoute && seen++ < 9000) {
        p.update(1 / 90)
        f.collect()
      }
      f.collect()
      f.updateHud()
      f.save()
      return {
        seen,
        before,
        at: p.here,
        what: f.context()[0],
        tip: document.querySelector('#notice').textContent,
      }
    }, at)
    assert(result.seen < 9000, JSON.stringify(result))
    if (find) assert.equal(result.what, find, JSON.stringify(result))
    return result
  }
  const exercise = async (name, fn) => {
    await fn()
    note(name, true)
  }
  await exercise('前置露水给豆点，进度回到接露并可正常继续', async () => {
    await warp(3, [-22, 0, 43])
    await walk([-34, 0, 55], 'side0')
    await key('e')
    await click('ok')
    const s = await save()
    assert.equal(s.stamps, 1)
    assert.equal(s.i, 2)
    await walk([-22, 0, 43], 'quest')
    await key('e')
    assert.equal((await save()).i, 3)
  })
  await exercise('额外接露后读档，跑到小凳，领取邮票', async () => {
    await warp(6, [-22, 0, 43], { stamps: 0, stamp: 0 })
    await key('e')
    assert.equal((await save()).bonus, true)
    await page.reload()
    await click('play')
    await hud()
    assert.equal(await page.evaluate(() => adventure.p.water), true)
    await key('g')
    await click('tab-2')
    await click('side-0')
    await walk(null, 'side0')
    await key('e')
    await click('ok')
    assert.equal((await save()).stamps, 1)
    assert.equal((await save()).bonus, false)
  })
  await exercise('先取折角邮票、途中重置叶桥、书签送回、再接主线', async () => {
    await warp(6, [51, 6, 49])
    await key('e')
    await click('root0')
    await click('restartRoot')
    assert.equal(await loc('.board .bud').count(), 0)
    for (let j = 0; j < 4; j++) await click('root0')
    await click('join')
    await click('ok')
    await walk(null, 'side1')
    await shot('01-corner')
    await key('e')
    await click('ok')
    await hud()
    let s = await save()
    assert.equal(s.stamps, 3)
    assert.equal(s.i, 6)
    assert.equal(s.at[0], 50)
    assert.deepEqual(s.other, [-1, -2, -3, -4])
    await page.reload()
    await click('play')
    await hud()
    await key('e')
    await click('root1')
    assert(await act('root1').isDisabled())
    for (const j of [0, 1, 2]) await click('root' + j)
    await click('join')
    await hud()
    assert.equal((await save()).i, 7)
    await walk([69, 6, 49], 'quest')
    await key('e')
    assert.equal((await save()).i, 8)
  })
  await exercise('两面旗重置、顺风邮票、三张邮票回查', async () => {
    await warp(10, [79, 9, -39])
    await key('g')
    await click('tab-2')
    await click('side-2')
    await walk(null, 'side2')
    await key('e')
    await click('vane-0')
    await click('windReset')
    await click('vane-1')
    await click('vane-1')
    await click('windDone')
    await click('ok')
    await hud()
    assert.equal((await save()).stamps, 7)
    await key('g')
    await click('tab-2')
    await click('stamp-0')
    await shot('02-all')
    await key('g')
    assert.equal((await save()).stamp, 1)
  })
  await exercise('叶印手帐 12 个目的地、真实碰撞逐帧步行、自动拾取与读档', async () => {
    await warp(21, [0, 6, -80], { draftPath: [0, -1, -1, 0], seen: true, stars: 0 })
    const counts = []
    for (let j = 0; j < 12; j++) {
      let s = await save()
      if (s.stars & (1 << j)) continue
      await key('g')
      await click('tab-3')
      await click('star-' + j)
      let result = await walk()
      s = await save()
      assert(s.stars & (1 << j), JSON.stringify([j, result]))
      counts.push([j, result.seen])
    }
    note('拾取过程（序号，90Hz 步数）', counts)
    await page.reload()
    await click('play')
    await hud()
    const s = await save()
    assert.equal(s.stars, 4095)
    assert.equal(s.stamps, 7)
    await key('g')
    await click('tab-3')
    await shot('03-secrets')
    await key('g')
  })
  await exercise('相机围读 / 相机不修改存档位置 / 退出恢复', async () => {
    const s = await save()
    await key('p')
    await click('groupShot')
    await shot('04-group', 860)
    const before = await save()
    assert.deepEqual(before.at, s.at)
    await key('Escape')
    await hud()
    assert.deepEqual(await page.evaluate(() => adventure.p.here), s.at)
    await key('h')
    assert.equal((await save()).at[2], -80)
  })
  await exercise('三个休息位置，拍照返回后回原位，角色站立恢复', async () => {
    for (let [kind, xyz] of [
      ['tea', [-34.21, 0.477, 55]],
      ['bridge', [-55.6, 0.12, 37.5]],
      ['book', [64, 6.33, 39]],
    ]) {
      await warp(21, xyz, { stamps: 7 })
      const start = await save()
      assert.equal(await page.evaluate(() => adventure.context()[0]), 'seat-' + kind)
      await key('e')
      await loc('#photo').waitFor()
      await shot('seat-' + kind, 805)
      const now = await page.evaluate(() => ({
        bench: adventure.w.bench,
        read: adventure.w.stage.reading.visible,
        crew: adventure.w.crew.filter((x) => x.visible).length,
      }))
      assert.deepEqual(now, { bench: kind, read: kind === 'book', crew: 1 })
      await key('Escape')
      await hud()
      assert.deepEqual(await page.evaluate(() => adventure.p.here), start.at)
      assert.equal(await page.evaluate(() => adventure.w.bench), '')
      assert.deepEqual((await save()).at, start.at)
    }
  })
  await exercise('触发重飞，保持通关和邮票', async () => {
    await warp(21, [79, 18, 6])
    await key('e')
    await click('land')
    await hud()
    const s = await save()
    assert.equal(s.i, 21)
    assert.equal(s.stamps, 7)
    assert.equal(s.at[0], 79)
  })
  await exercise('星灯河、未升起的浮石和书山落差自动救回', async () => {
    const probes = await page.evaluate(() => {
      const f = adventure,
        p = f.p
      const fall = (i, start, keys) => {
        Object.assign(f.s, { i, route: [], other: [], draftPath: [] })
        p.teleport(start, 0, false)
        for (let k of keys) p.keys.add(k)
        for (let j = 0; j < 300 && p.lost === 0; j++) p.update(1 / 90)
        const info = { from: start, to: p.here, lost: p.lost, stage: f.s.i, grounded: p.grounded }
        p.resetKeys()
        return info
      }
      return [
        fall(1, [-64, 0, 30], ['KeyD']),
        fall(11, [26, 0, -38], ['KeyA']),
        fall(6, [50, 6, 49], ['KeyD']),
      ]
    })
    note('坠落回退点', probes)
    for (const p of probes) assert(p.lost > 0 && p.grounded, JSON.stringify(p))
  })
  await exercise('菜单设置切换画质与音量，刷新保持', async () => {
    await warp(21, [-100, 0, 36], { draftPath: [0, 1, 1, 0], route: [0, 1, 1, 0] })
    await key('Escape')
    await click('settings')
    for (let q of [0, 2, 1, 0]) {
      await loc('[data-pref=quality]').selectOption('' + q)
      await pause(270)
    }
    for (let k of ['sound', 'reduced', 'labels', 'assist']) await loc('[data-pref=' + k + ']').click()
    await click('close')
    await hud()
    await page.reload()
    const v = await page.evaluate(() => adventure.pref)
    assert.equal(v.sound, false)
    assert.equal(v.quality, 0)
    assert(v.reduced && !v.assist && !v.labels)
  })
  await exercise('重新出发需要确认，取消保持，确认重开清空', async () => {
    let org = await save()
    await click('reset')
    await click('close')
    assert.deepEqual(await save(), org)
    await click('reset')
    await click('new')
    await hud()
    const fresh = await save()
    assert.equal(fresh.i, 0)
    assert.equal(fresh.stars + fresh.stamps, 0)
    assert.equal(fresh.at[0], -100)
    assert.equal(fresh.seen, false)
  })
})
