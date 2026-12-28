import { run, debug, assert, fs, path } from './lib.mjs'
await run('steering', async ({ go, page, click, note, root }) => {
  await go(debug)
  await click('play')
  await page.waitForFunction(() => adventure.playing)
  const rows = await page.evaluate(() => {
    const f = adventure
    f.playing = false
    f.pref.sound = false
    f.sound.suppressed = true
    f.sound.apply()
    const { p, s } = f
    const rows = []
    function sample(i, from, pattern, sprint, again, reduced) {
      Object.assign(s, { i, route: pattern, draftPath: pattern, stamps: 0, other: [] })
      f.pref.reduced = reduced
      const side = i === 18 ? -1 : 1
      const yaw = i === 8 && from[0] > 79 ? -Math.PI / 2 : (Math.PI / 2) * side
      p.teleport(from, yaw, false)
      p.keys.add('KeyW')
      if (sprint) p.keys.add('ShiftLeft')
      f.action('orient')
      let end = 'timeout',
        n = 0,
        turnback = false
      for (; n < 1800; n++) {
        if (again && n % 45 === 44) f.action('orient')
        const prev = p.p.x
        p.update(1 / 90)
        if (p.lost || p.p.y < (i === 18 || i === 19 ? -0.2 : 5.72)) {
          end = 'fall'
          break
        }
        if (i === 7 && p.p.x > 55.4 && p.p.x < 62 && p.p.x < prev - 0.005) turnback = true
        if (p.near(p.target.at, p.target.r)) {
          end = 'arrived'
          break
        }
      }
      rows.push({ i, from, pattern, sprint, again, reduced, end, turnback, n, position: p.here })
    }
    for (const run of [false, true])
      for (const again of [true, false])
        for (const reduced of [false, true]) {
          for (let k = 0; k < 81; k++) {
            let r = 0,
              a = [],
              m = k
            for (let i = 0; i < 4; i++) {
              r += (m % 3) - 1
              a.push(r)
              m = Math.floor(m / 3)
            }
            if (a[3] !== 0 || Math.max(...a) > 1) continue
            if (a[1] !== 0) sample(7, [51, 6, 49], a, run, again, reduced)
            if (a[2] !== 0 && Math.min(...a) >= -1) {
              sample(18, [-47, 0, 36], a, run, again, reduced)
              sample(19, [-65, 0, 36], a, run, again, reduced)
            }
          }
          for (const x of [69, 87]) sample(8, [x, 6, 49], [0, -1, -1, 0], run, again, reduced)
        }
    return rows
  })
  const failures = rows.filter((a) => a.end !== 'arrived' || a.turnback)
  note('手动按 R 过叶桥、上下书签和双向共生桥的前进结果', { total: rows.length, failures: failures.length })
  await fs.writeFile(path.join(root, 'results.json'), JSON.stringify({ rows, failures }, null, 2))
  assert.deepEqual(failures.slice(0, 3), [])
})
