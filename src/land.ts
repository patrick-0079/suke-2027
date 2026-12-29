import * as T from 'three'
import { ContactMap, PaperDeck, bodyHeight, bodyRadius, soleRadius, wingRadius, stepHeight } from './contact'
import { dist, clamp, seed, PI, TAU, mix, smooth, secrets, bookStacks, side, type Save } from './lore'
import { Vox, tint, flower, lantern, signText, glow } from './vox'
import { buildRiver, RIVER_LEVEL } from './river'
import { bookSteps, rise } from './stairs'
export const roads: number[][][] = [
  [
    [-120, 61],
    [-109, 39],
    [-100, 36],
    [-86, 33],
    [-73, 36],
    [-61, 36],
  ],
  [
    [-100, 18],
    [-100, 36],
    [-96, 58],
    [-78, 84],
  ],
  [
    [-100, 36],
    [-107, 36],
    [-113, 30],
    [-115, 21],
    [-119, 10],
    [-128, 3],
    [-128, -10],
    [-116, -18],
    [-99, -36],
    [-101, -62],
    [-84, -82],
  ],
  [
    [-99, -36],
    [-78, -28],
    [-68, -18],
    [-75, 3],
    [-82, 23],
    [-86, 33],
  ],
  [
    [-49, 36],
    [-38, 36],
    [-22, 43],
    [-12, 48],
    [3, 49],
    [32, 49],
  ],
  [
    [-34, 37],
    [-34, 54],
    [-20, 82],
    [15, 78],
    [44, 68],
    [80, 78],
    [114, 79],
  ],
  [
    [-41, 36],
    [-41, 13],
    [-34, -12],
    [-23, -33],
    [-32, -65],
    [-24, -84],
    [0, -86],
  ],
  [
    [-23, -33],
    [-14, -38],
  ],
  [
    [10, 48],
    [17, 33],
    [15, -4],
    [36, 8],
    [48, 32],
    [50, 49],
  ],
  [
    [36, 8],
    [37, -16],
    [26, -38],
    [44, -58],
    [54, -78],
    [91, -84],
    [118, -65],
    [117, 0],
    [114, 79],
  ],
  [
    [54, -78],
    [27, -80],
    [0, -86],
  ],
  [
    [117, 0],
    [102, -13],
    [90, -23],
    [79, -30],
  ],
  [
    [34, 8],
    [53, -6],
    [76, -9],
    [90, -23],
  ],
  [
    [114, 79],
    [90, 54],
    [74, 49],
  ],
  [
    [79, -43],
    [57, -37],
    [27, -38],
  ],
]
export function segment(x: number, z: number, a: number[], b: number[]) {
  const l = b[0] - a[0],
    h = b[1] - a[1],
    m = clamp(((x - a[0]) * l + (z - a[1]) * h) / (l * l + h * h), 0, 1)
  return Math.sqrt((x - a[0] - l * m) ** 2 + (z - a[1] - h * m) ** 2)
}
export function trail(x: number, z: number, streets = roads) {
  let d = 200
  for (let p of streets) for (let i = 1; i < p.length; i++) d = Math.min(d, segment(x, z, p[i - 1], p[i]))
  return d
}
const near = (x: number, z: number, u: number, v: number, w: number, d: number) =>
  Math.abs(x - u) <= w && Math.abs(z - v) <= d
const cut = (x: number) => x >= -61 && x < -49
const sea = (x: number, z: number) => near(x, z, 6, -38, 18, 11)
const cellar = (x: number, z: number) => near(x, z, 57.5, 47, 4.5, 15)
function mainGround(x: number, z: number) {
  return (
    near(x, z, -96, 23, 28, 25) ||
    near(x, z, -12, 37, 35, 24) ||
    near(x, z, -41, 30, 9, 18) ||
    near(x, z, 61, 38, 41, 26) ||
    near(x, z, 78, -49, 26, 32) ||
    near(x, z, 7, -37, 29, 19) ||
    near(x, z, 2, -85, 33, 15) ||
    near(x, z, 79, -2, 10, 19)
  )
}
type Box = { x: number; z: number; w: number; d: number; y: number; base: number; noCam: boolean }
export class Ground {
  heights = new Float32Array(270 * 200)
  // The broad camera hulls keep a stable view when crossing thin details.
  // Actors instead query the oriented solids from the actual meshes.
  blocks = new Map<number, Box[]>()
  contacts = new ContactMap()
  private readonly paving = new ContactMap()
  private veins = new ContactMap()
  leafSurface(batch: Vox) {
    this.veins = new ContactMap()
    this.veins.include(batch, 'vein')
    this.veins.seal()
  }
  shoe(x: number, z: number, y: number, r: number) {
    const base = this.contacts.sole(x, z, r, y, this.save)
    const trim = y < 1.55 ? this.paving.sole(x, z, r, y, this.save) : y
    const vein = (x > -62 && x < -48) || (x > 52 && x < 63) ? this.veins.sole(x, z, r, y, this.save) : y
    return Math.max(base, trim, vein) - y
  }
  bindings = new Vox()
  pond = new Vox()
  paper = new PaperDeck()
  paperY = 0.71
  sunLights: T.Sprite[] = []
  nearChunks: T.Object3D[] = []
  props = new Vox()
  rails = new Vox()
  detail = new Vox()
  floor = new Vox()
  paths = new Vox()
  platforms = new Vox()
  spinner: { g: T.Group; rate: number }[] = []
  private rng = seed(646)
  private riverClock = { value: 0 }
  constructor(
    public root: T.Group,
    public save: Save,
  ) {
    this.terrain()
  }
  patch(x: number, z: number, w: number, d: number, y: number, base = -30, noCam = false) {
    const b = { x, z, w: w * 0.5, d: d * 0.5, y, base, noCam }
    for (let i = Math.floor((x - b.w - 1) / 5); i <= Math.floor((x + b.w + 1) / 5); i++)
      for (let j = Math.floor((z - b.d - 1) / 5); j <= Math.floor((z + b.d + 1) / 5); j++) {
        const key = i + j * 1000
        if (!this.blocks.has(key)) this.blocks.set(key, [])
        this.blocks.get(key)!.push(b)
      }
  }
  solid(x: number, z: number, w: number, d: number, top: number, c: number, base = -1, batch = this.props) {
    batch.b(x, (base + top) / 2, z, w, top - base, d, c)
    this.patch(x, z, w, d, top, base)
  }
  get(x: number, z: number) {
    return this.heights[clamp(Math.floor(x) + 135, 0, 269) + clamp(Math.floor(z) + 100, 0, 199) * 270]
  }
  paperHeight(x: number, z: number, r = wingRadius) {
    if (this.save.i > 1 || x < -63.4 || x > -57.4 || Math.abs(z - 36) > 3) return -Infinity
    return this.paperY + this.paper.height(x, z, r)
  }
  wingLip(x: number, z: number, feet: number, ground: number) {
    const edge = this.paperHeight(x, z, bodyRadius)
    if (edge <= ground + 0.45 || edge > feet + 0.66 || edge < feet - 0.27) return
    const { dx, dz } = this.paper,
      gap = Math.hypot(dx, dz)
    if (gap > 0.0001) return { edge, gap, nx: dx / gap, nz: dz / gap }
  }
  at(x: number, z: number, r = 0.18, cam = false, feet?: number) {
    let y = this.get(x, z),
      s = this.save
    if (dist(x, z, 0, -86) <= 4.1) y = 6.4
    if (s.stamps & 1 && near(x, z, -34, 55, 1.53, 1.44)) y = 0.477
    if (near(x, z, 64, 39, 1.72, 1.63)) y = s.stamps & 2 ? 6.33 : 6.21
    if (dist(x, z, 51, 49) <= 1.82) y = 6.39
    if (dist(x, z, 1, 48) <= 4) y = 0.31
    if (cam && s.i < 6 && x > 1.48 - r && x < 3.44 + r && z > 46.33 - r && z < 48.97 + r)
      y = s.i < 4 ? 2.31 : 1.31
    if (cam && s.i < 8 && Math.abs(x - 69) < 0.5 + r && Math.abs(z - 47.39) < 0.24 + r) y = 8.52
    if (dist(x, z, -41, 23) <= 3.6) y = 0.26
    // The cup flares out above the courier. Keep the saucer walkable right
    // up to the lower bowl while reserving the wider rim for the camera.
    const cup = dist(x, z, -12, 27)
    if (cup <= 16.74) y = cup < (cam ? 13.72 : 10.44) + r ? 15.75 : 0.284
    if (cam && Math.abs(x - 79) < 1.445 + r && Math.abs(z + 47.61) < 0.98 + r)
      y = this.save.i < 11 ? 10.162 : 10.042
    if (x > 36.12 && x < 52.56 && Math.abs(z - 49) < 3.83)
      y = Math.max(y, 6.175 + 0.18 * Math.sin(((x - 36.12) / 16.44) * PI))
    if (cut(x)) y = RIVER_LEVEL
    if (sea(x, z)) {
      y = RIVER_LEVEL
      if (z > -40.7 && z < -35.3) {
        if (s.i >= 12 && x >= 16 - r) y = 0.45
        if (s.i >= 13 && x >= 8 - r) y = 0.45
        if (s.i >= 14) y = 0.45
      }
    }
    if (cellar(x, z)) y = 0
    const span = this.overpass(x, z, r)
    if (feet === undefined || feet + bodyHeight > span - 0.51 + 0.0001) y = Math.max(y, span)
    if ((feet === undefined || feet + bodyHeight > 5.7501) && x >= 53 - r && x <= 62 + r) {
      for (const path of [s.route, s.other]) {
        for (let i = 0; i < path.length; i++) {
          const a = 53 + 2.25 * i,
            t = clamp((x - a) / 2.25, 0, 1)
          if (
            x > a - r &&
            x < a + 2.25 + r &&
            Math.abs(z - (49 + mix(path[i - 1] || 0, path[i], t) * 2.5)) <= 1.62 + r
          )
            y = Math.max(y, 6)
        }
      }
    }
    if (cut(x) && s.i >= 18) {
      if (s.stamps & 1 && Math.abs(x + 55.6) < 1.29 && Math.abs(z - 37.5) < 1.8) y = 0.12
      const t = clamp((-49 - x) / 1.5, 0, 7.999),
        k = t | 0,
        dy = k >= 4 ? 0 : mix(s.draftPath[k - 1] || 0, s.draftPath[k] || 0, t - k)
      if (Math.abs(z - (36 + dy * 1.6)) < 1.45 + r) y = 0.12
    }
    if (s.i < 2 && x > -63 && x < -57 && z > 33 && z < 39) {
      // A folded wing can't change width when a boot leaves the dock. Use
      // the same footprint when approaching, landing and riding its idle tilt.
      y = Math.max(y, this.paperHeight(x, z, r < 0.1 ? r : Math.max(0, r - soleRadius + wingRadius)))
    }
    if (!cam) {
      const floor = this.contacts.height(x, z, y, r, s, feet)
      if (feet !== undefined && r >= 0.1 && !this.contacts.climbing) {
        const height = Math.max(floor, feet)
        const width = bodyRadius + r - soleRadius
        const edge = this.overpass(x - (x < 32.25 ? width : 0), z, width)
        if (edge > height + 0.498 && height + bodyHeight > edge - 0.51 + 0.0001) this.contacts.climbing = true
        if (this.save.i < 2 && this.paperHeight(x, z, width) > height + 0.498) this.contacts.climbing = true
      }
      return floor
    }
    let a = this.blocks.get(Math.floor(x / 5) + Math.floor(z / 5) * 1000)
    if (a)
      for (const b of a)
        if ((!cam || !b.noCam) && b.y > y && Math.abs(x - b.x) < b.w + r && Math.abs(z - b.z) < b.d + r)
          y = b.y
    return y
  }
  // Integrate only connected, walkable ground. A sight line may run under
  // a bridge, alongside a wall, or off a ledge. Never average across it.
  viewGrade(x: number, z: number, feet: number, dx: number, dz: number) {
    const climbing = this.contacts.climbing
    let previous = feet,
      sum = feet
    for (let j = 1; j <= 8; j++) {
      const level = this.at(x + (dx * j) / 8, z + (dz * j) / 8, soleRadius, false, previous)
      if (level < -0.2 || this.contacts.climbing || Math.abs(level - previous) > stepHeight) {
        sum += (9 - j) * previous
        break
      }
      sum += level
      previous = level
    }
    this.contacts.climbing = climbing
    return sum / 9
  }
  private surface(x: number, z: number) {
    if (Math.abs(x) >= 135 || Math.abs(z) >= 100) return -0.045
    if (cut(x) || sea(x, z)) return RIVER_LEVEL
    if (cellar(x, z)) return 0
    return this.get(x, z)
  }
  // Interpolate the centres of the 2m ground tiles for a low, upward
  // looking camera. The final visibility test still uses the solid edges.
  lensGround(x: number, z: number, floor: number) {
    const u = 2 * Math.floor(x / 2)
    const v = 2 * Math.floor((z - 1) / 2) + 1
    const row = (b: number) => mix(this.surface(u, b), this.surface(u + 2, b), (x - u) / 2)
    const ground = mix(row(v), row(v + 2), (z - v) / 2)
    // Reserve one continuous lane for a low lens over the little roadside
    // lanterns. Resolving their caps one at a time pumps the zoom and pitch.
    const roadside = smooth((7.5 - trail(x, z)) / 3)
    return mix(ground, Math.max(ground, Math.min(floor, ground + 0.5) + 0.64), roadside)
  }
  // Camera volume checks use heights at both ends of a line of sight.
  // An overhead stair is a ceiling, not a wall extending to the ground.
  obscures(x: number, z: number, r: number, low: number, top: number, bottom = low, view = true) {
    if (this.contacts.intersects(x, z, r, low, top, this.save, view, bottom)) return true
    const deck = this.overpass(x, z, r)
    if (deck > -Infinity && bottom < deck + 0.08 && top > deck - 0.51) return true
    if (x > 52.7 && x < 62.3 && top > 5.8 && bottom < 6.14 && this.at(x, z, r) >= 6) return true
    if (bottom > 1.51) return false
    return (
      bottom < this.surface(x - r, z - r) ||
      bottom < this.surface(x + r, z - r) ||
      bottom < this.surface(x + r, z + r) ||
      bottom < this.surface(x - r, z + r)
    )
  }
  hasUnderpass(x: number, z: number) {
    return this.overpass(x, z, 0.18) > bodyHeight + 0.51 || (x >= 52.82 && x <= 62.18 && z >= 37 && z <= 61)
  }
  private overpass(x: number, z: number, r: number) {
    if (x > 2 && x < 32.25 && Math.abs(z - 49) < 2.16 + r) {
      // The spoon is rotated around the socket, then stretched along its
      // own X axis. Its top at fixed world X is offset by thickness / cos.
      const rim = Math.abs(Math.abs(z - 49) - 1.99) < 0.08 + Math.min(0.12, r)
      const top = rim ? 0.103 : 0.0345
      return this.save.i >= 6 ? (x - 2) * 0.2 + top * Math.hypot(1, 0.2) : top
    }
    if (this.save.i >= 8 && z < bookSteps.edge && z >= 18 && Math.abs(x - 79) <= 4.23 + r) {
      const dx = Math.abs(x - 79)
      const runner = Math.abs(dx - 1.12) < 0.055 ? 0.056 : dx < 1.31 ? 0.0435 : 0
      return bookSteps.base + Math.ceil((bookSteps.edge - z) / bookSteps.run) * rise + runner
    }
    return -Infinity
  }
  // The step edge runs east-west. A boot can span two treads even
  // when its pivot is still over the lower one. Keep the support query
  // separate from the player's centre and the walkable space underneath.
  riser(x: number, z: number, y: number, reach: number) {
    if (y < 5.95 || z > 44 + reach || z < 18 || Math.abs(x - 79) > 4.33) return 0
    const step = this.overpass(x, Math.max(18, z - reach), 0.075) - y
    return step > 0 && step < 0.39 ? step : 0
  }
  ceiling(x: number, z: number, feet: number) {
    let limit = this.contacts.ceiling(x, z, feet, this.save)
    const span = this.overpass(x - (x < 32.25 ? bodyRadius : 0), z, bodyRadius)
    if (span >= feet + bodyHeight + 0.51 - 0.0001) limit = Math.min(limit, span - 0.51 - bodyHeight)
    if (x >= 52.82 && x <= 62.18 && feet + bodyHeight <= 5.7501 && this.at(x, z) >= 6)
      limit = Math.min(limit, 5.75 - bodyHeight)
    return limit
  }
  finish() {
    this.contacts.include(this.bindings, 'binding')
    this.contacts.include(this.rails, 'landmark')
    this.contacts.include(this.props, 'landmark')
    this.contacts.include(this.platforms, 'surface')
    this.contacts.include(this.floor, 'ground')
    this.pond.buildSurface(this.root, false)
    this.floor.buildSurface(this.root, false, 42)
    this.paving.include(this.paths, 'paving')
    this.paving.seal()
    this.paths.buildSurface(this.root, false, 45, 72)
    this.platforms.buildSurface(this.root)
    // Keep the low perimeter intact under the courier. It still casts a
    // shadow and blocks movement, even at the steepest camera angle.
    this.rails.buildSurface(this.root, true, 36)
    this.props.build(this.root, true, 36)
    this.detail.build(this.root, true, 26, 59)
    this.root.traverse((o) => {
      if (o.userData.range) this.nearChunks.push(o)
    })
  }
  animate(t: number, x: number, z: number, eco = false) {
    this.riverClock.value = t
    for (const { g, rate } of this.spinner) g.rotation.z = t * rate
    for (const m of this.nearChunks) {
      const b = (m as T.InstancedMesh).boundingSphere!
      m.visible =
        (b.center.x - x) ** 2 + (b.center.z - z) ** 2 <
        (m.userData.range * (eco ? 0.56 : 1) + b.radius * 0.72) ** 2
    }
    for (const a of this.sunLights) {
      const b = a.position
      a.visible = (b.x - x) ** 2 + (b.z - z) ** 2 < 29 ** 2
    }
  }
  lantern(x: number, y: number, z: number, s = 1, tall = false, extension = 0) {
    let v = this.props
    if (tall) {
      v.b(x, y + 1.26 * s + extension / 2, z, 0.23 * s, s * 2.62 + extension, 0.23 * s, 0x613643)
      this.patch(x, z, 0.36 * s, 0.36 * s, y + 3.6 * s + extension, y, true)
      v.b(x, y + 0.43 * s, z, 0.44 * s, 0.85 * s, 0.44 * s, 0xb86935)
      y += 2.39 * s + extension
      v.b(x, y, z, 0.64 * s, 0.21 * s, 0.65 * s, 0xde9a40)
    }
    const first = v.blocks.length
    lantern(v, x, y, z, s)
    if (!tall && s <= 0.72) v.roadside(first)
    this.sunLights.push(glow(this.root, x, y + 0.55 * s, z, 3 * s, 0xffb44d, 0.39))
  }
  sign(x: number, y: number, z: number, title: string, rot = 0) {
    const v = this.props,
      w = title.length * 0.54 + 0.75
    v.b(x, y + 0.95, z, 0.21, 1.9, 0.21, 0x713928)
    this.patch(x, z, 0.21, 0.21, y + 2.16, y, true)
    v.b(x, y + 1.66, z, w, 0.96, 0.21, 0x562939, rot)
    for (const s of [-1, 1]) v.b(x, y + 1.66 + s * 0.47, z, w + 0.11, 0.1, 0.33, 0xe4a554, rot)
    // Players reach each landmark from either side of the desk. The back of
    // the wooden board shares the lettering, except for directional arrows.
    const dx = 0.117 * Math.sin(rot),
      dz = 0.117 * Math.cos(rot)
    const face = signText(this.root, x + dx, y + 1.66, z + dz, w - 0.44, title, rot)
    if (title.endsWith('→')) {
      signText(this.root, x - dx, y + 1.66, z - dz, w - 0.44, '← ' + title.slice(0, -1).trim(), rot + PI)
    } else {
      const back = face.clone()
      back.position.set(x - dx, y + 1.66, z - dz)
      back.rotation.y += PI
      this.root.add(back)
    }
  }
  private terrain() {
    const v = this.floor,
      r = this.rng
    // Preserve the original seed stream on the rest of the map when moving
    // the west road. Only the replacement paving and lamps use a new stream.
    const west = roads[2],
      detour = west.slice(0, -2),
      westBend = [detour],
      original = [[-100, 33], [-115, 21], [-112, -9], ...west.slice(-3)],
      sampled = roads.map((p) => (p === west ? original : p)),
      extra = seed(852)
    // Centre and half-extents. These are also used to grade a whole two-metre
    // tile whenever any part of it lies under a landmark.
    const sites = [
      [0, -64, 7.5, 7],
      [-79, 91, 11.5, 4],
      [-33, -74, 5, 4.5],
      [-20, 76.5, 4, 2.5],
      [-101, -69, 4.3, 4.3],
      [118, -72, 4.3, 4.3],
      [118, 0, 7, 14],
      [54, -78, 7.3, 8.25],
      [36, 8, 5.6, 10.8],
      [15, -4, 7.2, 7.2],
      // Leave room for the raised spines outside the cover edges.
      [114, 79, 8.6, 4.7],
      ...bookStacks.map(([x, z, , w, d]) => [x, z, w / 2 + 0.6, d / 2]),
      [79, 10, 10.6, 8],
    ]
    const siteGap = (x: number, z: number) => {
      let gap = Infinity
      for (const [u, b, w, d] of sites)
        gap = Math.min(gap, Math.max(Math.abs(x - u) - w, Math.abs(z - b) - d))
      return gap
    }
    // These footprints are checked after sampling. Rejecting a candidate
    // earlier would move every subsequent clump, waylight and tree.
    const occupied = (x: number, z: number, pad: number) =>
      cut(x) ||
      sea(x, z) ||
      cellar(x, z) ||
      siteGap(x, z) < pad ||
      near(x, z, -101, -62, 3.6 + pad, 0.66 + pad) ||
      dist(x, z, -117, -4) < 8.1 + pad ||
      dist(x, z, -70, -25) < 5.1 + pad ||
      dist(x, z, -12, 27) < 17.25 + pad ||
      near(x, z, 79, -56, 20.2 + pad, 22.2 + pad) ||
      near(x, z, 0, -87, 26 + pad, 12.8 + pad) ||
      near(x, z, -100, 32.8, 7 + pad, 1.5 + pad) ||
      near(x, z, -65.5, 36, 2 + pad, 3.62 + pad) ||
      near(x, z, -9, 51.5, 9.5 + pad, 2.9 + pad) ||
      near(x, z, 36, -34.5, 5.7 + pad, 0.35 + pad) ||
      near(x, z, -121.6, 58.1, 1.1 + pad, 1.1 + pad) ||
      secrets.some(([u, b]) => near(x, z, u, b - 1, 2.5 + pad, 2.6 + pad))
    const onDetour = (x: number, z: number, radius: number) =>
      x < -92 && z < 45 && z > -44 && trail(x, z, westBend) < radius
    // Clip the birch planks to the reading nook so none can emerge
    // through the sea. Keep the random sequence used by the terrain.
    v.b(57.5, -0.41, 47, 9, 0.61, 30, 0x542944)
    for (const sign of [-1, 1]) {
      const a = sign < 0 ? -135 : -49,
        b = sign < 0 ? -61 : 135
      for (let z = -100; z < 100; z += 4) {
        let x = a
        while (x < b) {
          const w = Math.min(b - x, 15 + Math.floor(r() * 35)),
            color = tint(0x995835, 0.78 + r() * 0.38),
            left = Math.max(53, x),
            right = Math.min(62, x + w),
            depth = Math.min(4, 62 - z)
          if (z >= 32 && depth > 0 && right > left)
            v.b((left + right) / 2, -0.32, z + depth / 2, right - left - 0.038, 0.6, depth - 0.04, color)
          x += w
        }
      }
    }
    // First grade the soil, then place its cover. Flattening the base of
    // a landmark directly used to leave vertical walls up to 1.5 m along
    // its boundary. Two distance passes keep every neighbouring tile within
    // one ordinary step without raising any foundation or reseeding a tree.
    const tiles = []
    const cols = 135
    for (let z = -100; z < 100; z += 2)
      for (let x = -135; x < 135; x += 2) {
        const u = x + 1,
          b = z + 1,
          path = trail(u, b),
          sampledPath = u < -90 && b < 45 && b > -45 ? trail(u, b, sampled) : path,
          flat = mainGround(u, b)
        const snow =
          z < -55 || x < -111 || z > 77 || x > 104 || Math.sin(x * 0.064) + Math.cos(z * 0.123) > 0.94
        const high = Math.max(
          0,
          Math.sin(x * 0.094) + Math.cos(z * 0.093) + 0.42 * Math.cos(z * 0.184 - x * 0.08),
        )
        const level = flat || secrets.some((a) => dist(u, b, a[0], a[1]) < 5)
        const raised = !level && sampledPath >= 5 && high * 6 >= 1
        let y = level
          ? 0
          : Math.min(1.5, Math.max(0, Math.floor((path - 3) / 2)) * 0.24, Math.floor(high * 6) * 0.24)
        const gap = siteGap(u, b)
        if (y > 0) {
          // Taper the snow towards the window stairs and book covers. The
          // outer bank next to the reading lamp still serves as a jump-off.
          y = Math.min(y, Math.max(0, Math.floor(gap / 2)) * 0.24)
          const bank = Math.max(0, Math.floor((dist(u, b, -117, -4) - 7) / 2))
          y = Math.min(y, bank * 0.48)
        }
        const i = tiles.length
        if (x > -135) y = Math.min(y, tiles[i - 1].y + 0.24)
        if (z > -100) y = Math.min(y, tiles[i - cols].y + 0.24)
        tiles.push({ x, z, u, b, path, sampledPath, flat, snow, raised, gap, y })
      }
    for (let i = tiles.length - 1; i >= 0; i--) {
      const t = tiles[i]
      if (t.x < 133) t.y = Math.min(t.y, tiles[i + 1].y + 0.24)
      if (t.z < 98) t.y = Math.min(t.y, tiles[i + cols].y + 0.24)
    }
    for (const { x, z, u, b, path, sampledPath, flat, snow, raised, gap, y } of tiles) {
      for (let ox = 0; ox < 2; ox++)
        for (let oz = 0; oz < 2; oz++) this.heights[(z + oz + 100) * 270 + (x + ox + 135)] = y
      if (cut(u) || sea(u, b) || cellar(u, b)) continue
      const isPath = path < 2.83 && dist(u, b, -117, -4) >= 9,
        paved = sampledPath < 2.83
      const base = snow ? 0xe4e4fa : Math.sin(u * 0.8) + Math.cos(b * 0.35) > 0 ? 0x96b168 : 0x86a163
      const groundColor = isPath ? (snow ? 0xd2a36e : 0xd7ac76) : base
      // Use one continuous column down to the desk. A separate cap and
      // soil box used to overlap on all four vertical faces of every step.
      // Keep the decoration draws in sequence so trees and lights stay put.
      const decorated =
        paved || raised || Math.sin(u * 0.115) + Math.sin(b * 0.23) + r() * 1.43 > 1.01 || snow || flat
      v.b(u, (y - 0.38) / 2, b, 2, y + 0.38, 2, decorated ? tint(groundColor, 0.95 + r() * 0.1) : groundColor)
      if (isPath || paved) {
        const next = paved ? r : extra
        for (const i of [-1, 1])
          for (const j of [-1, 1]) {
            const color = tint(0xeac38c, 0.87 + next() * 0.2)
            if (isPath) this.paths.b(u + 0.503 * i, 0.004, b + 0.501 * j, 0.95, 0.021, 0.957, color)
          }
      }
      if (decorated && !paved && r() < 0.23) {
        const X = u + 0.8 * r() - 0.4,
          Z = b + 0.5 * r(),
          w = 0.35 + r() * 0.49
        if (!isPath && gap > 1 && dist(u, b, -117, -4) > 8.9)
          this.paths.b(X, y + 0.004, Z, w, 0.021, 0.29, tint(groundColor, 1.14))
      }
    }
    // A one-metre verge where the 2 m grid meets a half-tile footprint.
    for (const s of [-1, 1]) {
      v.b(6 + s * 18.5, -0.19, -38, 1, 0.38, 24, 0x96b168)
      v.b(6, -0.19, -38 + s * 11.5, 36, 0.38, 1, 0x96b168)
    }
    v.b(62.5, -0.075, 47, 1, 0.15, 30, 0x96b168)
    for (let i = 0; i < 2170; i++) {
      const x = r() * 265 - 132.5,
        z = r() * 194 - 97
      if (trail(x, z, sampled) < 3.54 || cut(x) || sea(x, z) || cellar(x, z) || this.clearZone(x, z)) continue
      const s = 0.49 + r() * 0.72
      if (r() < 0.48) {
        const color = [0xf8a387, 0xaf7eca, 0xf7cb65, 0xf7eeee, 0xbc8fe1][Math.floor(r() * 5)]
        for (let j = 0; j < 2; j++) {
          const X = x + r() - 0.5,
            Z = z + r() - 0.5
          if (!occupied(X, Z, 0.26) && !onDetour(X, Z, 3.52))
            flower(this.detail, X, this.get(X, Z) - 0.006, Z, s * (1 - j * 0.18), color)
        }
      } else {
        for (let j = 0; j < 4; j++) {
          // Keep the old blade tip, but root each blade on its own tile.
          const X = x + r(),
            Z = z + r(),
            h = s * (0.13 + r() * 0.46),
            color = tint(0x799242, 0.76 + r() * 0.6)
          if (!occupied(X, Z, 0.12) && !onDetour(X, Z, 3.36)) {
            const base = this.get(X, Z)
            this.detail.b(X, base + h / 2 - 0.005, Z, 0.18, h + 0.01, 0.16, color)
            this.detail.plant(this.detail.blocks.length - 1, X, base, Z, h)
          }
        }
        if (
          i % 3 === 0 &&
          Math.abs(Math.abs(x + 55) - 6) > 2.1 &&
          !occupied(x, z, 0.78) &&
          !onDetour(x, z, 3.95)
        ) {
          // No overhanging stones on the low side of a snowy step. Keep the
          // whole footprint on one continuous surface, including the corners.
          const y = this.get(x, z)
          if ([-0.55, 0.55].every((dx) => [-0.575, 0.575].every((dz) => this.get(x + dx, z + dz) === y))) {
            // The bag reaches the rock before the boots reach its tile.
            // Count both rises as one step from the lowest possible approach.
            let base = y
            for (const dx of [-0.55 - bodyRadius, 0, 0.55 + bodyRadius])
              for (const dz of [-0.575 - bodyRadius, 0, 0.575 + bodyRadius])
                base = Math.min(base, this.get(x + dx, z + dz))
            const rise = Math.min(0.3, stepHeight - 0.018 + base - y)
            if (rise > 0.08)
              v.b(x, y + (rise - 0.01) / 2, z, 1.1, rise + 0.01, 1.15, z < 0 ? 0xe6e4ff : 0x919aad)
          }
        }
      }
    }
    // Repeated waylights and blossom clusters are interrupted at landmarks.
    const planted: [number, number][] = []
    const space = (x: number, z: number, pad: number) => {
      if (occupied(x, z, pad) || planted.some(([u, b]) => (x - u) ** 2 + (z - b) ** 2 < 0.96)) return false
      planted.push([x, z])
      return true
    }
    for (const p of [...sampled, detour])
      for (let i = 1; i < p.length; i++) {
        const [x0, z0] = p[i - 1],
          [x1, z1] = p[i],
          d = dist(x0, z0, x1, z1),
          streets = p === detour ? roads : sampled,
          next = p === detour ? extra : r,
          retired = p === original && i <= 3
        for (let j = 4; j < d; j += 11) {
          const x = x0 + ((x1 - x0) * j) / d,
            z = z0 + ((z1 - z0) * j) / d
          for (const s of [-1, 1]) {
            const u = x + ((3.32 * (z1 - z0)) / d) * s,
              b = z - ((3.32 * (x1 - x0)) / d) * s
            if (
              (u < -49 && u > -61) ||
              Math.hypot(u + 26, b - 42) < 4.1 ||
              sea(u, b) ||
              cellar(u, b) ||
              this.clearZone(u, b) ||
              trail(u, b, streets) < 2.49
            )
              continue
            // Leave a courier-width passage around book spines and other
            // corners. A pole here can otherwise trap the satchel against a ledge.
            if (!retired && !onDetour(u, b, 2.85) && space(u, b, 0.35) && siteGap(u, b) >= 2.07)
              this.lantern(u, this.get(u, b), b, 0.71, (i + Math.floor(j / 11)) % 3 === 0)
            for (let k = -3; k <= 3; k++)
              if (k !== 0) {
                const X = u + (k * (x1 - x0)) / d,
                  Z = b + (k * (z1 - z0)) / d
                if (trail(X, Z, streets) < 2.69 || cut(X)) continue
                const shade = next(),
                  bloom = k % 2 ? 0.64 + next() * 0.36 : 0,
                  color = bloom && next() < 0.5 ? 0xb97ad2 : 0xffcca7
                if (retired || onDetour(X, Z, 2.85) || !space(X, Z, 0.69)) continue
                const base = this.get(X, Z),
                  h = 0.245 + shade * 0.04
                const first = this.props.blocks.length
                this.props.b(
                  X,
                  base + h / 2 - 0.005,
                  Z,
                  0.97,
                  h + 0.01,
                  0.94,
                  tint(0x72914c, 0.9 + shade * 0.26),
                  Math.atan2(z0 - z1, x1 - x0),
                )
                this.props.roadside(first)
                if (bloom) flower(this.detail, X, base + h - 0.006, Z, bloom, color)
              }
          }
        }
      }
    // Distinct stands of firs, maples, and meadow shrubs.
    for (let i = 0; i < 397; i++) {
      const x = r() * 264 - 132,
        z = r() * 194 - 97,
        y = this.get(x, z)
      if (
        trail(x, z, sampled) < 6.5 ||
        Math.abs(x + 55) < 10 ||
        this.clearZone(x, z) ||
        mainGround(x, z) ||
        secrets.some((a) => dist(a[0], a[1], x, z) < 5) ||
        dist(x, z, 36, 8) < 16 ||
        dist(x, z, -101, -62) < 9
      )
        continue
      // Keep neighbouring firs beneath the low garland on the old spruce.
      const clearance = dist(x, z, -121.6, 58.1) - 5.2,
        h = Math.min(2.9 + r() * 5.7, Math.max(2.9, clearance / 0.35)),
        style = z < -53 || x > 95 || z > 70 || x < -105 ? 0 : 1
      this.tree(
        x,
        y,
        z,
        h,
        style, // The path through the eastern stacks continues past their north ends.
        !near(x, z, 91.2, 3.5, 2.55, 5) &&
          clearance > 1.54 &&
          !occupied(x, z, h * 0.34) &&
          !onDetour(x, z, 6.5),
      )
    }
    buildRiver(this, this.riverClock)
  }
  clearZone(x: number, z: number) {
    return (
      near(x, z, 66, 39, 38, 28) ||
      near(x, z, -101, 17, 12, 14) ||
      near(x, z, 79, -48, 19, 32) ||
      near(x, z, 6, -38, 23, 16) ||
      near(x, z, -13, 29, 17, 16) ||
      near(x, z, 0, -81, 28, 16) ||
      near(x, z, 0, -63, 9, 6) ||
      near(x, z, 108, -48, 13, 6) ||
      near(x, z, -42, 32, 7, 16) ||
      near(x, z, 15, 49, 20, 4) ||
      near(x, z, 79, -2, 8, 13) ||
      side.some((p) => dist(p.at[0], p.at[2], x, z) < 3)
    )
  }
  tree(x: number, y: number, z: number, h: number, style = 0, visible = true) {
    // A rejected maple still samples the same branch heights and colours.
    if (!visible && !style) return
    const v = visible ? this.props : new Vox(),
      r = this.rng,
      // Trim the fir canopy before it meets the edge of the playable map.
      // A falling courier needs a full shoulder's width outside the branches.
      w = style
        ? h * 0.31
        : Math.min(h * 0.31, Math.max(0.88, Math.min(132.98 - Math.abs(x), 97.98 - Math.abs(z)) / 1.105))
    // The trunk can stand on the low side of a snow terrace. Size its
    // clear stem against the highest walkable tile under the entire crown.
    const radius = h * (style ? 0.42 : 0.343) + bodyRadius
    let highest = y
    if (visible) {
      for (let u = Math.floor(x - radius); u <= x + radius; u++)
        for (let b = Math.floor(z - radius); b <= z + radius; b++) highest = Math.max(highest, this.get(u, b))
    }
    const rise = Math.max(
      0,
      highest - y + bodyHeight + 0.13 + Math.min(0.78, h * 0.088) - h * (style ? 0.32 : 0.2825),
    )
    const trunk = Math.max(0.46, h * 0.123)
    v.b(x, y + h * 0.3 + rise / 2, z, trunk, h * 0.65 + rise, trunk, 0x804238)
    if (visible) this.patch(x, z, trunk, trunk, y + h * 0.65 + rise)
    y += rise
    if (!style) {
      for (let i = 0; i < 4; i++) {
        let d = w * (2.21 - i * 0.485),
          Y = y + h * (0.34 + i * 0.169)
        v.b(x, Y, z, d, h * 0.113, d * 0.62, tint(0x2f6655, 0.91 + i * 0.061))
        v.b(x, Y, z, d * 0.65, h * 0.115, d, tint(0x306353, 0.93 + i * 0.062))
        v.b(x, Y + h * 0.067, z, d * 0.93, h * 0.054, d * 0.66, 0xdfe3f9)
        v.b(x, Y + h * 0.07, z, d * 0.62, h * 0.06, d * 0.946, 0xfff9ec)
        v.b(x, Y + h * 0.136, z, d * 0.61, h * 0.139, d * 0.61, 0x427666)
      }
      v.b(x, y + h, z, h * 0.13, h * 0.215, h * 0.13, 0xfff4e9)
    } else {
      const shade = r() < 0.34 ? 0xba6560 : r() < 0.5 ? 0x78a05b : 0xe99852
      for (let i = 0; i < 5; i++) {
        let a = (i * TAU) / 5,
          X = x + Math.sin(a) * w * 0.76,
          Z = z + Math.cos(a) * w * 0.76
        let Y = y + h * (0.57 + r() * 0.149),
          l = w * (0.89 + r() * 0.26)
        v.beam([x, y + h * 0.37, z], [X, Y, Z], h * 0.059, 0x79412f)
        v.b(X, Y, Z, l, l * 0.81, l, tint(shade, 0.82 + r() * 0.23))
        v.b(X, Y + l * 0.4, Z, l * 0.69, l * 0.39, l * 0.68, tint(shade, 1.03))
      }
      v.b(x, y + h * 0.81, z, w * 1.5, w, w * 1.34, tint(shade, 1.06))
      v.b(x, y + h * 0.946, z, w * 0.96, w * 0.52, w * 1.09, tint(shade, 1.13))
    }
  }
}
