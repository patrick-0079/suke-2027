import { run, debug, assert, fs, path } from './lib.mjs'

await run(process.argv[2] || 'shadow', async ({ go, click, page, note, root }) => {
  await page.setViewportSize({ width: 1080, height: 720 })
  await go(process.argv[3] || debug)
  await click('play')
  await page.waitForFunction(() => adventure.playing)
  await page.evaluate(() => {
    const g = adventure
    g.playing = false
    Object.assign(g.pref, { sound: false, autoQuality: false })
    Object.assign(g.s, { stamps: 7, route: [0, -1, -1, 0], draftPath: [0, -1, -1, 0] })
  })

  const results = {}
  for (const setup of [
    // scene, quality, chapter, x, z, yaw, frames at 30 Hz
    ['run', 1, 1, -66.4, 55.3, 0, 13],
    ['jump', 2, 1, -66.4, 55.3, 0, 34],
    ['climb', 1, 8, 79, 37.4, 0, 16],
    ['descend', 1, 8, 79, 32.31, Math.PI, 16],
    ['spoon', 1, 6, 17.1, 49, -Math.PI / 2, 13],
    ['underpass', 1, 8, 79, 32.31, Math.PI, 6],
    ['dock', 1, 1, -67.4, 36, Math.PI / 2, 6],
    ['parked', 1, 1, -60.92, 36, Math.PI / 2, 25],
    ['escort', 1, 19, -59, 36, Math.PI / 2, 12],
    ['light', 0, 1, -66.4, 55.3, 0, 13],
    ['light-jump', 0, 1, -66.4, 55.3, 0, 34],
  ]) {
    const { image, ...stats } = await page.evaluate(([id, quality, i, x, z, yaw, frames]) => {
      const { w, p, pref, s } = adventure
      s.i = i
      pref.quality = quality
      w.resize()
      w.invalidate()
      w.stage.step(4, i, w.position)
      p.teleport([x, w.ground.at(x, z), z], yaw, false)
      if (id === 'underpass') w.position.y = w.ground.at(x, z, 0.18, false, 0)
      p.pitch = id === 'parked' ? 1.17 : 0.66
      p.len = id === 'parked' ? 4.1 : 6.3
      const sheet = document.createElement('canvas')
      const fullFrame = ['dock', 'parked', 'underpass'].includes(id)
      sheet.width = fullFrame ? 1080 : 5 * 340
      sheet.height = fullFrame ? 720 : 360
      const ctx = sheet.getContext('2d')
      const view = w.renderer.domElement
      const party = [w.hero.base, ...w.crew]
      const shades = [w.shadow, ...w.crewShadow]
      const casts = new Set()
      // Count real shadow passes, independently of the game's refresh flags.
      party.forEach((actor, index) =>
        actor.traverse((m) => {
          if (m.castShadow) m.onBeforeShadow = () => casts.add(index)
        }),
      )
      const rows = []
      const crew = id === 'dock' || id === 'escort'
      let reference = true
      for (let frame = 0; frame < frames; frame++) {
        if (frame > 0 && id === 'parked') p.update(1 / 30)
        else if (frame > 0 && !fullFrame) {
          p.keys.add('KeyW')
          p.keys.add('ShiftLeft')
          if (id.endsWith('jump') && frame === 1) p.jump()
          for (let j = 0; j < 3; j++) p.update(1 / 90)
        }
        const t = 4 + frame / 30
        p.draw(t, 1 / 30)
        if (id === 'dock') {
          w.camera.position.set(-66.84, 0.65, 36)
          w.camera.lookAt(-63.52, 0.63, 36)
        }
        casts.clear()
        w.draw(t, 1 / 30)
        const pos = w.position
        const { shadow, target } = w.weather.sun
        const center = quality ? pos.distanceTo(target.position) : null
        const grid = shadow.matrix.elements.slice(12, 14).map((n) => n * shadow.mapSize.x)
        const drift = quality ? Math.max(...grid.map((n) => Math.abs(n - Math.round(n)))) : null
        const active = crew ? party : [party[0]]
        const tracked = active.every((a, k) => {
          const m = shades[k]
          return m.visible && m.position.x === a.position.x && m.position.z === a.position.z
        })
        let gap = 0
        if (id === 'parked') {
          gap = Math.abs(pos.y - w.ground.at(pos.x, pos.z))
          w.stage.sailplane.traverse((m) => {
            if (!m.isMesh) return
            const normals = m.geometry.getAttribute('normal')
            for (let k = 0; k < normals.count; k++)
              if (!m.receiveShadow || normals.getY(k) <= 0) throw new Error('Inverted paper shadow')
          })
        }
        if (crew)
          for (const a of w.crew) {
            const points = id === 'dock' ? a.feet : [a]
            for (const node of points) {
              const foot = node.getWorldPosition(pos.clone())
              const floor = w.ground.at(foot.x, foot.z, 0.06, false, a.position.y)
              gap = Math.max(gap, Math.abs(a.position.y - floor))
            }
          }
        rows.push({
          frame,
          xyz: pos.toArray(),
          center,
          drift,
          gap,
          tracked,
          rendered: quality ? active.every((_, k) => casts.has(k)) : casts.size === 0,
          opacity: w.shadow.material.opacity,
          tilt: w.shadow.rotation.z,
          surface: w.shadow.position.y,
        })
        const col = Math.round((frame * 4) / (frames - 1))
        if (fullFrame) ctx.drawImage(view, 0, 0)
        else if (frame === Math.round((col * (frames - 1)) / 4))
          ctx.drawImage(view, view.width / 2 - 215, view.height - 376, 340, 360, col * 340, 0, 340, 360)
        // Compare the end of a sprint to the exact same pose with a fresh map.
        if (id === 'run' && frame === 9) {
          const current = view.toDataURL()
          w.renderer.shadowMap.needsUpdate = true
          w.expose()
          reference = current === view.toDataURL()
        }
      }
      return { id, quality, rows, reference, image: sheet.toDataURL().split(',')[1] }
    }, setup)
    results[stats.id] = stats
    await fs.writeFile(path.join(root, stats.id + '.png'), Buffer.from(image, 'base64'))
    note(stats.id, {
      correctPasses: stats.rows.filter((r) => r.rendered).length,
      frames: stats.rows.length,
      maxOffset: stats.quality ? Math.max(...stats.rows.map((r) => r.center)) : null,
      maxFootGap: Math.max(...stats.rows.map((r) => r.gap)),
      reference: stats.reference,
    })
  }
  await fs.writeFile(path.join(root, 'frames.json'), JSON.stringify(results, null, 2))
  for (const { id, quality, rows, reference } of Object.values(results)) {
    assert(reference, id + ' differs from a fresh shadow map')
    for (const row of rows) {
      assert(row.tracked && row.rendered && row.gap < 0.05, id + ' ' + JSON.stringify(row))
      if (quality) assert(row.center < 0.027 && row.drift < 1e-6, id + ' ' + JSON.stringify(row))
    }
    const dy = rows.at(-1).xyz[1] - rows[0].xyz[1]
    if (id === 'run' || id === 'light') assert(rows[0].xyz[2] - rows.at(-1).xyz[2] > 2)
    if (id === 'climb') assert(dy > 1)
    if (id === 'descend') assert(dy < -1)
    if (id === 'spoon') assert(rows.every((r) => Math.abs(Math.tan(r.tilt) - 0.2) < 0.01))
    if (id === 'underpass') assert(rows.every((r) => r.xyz[1] < 0.5 && Math.abs(r.surface - r.xyz[1]) < 0.1))
    if (id === 'parked') assert(dy > 0.1 && rows.every((r) => r.gap < 0.01))
    if (id.endsWith('jump')) {
      assert(rows.some((r) => r.xyz[1] > 1.2 && r.opacity < 0.4))
      const least = Math.min(...rows.map((r) => r.opacity))
      assert(quality ? least < 0.03 : least > 0.15)
      assert(Math.abs(dy) < 0.01 && rows.at(-1).opacity > 0.7)
    }
  }
  const waiting = await page.evaluate(() => {
    const { w, p, s } = adventure
    let frames = 0,
      separation = Infinity,
      step = 0,
      drift = 0
    for (const [chapter, x, z, running] of [
      [1, -63.76, 33.27, false],
      [1, -66.8, 35.46, true],
      [2, -66.8, 37.5, true],
      [18, -63.38, 35.12, false],
      [20, 2.98, -86.08, false],
    ]) {
      s.i = chapter
      w.invalidate()
      p.teleport([x, w.ground.at(x, z), z], Math.PI / 2, false)
      if (running) {
        p.keys.add('KeyW')
        p.keys.add('ShiftLeft')
      }
      for (let n = 0; n < (running ? 52 : 180); n++) {
        const before = w.crew.map((a) => a.position.clone())
        if (running) {
          p.update(1 / 120)
          p.update(1 / 120)
        } else p.yaw = (n * Math.PI) / 60
        p.draw(n / 60, 1 / 60)
        frames++
        const party = [w.position, ...w.crew.map((a) => a.position)]
        for (const [i, a] of w.crew.entries()) {
          const q = a.position
          const surface = w.ground.at(q.x, q.z, 0.06, false, q.y)
          if (Math.abs(q.y - surface) > 0.05 || surface < -0.2 || !w.crewShadow[i].visible)
            throw new Error('Unsupported feet at ' + q.toArray())
          const delta = Math.hypot(q.x - before[i].x, q.z - before[i].z)
          if (n) step = Math.max(step, delta)
          if (!running && n > 60) drift = Math.max(drift, delta)
          for (let j = 0; j <= i; j++) separation = Math.min(separation, q.distanceTo(party[j]))
        }
      }
    }
    return { frames, separation, step, drift }
  })
  note('待渡与月盘伙伴让路、转镜头时的站位', waiting)
  assert(waiting.separation > 0.85 && waiting.step < 0.25 && waiting.drift < 0.001)
})
