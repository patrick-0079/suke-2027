import { chromium } from 'playwright'
import { build } from 'esbuild'
import fs from 'node:fs/promises'
import assert from 'node:assert/strict'
import path from 'node:path'

const target = path.resolve('tmp/qa/contacts')
await fs.mkdir(target, { recursive: true })
// Capture the renderer’s instance matrices before the game starts, without
// exposing any test helpers or touching a real player's save in the release.
const src = `
import * as T from 'three'
import {World} from './src/world'
import {Ground} from './src/land'
import {bodyHeight,bodyRadius,soleRadius,wingRadius,stepHeight} from './src/contact'
import {Traveller} from './src/player'
import {Soundscape} from './src/sounds'
import {prefs,newSave,safePoints,tasks,secrets,stops} from './src/lore'
const batches={}
const finish=Ground.prototype.finish
Ground.prototype.finish=function(){
  for(const source of ['props','rails','floor','platforms','detail','paths','pond']){
    const batch=this[source], bake=batch.build
    batch.build=function(parent,...rest){
      const start=parent.children.length
      const result=bake.call(this,parent,...rest)
      batches[source]=parent.children.slice(start)
      return result
    }
  }
  return finish.call(this)
}
const cfg={...prefs,sound:false,quality:0},s=newSave()
const w=new World(document.createElement('canvas'),s,cfg)
window.fixture={T,w,s,sound:new Soundscape(cfg),Traveller,batches,safePoints,tasks,secrets,stops,
  bodyHeight,bodyRadius,soleRadius,wingRadius,stepHeight}
`
const js = (await build({ stdin: { contents: src, resolveDir: process.cwd() }, write: false, bundle: true }))
  .outputFiles[0].text
const b = await chromium.launch({ channel: 'msedge', headless: true })
try {
  const page = await b.newPage({ offline: true, viewport: { width: 1100, height: 720 } })
  const errors = []
  page.on('pageerror', (e) => errors.push(String(e)))
  page.on('request', (r) => {
    if (/^https?:/.test(r.url())) errors.push(r.url())
  })
  await page.addScriptTag({ content: js })
  const report = await page.evaluate(() => {
    const { T, w, s, sound, Traveller, batches, safePoints, tasks, secrets, stops } = window.fixture
    const { bodyHeight, bodyRadius, soleRadius, wingRadius, stepHeight } = window.fixture
    const g = w.ground,
      m = g.contacts
    const round = (n) => +n.toFixed(4),
      fmt = (p) => p.here.map(round)
    const mismatch = [],
      bad = [],
      cases = []
    const solids = {},
      counts = {},
      details = []
    const key = (x, y, z) => [x, y, z].map((a) => Math.round(a * 100)).join()
    const byCenter = new Map()
    const model = []
    for (const box of m.boxes) {
      const id = key(box.x, box.y, box.z)
      if (!byCenter.has(id)) byCenter.set(id, [])
      byCenter.get(id).push(box)
      solids[box.source] = (solids[box.source] || 0) + 1
    }
    const mat = new T.Matrix4(),
      ex = new T.Vector3(),
      ey = new T.Vector3(),
      ez = new T.Vector3()
    const pos = new T.Vector3(),
      ray = new T.Ray(),
      inv = new T.Matrix4()
    const unit = new T.Box3(new T.Vector3(-0.5, -0.5, -0.5), new T.Vector3(0.5, 0.5, 0.5))
    const v = new T.Vector3(),
      hit = new T.Vector3()
    let rayTests = 0,
      oriented = 0
    const collisions = (x, y, z) => {
      const group = byCenter.get(key(x, y, z)) || []
      if (group.length) return group
      // Float32 instancing can round a trailing 5 to the other side.
      const list = m.tiles.get(Math.floor(x / 2.5) + Math.floor(z / 2.5) * 1000) || []
      return list.filter((a) => Math.abs(a.x - x) + Math.abs(a.y - y) + Math.abs(a.z - z) < 0.00008)
    }
    for (const [name, meshes] of Object.entries(batches)) {
      const tally = (counts[name] = { all: 0, solid: 0, checked: 0 })
      for (const mesh of meshes)
        for (let i = 0; i < mesh.count; i++) {
          mesh.getMatrixAt(i, mat)
          tally.all++
          pos.setFromMatrixPosition(mat)
          const { x, y, z } = pos
          ex.setFromMatrixColumn(mat, 0)
          ey.setFromMatrixColumn(mat, 1)
          ez.setFromMatrixColumn(mat, 2)
          const W = ex.length(),
            H = ey.length(),
            D = ez.length()
          const rw = (Math.abs(ex.x) + Math.abs(ey.x) + Math.abs(ez.x)) / 2
          const rd = (Math.abs(ex.z) + Math.abs(ey.z) + Math.abs(ez.z)) / 2
          const rh = (Math.abs(ex.y) + Math.abs(ey.y) + Math.abs(ez.y)) / 2
          const bank = name === 'pond' && Math.abs(x + 55) < 6 && y + rh > -0.18
          if (['props', 'platforms', 'rails'].includes(name)) model.push(mat.clone())
          if (x - rw > 135 || x + rw < -135 || z - rd > 100 || z + rd < -100 || (!bank && y + rh < 0.01))
            continue
          if (name === 'detail' || name === 'paths' || (name === 'pond' && !bank)) {
            if (H > 0.55 && W > 0.38 && D > 0.38 && y + rh > g.get(x, z) + 0.55 && details.length < 20)
              details.push([name, ...[x, y, z, W, H, D].map(round)])
            continue
          }
          if (name === 'floor' && ((W === 2 && D === 2) || y + rh < 0.111)) continue
          if (H < 0.05 || Math.min(W, D) < 0.1) continue
          tally.solid++
          const group = collisions(x, y, z).filter(
            (b) =>
              Math.abs(b.w - rw) + Math.abs(b.d - rd) + Math.abs(b.high - y - rh) + Math.abs(b.low - y + rh) <
              0.00005,
          )
          if (!group.length) {
            mismatch.push([name, 'missing', ...[x, y, z, W, H, D].map(round)])
            continue
          }
          tally.checked++
          // Independently intersect a ray in the local coordinate frame of the
          // drawn mesh and compare its top to the physical volume.
          inv.copy(mat).invert()
          const rotated = !!(ex.y || ex.z || ey.x || ey.z || ez.x || ez.y)
          if (rotated) oriented++
          for (const offset of rotated ? [0, 0.29, -0.35] : [0]) {
            v.set(offset, 0.1, -0.73 * offset).applyMatrix4(mat)
            ray.origin.set(v.x, y + rh + 1, v.z)
            ray.direction.set(0, -1, 0)
            ray.applyMatrix4(inv)
            if (!ray.intersectBox(unit, hit)) {
              mismatch.push([name, 'matrix', x, y, z])
              continue
            }
            hit.applyMatrix4(mat)
            rayTests++
            if (!group.some((box) => m.span(box, hit.x, hit.z, 0) && Math.abs(m.top - hit.y) < 0.002)) {
              mismatch.push([name, 'ray', ...[x, y, z, W, H, D, hit.y, m.top].map(round)])
            }
          }
        }
    }
    function check(label, condition, data) {
      const row = { label, ok: !!condition, ...data }
      cases.push(row)
      if (!condition) bad.push(row)
    }
    function stage(i, stamps = 0) {
      Object.assign(s, {
        i,
        stamps,
        route: i >= 7 ? [0, -1, -1, 0] : [],
        other: [],
        draftPath: i >= 18 ? [0, -1, -1, 0] : [],
      })
      w.invalidate()
    }
    const make = (x, z, y = g.at(x, z)) => {
      const p = new Traveller(
        w,
        sound,
        () => {},
        () => {},
      )
      p.teleport([x, y, z], 0, false)
      return p
    }
    const near = (x, y, tol = 0.03) => Math.abs(x - y) < tol
    const supported = (p) => {
      const { x, y, z } = p.p
      const h = g.at(x, z, soleRadius, false, y)
      return p.grounded && !p.lost && h > -0.2 && near(y, h, 0.002) && !m.climbing
    }
    check(
      'outfit and boot dimensions',
      bodyRadius === 0.75 && bodyHeight === 2.34 && soleRadius === 0.18 && wingRadius === 0.065,
      { bodyRadius, bodyHeight, soleRadius, wingRadius, stepHeight },
    )
    for (let i = 0; i < 22; i++) {
      stage(i)
      const [x, y, z] = safePoints[i],
        p = make(x, z, y)
      for (let k = 0; k < 48; k++) p.update(1 / 120)
      check('checkpoint ' + i, supported(p) && near(x, p.p.x) && near(z, p.p.z) && near(y, p.p.y, 0.49), {
        pos: fmt(p),
      })
    }
    for (const [i, a] of stops.entries()) {
      stage(21, 7)
      const [x, y, z] = a.at,
        p = make(x, z, y)
      check('stop ' + i, supported(p) && near(x, p.p.x) && near(z, p.p.z) && near(y, p.p.y, 0.49), {
        pos: fmt(p),
      })
    }
    stage(3)
    const ice = { tiles: 0, starts: 0, returned: 0, blocked: [], rescued: 0, lateral: 0, errors: [] }
    for (const b of m.boxes) {
      if (b.source !== 'bank' || b.d < 0.489 || Math.abs(b.z) > 99) continue
      const side = b.x < -55 ? -1 : 1,
        edge = side < 0 ? -61 : -49
      ice.tiles++
      const level = g.at(b.x, b.z, 0.18, false, 0)
      if (level < b.high - 0.001) ice.errors.push(['height', b.x, b.z, b.high, level])
      if (b.d < 0.499) continue
      const base = g.get(edge + 0.1 * side, b.z)
      const p = make(edge + 0.53 * side, b.z, base)
      if (
        !supported(p) ||
        Math.hypot(p.p.x - edge - 0.53 * side, p.p.z - b.z) > 0.001 ||
        Math.abs(p.p.y - base) > 0.15 ||
        g.at(b.x, b.z, 0.18, false, 0) > 0.1 + base
      ) {
        ice.blocked.push([round(b.x), b.z, round(p.p.y), round(base)])
        continue
      }
      ice.starts++
      p.keys.add('KeyW')
      p.yaw = (-side * Math.PI) / 2
      for (let i = 0; i < 60 && side * (p.p.x - b.x) > 0.004; i++) p.update(1 / 90)
      const out = fmt(p)
      const on = supported(p) && side * (p.p.x - b.x) <= 0.005
      p.yaw = (side * Math.PI) / 2
      for (let i = 0; i < 90 && side * (p.p.x - edge) < 0.48; i++) p.update(1 / 90)
      if (!on || !supported(p) || side * (p.p.x - edge) < 0.48)
        ice.errors.push(['return', b.x, b.z, base, out, fmt(p)])
      else ice.returned++
      p.yaw = (-side * Math.PI) / 2
      for (let i = 0; i < 128 && !p.lost; i++) p.update(1 / 90)
      if (p.grounded && p.water && p.lost && g.at(p.p.x, p.p.z, 0.18, false, p.p.y) > -0.2) ice.rescued++
      else ice.errors.push(['recovery', b.x, b.z, fmt(p)])
    }
    // Moving the lamps inland restores direct access. Enter each shelf a
    // second time, sideways from its neighbour. At either end of the map
    // only use the in-bounds neighbour. The turning line must be over ice.
    const shelves = m.boxes.filter((b) => b.source === 'bank' && b.d >= 0.499 && Math.abs(b.z) <= 99)
    for (const b of shelves) {
      const side = b.x < -55 ? -1 : 1,
        edge = side < 0 ? -61 : -49
      const lane = b.z + (Math.abs(b.z) === 98.5 ? -Math.sign(b.z) : Math.floor(b.z) % 2 ? -1 : 1)
      const adjacent = shelves.find((a) => Math.sign(a.x + 55) === side && a.z === lane)
      if (!adjacent) {
        ice.errors.push(['missing neighbour', b.x, b.z])
        continue
      }
      const turn = edge - side * Math.min(b.w, adjacent.w),
        base = edge + side * 0.53
      const p = make(base, lane, g.get(base, lane))
      const before = ice.errors.length
      p.keys.add('KeyW')
      for (const [x, z] of [
        [turn, lane],
        [turn, b.z],
        [base, b.z],
      ]) {
        const gap = () => Math.hypot(x - p.p.x, z - p.p.z)
        for (let n = 0; n < 130 && !p.lost && gap() > 0.035; n++) {
          p.yaw = Math.atan2(x - p.p.x, p.p.z - z)
          p.update(1 / 90)
        }
        if (gap() > 0.035 || !supported(p) || !p.water) {
          ice.errors.push(['side', b.x, b.z, fmt(p), x, z])
          break
        }
      }
      if (ice.errors.length === before) ice.lateral++
    }
    check(
      'shore ice with dew',
      ice.tiles > 350 &&
        ice.starts > 175 &&
        !ice.blocked.length &&
        ice.returned === ice.starts &&
        ice.rescued === ice.starts &&
        ice.lateral === ice.starts &&
        !ice.errors.length,
      { ...ice, detours: [] },
    )
    // Pin the intended obstacle by its model centre and the face normal in
    // local coordinates. Compute contact from its *drawn* matrix, independently
    // of ContactMap. A slanted face first meets the shoulder or the lower rim
    // of the bag. The three quest props are dynamic, so pin their active faces.
    const fixtures = [
      ['west dock rail', 1, -64, 36, 0, [-64, 0.32, 32.64, 2]],
      ['east dock rail', 2, -45, 36, 4, [-45, 0.32, 39.36, 2]],
      ['post window', 0, -100, 27, 0, [-100, 0.6206, 24.2383, 2]],
      ['reading lamp', 1, -117, -14, 4, [-117, 0.9, -11.75, 2]],
      ['tree', 21, -121.6, 62, 0, [-121.6, 4.5, 58.1, 2]],
      ['windmill', 21, -101, -62, 0, [-101, 1.81, -64.43, 2]],
      ['yarn path lamp', 21, -70, -18, 0, [-70, 0.6734, -19.71, 2]],
      ['yarn', 21, -70, -32, 4, [-70, 2.47, -29.2132, 2]],
      ['boat', 21, -79, 87, 4, [-79, 1.277, 89.819, 2]],
      ['greenhouse', 21, 29, 8, 2, [31, 0.246, 8, 0]],
      ['crystal', 21, 53, -78, 0, [53.018, 2.0738, -83.8846, 2]],
      ['lighthouse', 21, 118, -65, 0, [118, 1.81, -67.43, 2]],
      ['pencil', 21, 109, 0, 2, [111.4233, 3.1869, 0, 0]],
      ['book pillar', 21, 114, 79, 2, [117.47, 0.83, 79, 0]],
      ['tent approach lamp', 21, -33, -68, 0, [-33, 1.6464, -73.1, 2]],
      ['tent lamp', 21, -33, -79, 4, [-33, 1.6464, -73.1, 2]],
      ['tent wall', 21, -39, -74, 2, [-35.23, 2.915, -74, 1]],
      ['button', 10, 79, -42, 0, [79, 9.39, -47.61, 2]],
      ['flag', 10, 93, -46, 0, [93, 10.68, -49, 2]],
      ['bookmark', 7, 69, 50, 0, 47.39 + 0.245],
      ['bud', 6, -34, 58, 0, 55 + 0.32],
      ['sugar', 3, -1, 46.88, 2, 1.97 - 0.455],
      ['slope sign', 6, 4.45, 56, 0, [4.45, 1.19, 53.16, 2]],
      ['lamp under window', 20, 6.97, -61, 0, [6.85, 0.9, -64.34, 2]],
      ['window', 20, 22, -98, 2, [26, 24, -97.6, 0]],
    ]
    function separation(face, p, direction) {
      const { x, y, z } = p.p
      if (typeof face === 'number') return direction === 0 ? z - face : face - x
      const [u, v, t, axis] = face
      const matrix = model.find(
        (a) =>
          Math.abs(a.elements[12] - u) + Math.abs(a.elements[13] - v) + Math.abs(a.elements[14] - t) < 0.0003,
      )
      if (!matrix) return NaN
      const n = new T.Vector3().setFromMatrixColumn(matrix, axis)
      const half = n.length() / 2
      n.normalize()
      const approach = direction === 2 ? n.x : direction === 4 ? n.z : -n.z
      if (approach > 0) n.negate()
      const centre = new T.Vector3().setFromMatrixPosition(matrix)
      const rim = new T.Vector3(x, y + (n.y > 0 ? stepHeight : bodyHeight - 0.0001), z)
      return (n.dot(rim.sub(centre)) - half) / Math.hypot(n.x, n.z)
    }
    for (const [label, i, x, z, d, face] of fixtures) {
      stage(i)
      for (const dt of [1 / 90, 1 / 144])
        for (const sprint of [true, false]) {
          const p = make(x, z),
            start = fmt(p)
          p.yaw = (d * Math.PI) / 4
          p.keys.add('KeyW')
          if (sprint) p.keys.add('ShiftLeft')
          let lost = false
          for (let j = 0; j < Math.ceil(3.1 / dt); j++) {
            p.update(dt)
            lost ||= !!p.lost
          }
          // A blocked axis restarts at zero speed. Its maximum remaining
          // distance to the face is one movement step from rest, not a full stride.
          const epsilon = (sprint ? 6.1 : 3.69) * dt * (1 - Math.exp(-19 * dt)) + 0.0002
          const gap = separation(face, p, d)
          const along = d === 2 ? p.p.x - x : (p.p.z - z) * (d === 0 ? -1 : 1)
          const across = d === 2 ? p.p.z - z : p.p.x - x
          check(
            label,
            gap >= bodyRadius - 0.0002 &&
              gap <= bodyRadius + epsilon &&
              along > 0.2 &&
              Math.abs(across) < 0.001 &&
              !lost &&
              supported(p) &&
              Math.hypot(p.vx, p.vz) < 0.02,
            {
              start,
              end: fmt(p),
              face,
              gap: round(gap),
              epsilon: round(epsilon),
              sprint,
              dt,
            },
          )
        }
    }
    // A diagonal stance can clear a corner while both horizontal offsets
    // are still smaller than the radius. Check both sides of the tangent.
    const corners = { clear: 0, blocked: 0, errors: [] }
    for (const [i, x, y, z, halfX, halfZ] of [
      [10, 93, 9, -49, 0.06, 0.06],
      [10, 79, 9, -47.61, 2.35, 1.81],
      [7, 69, 6.13, 47.39, 0.535, 0.245],
    ]) {
      stage(i)
      for (const sx of [-1, 1])
        for (const sz of [-1, 1])
          for (const margin of [-0.01, 0.01]) {
            const r = (bodyRadius + margin) * Math.SQRT1_2
            const a = x + sx * (halfX + r)
            const b = z + sz * (halfZ + r)
            const h = g.at(a, b, soleRadius, false, y)
            const blocked = m.climbing
            const p = make(a, b, y)
            const correction = Math.hypot(a - p.p.x, b - p.p.z)
            if (!near(h, y, 0.001) || !supported(p)) corners.errors.push([i, a, b, h, fmt(p)])
            else if (margin < 0 && blocked && correction > 0.009) corners.blocked++
            else if (margin > 0 && !blocked && correction < 0.001) corners.clear++
            else corners.errors.push([i, a, b, margin, correction])
          }
    }
    check(
      'lateral corner stances',
      corners.clear === 12 && corners.blocked === 12 && !corners.errors.length,
      corners,
    )
    for (const [i, x, z] of [
      [6, 2, 46.88],
      [8, 69, 47.39],
      [21, -34, 55],
    ]) {
      stage(i, 7)
      check('cleared ' + i, g.at(x, z) < (i === 8 ? 6.3 : 0.5), { height: g.at(x, z) })
    }
    stage(21, 7)
    for (const [label, x, z, u, v, y] of [
      ['under stairs', 72, 29, 86, 29, 0],
      ['under spoon', 23, 43, 23, 55, 0],
      ['book pavilion', 114, 71, 114, 87, 0],
      ['soft garden', 15, -9, 15, 2, 0],
    ]) {
      const p = make(x, z, y)
      p.yaw = Math.atan2(u - x, z - v)
      p.keys.add('KeyW')
      const n = Math.round(120 * (Math.hypot(u - x, v - z) / 3.69 + 0.05))
      let jump = 0
      for (let j = 0; j < n; j++) {
        p.update(1 / 120)
        jump = Math.max(jump, p.p.y - y)
      }
      check(label, Math.hypot(p.p.x - u, p.p.z - v) < 0.15 && jump < 0.48 && !p.lost && p.grounded, {
        end: fmt(p),
        jump,
      })
    }
    // The low edge of the silver spoon at x=15 no longer clears the bloom.
    // Its slope is 1:5. Allow 20 cm above the courier at its nearest side.
    const plateTop = 0.0345 * Math.hypot(1, 0.2)
    const spoonClear = 2 + bodyRadius + (bodyHeight + 0.51 - plateTop) * 5
    for (const [x, z] of [
      [spoonClear + 1, 49],
      [57.5, 46.5],
      [79, 36],
    ]) {
      const p = make(x, z, 0)
      const before = fmt(p),
        roof = g.ceiling(x, z, p.p.y)
      let high = p.p.y
      p.jump()
      for (let j = 0; j < 265; j++) {
        p.update(1 / 120)
        high = Math.max(high, p.p.y)
      }
      check(
        'overhead ' + x,
        near(x, before[0]) &&
          near(z, before[2]) &&
          Number.isFinite(roof) &&
          high <= roof + 0.002 &&
          high > before[1] + 0.1 &&
          (x > 30 || near(high, 0.2, 0.002)) &&
          supported(p) &&
          near(p.p.y, before[1]),
        { before, high, roof, end: fmt(p) },
      )
    }
    stage(1)
    const plane = w.stage.sailplane
    plane.updateWorldMatrix(true, true)
    const raycaster = new T.Raycaster()
    const meshMaterials = new Map()
    const wingEdges = []
    plane.traverse((o) => {
      if (o.isMesh) {
        // Use only the upper paper faces. The centre crease goes underneath.
        const vertices = o.geometry.getAttribute('position')
        for (let j = 0; j < vertices.count; j += 3) {
          const points = [0, 1, 2].map((i) =>
            new T.Vector3().fromBufferAttribute(vertices, j + i).applyMatrix4(o.matrixWorld),
          )
          if (points.some((v) => v.y < g.paperY - 0.1)) continue
          for (const v of points) v.y = 0
          for (let n = 0; n < 3; n++) wingEdges.push(new T.Line3(points[n], points[(n + 1) % 3]))
        }
        if (!meshMaterials.has(o.material)) meshMaterials.set(o.material, o.material.side)
        o.material.side = T.DoubleSide
      }
    })
    let sampled = 0,
      air = 0,
      planeError = 0,
      largest = 0
    for (let a = 0; a < 80; a++)
      for (let b = 0; b < 80; b++) {
        const x = -62.928 + (5.2 * a) / 80,
          z = 33.41 + (5.2 * b) / 80
        raycaster.ray.origin.set(x, 6, z)
        raycaster.ray.direction.set(0, -1, 0)
        const hit = raycaster.intersectObject(plane, true)[0]
        const top = g.paperHeight(x, z, 0)
        if (hit && hit.point.y >= g.paperY) {
          sampled++
          largest = Math.max(largest, Math.abs(top - hit.point.y))
          if (Math.abs(top - hit.point.y) > 0.002) planeError++
        } else if (!hit) {
          air++
          if (Number.isFinite(top)) planeError++
        }
      }
    meshMaterials.forEach((side, material) => (material.side = side))
    const wingDistance = (x, z) => {
      const q = new T.Vector3(x, 0, z)
      return Math.min(...wingEdges.map((edge) => edge.closestPointToPoint(q, true, hit).distanceTo(q)))
    }
    check('folded paper projection', sampled > 1400 && air > 1900 && !planeError, {
      sampled,
      air,
      planeError,
      largest,
    })
    // At these wing tips, changing the support footprint with foot height
    // used to leave an idle courier bouncing between two different floors.
    const perch = { samples: 0, steps: 0, bounces: 0, errors: [] }
    for (let a = 0; a <= 126; a++)
      for (let b = 0; b <= 108; b++) {
        const x = -62.96 + a * 0.04,
          z = 33.85 + b * 0.04
        g.paperY = 0.71
        const y = g.paperHeight(x, z)
        if (Number.isFinite(g.paperHeight(x, z, 0))) continue
        const distance = wingDistance(x, z)
        if (Number.isFinite(y) !== distance <= wingRadius + 1e-8) {
          perch.bounces++
          if (perch.errors.length < 6) perch.errors.push(['support radius', x, z, distance, y])
          continue
        }
        if (!Number.isFinite(y)) continue
        const p = make(x, z, y)
        perch.samples++
        for (let n = 0; n < 270; n++) {
          p.update(1 / 90)
          perch.steps++
          if (!supported(p) || Math.hypot(x - p.p.x, z - p.p.z) > 0.001 || Math.abs(p.p.y - y) > 0.002) {
            perch.bounces++
            if (perch.errors.length < 6) perch.errors.push([x, z, y, n, ...p.here])
            break
          }
        }
      }
    check('stationary wing rim', perch.samples > 120 && !perch.bounces, perch)
    for (const [x, z] of [
      [-62.15, 34.62],
      [-62.22, 35.26],
      [-60.94, 37.38],
    ]) {
      g.paperY = 0.71
      const p = make(x, z)
      let drift = 0
      for (let n = 0; n < 270; n++) {
        p.update(1 / 90)
        p.draw(n / 90, 1 / 90)
        drift = Math.max(drift, Math.abs(p.p.y - g.paperHeight(x, z)))
      }
      const gap = wingDistance(x, z)
      check('floating wing rim', supported(p) && gap > 0 && gap <= wingRadius && drift < 0.005, {
        x,
        z,
        gap,
        drift,
      })
    }
    for (const z of [34.49, 35.19, 36, 36.81, 37.51])
      for (const dt of [1 / 90, 1 / 120, 1 / 144])
        for (const sprint of [true, false]) {
          const p = make(-64, z)
          p.yaw = Math.PI / 2
          p.keys.add('KeyW')
          if (sprint) p.keys.add('ShiftLeft')
          let lost = false
          for (let n = 0; n < Math.ceil(2 / dt); n++) {
            g.paperY = 0.71 + 0.09 * Math.sin(dt * n * 2.73)
            p.update(dt)
            if (p.lost) lost = true
          }
          const gap = wingDistance(p.p.x, p.p.z)
          const epsilon = (sprint ? 6.1 : 3.69) * dt * (1 - Math.exp(-19 * dt)) + 0.0002
          check(
            'stop at folded edge',
            !lost &&
              supported(p) &&
              gap >= bodyRadius - 0.0002 &&
              gap <= bodyRadius + epsilon &&
              near(p.p.z, z, 0.001) &&
              p.p.y < 0.21 &&
              Math.abs(p.vx) < 0.01,
            { end: fmt(p), z, sprint, dt, gap, epsilon },
          )
        }
    for (const z of [35.5, 36, 36.5])
      for (const dt of [1 / 90, 1 / 120, 1 / 144]) {
        g.paperY = 0.71
        const p = make(-62.96, z)
        p.yaw = Math.PI / 2
        p.jump()
        p.keys.add('KeyW')
        let drift = 0,
          biggestRise = 0,
          air = 0,
          peak = 0
        for (let j = 0; j < Math.floor(4 / dt); j++) {
          g.paperY = 0.71 + 0.09 * Math.sin(2.73 * j * dt)
          if (p.p.x > -61.15) p.keys.clear()
          const last = p.p.y
          p.update(dt)
          biggestRise = Math.max(biggestRise, p.p.y - last)
          peak = Math.max(peak, p.p.y)
          if (!p.grounded) air += dt
          if (j * dt > 1.45) drift = Math.max(drift, Math.abs(g.paperHeight(p.p.x, p.p.z, 0) - p.p.y))
        }
        check(
          'continuous takeoff over folded edge',
          biggestRise <= dt * 6.47 && air > 0.68 && air < 1 && peak > 1.5 && peak < 1.64,
          { z, dt, biggestRise, air, peak },
        )
        check(
          'land and stay on wing',
          p.p.x > -61.5 && p.p.x < -60.21 && p.grounded && !p.lost && drift < 0.01,
          { end: fmt(p), drift },
        )
      }
    // Sweep the instant at which a player releases forward in midair.
    // Both sides matter: being able to hop onto a prop does not prove the
    // camera-side ledge releases the bag on descent. Walk away after resting.
    const hops = { attempts: 0, escaped: 0, errors: [] }
    for (const [label, i, x, y, z, yaw] of [
      ['switch front', 10, 79, 9, -43.8, 0],
      ['switch rear', 10, 79, 9, -50.185, Math.PI],
      ['west near rail', 6, -64, 0, 35.24, 0],
      ['west far rail', 6, -64, 0, 36.76, Math.PI],
      ['east near rail', 6, -45, 0, 35.24, 0],
      ['east far rail', 6, -45, 0, 36.76, Math.PI],
      ['sugar front', 4, 1, 0.31, 50.8, 0],
      ['sugar rear', 4, 0.7, 0.31, 44.9, Math.PI],
      ['bookmark front', 7, 69, 6.13, 50.5, 0],
      ['bookmark rear', 7, 69, 6.13, 44.3, Math.PI],
      ['board paper', 1, -64, 0, 36, Math.PI / 2],
      ['leave paper', 1, -60.9, 0.8, 36, -Math.PI / 2],
    ]) {
      stage(i)
      g.paperY = 0.71
      const p = make(x, z, y)
      for (const hz of [90, 120, 144])
        for (let release = 25; release <= 95; release += 3) {
          hops.attempts++
          p.teleport([x, y, z], yaw, false)
          const start = fmt(p)
          p.keys.add('KeyW')
          p.jump()
          let peak = p.p.y,
            lost = false,
            jitter = 0,
            anchor
          for (let n = 0; n < hz * 2.8; n++) {
            if (n === Math.round((release * hz) / 90)) p.keys.clear()
            if (n === Math.round((16 * hz) / 90)) p.jumping = false
            p.update(1 / hz)
            peak = Math.max(peak, p.p.y)
            lost ||= !!p.lost
            if (n >= hz * 2.55) {
              anchor ??= p.p.clone()
              jitter = Math.max(jitter, p.p.distanceTo(anchor), Math.abs(p.vy))
            }
          }
          const landed = fmt(p)
          const stable =
            supported(p) &&
            !lost &&
            jitter < 0.002 &&
            peak > start[1] + 1.25 &&
            Math.hypot(start[0] - x, start[2] - z) < 0.001
          // Leave the rail or the narrow gap behind the switch sideways.
          if (i === 1) p.yaw = p.p.x < -62.5 ? -Math.PI / 2 : Math.PI / 2
          if (i === 6) p.yaw = Math.PI / 2
          if (i === 10) p.yaw = p.p.z > -47.61 ? Math.PI : Math.PI / 2
          if (i === 7) p.yaw = p.p.z > 47.39 ? Math.PI : 0
          if (i === 4) p.yaw = p.p.z > 46.88 ? Math.PI : 0
          p.keys.add('KeyW')
          for (let n = 0; n < 0.28 * hz; n++) p.update(1 / hz)
          const escaped = !p.lost && Math.hypot(p.p.x - landed[0], p.p.z - landed[2]) > 0.45
          if (stable && escaped) hops.escaped++
          else if (hops.errors.length < 12)
            hops.errors.push({ label, hz, release, start, peak, jitter, landed, stable, end: fmt(p) })
        }
    }
    check('jump, release, settle and leave both sides', hops.attempts === hops.escaped, hops)
    stage(2)
    check('plane removed', g.at(-60.32, 36) < -0.2 && g.at(-62.25, 36) < 0.17, {})
    // Recorded positions from the smaller outfit, including points that
    // used to balance on a .34 m wing footprint and a low underpass. Prop
    // positions are 1.0.1 walk endpoints (285 updates at 90 Hz, W only).
    for (const [label, i, x, y, z, maxDrift] of [
      ['low spoon', 21, 15, 0, 49, 2.1],
      ['low spoon flank', 21, 12.82, 0, 49, 3.6],
      ['under spoon', 21, 23, 0, 49, 0.001],
      ['on spoon', 21, 23, 4.2, 49, 0.001],
      ['under stairs', 21, 79, 0, 36, 0.001],
      ['on stairs', 21, 79, 9.9, 36, 0.001],
      ['west rail', 1, -64, 0, 33.1736, 0.6],
      ['east rail', 2, -45, 0, 38.8264, 0.6],
      ['left wing', 1, -62.4, 0.8183, 34.62, 0.4],
      ['wing fold', 1, -62.4, 0.7964, 35.26, 0.4],
      ['wing tip', 1, -61.12, 0.8545, 34.3, 0.4],
      ['post window', 0, -100, 0, 24.4274, 0.6],
      ['tree', 21, -121.6, 0, 59.3645, 0.6],
      ['crystal', 21, 53, 0, -82.6445, 0.6],
      ['pencil', 21, 110.9053, 0, 0, 0.6],
      ['book pavilion', 21, 117.0724, 0, 79, 0.6],
      ['greenhouse', 21, 30.5285, 0, 8, 0.6],
      ['flag', 10, 93, 9, -48.5945, 0.6],
      ['bookmark', 7, 69, 6.13, 47.9307, 0.6],
      ['sugar', 3, 1.1473, 0.31, 46.88, 0.6],
      ['bud', 6, -34, 0, 55.6656, 0.6],
      ['lamp', 21, -70, 0, -19.0715, 0.6],
      ['sign', 6, 4.45, 0, 54.1244, 0.6],
      ['window', 20, 23.3582, 6.4, -98, 0.6],
    ]) {
      stage(i)
      g.paperY = 0.71
      const p = make(x, z, y)
      const restored = p.here
      const drift = Math.hypot(x - p.p.x, z - p.p.z)
      let valid = supported(p) && Math.abs(p.p.y - y) < 0.1 && drift <= maxDrift
      for (let n = 0; n < 120; n++) {
        p.update(1 / 120)
        valid &&= supported(p) && Math.hypot(...p.here.map((v, k) => v - restored[k])) < 0.002
      }
      p.teleport(restored, 0.48, false)
      check(
        'restore ' + label,
        valid &&
          supported(p) &&
          Math.hypot(...p.here.map((v, k) => v - restored[k])) < 0.002 &&
          p.yaw === 0.48 &&
          s.i === i &&
          p.water === (i === 3),
        { saved: [x, y, z], restored: restored.map(round), reopened: fmt(p), drift },
      )
    }
    stage(3)
    const rescue = make(-55, 50, 0)
    check(
      'restore flooded position at the current checkpoint',
      supported(rescue) &&
        rescue.water &&
        s.i === 3 &&
        Math.hypot(rescue.p.x - safePoints[3][0], rescue.p.z - safePoints[3][2]) < 0.001,
      { end: fmt(rescue) },
    )
    // Reproduce old traps at the moment of stepping down, not merely by
    // teleporting to the final (blocked) coordinate. With dew there is no
    // jump escape. A single unobstructed direction must still let us leave.
    for (const [label, i, start, yaw, run, hz, releaseAt] of [
      ['dew by west lamp', 3, [-18, 0.1122, 44.915], 5.3527, true, 90],
      ['dew by south lamp', 3, [-10, 0.1122, 51.085], 2.7253, false, 90],
      ['dew on low stone', 3, [-47.37, 1.2, -64.34], 2.292, true, 90],
      ['dew on low stone, fractional tick', 3, [-47.37, 1.2, -64.34], 2.292, true, 9 / 0.097],
      ['dew by book spine', 3, [94.7729, 0.6958, 75.206], 0.8156, false, 90],
      ['dew by book spine, rim', 3, [94.7729, 0.6958, 75.206], 0.8156, false, 120],
      ['greenhouse sign', 21, [37.915, 0, 9], 0.4429, true, 90],
      ['greenhouse reverse', 21, [34.37, 0, 1.32], 2.17927, true, 90],
      ['greenhouse reverse release', 21, [40.2456, 0.494, 4.4445], 3.39752, false, 120, 71],
      ['post parcels', 21, [-97.05, 0, 27.74], 1.0353, false, 90],
      ['post hedge', 21, [-101.5, 0, 25.48], 3.7934, true, 90],
      ['book spine', 21, [98.2, 0, 77.63], 5.5746, true, 144],
    ]) {
      stage(i, i === 21 ? 7 : 0)
      if (i === 21) s.other = [-1, -2, -3, -4]
      const p = make(start[0], start[2], start[1])
      const spawn = fmt(p)
      p.yaw = yaw
      p.keys.add('KeyW')
      if (run) p.keys.add('ShiftLeft')
      let blocked,
        airborne = false
      for (let n = 0; n < 1.65 * hz; n++) {
        if (i === 21 && n === 15) p.jump()
        if (n === 21) p.jumping = false
        if (n === releaseAt) p.keys.clear()
        p.update(1 / hz)
        if (!p.grounded) airborne = true
        else if (!supported(p) && !blocked) blocked = { n, at: fmt(p) }
      }
      const landed = fmt(p)
      p.resetKeys()
      for (let n = 0; n < hz; n++) p.update(1 / hz)
      const stable = supported(p) && p.water === (i === 3)
      const before = fmt(p)
      let escaped = false
      for (const key of ['KeyS', 'KeyA', 'KeyD', 'KeyW']) {
        p.resetKeys()
        p.keys.add(key)
        for (let n = 0; n < hz * 0.5; n++) p.update(1 / hz)
        if (!p.lost && Math.hypot(p.p.x - before[0], p.p.z - before[2]) > 0.5) {
          escaped = true
          break
        }
      }
      check(
        'exit ' + label,
        !blocked &&
          stable &&
          escaped &&
          (i === 3 || airborne) &&
          Math.hypot(spawn[0] - start[0], spawn[2] - start[2]) < 0.002,
        { start, spawn, yaw, run, hz, releaseAt, blocked, landed, stable, escaped, end: fmt(p) },
      )
    }
    // The lip correction may slide the rounded bag off an angled prop, but
    // holding forward must not convey the player sideways along the whole
    // tent. Measure actual motion transverse to the fixed heading while in air.
    for (const [label, start, yaw, hz, sprint] of [
      ['tent roof', [-39.8, 0.24, -78.37], 1.77599, 144, false],
      ['shore', [36.64, 0, -36.9], 3.39646, 120, true],
    ]) {
      stage(21, 7)
      s.other = [-1, -2, -3, -4]
      const p = make(start[0], start[2], start[1])
      p.yaw = yaw
      p.keys.add('KeyW')
      if (sprint) p.keys.add('ShiftLeft')
      for (let n = 0; n < 15; n++) p.update(1 / hz)
      const launch = p.p.clone()
      p.jump()
      let transverse = 0,
        frames = 0
      for (; frames < hz * 3; frames++) {
        if (frames === 6) p.jumping = false
        p.update(1 / hz)
        const side = (p.p.x - launch.x) * Math.cos(yaw) + (p.p.z - launch.z) * Math.sin(yaw)
        transverse = Math.max(transverse, Math.abs(side))
        if (p.grounded) break
      }
      check('lateral slide ' + label, frames > 0 && supported(p) && transverse <= 2 * bodyRadius, {
        start,
        yaw,
        hz,
        sprint,
        frames,
        transverse: round(transverse),
        end: fmt(p),
      })
    }
    // A support must still be a support after the next physics tick reads
    // its returned height. Check the centre, sides and corners of each prop.
    const stable = { samples: 0, bad: [] }
    g.paperY = 0.71
    for (const chapter of [1, 6, 21]) {
      stage(chapter, chapter === 21 ? 7 : 0)
      if (chapter >= 6) s.other = [-1, -2, -3, -4]
      for (const b of m.boxes) {
        if (b.low > 22 || Math.abs(b.x) > 134.4 || Math.abs(b.z) > 99.28) continue
        for (const [a, c] of [
          [0, 0],
          [b.w + 0.163, 0],
          [-b.w - 0.2, 0],
          [0, b.d + 0.31],
          [0, -b.d - 0.192],
          [-b.w - 0.322, b.d + 0.152],
          [b.w + 0.254, -b.d - 0.245],
        ]) {
          const x = b.x + a,
            z = b.z + c,
            base = g.get(x, z),
            y = g.at(x, z, 0.18, false, base)
          if (y < -0.19 || y - base > 1.69) continue
          stable.samples++
          const next = g.at(x, z, 0.18, false, y)
          if (!(Math.abs(next - y) < 0.0001)) stable.bad.push([chapter, b.source, x, z, y, next])
        }
      }
    }
    check('stable support', stable.samples > 150000 && !stable.bad.length, stable)
    // Retain both original grids and add an independent high-rate pass.
    // Some old ground points now intersect the backpack or the outer rail.
    // They must recover safely. They do not count as direct walkable starts.
    // Detect a one-frame climb through an angled underside, including where
    // lamp heads overhang raised paving, a tent or low branches.
    stage(21, 7)
    s.other = [-1, -2, -3, -4]
    let seed = 12345801
    const rnd = () => {
      seed = (Math.imul(1664525, seed) + 1013904223) >>> 0
      return seed / 4294967296
    }
    const sweep = {
      runs: 0,
      steps: 0,
      rescues: 0,
      invalid: 0,
      rise: 0,
      inside: 0,
      water: 0,
      position: 0,
      direct: 0,
      relocated: 0,
      blocked: 0,
      errors: [],
    }
    const walker = new Traveller(
      w,
      sound,
      () => {},
      () => {},
    )
    let id = 0
    for (const [x0, z0, dt, randomSeed] of [
      [-134, -99, 1 / 90, 12345801],
      [-133.37, -98.34, 0.097 / 9, 29915246],
      [-133.03, -98.78, 1 / 144, 24682027],
    ]) {
      seed = randomSeed
      id = 0
      for (let x = x0; x <= 134; x += 2)
        for (let z = z0; z <= 99; z += 2) {
          const angle = rnd() * Math.PI * 2,
            run = (id & 1) === 0,
            jump = (id & 2) === 2
          id++
          const base = g.get(x, z),
            h = g.at(x, z, 0.18, false, base)
          if (h < -0.19 || Math.abs(h - base) > 0.49) continue
          const p = walker
          const clear =
            Math.abs(x) <= 133.794 &&
            Math.abs(z) <= 98.794 &&
            Math.abs(g.at(x, z, soleRadius, false, h) - h) < 0.001 &&
            !m.climbing
          p.teleport([x, h, z], angle, false)
          const drift = Math.hypot(x - p.p.x, z - p.p.z)
          const checkpoint = Math.hypot(p.p.x - safePoints[s.i][0], p.p.z - safePoints[s.i][2]) < 0.001
          if (
            !supported(p) ||
            (clear ? drift > 0.001 || Math.abs(p.p.y - h) > 0.005 : drift > 3.6 && !checkpoint)
          ) {
            sweep.invalid++
            if (sweep.errors.length < 24)
              sweep.errors.push(['restore', round(x), round(h), round(z), clear, fmt(p)])
            continue
          }
          if (clear) sweep.direct++
          else sweep.relocated++
          sweep.runs++
          p.yaw = angle
          p.keys.add('KeyW')
          if (run) p.keys.add('ShiftLeft')
          for (let j = 0; j < 1.33 / dt; j++) {
            if (jump && j === 15) p.jump()
            if (jump && j === 21) p.jumping = false
            const py = p.p.y
            p.update(dt)
            sweep.steps++
            if (p.lost) {
              sweep.rescues++
              if (!p.grounded || g.at(p.p.x, p.p.z, soleRadius, false, p.p.y) < -0.2 || m.climbing)
                sweep.water++
              break
            }
            let error = ''
            if (p.p.y - py > 0.499) error = 'rise'
            else if (p.p.y < -0.266) error = 'water'
            else if (p.grounded && Math.abs(g.at(p.p.x, p.p.z, soleRadius, false, p.p.y) - p.p.y) > 0.002)
              error = 'inside'
            else if (p.grounded && m.climbing) error = 'blocked'
            else if (!Number.isFinite(p.p.y + p.p.x + p.p.z)) error = 'position'
            if (error) {
              sweep[error]++
              if (sweep.errors.length < 24)
                sweep.errors.push([
                  error,
                  round(x),
                  round(z),
                  round(angle),
                  j,
                  fmt(p),
                  round(py),
                  run,
                  jump,
                  dt,
                ])
              break
            }
          }
          p.resetKeys()
        }
    }
    check(
      'world sweep',
      sweep.direct > 19500 &&
        sweep.direct + sweep.relocated === sweep.runs &&
        sweep.invalid + sweep.rise + sweep.inside + sweep.water + sweep.position + sweep.blocked === 0,
      { stats: sweep },
    )
    return {
      sweep,
      solids,
      counts,
      oriented,
      rayTests,
      details,
      mismatchCount: mismatch.length,
      mismatch: mismatch.slice(0, 40),
      total: cases.length,
      bad,
      cases,
    }
  })
  await fs.writeFile(path.join(target, 'contacts.json'), JSON.stringify({ ...report, errors }, null, 2))
  const { rayTests, oriented, mismatchCount, total, bad, solids } = report
  console.log('Contact map', { solids, oriented, rayTests, mismatchCount, total, bad: bad.length })
  console.log('Walk/run/jump sweep', report.sweep.runs, report.sweep.steps)
  if (bad.length) console.log('Failed', JSON.stringify(bad.slice(0, 3)))
  assert.deepEqual(errors, [])
  assert(rayTests > 5000 && oriented > 500)
  assert.equal(mismatchCount, 0)
  assert.equal(bad.length, 0)
} finally {
  await b.close()
}
