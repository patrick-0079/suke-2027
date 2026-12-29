import { run, assert, path, fs, debug, prod } from '../tests/lib.mjs'
import { createHash } from 'node:crypto'
import { execFileSync } from 'node:child_process'
const hash = async (file) =>
  createHash('sha256')
    .update(await fs.readFile(file))
    .digest('hex')
const lens = 'motion-final'
const fps = 60
const signature = await hash(prod)
const out = 'output/沿河实机复查-v1.0.7.mp4'
// A fixed clock gives each pass the same terrain, cast positions and physics ticks.
const lengths = [270, 330, 360]
await run('1.0.7/' + lens, async ({ page, go, click, note, root }) => {
  await page.setViewportSize({ width: 1280, height: 720 })
  await go(debug)
  await click('play')
  await page.waitForFunction(() => adventure?.playing)
  await page.evaluate(() => {
    const g = adventure,
      { p, w, s } = g
    g.playing = false
    g.sound.suppressed = true
    g.sound.apply()
    Object.assign(g.pref, { sound: false, autoQuality: false, quality: 2, reduced: false })
    Object.assign(s, { i: 1, stamps: 0, route: [], other: [], draftPath: [] })
    w.resize()
    w.invalidate()
    let casts = 0
    w.hero.base.traverse((node) => {
      if (node.castShadow) node.onBeforeShadow = () => casts++
    })
    const smooth = (x) => {
      const a = Math.min(1, Math.max(0, x))
      return a * a * (3 - 2 * a)
    }
    window.stepScene = (index, i) => {
      const t = i / 60
      const gnd = w.ground
      const [x, z, yaw, pitch, dist] = [
        [-66.4, 60.1, 0, 0.55, 5.24],
        [-69.12, 36, Math.PI / 2, 0.51, 5.61],
        [-61.46, -82, 1.681, 1.25, 5.48],
      ][index]
      if (i === 0) {
        w.stage.step(0, s.i, w.position)
        p.teleport([x, gnd.at(x, z), z], yaw, false)
        p.len = dist
        p.pitch = pitch
        p.resetKeys()
      }
      const time = 3.27 + t + index * 7
      let walk = false,
        fast = false
      if (index === 0) {
        walk = t >= 0.27 && t < 3.94
        fast = t > 0.83 && t < 3.18
        if (i === 85 || i === 176) p.jump()
        p.pitch = pitch + 0.146 * Math.sin(t * 0.819)
      } else if (index === 1) {
        walk = t > 0.28 && t < 2.47
        fast = t < 1.58
        if (i === 112) p.jump()
        p.pitch = pitch + 0.445 * smooth((t - 2.2) / 2.98)
        p.yaw = yaw - 0.745 * smooth((t - 2.35) / 3.02)
        p.len = dist - 1.51 * smooth((t - 1.2) / 2.3)
      } else {
        const k = smooth((t - 0.37) / 1.74)
        p.pitch = pitch - k * 1.03
        p.yaw = yaw - (yaw + 0.196) * k + 0.321 * smooth((t - 4.4) / 1.47)
        walk = t > 2.05 && t < 5.37
        p.len = dist + k * 0.882
      }
      if (walk) p.keys.add('KeyW')
      else p.keys.delete('KeyW')
      if (fast) p.keys.add('ShiftLeft')
      else p.keys.delete('ShiftLeft')
      for (let j = 0; j < 2; j++) p.update(1 / 120)
      p.draw(time, 1 / 60)
      casts = 0
      w.draw(time, 1 / 60, w.night, false, i === 0)
      const terrain = gnd.at(p.p.x, p.p.z, 0.18, false, p.p.y)
      return {
        arr: [
          ...p.here,
          Number(p.grounded),
          p.lost,
          w.shadow.position.x,
          w.shadow.position.z,
          casts,
          terrain,
          w.weather.sun.target.position.distanceTo(p.p),
        ],
        jpeg: w.renderer.domElement.toDataURL('image/jpeg', 0.972).split(',')[1],
      }
    }
  })
  let frame = 0
  const records = []
  for (const [id, n] of lengths.entries()) {
    const frames = []
    for (let i = 0; i < n; i++) {
      const r = await page.evaluate(([id, i]) => window.stepScene(id, i), [id, i])
      frames.push(r.arr)
      await fs.writeFile(
        path.join(root, String(frame++).padStart(4, '0') + '.jpg'),
        Buffer.from(r.jpeg, 'base64'),
      )
    }
    const errors = frames.filter(
      ([x, y, z, stand, lost, x1, z1, casts, floor, d]) =>
        lost ||
        !casts ||
        d > 0.045 ||
        (stand && (Math.abs(floor - y) > 0.003 || Math.hypot(x - x1, z - z1) > 0.001)),
    )
    records.push(frames)
    note(['跑跳', '纸飞机', '沿河'][id], {
      first: frames[0].slice(0, 3),
      last: frames.at(-1).slice(0, 3),
      errors: errors.length,
      stopped: frames[106].slice(0, 3),
      air: frames.filter((a) => !a[3]).length,
    })
    await fs.writeFile(path.join(root, 'frames.json'), JSON.stringify({ signature, records }))
    assert.equal(errors.length, 0)
    if (id === 0) assert(frames.at(-1)[2] < 47 && frames.filter((a) => !a[3]).length > 85)
    if (id === 1) {
      assert(
        frames[105][0] < -62.33 &&
          frames.at(-1)[0] > -61.37 &&
          frames.at(-1)[1] > 0.58 &&
          frames.at(-1)[3] === 1,
      )
      assert(frames.filter((a) => !a[3]).length >= 44 && Math.max(...frames.map((a) => a[1])) > 1.52)
      assert(frames.slice(112).every((a, i) => a[1] - frames[i + 111][1] < 0.108))
    }
    if (id === 2) assert(frames.at(-1)[2] < -91)
  }

  const encoded = path.join(root, 'film.mp4')
  execFileSync(
    'ffmpeg',
    [
      '-hide_banner',
      '-loglevel',
      'error',
      '-y',
      '-framerate',
      String(fps),
      '-i',
      path.join(root, '%04d.jpg'),
      '-an',
      '-frames:v',
      String(frame),
      '-vf',
      'scale=in_range=full:out_range=tv:out_color_matrix=bt709,format=yuv420p',
      '-c:v',
      'libx264',
      '-preset',
      'medium',
      '-threads',
      '4',
      '-crf',
      '16',
      '-movflags',
      '+faststart',
      '-colorspace',
      'bt709',
      '-color_primaries',
      'bt709',
      '-color_trc',
      'bt709',
      encoded,
    ],
    { timeout: 240000 },
  )
  execFileSync('ffmpeg', ['-v', 'error', '-xerror', '-i', encoded, '-f', 'null', '-'])
  assert.equal(await hash(prod), signature)
  await fs.mkdir(path.dirname(out), { recursive: true })
  await fs.copyFile(encoded, out)
  note('发行版同源画面，固定时钟分段记录，静音', {
    out,
    fps,
    frame,
    seconds: frame / fps,
    game: signature,
    sha256: await hash(out),
  })
})
