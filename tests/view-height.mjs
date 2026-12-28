import { run, debug, assert } from './lib.mjs'

// Walk the actual collision map, sampling the rendered eye, not just the
// spring target. An obstacle avoidance correction can move the eye on its own.
await run(process.argv[2] || 'view-height', async ({ go, click, page, note }) => {
  await page.setViewportSize({ width: 1440, height: 838 })
  await go(process.argv[3] || debug)
  await click('play')
  await page.waitForFunction(() => adventure.playing)
  const runs = await page.evaluate(() => {
    const { w, p, s, pref } = adventure
    adventure.playing = false
    Object.assign(pref, { sound: false, autoQuality: false, quality: 0, assist: false })
    const cases = [
      // terrain, chapter, x, z, yaw, length, pitch, zoom, key, sprint
      ['snow', 1, -66.4, 59, 0, 18],
      ['snow-low', 1, -66.4, 59, 0, 18, -0.34, 4.15],
      ['spoon', 6, 6, 49, Math.PI / 2, 16],
      ['stairs-up', 8, 79, 41, 0, 15, 0.21, 6.36, 'KeyW', false],
      ['stairs-down', 8, 79, 20, Math.PI, 23],
      ['stairs-low', 8, 79, 22, Math.PI, 15, 0.02, 2.85],
      ['stairs-backward', 8, 79, 22, 0, 15, 0.21, 6.36, 'KeyS'],
      ['radio', 10, 101, -48, Math.PI / 2, 12],
      ['window', 20, -3, -72, Math.PI, 10],
    ]
    const runs = []
    for (const fps of [30, 60, 120]) {
      const dt = 1 / fps,
        steps = Math.ceil(90 / fps)
      for (const [name, i, x, z, yaw, length, pitch = 0.21, len = 6.36, key = 'KeyW', fast = true] of cases) {
        Object.assign(s, { i, stamps: 0, route: [0, -1, -1, 0], draftPath: [0, -1, -1, 0] })
        w.stage.step(4, i, w.position)
        p.teleport([x, w.ground.at(x, z), z], yaw, false)
        p.pitch = pitch
        p.len = len
        const count = Math.round((length / (fast ? 6.1 : 3.69) + 0.09) * fps)
        const c = w.camera
        let previous,
          speed = 0,
          peak = 0,
          change = 0,
          travel = 0,
          initial,
          first,
          zoom = 0,
          tilt = 0,
          occluded = 0,
          lastLift = 0
        for (let j = 0; j < count + fps; j++) {
          if (j === 1) {
            p.keys.add(key)
            if (fast) p.keys.add('ShiftLeft')
          }
          if (j === count) p.resetKeys()
          for (let k = 0; k < steps; k++) p.update(dt / steps)
          p.draw(4 + j * dt, dt)
          if (!j) {
            initial = c.position.y
            previous = initial
            first = c.userData.dist
            lastLift = c.userData.lift
          }
          const delta = c.position.y - previous
          peak = Math.max(peak, Math.abs(delta * fps))
          change = Math.max(change, Math.abs(delta * fps - speed))
          speed = delta * fps
          travel += Math.abs(delta)
          previous = c.position.y
          zoom = Math.max(zoom, Math.abs(first - c.userData.dist))
          tilt += Math.abs(c.userData.lift - lastLift)
          lastLift = c.userData.lift
          const eye = c.position.clone().addScaledVector(c.getWorldDirection(p.p.clone()), c.near)
          if (w.ground.obscures(eye.x, eye.z, 0.057, eye.y - 0.05, eye.y + 0.05)) occluded++
        }
        runs.push({
          name,
          fps,
          length,
          moved: Math.hypot(p.p.x - x, p.p.z - z),
          peak,
          change,
          zoom,
          tilt,
          excess: travel - Math.abs(c.position.y - initial),
          settled: Math.abs(p.floatY - p.p.y),
          occluded,
        })
      }
    }
    return runs
  })
  note('起伏路面与上下楼梯的实机镜头轨迹', runs)
  for (const r of runs) {
    const message = JSON.stringify(r)
    assert(Math.abs(r.moved - r.length) < 1, message)
    assert(r.peak < 4.5 && r.change < 1.8, message)
    assert(r.zoom < 0.04 && r.excess < 0.16 && r.tilt < 0.2, message)
    assert(r.occluded === 0 && r.settled < 0.004, message)
  }
})
