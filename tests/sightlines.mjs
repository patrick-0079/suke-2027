import { run, debug, assert } from './lib.mjs'

// Verify what a player sees after projection, including auto-zoom and the
// posed rosette. A smooth boom alone does not imply a steady silhouette.
await run('sightlines', async ({ page, go, click, note }) => {
  await page.setViewportSize({ width: 1272, height: 658 })
  await go(process.argv[2] || debug)
  await click('play')
  await page.waitForFunction(() => adventure.playing)
  const results = await page.evaluate(() => {
    const game = window.adventure
    const { p, w, s, pref } = game
    const { camera, ground } = w
    game.playing = false
    Object.assign(pref, { assist: false, sound: false, autoQuality: false, quality: 0 })
    const path = Math.atan2(18, -26)
    const runs = []
    const v = p.p.clone()
    for (const fps of [30, 60, 120, 144]) {
      const steps = Math.ceil(90 / fps)
      const dt = 1 / fps
      for (const [name, i, x, z, yaw, pitch, keys, duration] of [
        ['port', 0, -81.244, 73.341, path, -0.164, 'W', 1.35],
        ['flowerbed', 0, -87.149, 67.69, 1.36, -0.088, 'W', 1.55],
        ['crossing', 0, -88.912, 67.688, path - Math.PI / 2, -0.162, 'W', 2],
        ['lantern', 0, -83.784, 70.235, path, -0.14, 'W', 2],
        ['crystal', 2, 50.206, -80.84, 2.655, -0.122, 'WD', 34 / 60],
        ['radio', 2, 107, -48, -Math.PI / 2, -0.18, 'W', 1.62],
      ]) {
        Object.assign(s, { i, stamps: 0, stars: i ? 79 : 0, route: [], other: [] })
        w.invalidate()
        p.resetKeys()
        p.teleport([x, ground.at(x, z), z], yaw, false)
        p.wave = 0
        p.len = 6.36
        p.pitch = pitch
        const row = { name, fps, drift: 0, zoom: 0, screen: 0, turn: 0, moved: 0, blocked: 0, rest: 0 }
        let last, angle, anchor
        const count = Math.round(duration * fps)
        for (let j = 0; j <= count + fps; j++) {
          if (j === 1) for (const key of keys) p.keys.add('Key' + key)
          if (j > count) p.resetKeys()
          for (let k = 0; k < steps; k++) p.update(dt / steps)
          p.draw(4 + j * dt, dt)
          camera.updateMatrixWorld()
          const current = w.hero.head.localToWorld(v.set(0, 25.6, 0)).project(camera).y
          const tilt = camera.userData.lift
          if (j) {
            // NDC displacement as a fraction of viewport height per second.
            row.screen = Math.max(row.screen, (Math.abs(current - last) * fps) / 2)
            row.turn = Math.max(row.turn, Math.abs(tilt - angle) * fps)
          }
          row.zoom = Math.max(row.zoom, Math.abs(camera.userData.dist - p.len))
          row.drift = Math.max(row.drift, Math.abs(tilt))
          angle = tilt
          last = current
          camera.getWorldDirection(v).multiplyScalar(camera.near).add(camera.position)
          if (ground.obscures(v.x, v.z, 0.057, v.y - 0.05, v.y + 0.05)) row.blocked++
          if (j > count + fps * 0.75) {
            anchor ??= camera.position.clone()
            row.rest = Math.max(row.rest, camera.position.distanceTo(anchor))
          }
        }
        row.moved = Math.hypot(p.p.x - x, p.p.z - z)
        runs.push(row)
      }
    }
    // Leave a sign and two larger landmarks while stepping onto a verge.
    // The outward speed must start from rest, even if the entire ray clears
    // in a single frame. Retraction has its own, faster collision response.
    const exits = []
    Object.assign(s, { i: 2 })
    for (const fps of [30, 60, 120, 144]) {
      const dt = 1 / fps,
        steps = Math.ceil(90 / fps)
      for (const [x, z, yaw, pitch] of [
        [-75.4512, 82.2354, -0.6055, -0.16],
        [-70.9409, -18.9803, -2.8198, 0.16],
        [45.0106, 70.9307, -1.9029, 0.16],
      ]) {
        p.resetKeys()
        p.teleport([x, ground.at(x, z), z], yaw, false)
        p.pitch = pitch
        p.draw(4, dt)
        p.keys.add('KeyW')
        p.keys.add('ShiftLeft')
        let last = camera.userData.dist,
          previous = 0,
          nearest = last,
          acceleration = 0,
          blocked = 0
        for (let j = 1; j <= 2.4 * fps; j++) {
          for (let k = 0; k < steps; k++) p.update(dt / steps)
          p.draw(4 + j * dt, dt)
          const d = camera.userData.dist
          const speed = Math.max(0, (d - last) * fps)
          acceleration = Math.max(acceleration, (speed - previous) * fps)
          previous = speed
          nearest = Math.min(nearest, d)
          last = d
          camera.getWorldDirection(v).multiplyScalar(camera.near).add(camera.position)
          if (ground.obscures(v.x, v.z, 0.065, v.y - 0.06, v.y + 0.06)) blocked++
        }
        exits.push({ x, fps, nearest, last, acceleration, blocked })
      }
    }
    // Sprint along the east wall of the sill. The approaching lantern
    // leaves almost no room for a low lens if retraction starts too late.
    const corners = []
    Object.assign(s, { i: 2 })
    for (const fps of [30, 45, 60, 75, 90, 120, 144, 165]) {
      const dt = 1 / fps,
        steps = Math.ceil(90 / fps)
      for (const pitch of [0.16, -0.16, 0.02, 0.36])
        for (const dx of [0, 0.12, 0.35, -0.13]) {
          p.resetKeys()
          p.teleport([27 + dx, ground.at(27 + dx, -80), -80], Math.atan2(-27, 6), false)
          p.pitch = pitch
          p.draw(4, dt)
          p.keys.add('KeyW')
          p.keys.add('ShiftLeft')
          let blocked = 0,
            velocity = 0,
            last = camera.userData.lift
          for (let j = 1; j <= 3.4 * fps; j++) {
            for (let k = 0; k < steps; k++) p.update(dt / steps)
            p.draw(4 + j * dt, dt)
            velocity = Math.max(velocity, Math.abs(camera.userData.lift - last) * fps)
            last = camera.userData.lift
            camera.getWorldDirection(v).multiplyScalar(camera.near).add(camera.position)
            if (ground.obscures(v.x, v.z, 0.065, v.y - 0.06, v.y + 0.06)) blocked++
          }
          corners.push({ fps, dx, pitch, blocked, velocity, z: p.p.z })
        }
    }
    // Waiting friends can step across the lens. Crossing their lane must
    // obey the same tilt limit as scenery, including a rescue at the quay.
    const returns = []
    for (const fps of [30, 60, 120, 144]) {
      const dt = 1 / fps,
        steps = Math.ceil(90 / fps)
      for (const [name, x, z, yaw] of [
        ['east', -73, 36, Math.PI / 2],
        ['west', -61, 36, -Math.PI / 2],
        ['drop', 48, 32, Math.atan2(2, -17)],
      ]) {
        p.teleport([x, ground.at(x, z), z], yaw, false)
        p.pitch = -0.16
        p.draw(4, dt)
        const from = p.p.y
        p.keys.add('KeyW')
        p.keys.add('ShiftLeft')
        let last = camera.userData.lift,
          peak = 0,
          air = false,
          landing = null,
          rescued = false
        for (let j = 1; j <= 2.6 * fps; j++) {
          for (let k = 0; k < steps; k++) p.update(dt / steps)
          p.draw(4 + j * dt, dt)
          peak = Math.max(peak, Math.abs(camera.userData.lift - last) * fps)
          last = camera.userData.lift
          if (!p.grounded) air = true
          else if (air) landing ??= Math.abs(p.p.y - p.floatY)
          rescued ||= p.lost > 0
        }
        returns.push({ name, fps, peak, rescued, landing, from, at: p.here, pitch: p.pitch })
      }
    }
    // The letter can sit between the eye and the player even when the
    // interaction is still available. Its distance tag must move aside too.
    const letter = []
    s.i = 14
    w.invalidate()
    pref.labels = true
    const pin = document.getElementById('pin')
    for (const distance of [1.8, 3, 4, 5.7, 6.2, 7.5]) {
      const x = -2 - distance
      for (const reverse of [false, true, false]) {
        p.teleport([x, 0.45, -38], reverse ? Math.PI / 2 : -Math.PI / 2, false)
        p.pitch = 0.15
        p.draw(1.06, 1 / 60)
        w.draw(1.06, 1 / 60, w.night, false, true)
        game.updateHud()
        const rect = pin.getBoundingClientRect()
        letter.push({
          distance,
          reverse,
          scale: w.stage.mailbox.scale.x,
          canTake: game.context()[0] === 'quest',
          hidden: pin.hidden,
          side: Math.abs(rect.x + rect.width / 2 - innerWidth / 2) / innerWidth,
        })
      }
    }
    return { runs, corners, returns, letter, exits }
  })
  note('静音海越过信件、回头和距离标记避让', results.letter)
  for (const r of results.letter) {
    const msg = JSON.stringify(r)
    assert.equal(r.canTake, r.distance < 2.7, msg)
    assert.equal(r.hidden, r.canTake, msg)
    if (r.reverse) assert(r.scale > 0.32, msg)
    else {
      if (!r.hidden) assert(r.side > 0.2, msg)
      if (r.distance <= 4) assert(r.scale < 0.03, msg)
    }
  }
  note('渡口伙伴避让、回岸和高处落地', results.returns)
  for (const row of results.returns) {
    const msg = JSON.stringify(row)
    assert(row.peak < 1.25 && row.pitch === -0.16, msg)
    assert.equal(row.rescued, row.name === 'east', msg)
    if (row.name === 'drop') {
      assert(row.from > 9 && row.at[1] < 0.5 && row.landing !== null && row.landing < 0.34, msg)
    } else assert(row.at[0] < (row.name === 'east' ? -61 : -70), msg)
  }
  note('越过路缘并离开路牌和地标时的镜头回退', results.exits)
  for (const r of results.exits) {
    assert(r.nearest < 3 && r.last > 5.7 && r.acceleration < 73 && !r.blocked, JSON.stringify(r))
  }
  note('窗台东墙贴灯转角', results.corners)
  for (const r of results.corners) {
    assert(r.z < -83 && !r.blocked && r.velocity < 1.25, JSON.stringify(r))
  }
  note('港口花坛、蓝晶雪林和电台楼梯的屏幕投影与松键稳定性', results.runs)
  for (const r of results.runs) {
    const msg = JSON.stringify(r)
    assert(r.moved > 1.7 && r.blocked === 0, msg)
    assert(r.drift < 0.055 && r.zoom < 0.02 && r.turn < 0.25, msg)
    assert(r.screen < 0.32 && r.rest < 0.004, msg)
  }
})
