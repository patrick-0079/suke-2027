import { run, debug, assert } from './lib.mjs'

// A boot could fall between the books, even though the shoulders could never
// clear the binding. Travel from valid starts using the game's own input loop.
await run('book-gaps', async ({ page, go, click, key, note, loc, save }) => {
  await go(process.argv[2] || debug)
  await click('play')
  await loc('#hud').waitFor()
  const result = await page.evaluate(() => {
    const f = adventure,
      { p, s, w } = f,
      g = w.ground
    f.playing = false
    f.pref.assist = true
    f.pref.sound = false
    f.sound.suppressed = true
    f.sound.apply()
    Object.assign(s, {
      i: 7,
      route: [0, -1, -1, 0],
      other: [],
      stamps: 0,
      stars: 31,
    })
    w.invalidate()
    const valid = ([x, y, z]) => {
      const h = g.at(x, z, 0.18, false, y)
      return h >= -0.2 && Math.abs(h - y) < 0.001 && !g.contacts.climbing
    }
    const pos = () => p.here.map((v) => +v.toFixed(4))
    const crossing = [],
      falls = []
    const drive = (hz, seconds, mode = 'walk') => {
      const from = pos()
      let low = p.p.y,
        high = p.p.y,
        invalid = false,
        rescues = 0
      p.resetKeys()
      p.keys.add('KeyW')
      if (mode === 'run' || mode === 'glide') p.keys.add('ShiftLeft')
      if (mode === 'glide') p.jump()
      for (let j = 0; j < Math.round(hz * (seconds + 2.4)); j++) {
        if (j === Math.round(hz * seconds)) p.resetKeys()
        if (mode === 'jump' && j === Math.round(hz * 0.04)) p.jump()
        const previous = p.lost
        p.update(1 / hz)
        if (p.lost > previous) rescues++
        low = Math.min(low, p.p.y)
        high = Math.max(high, p.p.y)
        if (p.grounded && !valid(p.here)) invalid = true
        if (mode === 'glide' && p.p.x > 133.4) {
          const { x, y, z } = p.p
          if (g.contacts.intersects(x, z, 0.75, y + 0.498, y + 2.34, s)) invalid = true
        }
      }
      const clear = p.grounded && !invalid && valid(p.here) && p.lastSafe && valid(p.lastSafe)
      return { hz, mode, from, to: pos(), low, high, rescues, clear }
    }
    // 30, 60 and 144 fps produce 90, 120 and 144 movement substeps per second.
    for (const hz of [90, 120, 144])
      for (const x of [64, 64.5, 66.2, 66.6])
        for (const north of [true, false])
          for (const mode of ['walk', 'run', 'jump']) {
            p.teleport([x, 6, north ? 45 : 39.85], north ? 0 : Math.PI, false)
            const row = drive(hz, mode === 'run' ? 0.98 : 1.62, mode)
            crossing.push({ ...row, north })
          }
    // Releasing W over the radio's western edge used to trap the courier in
    // the tilted blue crystal. The widened lane must allow walking out.
    for (const [i, at, yaw, time, name, exit = yaw, mode = 'walk'] of [
      [7, [64.5, 6, 45], 0, 2.5, 'north of stamp book'],
      [7, [68.8, 6.13, 45], 0, 1.62, 'east of stamp book'],
      // Fly from the book roof to a branch on the eastern map boundary.
      // The outward push is clamped here but gravity must keep working.
      [9, [88.72, 18, 4], Math.PI / 2, 11, 'east boundary', -Math.PI / 2, 'glide'],
      [10, [63, 9, -76.5], -Math.PI / 2, 1.85, 'past the crystals'],
      [10, [63, 9, -76.5], -Math.PI / 2, 1.12, 'crystal gap', Math.PI],
      [10, [63, 9, -75], -Math.PI / 2, 1.12, 'south lane', Math.PI],
      [10, [63, 9, -73], -Math.PI / 2, 1.12, 'north lane', 0],
      // A 160-step walk at 90 Hz (256 at 144 Hz) used to alternate two
      // landing points indefinitely after the player released the key.
      [10, [63, 9, -75.87], -Math.PI / 2, 1.78, 'former crystal edge'],
      // The relocated tip still needs a stable landing and a way off it.
      [10, [63, 9, -76.21], -Math.PI / 2, 1.67, 'crystal tip'],
      // Place the boots on a high earcup to exercise the no-landing guard
      // on real geometry, independently of whether a route leads up there.
      [21, [24.16, 6.715, -49.24], Math.PI, 0.3, 'earcup gap', -Math.PI / 2],
    ]) {
      s.i = i
      w.invalidate()
      for (const hz of [90, 120, 144]) {
        p.teleport(at, yaw, false)
        const row = drive(hz, time, mode)
        // Walk away from the seam or back across the deck after a rescue.
        p.yaw = exit
        const leave = drive(hz, 0.52, name === 'crystal tip' ? 'jump' : 'walk')
        falls.push({ name, ...row, leave })
      }
    }

    // Reproduce the reported approach from the actual chapter checkpoint.
    s.i = 7
    w.invalidate()
    p.home()
    p.keys.add('KeyW')
    for (let j = 0; j < 540 && p.p.x < 64.27; j++) p.update(1 / 90)
    p.resetKeys()
    for (let j = 0; j < 25; j++) p.update(1 / 90)
    p.yaw = 0
    p.targetAngle = null
    p.followBend = false
    const approach = drive(90, 2.69)
    const prompt = f.context()
    f.playing = true
    f.resume()
    f.save()
    return { crossing, falls, approach, prompt }
  })
  note('红蓝两书双向步行、跑步和起跳', result.crossing)
  note('书页和电台正常落地、穿过蓝晶小径及耳罩狭缝救援', result.falls)
  note('从曲叶桥转向折角', result.approach)
  for (const row of result.crossing) {
    const message = JSON.stringify(row)
    assert.ok(row.clear && row.low >= 5.99 && !row.rescues, message)
    assert.ok((row.to[2] - row.from[2]) * (row.north ? -1 : 1) > 5.6, message)
    if (row.mode === 'jump') assert.ok(row.high > 7, message)
  }
  for (const row of result.falls) {
    const message = JSON.stringify(row)
    assert.ok(row.clear && row.leave.clear, message)
    if (row.name === 'earcup gap') {
      // A smaller substep can find a narrow shelf first. Walking west
      // then enters the water and returns to the same safe point.
      assert.equal(row.rescues + row.leave.rescues, 1, message)
      assert.deepEqual(row.rescues ? row.to : row.leave.to, row.from, message)
      if (row.hz === 90) assert.ok(row.rescues && row.low >= 0, message)
    } else {
      assert.ok(!row.rescues && !row.leave.rescues, message)
      if (row.name === 'crystal tip') {
        assert.ok(row.to[1] > 1.8 && row.to[1] < 2.5 && row.leave.to[1] < 0.5, message)
      } else if (row.name === 'east boundary') {
        assert.ok(row.to[0] > 133.7 && row.to[1] < 1 && row.leave.to[0] < 133, message)
      } else assert.ok(row.to[1] < 0.5, message)
    }
    assert.ok(Math.hypot(row.to[0] - row.leave.to[0], row.to[2] - row.leave.to[2]) > 1, message)
  }
  const { approach } = result
  assert.ok(approach.from[0] > 64 && approach.from[0] < 65)
  assert.ok(approach.clear && approach.low >= 5.99 && !approach.rescues)
  assert.deepEqual(result.prompt, ['side1', '查看折角'])

  // The new seam reaches the corner, but cannot bypass the four-leaf puzzle.
  await key('e')
  assert.match(await loc('#overlay').innerText(), /连长四片叶子/)
  assert.equal((await save()).stamps, 0)
  await click('doHere')
  assert.equal(await page.evaluate(() => adventure.context()[0]), 'root')
  await key('e')
  for (let i = 0; i < 4; i++) await click('root0')
  await click('join')
  await click('ok')
  const arrive = () =>
    page.evaluate(() => {
      const f = adventure,
        { p } = f
      for (let j = 0; p.onRoute && j < 900; j++) p.update(1 / 90)
      f.updateHud()
      return f.context()
    })
  assert.deepEqual(await arrive(), ['side1', '取折角邮票'])
  await key('e')
  await click('ok')
  const record = await save()
  assert.equal(record.i, 7)
  assert.equal(record.stars, 31)
  assert.equal(record.stamps, 2)
  assert.deepEqual(record.other, [-1, -2, -3, -4])
  assert.deepEqual(record.route, [0, -1, -1, 0])
  await key('f')
  assert.deepEqual(await arrive(), ['quest', '拉书签'])
  note('折角先连桥再领奖，回土座后仍可带路到红书签', true)
})
