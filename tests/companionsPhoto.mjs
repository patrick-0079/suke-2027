import { run, debug, assert, fs, path } from './lib.mjs'
await run('companionsPhoto', async ({ go, key, page, shot, click, note, root, loc, pause }) => {
  await go(debug)
  await click('play')
  await loc('#hud').waitFor()
  const rows = []
  for (const step of [19, 20, 18]) {
    const start = await page.evaluate((step) => {
      const g = adventure,
        { p, w, s } = g
      Object.assign(s, { i: step, route: [0, -1, -1, 0], draftPath: [0, 1, 1, 0], stamps: 2 })
      w.invalidate()
      p.teleport(step === 20 ? [0, 6, -80] : [-64.68, 0, 36])
      p.len = 6.36
      function frame() {
        for (let n = 0; n < 3; n++) p.update(1 / 90)
        g.t += 1 / 30
        p.draw(g.t, 1 / 30)
      }
      frame()
      if (step !== 18) {
        p.keys.add('KeyW')
        p.keys.add('ShiftLeft')
        for (let i = 0; i < 520; i++) {
          frame()
          if (Math.hypot(p.p.x - p.target.at[0], p.p.z - p.target.at[2]) < 1.25) break
        }
        p.resetKeys()
      }
      for (let j = 0; j < 60; j++) frame()
      g.updateHud()
      w.draw(g.t, 1 / 30, w.night, false, true)
      return { pos: p.here, angle: w.hero.base.rotation.y, near: p.near(p.target.at, p.target.r) }
    }, step)
    assert(start.near || step === 18, JSON.stringify(start))
    await key('p')
    await loc('#photo').waitFor()
    const pose = async () =>
      page.evaluate(() => {
        const { p, w } = adventure,
          c = w.camera
        const bounds = (o, i) => {
          let crop = false,
            overlap = false,
            behind = false
          const R = document.querySelector('#photo .choices').getBoundingClientRect()
          for (const x of [-1, 1])
            for (const y of [0, i ? 1.48 : 1.98]) {
              const v = o.position.clone()
              v.x += Math.cos(p.yaw) * x * (i ? 0.57 : 0.83)
              v.z += Math.sin(p.yaw) * x * (i ? 0.57 : 0.83)
              v.y += y
              v.project(c)
              crop ||= Math.abs(v.x) > 1 || Math.abs(v.y) > 1 || Math.abs(v.z) > 1
              overlap ||= ((1 - v.y) * innerHeight) / 2 > R.top
            }
          const eye = c.position.clone().sub(o.position)
          behind = Math.cos(o.rotation.y - Math.atan2(eye.x, eye.z)) < 0.85
          return { crop, overlap, behind }
        }
        return {
          visible: w.crew.filter((o) => o.visible).length,
          shadows: w.crewShadow.filter((o) => o.visible).length,
          bounds: [w.hero.base, ...w.crew].map(bounds),
          pos: p.here,
          len: p.len,
          angle: w.hero.base.rotation.y,
        }
      })
    for (const [W, H] of [
      [1280, 720],
      [390, 844],
      [568, 320],
      [320, 568],
      [844, 390],
      [800, 600],
      [360, 800],
      [1024, 768],
      [2560, 1080],
    ]) {
      await page.setViewportSize({ width: W, height: H })
      await pause(240)
      const data = await pose()
      rows.push({ step, W, H, ...data })
      if (W === 1280 || W === 390 || W === 568 || data.bounds.some((o) => o.crop || o.overlap))
        await shot('party-' + step + '-' + W, 60)
      if (W === 1280 || W === 390) {
        await click('selfie')
        await page.waitForFunction(() => adventure.closeUp && !adventure.w.crew.some((a) => a.visible))
        const solo = await pose()
        assert.equal(solo.visible + solo.shadows, 0)
        assert(!solo.bounds[0].crop)
        await shot('solo-' + step + '-' + W, 90)
        await click('selfie')
        await page.waitForFunction(() => !adventure.closeUp && adventure.w.crew.every((a) => a.visible))
        await pause(145)
        const again = await pose()
        assert.equal(again.visible, 3)
        assert.equal(again.shadows, data.shadows)
        assert.equal(again.len, data.len)
        assert.deepEqual(again.pos, data.pos)
      }
    }
    await page.setViewportSize({ width: 1280, height: 720 })
    await page.mouse.move(640, 360)
    await page.mouse.wheel(0, -215)
    await page.waitForFunction(() => adventure.p.len < 5.8)
    await key('Escape')
    await loc('#hud').waitFor()
    await pause(260)
    const after = await pose()
    assert.equal(after.visible, 3)
    assert.equal(after.len, 6.36)
    assert.equal(after.angle, start.angle)
    assert.deepEqual(after.pos, start.pos)
  }
  const failures = rows.filter(
    (r) => r.visible !== 3 || r.bounds.some((o) => o.crop || o.overlap || o.behind),
  )
  await fs.writeFile(path.join(root, 'frames.json'), JSON.stringify({ rows, failures }, null, 2))
  note('码头、升风台和窗台合照的四人构图、单人近照、手动缩放、退出还原', {
    checks: rows.length,
    solo: 6,
    failed: failures.length,
  })
  assert.deepEqual(
    failures.map((a) => [a.step, a.W, a.bounds]),
    [],
  )
})
