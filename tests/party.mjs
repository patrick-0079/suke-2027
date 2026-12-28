import { run, debug, assert, fs, sharp, path } from './lib.mjs'
const folder = process.argv[2] || 'party'
await run(
  folder,
  async ({ page, go, click, root, note }) => {
    await go(debug)
    await click('play')
    await page.waitForFunction(() => adventure.playing)
    const { rows, pics } = await page.evaluate(() => {
      const g = adventure,
        { p, w, s } = g
      g.playing = false
      g.sound.suppressed = true
      g.sound.apply()
      const rows = [],
        pics = {}
      const around = () => [w.position, ...w.crew.map((o) => o.position)]
      const snap = (k) => {
        w.draw(g.t, 1 / 30, w.night, false, true)
        pics[k] = w.renderer.domElement.toDataURL('image/jpeg', 0.92).split(',')[1]
      }
      const plans = []
      for (const a of [-1, 0, 1])
        for (const b of [-1, 0, 1])
          for (const c of [-1, 1]) {
            if (Math.abs(a - b) <= 1 && Math.abs(b - c) <= 1) plans.push([a, b, c, 0])
          }
      for (const hz of [15, 30, 60, 144])
        for (const [j, pattern] of plans.entries())
          for (const start of [
            [-65, 0, 36],
            [-62.66, 0, 35.08],
          ]) {
            Object.assign(s, { i: 19, route: [0, 1, 1, 0], draftPath: pattern, stamps: j % 2 ? 0 : 1 })
            w.invalidate()
            p.teleport(start)
            p.aim(true)
            const dt = 1 / hz,
              steps = Math.ceil(90 / hz),
              dir = hz === 30 && pattern.join() === '0,-1,-1,0' && start[0] === -65
            let closest = 99,
              ground = 0,
              clashes = 0,
              stops = 0,
              frames = 0,
              after = 0,
              example = null,
              high = null
            const step = () => {
              for (let k = 0; k < steps; k++) p.update(dt / steps)
              g.t += dt
              p.draw(g.t, dt)
              const all = around()
              let nearest = 99
              for (let b = 1; b < all.length; b++) {
                const a = all[b],
                  h = w.ground.at(a.x, a.z, 0.05)
                if (h < -0.2 || Math.abs(h - a.y) > 1.36) {
                  ground++
                  if (!high) high = [a.toArray(), h]
                }
                for (let d = 0; d < b; d++) nearest = Math.min(nearest, a.distanceTo(all[d]))
              }
              if (nearest < closest) {
                closest = nearest
                example = all.map((a) => a.toArray())
              }
              if (nearest < 0.71) {
                clashes++
              }
              if (!p.onRoute && nearest < 0.71) stops++
              frames++
            }
            step()
            if (dir) snap('0-west')
            p.navigate()
            for (let k = 1; k <= hz * 15; k++) {
              step()
              if (dir && k % (hz * 0.5) === 0) snap('1-' + String(k).padStart(3, '0'))
              if (!p.onRoute && ++after >= hz) break
            }
            rows.push({
              hz,
              pattern,
              start,
              closest,
              clashes,
              ground,
              frames,
              stops,
              example,
              high,
              arrived: p.near(p.target.at, p.target.r),
            })
          }
      return { rows, pics }
    })
    const failures = rows.filter((a) => a.closest < 0.71 || a.ground || !a.arrived)
    await fs.writeFile(path.join(root, 'rows.json'), JSON.stringify(rows, null, 2))
    for (const [k, data] of Object.entries(pics))
      await sharp(Buffer.from(data, 'base64'))
        .resize(804)
        .jpeg({ quality: 93 })
        .toFile(path.join(root, k + '.jpg'))
    note('跟队，十条桥形 × 两起点 × 四种帧率', {
      runs: rows.length,
      bad: failures.length,
      frames: rows.reduce((a, r) => a + r.frames, 0),
      contact: rows.reduce((a, r) => a + r.clashes, 0),
      idle: rows.reduce((a, r) => a + r.stops, 0),
      ground: rows.reduce((a, r) => a + r.ground, 0),
      nearest: Math.min(...rows.map((a) => a.closest)),
    })
    assert.equal(failures.length, 0)
  },
  { device: { viewport: { width: 1120, height: 630 } } },
)
