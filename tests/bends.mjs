import { run, debug, assert, fs, path } from './lib.mjs'

// First walk every solved four-leaf sequence on real terrain without R or a
// guide. Then take over a guided walk at the fork before the camera catches up.
await run('bends', async ({ page, go, click, root, note }) => {
  await go(debug)
  await click('play')
  await page.waitForFunction(() => adventure.playing)
  const { rows, control } = await page.evaluate(() => {
    const f = adventure,
      { p, s } = f
    f.playing = false
    f.pref.assist = true
    f.pref.sound = false
    f.sound.suppressed = true
    f.sound.apply()
    const rows = [],
      control = {}
    const sample = (i, from, pattern, run, reduced, heading, delay = 52, via = 'aim') => {
      Object.assign(s, { i, route: pattern, draftPath: pattern, other: [], stamps: 0 })
      f.pref.reduced = reduced
      if (via === 'stamp') {
        s.other = [-1, -2, -3, -4]
        s.stamps = 2
        p.teleport([64, 6, 39])
        f.bookmarkReturn()
      } else if (via === 'map') f.moveTo(i === 7 ? 3 : i === 18 ? 6 : 1)
      else {
        p.teleport(from, heading, false)
        p.aim()
      }
      p.resetKeys()
      for (let k = 0; k < delay; k++) p.update(1 / 90)
      p.keys.add('KeyW')
      if (run) p.keys.add('ShiftLeft')
      let result = 'timeout',
        steps = 0
      for (; steps < 1700; steps++) {
        p.update(1 / 90)
        if (p.lost || p.p.y < (i === 7 || i === 8 ? 5.72 : -0.2)) {
          result = 'fell'
          break
        }
        if (p.near(p.target.at, p.target.r)) {
          result = 'reached'
          break
        }
      }
      rows.push({ i, from, pattern, run, reduced, heading, delay, via, result, steps, at: p.here })
    }
    const base = [0, -1, -1, 0]
    for (const run of [false, true])
      for (const reduced of [true, false]) {
        // First-time players often keep holding forward after a dialogue.
        // Cover both sides of the post window and the curve around the cup.
        for (const [i, X, Z, heading] of [
          [1, -100, 25, 0],
          [2, -45, 36, 1.57],
          [3, -22, 43, 1.81],
          [4, 1, 48, 1.57],
          [5, -22, 43, -1.18],
        ]) {
          for (let dx = -2; dx <= 2; dx += 0.5)
            for (let dz = -2; dz <= 2; dz += 0.5) {
              if (dx * dx + dz * dz >= 5.5) continue
              const x = X + dx,
                z = i === 1 ? Math.max(26.53, Z + dz) : Z + dz
              if (i === 1 && dz < 1.5) continue
              s.i = i
              const g = f.w.ground,
                h = g.at(x, z)
              if (h > 0.49 || h < -0.15 || Math.abs(g.at(x, z, 0.18, false, 0) - h) > 0.02) continue
              sample(i, [x, h, z], [], run, reduced, heading, 18)
            }
        }
        // Walking in from the fountain or pouring at the edge of the spoon.
        for (const [x, z] of [
          [-0.1, 47.8],
          [1, 48],
          [-1.45, 47.86],
          [0.83, 45.6],
          [1.4, 50.4],
          [3.32, 49.3],
          [0.3, 46],
          [2.3, 46],
          [1, 49],
          [0.9, 45.4],
        ]) {
          const y = f.w.ground.at(x, z)
          if (y < 0.46) sample(6, [x, y, z], base, run, reduced, 1.74, 0)
        }
        for (let k = 0; k < 16; k++) {
          const x = 1 + 2.62 * Math.cos((k * Math.PI) / 8),
            z = 48 + 2.62 * Math.sin((k * Math.PI) / 8)
          s.i = 5
          const y = f.w.ground.at(x, z)
          if (y < 0.5) sample(6, [x, y, z], base, run, reduced, 1.74, 0)
        }
        for (let m = 0; m < 81; m++) {
          const a = []
          let n = m,
            r = 0
          for (let j = 0; j < 4; j++) {
            r += (n % 3) - 1
            a.push(r)
            n = Math.floor(n / 3)
          }
          if (a[3] !== 0 || Math.max(...a) > 1) continue
          if (a[1] !== 0) {
            sample(7, [50, 6, 49], a, run, reduced, Math.PI / 2, 0, 'stamp')
            sample(7, [46, 6, 49], a, run, reduced, 1.57, 0, 'map')
            for (const pt of [
              [49.6, 6, 49],
              [51.7, 6.4, 49.9],
              [51.4, 6.4, 47.8],
            ])
              for (const delay of [0, 52]) sample(7, pt, a, run, reduced, 1.57, delay)
          }
          if (a[2] !== 0 && Math.min(...a) >= -1) {
            sample(18, [-41, 0, 36], a, run, reduced, -1.57, 0, 'map')
            sample(19, [-70, 0, 36], a, run, reduced, 1.57, 0, 'map')
            for (const pt of [
              [-46.7, 0, 36.1],
              [-46, 0, 34.8],
              [-45.6, 0, 37.2],
            ])
              for (const delay of [0, 52]) sample(18, pt, a, run, reduced, -1.11, delay)
            for (const pt of [
              [-62.3, 0, 36],
              [-64.31, 0, 36],
              [-65, 0, 37.4],
            ])
              for (const delay of [0, 52]) sample(19, pt, a, run, reduced, -1.57, delay)
          }
        }
        for (const pt of [
          [67.7, 6, 48],
          [69, 6, 49],
          [70.2, 6, 50.85],
        ])
          sample(8, pt, base, run, reduced, 1.57, 0)
      }
    Object.assign(s, { i: 7, route: base })
    f.pref.reduced = false
    for (const key of ['KeyA', 'KeyD', 'KeyS', 'ArrowLeft', 'ArrowRight', 'jump', 'joystick', 'drag']) {
      p.teleport([50, 6.4, 49])
      if (key === 'jump') p.jump()
      else if (key === 'joystick') p.joyX = 0.5
      else if (key === 'drag') {
        p.yaw = -1.6
        p.followBend = false
        p.resumeBend()
      } else p.keys.add(key)
      p.update(1 / 90)
      control[key] = !p.followBend
    }
    p.teleport([54, 6, 48], Math.PI / 2, false)
    p.resumeBend()
    control.reload = p.followBend
    p.teleport([51, 6, 49])
    p.resetKeys()
    control.modal = p.followBend
    f.pref.assist = false
    p.teleport([51, 6, 49])
    control.off = !p.followBend
    p.aim(false, true)
    control.manual = p.followBend
    // The stamp can be the first bridge the traveller grows, a detour in
    // chapter 7, or a return visit after the credits. A held W used to drop
    // the courier into the gap between the two arms in all three cases.
    const fork = (i, from, yaw, stamp = true) => {
      Object.assign(s, {
        i,
        route: i === 6 ? [] : [-1, -1, -1, 0],
        other: [-1, -2, -3, -4],
        stamps: 0,
      })
      p.teleport(from, yaw, false)
      if (stamp) f.guideSide(1)
      else f.lead()
      if (!p.onRoute) throw Error('No route at the fork')
    }
    const soil = [49.874, 6.39, 48.98]
    f.pref.assist = true
    for (const [i, stamp] of [
      [6, true],
      [7, true],
      [21, true],
      [7, false],
    ])
      for (const reduced of [true, false])
        for (const hz of [30, 60, 120])
          for (const way of ['walk', 'sprint', 'stick'])
            for (const delay of [0, 0.08, 0.32, 0.66, 1, 1.4]) {
              const edge = delay === 0 && hz === 120
              f.pref.reduced = reduced
              fork(i, edge ? [53.38, 6, 49] : soil, edge ? Math.PI : Math.PI / 2, stamp)
              const steps = Math.ceil(90 / hz)
              const tick = () => {
                for (let j = 0; j < steps; j++) p.update(1 / (hz * steps))
              }
              for (let j = 0; j < Math.round(hz * delay); j++) tick()
              if (way === 'stick') {
                p.joyY = -0.98
                p.joyX = 0.1
                p.joySprint = true
              } else {
                p.keys.add('KeyW')
                if (way === 'sprint') p.keys.add('ShiftLeft')
              }
              let result = 'timeout'
              for (let k = 0; k < 8 * hz; k++) {
                tick()
                if (p.onRoute || p.lost || p.p.y < 5.72) {
                  result = p.onRoute ? 'still guided' : 'fell'
                  break
                }
                if (f.context()[0] === (stamp ? 'side1' : 'quest')) {
                  result = 'reached'
                  break
                }
              }
              rows.push({
                i,
                reduced,
                hz,
                way,
                delay,
                via: stamp ? 'fold' : 'red',
                result,
                at: p.here,
              })
            }
    f.pref.reduced = false
    for (const key of ['KeyA', 'KeyD', 'KeyS', 'ArrowLeft', 'ArrowRight', 'jump', 'stick', 'stop', 'off']) {
      f.pref.assist = key !== 'off'
      fork(21, soil, Math.PI / 2)
      p.keys.add('KeyW')
      p.update(1 / 90)
      if (key === 'stop') {
        p.resetKeys()
        const before = p.here
        for (let k = 0; k < 45; k++) p.update(1 / 90)
        control.release = !p.onRoute && Math.hypot(p.p.x - before[0], p.p.z - before[2]) < 0.22
        continue
      }
      p.resetKeys()
      if (key === 'jump') p.jump()
      else if (key === 'stick') p.joyX = 0.5
      else if (key !== 'off') p.keys.add(key)
      p.update(1 / 90)
      control['fork-' + key] = !p.onRoute && !p.followBend && p.targetAngle === null
    }
    return { rows, control }
  })
  const failures = rows.filter((row) => row.result !== 'reached')
  await fs.writeFile(path.join(root, 'results.json'), JSON.stringify({ rows, control, failures }, null, 2))
  note('邮局、茶雾谷、银匙、书山和两向叶桥只向前走或跑', {
    total: rows.length,
    failed: failures.length,
  })
  note('乘书签回土座和从手帐返回两个桥头', {
    stamp: rows.filter((r) => r.via === 'stamp').length,
    map: rows.filter((r) => r.via === 'map').length,
  })
  note('前进接手折角和红书签，走跑、摇杆及三种帧率', {
    fold: rows.filter((r) => r.via === 'fold').length,
    red: rows.filter((r) => r.via === 'red').length,
  })
  note('手动操作、暂停、关闭辅助和续玩', control)
  assert.deepEqual(failures.slice(0, 2), [])
  assert(Object.values(control).every(Boolean))
})
