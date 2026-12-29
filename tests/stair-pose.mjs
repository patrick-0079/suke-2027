import { run, debug, fs, path, assert } from './lib.mjs'
// node tests/stair-pose.mjs [qa.html] [label] [--report-only]
// Use --report-only to retain a broken build's numbers for comparison.
const reportOnly = process.argv.includes('--report-only')
const args = process.argv.slice(2).filter((x) => x !== '--report-only')
const file = args[0]?.endsWith('.html') ? args.shift() : debug,
  tag = args.shift() || 'current'
if (!/^[a-zA-Z0-9_-]+$/.test(tag)) throw Error('Expected a short label')
await run('stair-pose-' + tag, async ({ go, page, click, note, root }) => {
  await go(file)
  await click('play')
  await page.waitForFunction(() => adventure.playing)
  const data = await page.evaluate(() => {
    const game = window.adventure
    game.playing = false
    const { p, w, s, pref } = game,
      hero = w.hero
    Object.assign(pref, { sound: false, quality: 1, autoQuality: false, assist: false, reduced: false })
    w.resize()
    const point = w.position.clone(),
      round = (x) => +x.toFixed(5)
    const collect = (g) => {
      const rows = []
      g.traverse((o) => {
        if (o.isMesh) rows.push(o)
      })
      return rows
    }
    const face = collect(hero.eyes)[0],
      leaves = hero.leaves.map((g) => collect(g)[0]),
      boots = hero.feet.map((g) => collect(g)[0])
    face.geometry.computeBoundingBox()
    const local = face.geometry.boundingBox.getCenter(point.clone())
    const bootCenters = boots.map((m) => {
      m.geometry.computeBoundingBox()
      return m.geometry.boundingBox.getCenter(point.clone())
    })
    const q = p.p
    const surfaces = new Map()
    function setup([, i, x, z, a]) {
      Object.assign(s, { i, stamps: 0, route: i >= 7 ? [0, -1, -1, 0] : [], draftPath: [], other: [] })
      w.invalidate()
      p.resetKeys()
      p.teleport([x, w.ground.at(x, z), z], a, false)
      p.walkPhase = 0
      p.stride = 0
      p.wave = 0
      p.jumpGrace = 0
      p.pitch = -0.18
      p.len = 6.36
      p.bloomPreview = true
      p.bonus = false
      for (let j = 0; j < 30; j++) p.draw(4 + j / 60, 1 / 60)
      w.stage.step(5, i, q)
      w.root.updateWorldMatrix(true, true)
    }
    function earTip(mesh) {
      const attr = mesh.geometry.getAttribute('position'),
        e = mesh.matrixWorld.elements
      let high = -Infinity,
        index = 0
      for (let i = 0; i < attr.count; i++) {
        const y = attr.getX(i) * e[1] + attr.getY(i) * e[5] + attr.getZ(i) * e[9] + e[13]
        if (y > high) {
          high = y
          index = i
        }
      }
      return point.fromBufferAttribute(attr, index).applyMatrix4(mesh.matrixWorld).toArray()
    }

    // Sample the opaque axis-aligned box faces that are actually drawn. The game
    // can intentionally raise the collision centre before the toe reaches a step.
    // Querying ground.at() here would certify that approximation against itself.
    function physicalSteps(id) {
      const map = new Map(),
        mx = w.root.matrixWorld.clone()
      const floor = id === 'book' ? 5.75 : -0.3,
        ceiling = id === 'book' ? 18.15 : id === 'radio' ? 9.1 : 6.1
      const inside = ([x0, x1, z0, z1]) =>
        id === 'radio'
          ? x0 < 119 && x1 > 96 && z0 < -44.65 && z1 > -51.35
          : id === 'sill'
            ? x0 < 4.65 && x1 > -4.65 && z0 < -57.8 && z1 > -82.7
            : x0 < 82.5 && x1 > 75.5 && z0 < 46.1 && z1 > 15.2
      const key = (a, b) => Math.floor(a * 2) * 1000 + Math.floor(b * 2)
      w.root.traverseVisible((m) => {
        if (!m.isInstancedMesh || m.geometry.type !== 'BoxGeometry' || m.material.opacity < 0.8) return
        for (let j = 0; j < m.count; j++) {
          m.getMatrixAt(j, mx)
          mx.premultiply(m.matrixWorld)
          const e = mx.elements
          if (
            Math.abs(e[1]) +
              Math.abs(e[2]) +
              Math.abs(e[4]) +
              Math.abs(e[6]) +
              Math.abs(e[8]) +
              Math.abs(e[9]) >
            0.00001
          )
            continue
          const top = e[13] + Math.abs(e[5]) * 0.5
          if (top < floor || top > ceiling) continue
          const x0 = e[12] - Math.abs(e[0]) * 0.5,
            x1 = e[12] + Math.abs(e[0]) * 0.5,
            z0 = e[14] - Math.abs(e[10]) * 0.5,
            z1 = e[14] + Math.abs(e[10]) * 0.5
          if (!inside([x0, x1, z0, z1])) continue
          const box = { x0, x1, z0, z1, top, bottom: e[13] - Math.abs(e[5]) * 0.5 }
          for (let u = Math.floor(x0 * 2); u <= Math.floor(x1 * 2); u++)
            for (let v = Math.floor(z0 * 2); v <= Math.floor(z1 * 2); v++) {
              const k = u * 1000 + v
              if (!map.has(k)) map.set(k, [])
              map.get(k).push(box)
            }
        }
      })
      for (const rows of map.values()) rows.sort((a, b) => b.top - a.top)
      // Penetration is measured to the nearest face of the containing brick.
      // A toe grazing the side of a 30 cm riser by 1 mm counts as 1 mm.
      return {
        floorAt(x, z) {
          const boxes = map.get(key(x, z))
          if (boxes)
            for (const b of boxes) {
              if (x >= b.x0 && x <= b.x1 && z >= b.z0 && z <= b.z1) return b.top
            }
          return -Infinity
        },
        depth(x, y, z) {
          const boxes = map.get(key(x, z))
          let max = 0
          if (boxes)
            for (const b of boxes) {
              if (y >= b.top) break
              max = Math.max(max, Math.min(x - b.x0, b.x1 - x, z - b.z0, b.z1 - z, y - b.bottom, b.top - y))
            }
          return max
        },
      }
    }
    // The hanging leaves and the flask can graze the riser behind a planted
    // boot. Check them against the visible stair mesh as well.
    function bodyDepth(surface) {
      let depth = 0
      const ceiling = q.y + 0.65
      hero.head.traverseVisible((mesh) => {
        if (!mesh.isMesh) return
        const pos = mesh.geometry.getAttribute('position')
        const e = mesh.matrixWorld.elements
        for (let n = 0; n < pos.count; n++) {
          const a = pos.getX(n),
            b = pos.getY(n),
            c = pos.getZ(n)
          const y = a * e[1] + b * e[5] + c * e[9] + e[13]
          if (y > ceiling) continue
          const x = a * e[0] + b * e[4] + c * e[8] + e[12]
          const z = a * e[2] + b * e[6] + c * e[10] + e[14]
          depth = Math.max(depth, surface.depth(x, y, z))
        }
      })
      return depth
    }
    // Test all lower boot vertices since a raised heel can have a planted toe.
    function sole(m, surface) {
      const a = m.geometry.getAttribute('position'),
        e = m.matrixWorld.elements
      let bottom = Infinity,
        gap = Infinity,
        through = 0,
        index = 0
      for (let j = 0; j < a.count; j++) {
        const i = a.getX(j),
          h = a.getY(j),
          k = a.getZ(j)
        const y = i * e[1] + h * e[5] + k * e[9] + e[13]
        if (y < bottom) {
          bottom = y
          index = j
        }
        if (h > 0) continue
        const x = i * e[0] + h * e[4] + k * e[8] + e[12],
          z = i * e[2] + h * e[6] + k * e[10] + e[14]
        const g = y - surface.floorAt(x, z)
        gap = Math.min(gap, g)
        if (-g > through) through = Math.max(through, surface.depth(x, y, z))
      }
      return { pos: point.fromBufferAttribute(a, index).applyMatrix4(m.matrixWorld).toArray(), gap, through }
    }

    const all = [],
      fields = [
        'along',
        'x',
        'z',
        'base',
        'face',
        'leafL',
        'leafR',
        'bootL',
        'bootR',
        'gapL',
        'gapR',
        'insideL',
        'insideR',
        'speed',
        'grounded',
        'tread',
        'faceX',
        'faceZ',
        'leafLX',
        'leafLZ',
        'leafRX',
        'leafRZ',
        'bootLX',
        'bootLZ',
        'bootRX',
        'bootRZ',
        'stance',
        'stride',
        'bodyDepth',
        'bootScale',
      ]
    function traverse(site, name, fps, sprint, skew, actions) {
      const [kind, chapter, x, z, yaw, goal] = site
      const sideways = yaw !== 0
      const length = (sideways ? x : z) - goal
      const angle = yaw + (sideways ? -1 : 1) * Math.atan2(2 * skew, length)
      const start = [kind, chapter, x - (sideways ? 0 : skew), z - (sideways ? skew : 0), angle]
      setup(start)
      if (!surfaces.has(kind)) surfaces.set(kind, physicalSteps(kind))
      const surface = surfaces.get(kind),
        dt = 1 / fps,
        steps = Math.ceil(dt * 90)
      const trial = { kind, name, fps, sprint, skew, start, segments: [], rows: [] }
      const axis = () => (sideways ? x - q.x : z - q.z)
      const record = () => {
        hero.base.updateWorldMatrix(true, true)
        const eye = point.copy(local).applyMatrix4(face.matrixWorld).toArray()
        const left = sole(boots[0], surface),
          right = sole(boots[1], surface)
        const world = [eye, earTip(leaves[0]), earTip(leaves[1]), left.pos, right.pos]
        const [l, r] = boots.map((m, j) =>
          hero.base.worldToLocal(point.copy(bootCenters[j]).applyMatrix4(m.matrixWorld)).toArray(),
        )
        const row = [
          axis(),
          q.x,
          q.z,
          q.y,
          ...world.map((v) => v[1]),
          left.gap,
          right.gap,
          left.through,
          right.through,
          p.speed,
          +p.grounded,
          surface.floorAt(q.x, q.z),
          ...world.flatMap((v) => [v[0], v[2]]),
          r[0] - l[0],
          r[2] - l[2],
          trial.rows.length % 3 === 0 ? bodyDepth(surface) : 0,
          Math.max(hero.feet[0].scale.y, hero.feet[1].scale.y),
        ]
        trial.rows.push(row.map(round))
      }
      record()
      for (const [key, distance, reverse = false] of actions) {
        const from = trial.rows.length - 1
        p.resetKeys()
        if (key) p.keys.add('Key' + key)
        if (sprint && key) p.keys.add('ShiftLeft')
        p.yaw = angle + (reverse ? Math.PI : 0)
        const target = length * distance,
          up = (key === 'W') !== reverse
        const cap = key ? Math.ceil(fps * (length / 3 + 1)) : Math.ceil(fps * distance)
        for (let k = 0; k < cap; k++) {
          for (let j = 0; j < steps; j++) p.update(dt / steps)
          p.draw(4.5 + trial.rows.length * dt, dt)
          record()
          if (key && (up ? axis() >= target : axis() <= target)) break
        }
        trial.segments.push({
          type: !key ? 'stop' : up ? 'up' : 'down',
          key,
          from,
          to: trial.rows.length - 1,
          target: key ? round(target) : null,
        })
      }
      p.resetKeys()
      all.push(trial)
    }
    const back = [
      ['W', 1],
      ['S', 0],
      ['', 0.7],
    ]
    const turn = [
      ['W', 0.51],
      ['', 0.7],
      ['W', 0.23, true],
      ['', 0.6],
      ['W', 1],
      ['', 0.6],
      ['W', 0, true],
      ['', 0.7],
    ]
    traverse(['radio', 2, 107, -48, -Math.PI / 2, 101], 'video', 60, false, 0, back)
    for (const [site, skew] of [
      [['radio', 2, 117.83, -48, -Math.PI / 2, 97.55], 2.3],
      [['sill', 2, 0, -59, 0, -75.85], 3.35],
      [['book', 8, 79, 45.4, 0, 16.6], 2.35],
    ]) {
      traverse(site, 'walk', 60, false, 0, back)
      traverse(site, 'run', 60, true, 0, back)
      traverse(site, 'diag', 60, false, skew, turn)
      traverse(site, 'run-diag', 60, true, -skew, turn)
      traverse(site, 'walk', 120, false, 0, back)
      traverse(site, 'run', 30, true, 0, back)
    }
    for (const fps of [30, 60, 120]) traverse(['sill', 2, 0, -75.35, 0, -79.65], 'flat', fps, true, 0, turn)
    // Traverse a single tread in both directions. Reversing the avatar changes
    // which leg is uphill, while the body must stay on the same tread.
    for (const [kind, chapter, edge, run, center, reach] of [
      ['radio', 2, 105.62, 0.6, -48, 2.35],
      ['sill', 2, -68.135, 0.69, 0, 3.35],
      ['book', 8, 31.65, 0.65, 79, 2.35],
    ]) {
      for (const [name, offset] of [
        ['across', run / 2],
        ['across-edge', 0.05],
      ]) {
        const [x, z, yaw] =
          kind === 'radio'
            ? [edge + offset, center + reach, 0]
            : [center + reach, edge + offset, -Math.PI / 2]
        traverse([kind, chapter, x, z, yaw, center - reach], name, 60, name === 'across-edge', 0, turn)
      }
    }

    // Walk into a stop on either side of one physical edge. With the same
    // acceleration and braking rates a 32-frame press travels ~1.968 m at 60Hz.
    // These paths start 2 m away; they never place the avatar on a lip by warp.
    for (const [kind, i, x, z, yaw, edge, bias] of [
      ['radio', 2, 0, -48, -Math.PI / 2, 105.62, 0.18],
      ['sill', 2, 0, 0, 0, -68.135, 0.18],
      ['book', 8, 79, 0, 0, 31.65, 0],
    ]) {
      for (const [side, offset] of [
        ['below', bias + 0.024],
        ['above', bias - 0.014],
        ['edge', 0.005],
      ]) {
        const a = edge + offset + 1.968
        traverse([kind, i, yaw ? a : x, yaw ? z : a, yaw, a - 1.73], 'stop-' + side, 60, false, 0, [
          ['W', 1],
          ['', 0.82],
          ['S', 0],
          ['', 0.75],
        ])
      }
    }
    return { fields, all }
  })

  const { fields, all } = data
  const col = Object.fromEntries(fields.map((name, i) => [name, i]))
  const summary = [],
    failures = []
  const xyz = ['face', 'leafL', 'leafR', 'bootL', 'bootR']
  for (const trial of all) {
    const { kind, name, fps, rows, segments } = trial
    const id = kind + '-' + name + '-' + fps
    const peaks = {},
      issues = []
    let air = 0,
      hover = 0,
      double = 0,
      settled = 0
    const peak = (label, value, frame) => {
      if (!peaks[label] || peaks[label].value < value) peaks[label] = { value: +value.toFixed(5), frame }
    }
    const flag = (label, limit) => {
      const p = peaks[label]
      if (p && p.value > limit) issues.push(label + ' ' + p.value + ' at frame ' + p.frame)
    }
    for (const segment of segments) {
      const { to, target } = segment
      if (target !== null) peak('endError', Math.abs(rows[to][col.along] - target), to)
      else {
        // Wait out the deceleration and finish the stride before testing stance.
        for (let i = to - Math.ceil(0.125 * fps); i <= to; i++) {
          const r = rows[i]
          peak('restDrift', Math.hypot(r[col.x] - rows[to][col.x], r[col.z] - rows[to][col.z]), i)
          peak('restGap', Math.min(r[col.gapL], r[col.gapR]), i)
          peak('singleRestGap', Math.max(r[col.gapL], r[col.gapR]), i)
          if (!name.startsWith('across') && name !== 'flat')
            peak('levelAtRest', Math.abs(r[col.bootL] - r[col.bootR]), i)
          settled++
        }
      }
    }
    for (let i = 0; i < rows.length; i++) {
      const row = rows[i],
        prev = rows[i - 1] || row
      assert(row.every(Number.isFinite), id + ' has no physical support sample at ' + i)
      if (!row[col.grounded]) air++
      const gap = Math.min(row[col.gapL], row[col.gapR])
      if (gap > 0.06) {
        hover++
        double++
      } else hover = 0
      peak('bothFreeSeconds', hover / fps, i)
      peak('bothFree', gap, i)
      peak('inside', Math.max(row[col.insideL], row[col.insideR]), i)
      peak('bodyDepth', row[col.bodyDepth], i)
      peak('bootScale', row[col.bootScale], i)
      peak('base', Math.abs(row[col.base] - prev[col.base]), i)
      peak('crossed', Math.max(0, -row[col.stance]), i)
      peak('stride', Math.abs(row[col.stride]), i)
      // A foot in swing may climb a riser quickly. A turn must not swap both
      // shoes across the edge in a single frame. Remove whole-body travel.
      const axis = kind === 'radio' ? 'X' : 'Z'
      const delta = (label) => row[col[label]] - prev[col[label]]
      const travel = delta(axis.toLowerCase())
      const dl = delta('bootL' + axis) - travel,
        dr = delta('bootR' + axis) - travel,
        yl = delta('bootL'),
        yr = delta('bootR')
      const opposite = dl * dr < 0 && yl * yr < 0
      peak('footSwap', opposite ? Math.min(Math.abs(dl), Math.abs(dr), Math.abs(yl), Math.abs(yr)) : 0, i)
      for (const part of xyz) {
        const j = col[part],
          dy = row[j] - prev[j]
        peak(part, Math.abs(dy), i)
        if (part.startsWith('boot') || i < 2 || i === rows.length - 1) continue
        // A regular stride and a steady ramp both move vertically. Subtract the
        // steepest staircase's grade, then require a local velocity outlier as
        // well. Boot swing and logical floor changes are recorded separately.
        const span = Math.hypot(row[col.x] - prev[col.x], row[col.z] - prev[col.z])
        const others = (prev[j] - rows[i - 2][j] + (rows[i + 1][j] - row[j])) / 2
        const shock = Math.max(0, Math.min(Math.abs(dy) - 0.5 * span, Math.abs(dy - others)))
        const marker = part === 'face' ? 'faceShock' : 'leafShock'
        peak(marker, shock, i)
      }
    }
    // Allow for transient swing, carpet trim and slight seams on 30 cm risers.
    flag('endError', 0.24)
    flag('restDrift', 0.02)
    flag('base', 0.42)
    flag('faceShock', 0.09)
    flag('leafShock', 0.14)
    flag('footSwap', 0.2)
    flag('crossed', 0.01)
    if (name.startsWith('across')) {
      // Observe the first straight crossing. A 180° change of direction could
      // otherwise look like a stride even if both shoes slide in lockstep.
      const samples = rows.slice(1, segments[0].to + 1).filter((r) => r[col.speed] > 0.5)
      const stride = samples.map((r) => r[col.stride])
      const range = Math.max(...stride) - Math.min(...stride)
      if (samples.length < 10 || range < 0.075) issues.push('no sideways stride')
    }
    flag('inside', 0.017)
    flag('bodyDepth', 0.012)
    flag('bootScale', 1.04)
    flag('levelAtRest', 0.05)
    flag('bothFreeSeconds', 0.125)
    flag('bothFree', 0.225)
    flag('restGap', 0.045)
    flag('singleRestGap', 0.075)
    if (air) issues.push(air + ' airborne frames')
    if (!settled) issues.push('no settled samples')
    const info = { id, frames: rows.length, air, bothFreeFrames: double, peaks, issues }
    summary.push(info)
    if (issues.length) failures.push(id + ' ' + issues.join(', '))
  }
  const frames = summary.reduce((n, row) => n + row.frames, 0)
  note('上下楼、斜走、转身、阶沿停步和平地对照', { cases: summary.length, frames, failed: failures.length })
  for (const row of summary.filter(
    (r) => r.id.includes('-video-') || r.id.endsWith('-walk-60') || r.id.includes('-flat-'),
  )) {
    const vals = Object.fromEntries(
      ['face', 'leafL', 'leafR', 'bootL', 'bootR', 'faceShock', 'leafShock', 'restGap', 'inside'].map((k) => [
        k,
        row.peaks[k].value,
      ]),
    )
    note(row.id, vals)
  }
  await fs.writeFile(path.join(root, 'frames.json'), JSON.stringify(data))
  await fs.writeFile(
    path.join(root, 'summary.json'),
    JSON.stringify({ file, frames, summary, failures }, null, 2),
  )
  if (!reportOnly) assert.equal(failures.length, 0, failures.join('\n'))
})
