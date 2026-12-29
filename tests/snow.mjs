import { build } from 'esbuild'
import { run, assert, fs, path } from './lib.mjs'

// Build the same renderer in isolation. This test requires neither a debug
// distribution nor a pre-existing save.
const source = `
export * as T from 'three'
export { World } from './src/world'
export { Traveller } from './src/player'
export { Soundscape } from './src/sounds'
export { Ground } from './src/land'
export { buildLandmarks } from './src/scenes'
export { RIVER_LEVEL } from './src/river'
export { bodyRadius, bodyHeight, soleRadius, stepHeight } from './src/contact'
export { newSave, prefs } from './src/lore'
export { aimPoint } from './src/vox'`

// x, z, yaw, pitch, distance, chapter, zoom
const views = {
  snow: [-65.82, 59.49, 0.03286, 0.25265, 6.36, 1, 1.175],
  near: [-65.6, 57.83, 0, 0.298, 6.36, 1],
  grass: [-70.8, 65.8, -1.38, 0.31, 4.27, 1],
  stairs: [79, 32.31, Math.PI, 0.345, 5.7, 8],
  spoon: [17.1, 49, -Math.PI / 2, 0.35, 5.5, 6],
  radio: [107, -48, Math.PI / 2, 0.35, 6.36, 10],
  sill: [0, -66, Math.PI, 0.32, 6.36, 20],
  dial: [0, -86, 0, 0.77, 5, 20],
  book: [57, 46.5, 1.04, 0.4, 5.5, 8],
  // The three 5.04 m hulls on the 23 m ice shelf leave two 2.5 m lanes.
  boat: [-82.77, 92.2, -0.91, 0.49, 6, 1],
  boatReverse: [-75.23, 89.8, Math.PI - 0.91, 0.49, 6, 1],
  sea: [17, -38, -1.7, 0.58, 6, 14],
  shore: [-12.75, -38, 1.41, 0.49, 5.8, 10],
  river: [-61.25, -82, 1.89, 1.36, 6.32, 1],
  north: [-61.65, -82, 0.22, 0.27, 7.2, 1],
  evening: [-48.06, -78, -0.46, 0.26, 6.8, 11],
  canal: [-61.68, -4.4, 1.05, 0.6, 6.5, 1],
  dock: [-64.1, 36, 1.55, 0.49, 6.6, 1],
  return: [-59, 36, Math.PI / 2, 0.64, 5.85, 18],
  south: [-48.86, 94, -2.65, 0.43, 6.6, 1],
  village: [-80.5, -98.79, 0.18, 0.29, 5.5, 1],
  street: [-92.3, -98.79, -1.15, 0.53, 5, 1],
  // Compare just the area around the courier. Keep the cable between
  // lens and player eligible for cutaway, not the pole on the far side.
  // Pier footings have a 0.22 m half-depth. Add the 0.75 m body and
  // 0.01 m clearance so the real spawn never needs a recovery offset.
  postNW: [-67, 33.62, 0, 0.47, 4.25, 1],
  postNE: [-43, 33.62, 0, 0.47, 4.25, 1],
  postSW: [-67, 38.38, Math.PI, 0.47, 4.25, 1],
  postSE: [-43, 38.38, Math.PI, 0.47, 4.25, 1],
  lowLantern: [-38.25, 22.77, 0, 1.24, 4.42, 1],
  treeFoot: [-90, 29.24, 0, 0.34, 5.6, 1],
  // Capped posts are 0.314 m wide at 134.71 / 99.71. These points are
  // 13 mm inside the first physical contact with a cap.
  railStreet: [-92.5, -98.79, -0.04, 1.24, 6.36, 0],
  railReverse: [-92.5, -98.79, Math.PI, 1.24, 6.36, 0],
  railNW: [-133.79, -98.79, -0.83, 1.24, 6.36, 0],
  railNE: [133.79, -98.79, 0.87, 1.24, 6.36, 0],
  railSW: [-133.79, 98.79, -2.4, 1.24, 6.36, 0],
  railSE: [133.79, 98.79, 2.32, 1.24, 6.36, 0],
  east: [133.79, 18.2, 1.5, 0.26, 6.5, 1],
  west: [-133.79, 62.4, -1.61, 0.37, 6.5, 1],
}

const desktop = {
  cornerNW: [-132.2, -96.8, -0.81, 0.43, 6.36, 1],
  cornerNE: [132.2, -96.8, 0.82, 0.43, 6.36, 1],
  cornerSW: [-133.14, 97.95, -2.4, 0.43, 5.2, 1],
  cornerSE: [132.2, 96.8, 2.33, 0.43, 6.36, 1],
  bankN: [-62.35, -96.2, 0.61, 0.23, 6.36, 1],
  bankS: [-47.2, 96.5, -2.81, 0.31, 6.36, 1],
  ridge: [-132, -54, -1.28, 0.29, 6.36, 1],
  houses: [-92, -98.4, 0.29, 0.27, 6.36, 1],
  window: [0, -85.8, 0, 0.21, 6.36, 20],
  windowEdge: [0, -98, 0, 0.32, 6.36, 20],
}

await run('1.0.6/snow', async ({ page, root, note }) => {
  const js = (
    await build({
      stdin: { contents: source, resolveDir: process.cwd() },
      globalName: 'SnowProbe',
      bundle: true,
      write: false,
    })
  ).outputFiles[0].text
  const folder = path.join(root, 'after')
  await fs.mkdir(folder, { recursive: true })
  await page.setViewportSize({ width: 1549, height: 1047 })
  await page.addScriptTag({ content: js })
  await page.evaluate(() => {
    const { World, Traveller, Soundscape, newSave, prefs, aimPoint } = window.SnowProbe
    const s = newSave(),
      cfg = { ...prefs, quality: 1, autoQuality: false, sound: false }
    const w = new World(document.createElement('canvas'), s, cfg),
      p = new Traveller(
        w,
        new Soundscape(cfg),
        () => {},
        () => {},
      )
    const r = w.renderer,
      c = w.camera
    window.probe = { w, p }
    const copy = document.createElement('canvas')
    copy.width = r.domElement.width
    copy.height = r.domElement.height
    const ctx = copy.getContext('2d', { willReadFrequently: true })
    const sample = (clip) => {
      ctx.drawImage(r.domElement, 0, 0)
      return ctx.getImageData(...clip).data
    }
    const changes = (a, b) => {
      let changed = 0
      for (let i = 0; i < a.length; i += 4)
        if (Math.abs(a[i] - b[i]) + Math.abs(a[i + 1] - b[i + 1]) + Math.abs(a[i + 2] - b[i + 2]) > 12)
          changed++
      return changed
    }
    window.look = ([id, [x, z, yaw, pitch, len, i, zoom = 1]]) => {
      Object.assign(s, { i, route: i >= 7 ? [0, -1, -1, 0] : [], draftPath: i >= 18 ? [0, 1, 1, 0] : [] })
      w.invalidate()
      c.zoom = zoom
      c.updateProjectionMatrix()
      p.teleport([x, w.ground.at(x, z), z], yaw, false)
      p.pitch = pitch
      p.len = len
      p.draw(3, 0.016)
      w.draw(3, 0.016, w.night, false, true)
      const data = r.domElement.toDataURL('image/png')
      const { calls, triangles } = r.info.render
      const [u, h, v] = p.here
      const floor = w.ground.at(u, v, 0.18, false, h)
      const supported =
        p.grounded && Math.abs(h - floor) < 0.001 && !w.ground.contacts.climbing && floor > -0.2
      const report = { id, calls, triangles, hero: p.here, camera: c.position.toArray(), supported }
      const nearProp = /^(rail|post|lowLantern|treeFoot)/.test(id)
      if (nearProp || ['snow', 'near', 'stairs', 'spoon', 'radio', 'sill'].includes(id)) {
        const clip = nearProp ? [500, 300, 548, 502] : [666, 715, 218, 332]
        const a = sample(clip)
        aimPoint.value.set(10000, 10000, 10000)
        w.expose()
        report.cut = changes(a, sample(clip))
      }
      if (id === 'river') {
        const clip = [260, 71, 1012, 340]
        const a = sample(clip)
        w.ground.animate(4.2, x, z)
        w.expose()
        report.running = changes(a, sample(clip))
      }
      return { data, report }
    }
  })
  const reports = []
  for (const view of Object.entries(views)) {
    const { data, report } = await page.evaluate((view) => window.look(view), view)
    await fs.writeFile(path.join(folder, view[0] + '.png'), Buffer.from(data.split(',')[1], 'base64'))
    reports.push(report)
    note(view[0], report)
  }
  // Match the reported close-up using its two purple flowers, two yellow
  // flowers and the snow patches. The original is an off-centre crop.
  const terrace = await page.evaluate(() => {
    const { w, p } = window.probe,
      c = w.camera,
      r = w.renderer
    w.s.i = 1
    w.invalidate()
    p.teleport([-67.68, w.ground.at(-67.68, 55.68), 55.68], -2.1891, false)
    p.draw(3, 0.016)
    w.setSurface(910, 555, 1)
    c.position.set(-62.5232, 2.6867, 51.9925)
    c.rotation.set(-0.110775, 2.189115, 0, 'YXZ')
    const h = 2 * 1123.4 * Math.tan((c.fov * Math.PI) / 360)
    c.setViewOffset(2426, h, 0, h / 2 + 3.69, 910, 555)
    w.draw(3, 0.016, w.night, false, true)
    const data = r.domElement.toDataURL('image/png')
    // A waylight now sits between the lens and the reported risers. Keep
    // the full view, then move just the eight lamp bricks and their plinth
    // out of sight for a second exposure of the complete underlying snow.
    const lamp = []
    for (const mesh of w.root.children) {
      if (!mesh.isInstancedMesh) continue
      const e = mesh.instanceMatrix.array
      for (let j = 0; j < e.length; j += 16) {
        if (Math.hypot(e[j + 12] + 63.99, e[j + 14] - 56.5) > 0.001) continue
        if (e[j + 13] < 0.29 || e[j + 13] > 1.17) continue
        lamp.push([mesh, j + 13, e[j + 13]])
        e[j + 13] = -10
        mesh.instanceMatrix.needsUpdate = true
      }
    }
    w.expose()
    const surface = r.domElement.toDataURL('image/png')
    for (const [mesh, index, y] of lamp) {
      mesh.instanceMatrix.array[index] = y
      mesh.instanceMatrix.needsUpdate = true
    }
    const ctx = document.createElement('canvas').getContext('2d')
    ctx.canvas.width = 910
    ctx.canvas.height = 555
    ctx.drawImage(r.domElement, 0, 0)
    const rgba = ctx.getImageData(0, 0, 910, 555).data
    let brown = 0
    for (let k = 0; k < rgba.length; k += 4) {
      if ((k / 4) % 910 > 735 && k / 4 > 910 * 85) continue
      const red = rgba[k],
        green = rgba[k + 1],
        blue = rgba[k + 2]
      if (red > 66 && red < 194 && red > green * 1.24 && green > blue * 1.08) brown++
    }
    c.clearViewOffset()
    w.resize()
    return { data, surface, brown, lamp: lamp.length }
  })
  await fs.writeFile(path.join(folder, 'terrace.png'), Buffer.from(terrace.data.split(',')[1], 'base64'))
  await fs.writeFile(
    path.join(folder, 'terrace-surface.png'),
    Buffer.from(terrace.surface.split(',')[1], 'base64'),
  )
  assert.equal(terrace.lamp, 9, 'only the waylight and its base should leave the second exposure')
  note('terrace brown', terrace.brown)
  assert(terrace.brown < 100, 'exposed board or soil in the snow and grass risers')
  await page.setViewportSize({ width: 1366, height: 768 })
  await page.evaluate(() => window.probe.w.resize())
  for (const view of Object.entries(desktop)) {
    const { data, report } = await page.evaluate((view) => window.look(view), view)
    await fs.writeFile(path.join(folder, view[0] + '.png'), Buffer.from(data.split(',')[1], 'base64'))
    reports.push(report)
    note(view[0], report)
  }
  for (const row of reports) {
    const [x, z] = views[row.id] || desktop[row.id]
    assert.equal(row.hero[0], x, row.id + ' x')
    assert.equal(row.hero[2], z, row.id + ' z')
    assert(row.supported, row.id + ' unsupported or inside a solid')
    if (row.cut !== undefined) assert.equal(row.cut, 0, row.id + ' visible surface cut away')
    if (row.running !== undefined) assert(row.running > 3000, 'motion visible on the river')
  }
  const terrain = await page.evaluate(() => {
    const {
      T,
      Ground,
      buildLandmarks,
      newSave,
      RIVER_LEVEL,
      bodyRadius,
      bodyHeight,
      soleRadius,
      stepHeight,
    } = window.SnowProbe
    const { w } = window.probe
    // Inspect the actual generated bricks immediately before instancing.
    const g = new Ground(new T.Group(), newSave())
    g.finish = () => {}
    buildLandmarks(g)
    const cells = new Map(),
      bad = []
    for (const [x, y, z, width, height, depth] of g.floor.blocks) {
      if (width !== 2 || depth !== 2 || Math.abs(x) >= 135 || Math.abs(z) >= 100) continue
      const key = x + z * 1000
      if (cells.has(key) || Math.abs(y + height / 2 - g.get(x, z)) > 1e-5 || y - height / 2 >= RIVER_LEVEL)
        bad.push([x, z])
      cells.set(key, y)
    }
    let raised = 0,
      neighbours = 0,
      maxRise = 0
    for (let z = -99; z < 100; z += 2)
      for (let x = -134; x < 135; x += 2) {
        if (
          Math.abs(x + 55) < 6 ||
          (Math.abs(x - 6) <= 18 && Math.abs(z + 38) <= 11) ||
          (Math.abs(x - 57.5) <= 4.5 && Math.abs(z - 47) <= 15)
        )
          continue
        if (!cells.has(x + z * 1000)) bad.push([x, z])
        const height = g.get(x, z)
        if (height > 0) raised++
        // Grading near the huts changed the raised tile count. Check all
        // four corners and each adjacent pair as well as the global count.
        for (const dx of [-0.999, 0.999])
          for (const dz of [-0.999, 0.999]) if (g.get(x + dx, z + dz) !== height) bad.push([x, z, dx, dz])
        for (const [u, v] of [
          [x + 2, z],
          [x, z + 2],
        ]) {
          if (!cells.has(u + v * 1000)) continue
          neighbours++
          maxRise = Math.max(maxRise, Math.abs(height - g.get(u, v)))
        }
      }
    const homes = g.props.blocks.filter(
      ([x, y, z, width, height, depth]) =>
        (Math.abs(z) > 100 || Math.abs(x) > 135) &&
        width > 10 &&
        depth > 12 &&
        height < 1 &&
        y - height / 2 < 0,
    )
    const apron = g.pond.blocks.filter(([, y, , , h]) => Math.abs(y + h / 2 + 0.05) < 1e-6)
    const floating = homes.filter(([x, y, z, width, height, depth]) => {
      if (x + width / 2 > -61 && x - width / 2 < -49) return true
      for (const a of [-1, 1])
        for (const b of [-1, 1]) {
          if (
            !apron.some(
              ([u, v, t, d, h, e]) =>
                Math.abs(x + (a * width) / 2 - u) <= d / 2 &&
                Math.abs(z + (b * depth) / 2 - t) <= e / 2 &&
                v + h / 2 >= y - height / 2 &&
                v + h / 2 < y + height / 2,
            )
          )
            return true
        }
      return false
    })
    const river = g.root.getObjectByName('river')
    const sea = g.pond.blocks.filter(
      ([, , z, width, , depth]) => width === 36 && depth === 1 && z >= -49 && z <= -27,
    )
    const total = sea.filter(([, y, , , h]) => Math.abs(y + h / 2 - RIVER_LEVEL) < 1e-6).length
    // Compare outward-facing rectangle pairs. Adjacent blocks may share
    // an edge or meet back-to-back; overlapping front faces cause flicker.
    const overlaps = [],
      checked = {}
    const faces = (name, blocks) => {
      const planes = new Map()
      checked[name] = 0
      for (const b of blocks) {
        if (b[7] || b[8] || b[9]) continue
        checked[name]++
        for (const side of [0, 1, 2, 3, 5]) {
          const a = side % 3,
            u = (a + 1) % 3,
            v = (a + 2) % 3
          const pos = b[a] + (side > 2 ? -0.5 : 0.5) * b[a + 3]
          const key = side + ':' + Math.round(pos * 1000)
          const others = planes.get(key) || []
          for (const c of others) {
            const overlap = (i) => (b[i + 3] + c[i + 3]) / 2 - Math.abs(b[i] - c[i])
            if (overlap(u) > 0.0002 && overlap(v) > 0.0002 && overlaps.length < 8)
              overlaps.push([name, side, b.slice(0, 3), c.slice(0, 3)])
          }
          others.push(b)
          planes.set(key, others)
        }
      }
    }
    faces('platforms', g.platforms.blocks)
    faces('pond', g.pond.blocks)
    const rail = g.rails.blocks
    faces('rail', rail)
    const posts = rail.filter(
      ([x, , z, w, , d]) => w === 0.24 && d === 0.24 && (Math.abs(x) > 134 || Math.abs(z) > 99),
    )
    const high = posts.filter(([x, y, z, , h]) => y - h / 2 > g.get(x, z) + 1e-5)
    const outer = w.ground,
      misses = []
    let samples = 0
    const check = (x, z, base) => {
      // Check blocking at torso height, independent of the movement clamp.
      // The boot cannot make a rail into a walkable platform.
      const y = outer.at(x, z, soleRadius, false, base)
      const body = outer.contacts.intersects(x, z, bodyRadius, base + stepHeight, base + bodyHeight, w.s)
      if ((!body || (y <= base + stepHeight && !outer.contacts.climbing)) && misses.length < 6)
        misses.push([x, z, base, y, body])
      samples++
    }
    // Aim 30 mm through each 0.18 m board with a full-width body.
    const inset = bodyRadius + 0.09 - 0.03
    for (const side of [-1, 1]) {
      const edge = side * (134.71 - inset)
      for (let z = -99; z <= 99; z += 0.25) check(edge, z, outer.get(edge, z))
      for (let x = -134; x <= 134; x += 0.25) {
        if (x > -61 && x < -49) continue
        const sill = side < 0 && Math.abs(x) <= 25.5
        const z = sill ? -99.4 + 0.152 + bodyRadius - 0.03 : side * (99.71 - inset)
        check(x, z, sill ? 6.4 : outer.get(x, z))
      }
    }
    const stage = w.stage
    Object.assign(w.s, {
      i: 21,
      stamps: 7,
      route: [-1, -1, -1, 0],
      other: [-1, -2, -3, -4],
      draftPath: [0, -1, -1, 0],
    })
    w.invalidate()
    const instances = (name, group) => {
      const blocks = [],
        m = new T.Matrix4()
      for (const mesh of group.children)
        if (mesh.isInstancedMesh)
          for (let i = 0; i < mesh.count; i++) {
            mesh.getMatrixAt(i, m)
            const q = m.elements
            if ([1, 2, 4, 6, 8, 9].some((j) => Math.abs(q[j]) > 1e-5)) continue
            blocks.push([q[12], q[13], q[14], Math.abs(q[0]), Math.abs(q[5]), Math.abs(q[10])])
          }
      faces(name, blocks)
    }
    for (const key of ['stairs', 'spoon', 'crossing', 'made']) instances(key, stage[key])
    stage.stones.forEach((stone, i) => instances('stones' + i, stone))
    // A vertical coverage pass for the whole map plus its snowy perimeter,
    // excluding the backup deep riverbed, houses, props and ground decoration.
    // A missing tile or strip should produce black pixels here.
    const area = new T.Scene(),
      target = new T.WebGLRenderTarget(1536, 1280)
    area.background = new T.Color(0)
    area.overrideMaterial = new T.MeshBasicMaterial()
    g.floor.blocks = g.floor.blocks.filter(
      ([x, , z, width, , depth]) =>
        (width === 2 && depth === 2) ||
        (x === 57.5 && z === 47 && width === 9 && depth === 30) ||
        (x === 62.5 && width === 1 && depth === 30) ||
        (width === 1 && depth === 24) ||
        (width === 36 && depth === 1),
    )
    g.pond.blocks = [...apron, ...sea]
    g.floor.buildSurface(area, false)
    g.pond.buildSurface(area, false)
    area.add(river)
    const lens = new T.OrthographicCamera(-192, 192, 160, -160, 0.1, 210)
    lens.position.set(0, 110, 0)
    lens.up.set(0, 0, -1)
    lens.lookAt(0, 0, 0)
    const r = w.renderer,
      pixels = new Uint8Array(target.width * target.height * 4)
    r.setRenderTarget(target)
    r.render(area, lens)
    r.readRenderTargetPixels(target, 0, 0, target.width, target.height, pixels)
    r.setRenderTarget(null)
    target.dispose()
    let missing = 0
    for (let k = 0; k < pixels.length; k += 4) if (!(pixels[k] || pixels[k + 1] || pixels[k + 2])) missing++
    return {
      checked,
      overlaps,
      boundary: { posts: posts.length, high: high.length, samples, misses },
      cells: cells.size,
      raised,
      neighbours,
      maxRise,
      bad: bad.slice(0, 6),
      homes: homes.length,
      floating: floating.length,
      sea: total,
      river: river.position.y,
      coverage: pixels.length / 4,
      missing,
    }
  })
  note('terrain', terrain)
  note('boundary', terrain.boundary)
  assert.equal(terrain.boundary.posts, 148)
  assert.equal(terrain.boundary.samples, 3638)
  assert.equal(terrain.boundary.high, 0)
  assert.deepEqual(terrain.boundary.misses, [])
  assert.deepEqual(terrain.overlaps, [])
  for (const [name, count] of Object.entries(terrain.checked)) assert(count > 0, name + ' missing')
  assert.equal(terrain.cells, 12597)
  assert.equal(terrain.raised, 2327)
  assert.equal(terrain.neighbours, 24814)
  assert(terrain.maxRise <= 0.240001, 'abrupt terrain grade')
  assert.deepEqual(terrain.bad, [])
  assert.equal(terrain.homes, 91)
  assert.equal(terrain.floating, 0)
  assert.equal(terrain.sea, 22)
  assert.equal(terrain.river, -0.26)
  assert.equal(terrain.missing, 0)
  const contacts = await page.evaluate(() => {
    const { w, p } = window.probe
    const { bodyRadius, bodyHeight, soleRadius, stepHeight } = window.SnowProbe
    const stops = []
    const approaches = [
      [-92, -97, 0],
      [-62.5, -97, 0],
      [-47.8, 97, Math.PI],
      [-47.8, -97, 0],
      [-62.5, 97, Math.PI],
      [0, 97, Math.PI],
      [-132, 62.4, -Math.PI / 2],
      [132, 18.2, Math.PI / 2],
      [0, -97, 0],
    ]
    for (const u of [-1, 1]) for (const v of [-1, 1]) approaches.push([132 * u, 97 * v, Math.atan2(u, -v)])
    for (const [x, z, yaw] of approaches) {
      const g = w.ground
      for (const key of ['KeyW', 'KeyD']) {
        const start = g.at(x, z)
        p.teleport([x, start, z], yaw - (key === 'KeyD' ? Math.PI / 2 : 0), false)
        const spawned = p.p.x === x && p.p.z === z
        p.keys.add(key)
        if (key === 'KeyW') p.keys.add('ShiftLeft')
        let clean = true
        for (let i = 0; i < 120; i++) {
          p.update(1 / 60)
          const { x: u, y: h, z: v } = p.p
          if (
            !p.grounded ||
            p.lost ||
            Math.abs(g.at(u, v, soleRadius, false, h) - h) > 0.001 ||
            g.contacts.intersects(u, v, bodyRadius, h + stepHeight, h + bodyHeight - 0.0001, w.s)
          )
            clean = false
        }
        p.resetKeys()
        const sill = z === -97 && x === 0
        const gaps = []
        if (Math.abs(Math.sin(yaw)) > 0.5) gaps.push(134.71 - Math.abs(p.p.x))
        if (Math.abs(Math.cos(yaw)) > 0.5) gaps.push((sill ? 99.4 : 99.71) - Math.abs(p.p.z))
        // The clamp keeps 9 mm spare at snow caps. The window has a
        // separate 0.304 m deep sill, met before reaching that clamp.
        const min = bodyRadius + (sill ? 0.152 : 0.157)
        stops.push({
          x,
          z,
          key,
          y: p.p.y,
          edge: gaps[0],
          gaps,
          min,
          clean,
          spawned,
          grounded: p.grounded,
          lost: p.lost,
        })
      }
    }
    return stops
  })
  note('stop before rails', contacts)
  assert.equal(contacts.length, 26)
  for (const row of contacts) {
    assert(
      row.gaps.every((d) => d >= row.min && d < row.min + 0.025),
      JSON.stringify(row),
    )
    assert(row.spawned && row.clean && row.grounded && !row.lost, JSON.stringify(row))
  }
  const slopes = await page.evaluate(() => {
    const { w } = window.probe
    const r = w.renderer,
      c = w.camera,
      ctx = document.createElement('canvas').getContext('2d', { willReadFrequently: true })
    ctx.canvas.width = 384
    ctx.canvas.height = 256
    w.setSurface(384, 256, 1)
    c.aspect = 1.5
    c.zoom = 1
    c.updateProjectionMatrix()
    // With a downward-facing lens, the only source of this colour is a
    // view through the ground. Keep the ordinary cutaway shader enabled.
    w.scene.background.setHex(0x00ff00)
    w.weather.shell.visible = false
    w.weather.snow.visible = false
    let views = 0,
      holes = 0
    for (const x of [-134.31, -133.79, -61.25, -48.8, 133.79, 134.3])
      for (const z of [-99.2, -98.79, -82, 0, 36, 98.79, 99.2]) {
        w.position.set(x, w.ground.at(x, z), z)
        w.rig(1.89, 1.36, 6.32, true, 0.016, true)
        w.ground.animate(3, x, z, true)
        w.protectView()
        w.expose()
        ctx.drawImage(r.domElement, 0, 0)
        const pixels = ctx.getImageData(0, 0, 384, 256).data
        for (let k = 0; k < pixels.length; k += 4)
          if (pixels[k + 1] > 245 && pixels[k] < 10 && pixels[k + 2] < 10) holes++
        views++
      }
    return { views, holes }
  })
  note('edge views', slopes)
  assert.equal(slopes.views, 42)
  assert.equal(slopes.holes, 0)
  // Move the real lens through the dock lights. First sample each angle
  // from rest, then follow the same sweep continuously with camera inertia.
  // Opacity must match exactly when the lens retraces its physical path.
  const strands = await page.evaluate(() => {
    const { w, p } = window.probe
    const lamps = w.ground.props.hanging
    const results = [],
      approaches = []
    const sweep = (x, heading, continuous) => {
      const span = lamps.find(
        (g) => Math.abs(g.bounds.center.x - x) < 0.01 && Math.abs(g.bounds.center.z - 36) < 0.1,
      )
      const group = w.root.children.filter((o) => o.material === span.material)
      const u = x + 2.9 * Math.sign(heading)
      p.teleport([u, 0, 36], heading, false)
      if (p.p.x !== u || p.p.z !== 36) throw Error('Invalid dock-lens spawn')
      p.len = 6.6
      const frames = [],
        eyes = []
      let depthErrors = 0
      for (let k = 0; k <= 360; k++) {
        p.pitch = Math.min(k, 360 - k) / 150
        if (!continuous) p.snap = true
        p.draw(3 + k * 0.016, 0.016)
        w.protectView()
        eyes.push(w.camera.position.clone())
        const { opacity, depthWrite } = span.material
        if (opacity < 1 && depthWrite) depthErrors++
        frames.push(opacity)
      }
      // During a continuous tilt the chase camera lags the input. Compare
      // identical eye positions in reverse, not the yaw/pitch timestamps.
      let reverse = 0
      for (let k = 360; k >= 0; k--) {
        if (continuous) {
          w.camera.position.copy(eyes[k])
          w.protectView()
        }
        const opacity = continuous ? span.material.opacity : frames[360 - k]
        reverse = Math.max(reverse, Math.abs(frames[k] - opacity))
      }
      w.camera.position.copy(eyes[360])
      return {
        x,
        heading,
        continuous,
        groups: group.length,
        pieces: group[0]?.count,
        samples: frames.length,
        initial: frames[0],
        final: frames.at(-1),
        normal: frames[74],
        min: Math.min(...frames),
        max: Math.max(...frames),
        partial: frames.filter((a) => a > 0 && a < 1).length,
        maxStep: Math.max(...frames.slice(1).map((a, i) => Math.abs(a - frames[i]))),
        reverse,
        depthErrors,
      }
    }
    for (const x of [-67, -43]) {
      results.push(sweep(x, 1.55, false))
      approaches.push(sweep(x, 1.55, true))
      for (const side of [-1, 1]) approaches.push(sweep(x, (side * Math.PI) / 2, true))
    }
    return { total: lamps.length, results, approaches }
  })
  note('light strings', strands)
  assert(strands.total > 0)
  assert.equal(strands.results.length, 2)
  assert.equal(strands.approaches.length, 6)
  for (const row of [...strands.results, ...strands.approaches]) {
    assert.equal(row.groups, 1)
    assert.equal(row.pieces, 40)
    assert.equal(row.min, 0)
    assert.equal(row.max, 1)
    assert.equal(row.normal, 1)
    assert.equal(row.initial, 1)
    assert.equal(row.final, 1)
    assert(row.partial > 12 && row.maxStep < 0.18)
    assert(row.reverse < 1e-6)
    assert.equal(row.depthErrors, 0)
  }

  // This last bulb on the post-office route misses the centre ray but can
  // still fill the top-right of the viewport when running toward the dock.
  const closeLamp = await page.evaluate(() => {
    const { w, p } = window.probe
    const cable = w.ground.props.hanging.find(({ points }) =>
      points.some((v) => Math.abs(v.x + 86) < 0.001 && Math.abs(v.z - 34.23) < 0.001),
    )
    const alpha = []
    const yaw = 1.66
    w.s.i = 1
    w.camera.zoom = 1
    w.camera.updateProjectionMatrix()
    p.teleport([-81.12, 0, 34.45], yaw, false)
    p.len = 6.36
    p.pitch = 0.31
    const origin = p.p.clone()
    for (let i = -50; i <= 50; i++) {
      p.p.set(origin.x + i * 0.1 * Math.sin(yaw), origin.y, origin.z - i * 0.1 * Math.cos(yaw))
      p.snap = true
      p.draw(4, 1 / 60)
      w.protectView()
      alpha.push(cable.material.opacity)
    }
    return {
      first: alpha[0],
      last: alpha.at(-1),
      close: alpha[50],
      maxStep: Math.max(...alpha.slice(1).map((a, i) => Math.abs(a - alpha[i]))),
    }
  })
  note('邮局到纸渡口的近景灯串', closeLamp)
  assert.equal(closeLamp.close, 0)
  assert.equal(closeLamp.first, 1)
  assert.equal(closeLamp.last, 1)
  assert(closeLamp.maxStep < 0.18)
})
