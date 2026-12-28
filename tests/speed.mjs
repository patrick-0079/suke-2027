import { run, debug, assert, fs, path } from './lib.mjs'
await run(process.argv[2] || 'speed', async ({ go, page, click, pause, note, root }) => {
  await go(debug)
  await page.evaluate(() => (window.start = performance.now()))
  await click('play')
  await page.waitForFunction(() => adventure.playing && adventure.w.renderer.info.render.calls > 0)
  note('启动至第一帧 ms', Math.round(await page.evaluate(() => performance.now() - window.start)))
  const rows = []
  for (const [x, y, z, angle, i, name, q] of [
    [-100, 0, 36, 0, 0, '树洞', 1],
    [-68, 0, 36, 1.57, 1, '渡口', 1],
    [-29, 0, 46, 1.04, 2, '茶谷', 1],
    [35, 6, 49, 1.57, 7, '书山', 1],
    [79, 18, 6, 0, 9, '山顶', 1],
    [25, 0, -38, -1.57, 11, '海面', 1],
    [0, 6, -82, 0, 21, '窗台', 1],
    [-68, 0, 36, 1.57, 1, '渡口轻量', 0],
    [-68, 0, 36, 1.57, 1, '渡口高清', 2],
  ]) {
    const data = await page.evaluate(
      async ([x, y, z, angle, i, q]) => {
        const f = adventure,
          p = f.p,
          w = f.w
        Object.assign(f.s, { i, route: [0, -1, -1, 0], draftPath: [0, -1, -1, 0] })
        p.teleport([x, y, z], angle, false)
        f.pref.quality = q
        w.resize()
        w.invalidate()
        const frame = () => new Promise(requestAnimationFrame)
        for (let j = 0; j < 12; j++) await frame()
        let v = []
        let t = await frame()
        const min = 70
        let n0 = t
        for (let k = 0; k < min; k++) {
          p.yaw = angle + Math.sin(((k + 1) / min) * Math.PI) * 0.36
          const now = await frame()
          v.push(now - t)
          t = now
        }
        v.sort((a, b) => a - b)
        const { calls, triangles } = w.renderer.info.render
        return {
          fps: +((min * 1000) / (t - n0)).toFixed(1),
          median: +v[min / 2].toFixed(1),
          p95: +v[Math.floor(min * 0.95)].toFixed(1),
          calls,
          triangles,
        }
      },
      [x, y, z, angle, i, q],
    )
    assert(data.calls > 0 && data.triangles > 0 && data.fps > 0)
    rows.push({ name, ...data })
    note(name, data)
  }
  await fs.writeFile(path.join(root, 'speed.json'), JSON.stringify(rows, null, 2))
})
