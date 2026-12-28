import { run, debug, assert, path, fs } from './lib.mjs'
await run('framing', async ({ page, go, click, root, note, shot }) => {
  await go(debug)
  await click('play')
  await page.waitForFunction(() => adventure.playing)
  await page.evaluate(() => {
    adventure.playing = false
    adventure.sound.suppressed = true
    adventure.sound.apply()
    document.getElementById('notice').hidden = true
  })
  const rows = []
  for (const [width, height, touch] of [
    [520, 320, false],
    [520, 320, true],
    [568, 320, false],
    [568, 320, true],
    [640, 360, true],
    [844, 390, true],
    [667, 375, false],
    [700, 500, false],
    [800, 600, true],
    [960, 540, false],
    [1024, 600, false],
    [900, 695, false],
    [1280, 720, false],
    [1440, 900, false],
    [320, 568, true],
    [345, 720, false],
    [360, 640, false],
    [640, 830, true],
    [768, 1024, true],
    [360, 800, true],
    [390, 844, false],
    [390, 844, true],
    [412, 915, true],
    [375, 812, true],
  ]) {
    await page.setViewportSize({ width, height })
    for (const [step, guide] of [
      [19, false],
      [19, true],
      [20, false],
      [20, true],
      ...(width === 1280 ? [[10, false]] : []),
    ]) {
      const metrics = await page.evaluate(
        ([step, guide, touch]) => {
          const g = adventure,
            { w, p, s } = g
          g.pref.touch = touch
          g.appearance()
          Object.assign(s, { i: step, route: [0, -1, -1, 0], draftPath: [0, 1, 1, 0], stamps: 0 })
          w.resize()
          w.invalidate()
          const base = step === 19 ? [-64.68, 0, 36] : step === 20 ? [0, 6, -80] : [79, 9, -39]
          p.teleport(base)
          p.len = 6.36
          g.hudState = g.navText = ''
          g.updateHud()
          const frame = (dt = 1 / 30) => {
            for (let n = 0; n < 3; n++) p.update(dt / 3)
            g.t += dt
            p.draw(g.t, dt)
          }
          frame()
          if (step !== 10) {
            if (guide) p.navigate()
            else {
              p.keys.add('KeyW')
              p.keys.add('ShiftLeft')
            }
            for (let i = 0; i < 510; i++) {
              frame()
              if (guide ? !p.onRoute : Math.hypot(p.p.x - p.target.at[0], p.p.z - p.target.at[2]) < 1.26)
                break
            }
            p.resetKeys()
          }
          g.updateHud()
          for (let i = 0; i < 44; i++) frame()
          g.updateHud()
          w.draw(g.t, 1 / 30, w.night, false, true)
          const r = document.getElementById('act').getBoundingClientRect()
          const all = [p.p, ...w.crew.map((o) => o.position)]
          const dims = all.map((pos, j) => {
            const foot = pos.clone().project(w.camera)
            const center = pos.clone()
            center.y += j === 0 ? 1 : 0.65
            const side = center.clone()
            side.x += Math.cos(p.yaw) * (j === 0 ? 0.84 : 0.64)
            side.z += Math.sin(p.yaw) * (j === 0 ? 0.84 : 0.64)
            center.project(w.camera)
            side.project(w.camera)
            return {
              x: ((1 + center.x) * innerWidth) / 2,
              y: ((1 - center.y) * innerHeight) / 2,
              radius: (Math.abs(side.x - center.x) * innerWidth) / 2,
              extent: ((1 - foot.y) * innerHeight) / 2,
            }
          })
          const overlap = dims.filter(
            (o) => o.x + o.radius > r.left && o.x - o.radius < r.right && o.extent > r.top,
          )
          const crop = dims.filter(
            (o) => o.x - o.radius < 0 || o.x + o.radius > innerWidth || o.extent > innerHeight,
          )
          return {
            ok: p.near(p.target.at, p.target.r),
            at: p.here,
            dim: dims,
            top: r.top,
            overlap: overlap.length,
            crop: crop.length,
          }
        },
        [step, guide, touch],
      )
      const name = `${width}-${touch ? 'touch' : 'keys'}-${step}-${guide ? 'guide' : 'forward'}`
      rows.push({ name, step, guide, width, height, touch, ...metrics })
      if (!guide || metrics.overlap || metrics.crop) await shot(name, 65)
    }
  }
  const failures = rows.filter((r) => r.step !== 10 && (!r.ok || r.overlap || r.crop))
  await fs.writeFile(path.join(root, 'frames.json'), JSON.stringify({ rows, failures }, null, 2))
  note('升风台和月盘抵达时实测四人站位与互动键', {
    checks: rows.filter((r) => r.step !== 10).length,
    failed: failures.length,
  })
  assert.deepEqual(
    failures.map((row) => row.name),
    [],
  )
})
