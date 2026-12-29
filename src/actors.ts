import * as T from 'three'
import { group } from './vox'
import { Felt, blend } from './felt'
import { PI, TAU, mix, smooth, type Triple } from './lore'

const pearl = 0xf9f7d9,
  teaDark = 0x57957a,
  ink = 0x351d34
const brass = 0xffb957,
  chestnut = 0x82432f
const signs = [-1, 1]
type Oval = [number, number, number, number, number, number]
function face(
  body: Felt,
  g: T.Group,
  base: Oval,
  tint: number,
  scale: number,
  eyeline: number,
  smile = 0.55,
) {
  const [x, y, z, w, h, d] = base
  const skin = (u: number, v: number) =>
    z + d * Math.sqrt(Math.max(0.001, 1 - ((u - x) / w) ** 2 - ((v - y) / h) ** 2))
  const eyes = group(g, 0, eyeline, 0)
  const brow = new Felt()
  for (const side of signs) {
    const X = x + side * 2.85 * scale,
      Z = skin(X, eyeline)
    const angle = Math.atan(((X - x) * d * d) / ((Z - z) * w * w))
    const place = (a: number, b: number, c: number): Triple => [
      X + scale * (a * Math.cos(angle) + c * Math.sin(angle)),
      b * scale,
      Z + scale * (c * Math.cos(angle) - a * Math.sin(angle)),
    ]
    const turn: Triple = [-0.07, angle, 0]
    brow.egg(
      ...place(0, 0, 0.046),
      1.07 * scale,
      1.43 * scale,
      0.498 * scale,
      (_i, j) => blend(ink, 0x8f414b, Math.max(0, -j) ** 1.8),
      { turn, round: 0.92, samples: 18, finish: 0.82 },
    )
    brow.egg(...place(-0.236, 0.532, 0.514), 0.351 * scale, 0.389 * scale, 0.107 * scale, 0xfff9db, {
      turn,
      finish: 2,
    })
    brow.egg(...place(0.21, -0.63, 0.46), 0.151 * scale, 0.136 * scale, 0.063 * scale, 0xffbd8b, {
      turn,
      finish: 1.79,
      samples: 8,
    })
    const cx = x + side * 4.54 * scale,
      cy = eyeline - 1.71 * scale
    body.surface(18, 10, (_u, _t, i, j, k) => {
      const U = cx + i * scale * 1.27,
        V = cy + j * scale * 0.697
      return [U, V, skin(U, V) + 0.058 + k * scale * 0.134, blend(tint, 0xff8e85, Math.max(0, k) ** 0.45)]
    })
  }
  const mouth: Triple[] = []
  for (let k = 0; k <= 6; k++) {
    const q = k / 3 - 1,
      X = x + q * 1.012 * scale,
      Y = eyeline - (1.58 + smile * (1 - Math.pow(q, 2))) * scale
    mouth.push([X, Y, skin(X, Y) + 0.133])
  }
  body.thread(mouth, 0.244 * scale, ink, true, 0.5, 14, 8)
  brow.apply(eyes, 'glass eyes')
  return eyes
}

// A curved, double-sided Stachys leaf with the same pale midrib and cream
// velvet margin on both sides. The bend is built into the silhouette.
function blade(g: T.Group, side: number) {
  const v = new Felt()
  const len = side === 1 ? 19.45 : 20.47
  v.surface(48, 29, (_a, _b, x, y, z) => {
    const t = (y + 1) / 2,
      bulge = Math.sin(t * PI)
    const u = x * (0.79 + 0.36 * t)
    const W = 5.41 * u
    const margin = Math.abs(x) ** 2 + Math.pow(Math.max(0, y), 2)
    const raised = Math.exp(-450 * x * x) * smooth(t * 8) * smooth((1 - t) * 11)
    const inner = blend(0x6ca88b, 0xb8d79e, 0.08 + 0.9 * t)
    const rib = blend(inner, 0xf1bdd1, raised * 0.94)
    const tone = blend(rib, 0xfffce3, smooth((margin - 0.529) / 0.243))
    const depth = 2.065 * z + 0.24 * Math.sign(z) * raised + 0.69 * bulge - 0.79 * x * x - 1.09 * t * t
    return [W + side * 1.13 * t * t, len * t, depth, tone, 0.79 + 0.28 * smooth(t * 2.7), -len]
  })
  v.apply(g, 'silver-edged leaf', true)
}

// Overlapping rosette leaves are built as single padded shells, with an
// underside, one folded centre and a light hem. Never scatter cubes as fur.
function hood(
  v: Felt,
  angle: number,
  r0: number,
  r1: number,
  y0: number,
  y1: number,
  w: number,
  arch: number,
  col: number,
  trim = true,
) {
  const A = Math.sin(angle),
    B = Math.cos(angle)
  const dr = r1 - r0,
    dy = y0 - y1,
    L = Math.hypot(dr, dy)
  v.surface(18, 13, (_u, _t, x, y, z) => {
    const k = (y + 1) * 0.5,
      side = -x * w * (0.81 + 0.29 * k)
    const loft = arch * Math.sin(k * PI) + 1.43 * z - 0.73 * x * x + 0.16 * z ** 5
    const r = mix(r0, r1, k) + (dy / L) * loft
    const end = mix(y0, y1, k) + (dr / L) * loft
    const stripe = smooth((k - 0.744) / 0.212) * smooth((z + 0.77) / 0.85)
    return [
      A * r + B * side,
      end,
      B * r - A * side,
      blend(col, trim ? pearl : 0xb4dba6, stripe),
      0.72 + 0.23 * k + 0.143 * z,
    ]
  })
}
function rosette(v: Felt) {
  v.egg(0, 5.06, 0, 7.87, 6.47, 7.25, (_i, j) => blend(0x78a36d, 0xcbd797, 0.48 - 0.46 * j), { taper: 0.13 })
  v.egg(0, 11.36, 0, 9.86, 8.64, 8.54, (_i, j) => blend(0x659e80, 0xb2d391, 0.51 + 0.45 * j), { round: 0.97 })
  for (const s of signs) {
    for (const a of [1.34, 2.19, 2.84]) hood(v, s * a, 5.7, 9.75, 9.81, 1.04, 4.17, 1.97, teaDark, false)
    for (const a of [1.13, 1.889, 2.68]) hood(v, s * a, 5.72, 10.72, 14.38, 6.4, 4.31, 1.49, 0x8dc19b)
  }
  const front: Oval = [0, 11.56, 4.41, 8.21, 6.58, 5.65]
  v.egg(...front, (_x, y) => blend(0xffe4b7, 0xfff6d8, 0.52 + 0.43 * y), { samples: 36, rings: 24 })
  for (const a of [PI, -2.23, 2.23, -1.34, 1.34, -0.58, 0.58]) {
    const over = Math.abs(a) < 1
    hood(
      v,
      a,
      0.32,
      over ? 9.64 : 9.96,
      19.13,
      over ? 15.54 : 12.3,
      over ? 4.1 : 4.26,
      1.63,
      over ? 0xb7d796 : 0xa0cd99,
    )
  }
  return front
}
// Fit a seamless strap to the finished rosette. A soft radial envelope
// bridges the valleys between leaves, so the band neither clips nor floats.
function sling(g: T.Group, mesh: T.Mesh) {
  const v = new Felt(),
    attr = mesh.geometry.getAttribute('position')
  const n = 72,
    radii: number[] = [],
    points: Triple[] = []
  for (let i = 0; i < n; i++) {
    const a = (TAU * i) / n,
      dx = Math.sin(a),
      dz = Math.cos(a),
      y = 6.394 - 3.37 * dx
    let r = 0
    for (let j = 0; j < attr.count; j++) {
      const offset = attr.getY(j) - y
      if (Math.abs(offset) > 4) continue
      const x = attr.getX(j),
        z = attr.getZ(j)
      const width = dz * x - dx * z
      r = Math.max(r, x * dx + z * dz - 0.171 * width * width - 0.279 * offset * offset)
    }
    radii.push(r)
  }
  for (let i = 0; i <= n; i++) {
    const a = (TAU * i) / n,
      dx = Math.sin(a),
      dz = Math.cos(a)
    const radius = 0.271 + radii[i % n] * 0.46 + (radii[(i + 1) % n] + radii[(i + n - 1) % n]) * 0.27
    points.push([radius * dx, 6.394 - 3.37 * dx, radius * dz])
  }
  v.thread(points, 0.808, 0x874169, false, 0.36, n * 2, 16)
  const [x, y, z] = points[40]
  v.egg(x - 0.142, y, z - 0.626, 1.31, 1.163, 0.526, brass, {
    turn: [0, 0.355, -0.336],
    round: 0.461,
    finish: 0.696,
  })
  v.egg(x - 0.31, y, z - 1.051, 0.797, 0.687, 0.209, 0x713859, {
    turn: [0, 0.355, -0.336],
    round: 0.472,
    finish: 0.489,
  })
  v.egg(x - 0.34, y, z - 1.234, 0.17, 0.726, 0.112, brass, { turn: [0, 0.355, -0.336], finish: 0.612 })
  // An enamel moon on the back of the strap is visible while the player walks.
  const p = points[34],
    bx = p[0],
    by = p[1],
    bz = p[2] - 0.599
  v.egg(bx, by, bz, 1.568, 1.568, 0.542, 0xd48342, { finish: 0.68, samples: 20 })
  v.egg(bx, by, bz - 0.311, 1.401, 1.4, 0.347, 0xffcd78, { finish: 0.64, samples: 20 })
  v.egg(bx, by, bz - 0.464, 1.216, 1.216, 0.281, 0x53416c, { finish: 0.73, samples: 20 })
  v.egg(bx + 0.018, by, bz - 0.685, 0.885, 0.899, 0.146, 0xffdf87, { finish: 1.68, samples: 18 })
  v.egg(bx - 0.295, by + 0.231, bz - 0.724, 0.783, 0.781, 0.144, 0x53416c, { finish: 0.67, samples: 18 })
  v.egg(bx - 0.416, by + 0.018, bz - 0.858, 0.203, 0.218, 0.103, 0xffed9c, { finish: 2, samples: 8 })
  v.apply(g, 'continuous woven strap')
  return [x, y - 3.31, z - 0.95] as Triple
}
function satchel(g: T.Group) {
  const v = new Felt()
  v.egg(0, 0, 0, 3.49, 2.825, 1.888, 0x8f4e31, { round: 0.45, finish: 0.4, samples: 24 })
  v.egg(0, -0.19, 0.52, 3.31, 2.54, 1.76, 0xc47139, { round: 0.449, finish: 0.39, samples: 22 })
  v.egg(0, 0.91, 1.37, 3.395, 1.75, 1.33, 0x89412a, { round: 0.49, finish: 0.48 })
  v.egg(0, 1.19, 1.49, 3.45, 1.64, 1.36, 0xdf8844, { round: 0.44, finish: 0.37 })
  v.egg(0.14, 1.58, 2.72, 2.34, 1.29, 0.32, 0xffedba, { round: 0.29, finish: 0.26, samples: 24 })
  v.thread(
    [
      [-1.96, 2.63, 2.991],
      [-1.23, 2.04, 3.05],
      [0.1, 1.29, 3.08],
      [1.34, 1.98, 3.05],
      [2.24, 2.64, 2.991],
    ],
    0.124,
    0xd79455,
    true,
    0.28,
    12,
    6,
  )
  v.egg(0.1, 0.01, 2.38, 0.72, 1.373, 0.48, 0x954322, { round: 0.61, finish: 0.43 })
  v.egg(0.1, 0.06, 2.871, 0.926, 0.919, 0.37, 0xa35623, { finish: 0.45 })
  v.egg(0.1, 0.11, 3.04, 0.787, 0.815, 0.34, 0xffba4f, { finish: 0.82 })
  v.egg(-0.084, 0.345, 3.341, 0.27, 0.21, 0.121, 0xffec96, { finish: 1.91, samples: 8 })
  for (let j = -2; j <= 2; j++)
    v.egg(j * 1.04, -2.025, 2.2 - 0.05 * j * j, 0.29, 0.077, 0.079, 0xffc384, { finish: 0.88, samples: 8 })
  v.apply(g, 'letter satchel')
}
function syrupFlask(g: T.Group) {
  const v = new Felt()
  v.egg(0, 2.91, 0, 0.93, 1.02, 0.89, chestnut, { round: 0.56, finish: 0.46 })
  v.egg(0, 2.26, 0, 1.31, 0.38, 1.05, brass, { round: 0.59, finish: 0.75 })
  v.egg(0, 1.48, 0, 0.94, 0.96, 0.83, 0xa2dee9, { round: 0.61, finish: 0.9 })
  v.egg(0, -0.41, 0, 2.17, 2.29, 1.55, 0xcbf1f9, { round: 0.73, finish: 1 })
  v.egg(0, -0.76, -0.27, 1.998, 1.7, 1.434, (_i, j) => blend(0xdd671d, 0xffd153, 0.46 + j * 0.69), {
    round: 0.66,
    finish: 1.29,
  })
  v.egg(0, 0.579, -1.262, 1.62, 0.285, 0.193, 0xffe89a, { finish: 1.7 })
  v.egg(0.92, 0.46, -1.516, 0.26, 0.57, 0.203, 0xfffcdb, { finish: 2 })
  v.apply(g, 'sugar syrup')
}

function stalk(g: T.Group) {
  const v = new Felt()
  v.thread(
    [
      [0, 0, 0],
      [0.21, 7.68, -0.23],
      [-0.14, 14, 0.08],
      [0, 20, 0],
    ],
    0.464,
    0x51935d,
    false,
    0.18,
    15,
  )
  for (const s of signs) {
    v.egg(1.36 * s, 7.69 + s * 0.94, 0, 1.311, 2.921, 0.789, 0x80bb70, {
      turn: [0, 0.13 * s, -0.72 * s],
      taper: 0.18,
    })
  }
  for (let j = 0; j < 4; j++) {
    const r = 1.87 - j * 0.29
    for (let k = 0; k < 4; k++) {
      const a = (k * PI) / 2 + j * 0.79
      v.egg(
        r * Math.sin(a),
        10.54 + j * 2.78,
        r * Math.cos(a),
        r * 0.71 + 0.39,
        2.18 - j * 0.116,
        r * 0.497 + 0.65,
        (_x, y) => blend(j < 2 ? 0x873997 : 0xbc5cb8, 0xf9bde7, 0.34 + y * 0.49),
        { turn: [0.52, a, 0], taper: -0.094, samples: 12 },
      )
    }
  }
  v.egg(0, 21.21, 0, 1.16, 1.71, 1.16, 0xfab4dd, { taper: 0.25 })
  v.apply(g, 'first flower', true)
}
function dew(g: T.Group) {
  const v = new Felt()
  v.egg(0, 0, 0, 4.25, 4.73, 4.24, (_i, y) => blend(0x3dcde8, 0x389bc5, 0.38 - y * 0.79), {
    taper: 0.21,
    finish: 1.16,
    samples: 24,
  })
  for (const s of signs) {
    v.egg(-1.47 * s, 1.37, s * 3.51, 0.77, 1.107, 0.39, 0xe6ffff, {
      turn: [-0.46 * s, -0.38, -0.37 * s],
      finish: 2,
    })
    v.egg(-0.06, 0.6, s * 4.14, 0.309, 0.32, 0.19, 0xffffff, { finish: 2, samples: 8 })
  }
  v.apply(g, 'dew')
}
export class Hero {
  base: T.Group
  puppet: T.Group
  head: T.Group
  leaves: T.Group[] = []
  feet: T.Group[] = []
  shins: T.Mesh[] = []
  paws: T.Group[] = []
  eyes: T.Group
  private crescentEyes: T.Group
  cheerful = false
  portrait = false
  flower: T.Group
  drop: T.Group
  roots: T.Group
  pack: T.Group
  flask: T.Group
  bloom = 0
  reduced = false
  // Angular springs give the ears a little follow-through on take-off.
  private arm = 0
  private bounce = 0
  fold = 0
  private wasAir = false
  constructor(parent: T.Object3D) {
    this.base = group(parent)
    this.puppet = group(this.base)
    this.puppet.scale.setScalar(0.051)
    this.head = group(this.puppet, 0, 2.96, 0)
    const fleece = new Felt()
    const shape = rosette(fleece)
    this.eyes = face(fleece, this.head, shape, 0xffecbd, 1.034, 11.99)
    this.crescentEyes = group(this.head)
    this.crescentEyes.visible = false
    const grin = new Felt()
    for (const s of signs) {
      const arc: Triple[] = []
      for (let j = 0; j <= 8; j++) {
        const q = j * 0.25 - 1,
          x = s * 2.94 + q * 1.104,
          y = 11.953 + 0.542 * (1 - q * q)
        const z = shape[2] + shape[5] * Math.sqrt(1 - (x / shape[3]) ** 2 - ((y - shape[1]) / shape[4]) ** 2)
        arc.push([x, y, z + 0.083])
      }
      grin.thread(arc, 0.244, ink, true, 0.44, 17, 8)
    }
    grin.apply(this.crescentEyes, 'smiling eyes')
    const bottle = sling(this.head, fleece.apply(this.head, 'lamb’s ear', true))
    this.pack = group(this.head, 6.46, 4.42, 7.21)
    this.pack.rotation.y = 0.31
    satchel(this.pack)
    for (const s of signs) {
      const ear = group(this.head, s * 1.93, 17.87, -1.01)
      blade(ear, s)
      this.leaves.push(ear)
      const paw = group(this.head, 8.64 * s, 7.82, 4.79)
      const leaf = new Felt()
      leaf.egg(
        0,
        -2.94,
        0,
        1.94,
        4.32,
        2.14,
        (_x, y) => blend(0xf3f7d3, 0x87b98e, smooth(0.945 + y * 1.37)),
        { taper: 0.075, samples: 16 },
      )
      leaf.apply(paw, 'folded leaf')
      this.paws.push(paw)
      const f = group(this.puppet, s * 3.34, 1.62, 0)
      const boot = new Felt()
      boot.egg(0, 0.732, 0, 1.51, 1.94, 1.57, 0x7e432e, { round: 0.76 })
      boot.egg(
        0.12 * s,
        -0.125,
        0.64,
        1.846,
        1.528,
        2.556,
        (_x, y) => blend(0x743323, 0xad6641, 0.53 + y * 0.44),
        { round: 0.8, finish: 0.25 },
      )
      boot.egg(0.12 * s, -1.04, 0.593, 1.784, 0.582, 2.36, 0x743f32, { round: 0.78, finish: 0.37 })
      boot.apply(f, 'soft boot')
      const leg = new Felt()
      leg.egg(0, 0, 0, 1.46, 1, 1.49, (_x, y) => blend(0xb6bc8c, 0xfff2c7, smooth(0.97 + y)), {
        round: 0.59,
        samples: 12,
      })
      const shin = leg.apply(f, 'knit sock')
      shin.visible = false
      this.shins.push(shin)
      this.feet.push(f)
    }
    this.flask = group(this.head, ...bottle)
    this.flask.rotation.z = -0.09
    syrupFlask(this.flask)
    this.flask.visible = false
    this.flower = group(this.head, 0, 18.29, -0.46)
    stalk(this.flower)
    this.flower.visible = false
    this.drop = group(this.head, 0, 29.88, 1.14)
    dew(this.drop)
    this.drop.visible = false
    this.roots = group(this.puppet)
    const roots = new Felt()
    for (let i = 0; i < 6; i++) {
      const a = (i * PI) / 3
      roots.thread(
        [
          [0, 3, 0],
          [4.9 * Math.cos(a), 1.49, 4.9 * Math.sin(a)],
          [9.43 * Math.cos(a + 0.25), 0.68, 9.43 * Math.sin(a + 0.25)],
        ],
        0.61,
        0xd49a62,
        true,
        0.21,
      )
    }
    roots.apply(this.roots, 'fine roots')
    this.roots.visible = false
  }
  pose(
    t: number,
    walk: number,
    speed: number,
    air: boolean,
    glide: boolean,
    water: boolean,
    root: boolean,
    listen: boolean,
    wave: boolean,
    bloom: number,
    dt: number,
  ) {
    const ease = 1 - Math.exp(-dt * 13),
      p = Math.sin(walk),
      reduced = this.reduced
    const motion = reduced ? 0.24 : 1
    if (!air && this.wasAir && !reduced && dt < 0.17) this.bounce = 1
    this.wasAir = air
    this.bounce *= Math.exp(-dt * 8.5)
    this.arm = mix(this.arm, Number(wave && !water && !glide && !listen && !root), ease)
    const bob = (Math.abs(p) * speed * 0.91 + Math.sin(t * 2.76) * 0.212) * motion
    const waveMotion = Math.sin(t * 9.08) * this.arm * motion
    const h = this.head
    h.position.y = 2.929 + bob - (root ? 1.41 : 0) - this.bounce * 0.87
    h.scale.set(1 + 0.032 * this.bounce, 1 - 0.057 * this.bounce, 1 + 0.028 * this.bounce)
    h.rotation.z = p * speed * 0.061 * motion + waveMotion * 0.067
    h.rotation.x = mix(
      h.rotation.x,
      mix(
        listen ? 0.342 : glide ? 0.283 : root ? 0.148 : water ? -0.052 : speed * 0.082,
        listen ? 0.132 : 0,
        this.fold,
      ),
      ease,
    )
    if (this.fold > 0.5) h.rotation.x = Math.min(h.rotation.x, 0.163)
    h.rotation.y = mix(h.rotation.y, listen ? -0.13 : Math.sin(t * 1.173) * 0.039 * motion, ease)
    const blink = Math.abs(((t + 1.13) % 4.357) - 0.172)
    this.eyes.visible = !this.cheerful
    this.crescentEyes.visible = this.cheerful
    this.eyes.scale.y = reduced || this.portrait ? 1 : 0.082 + 0.918 * smooth((blink - 0.028) / 0.074)
    this.pack.rotation.z = -0.068 + Math.sin(walk - 0.24) * speed * 0.127 * motion
    this.pack.rotation.x = 0.012 + Math.max(0, -p) * speed * 0.12 * motion
    this.flask.rotation.z = -0.094 + Math.sin(walk - 0.501) * speed * 0.131 * motion
    for (let i = 0; i < 2; i++) {
      const s = signs[i],
        ear = this.leaves[i],
        foot = this.feet[i],
        paw = this.paws[i]
      const step = Math.max(0, s * p) * speed
      this.shins[i].visible = false
      foot.scale.y = 1
      foot.position.x = s * 3.34
      foot.position.y = 1.63 + step * 2.91 + (air ? 0.81 : 0)
      foot.position.z = s * (air ? 2.15 : Math.cos(walk) * speed * 3.46)
      foot.rotation.x = air ? 0.41 : -s * p * speed * 0.31
      foot.rotation.y = 0.105 * s
      foot.rotation.z = 0
      const lift = !i ? this.arm * (1 - this.fold * 0.93) : 0
      paw.rotation.z = mix(
        paw.rotation.z,
        s * (glide ? 0.98 : water ? 0.423 : 0.32 - 0.17 * s * p * speed + lift * (1.74 + 0.309 * waveMotion)),
        ease,
      )
      paw.rotation.x = mix(
        paw.rotation.x,
        water ? -0.76 : lift ? -0.42 : glide ? 0.25 : 0.051 + s * Math.cos(walk) * 0.342 * speed,
        ease,
      )
      const bend = glide
        ? 1.518
        : water
          ? 0.369
          : listen
            ? i
              ? 1.976
              : 0.298
            : 0.654 +
              s * 0.092 +
              (root ? 0.35 : 0) +
              (i ? 0.04 : -0.21) * this.arm +
              (!i ? 0.274 : 0) * waveMotion
      ear.rotation.z = mix(
        ear.rotation.z,
        -s * (bend + this.bounce * 0.13) + motion * (Math.sin(t * 2.85 + i) * 0.044 - speed * p * 0.072),
        ease,
      )
      ear.rotation.x = mix(
        ear.rotation.x,
        listen && i
          ? 0.95
          : glide
            ? 0.031
            : water
              ? 0.004
              : -0.107 - speed * 0.139 + motion * Math.sin(t * 2.62 + i) * 0.051,
        ease,
      )
      ear.rotation.y = mix(ear.rotation.y, s * (water ? -0.55 : glide ? -0.33 : 0.079), ease)
      ear.scale.y = mix(ear.scale.y, glide ? 1.45 : 1, ease)
      if (this.fold > 0.001) {
        const upright = -s * (0.315 + s * 0.035)
        ear.rotation.z = mix(ear.rotation.z, upright, this.fold)
        ear.rotation.x *= 1 - this.fold * 0.75
        ear.scale.y = mix(ear.scale.y, 0.966, this.fold)
      }
    }
    this.roots.visible = root
    this.drop.visible = water
    this.drop.position.x = Math.sin(walk - 0.3) * speed * 0.41
    this.drop.position.y = 30.07 + Math.sin(t * 2.234) * 0.361 * motion
    this.bloom = mix(this.bloom, bloom, reduced ? 1 : 1 - Math.exp(-dt * 2.48))
    this.flower.visible = this.bloom > 0.02
    this.flower.scale.setScalar(Math.max(0.01, this.bloom))
    this.flower.rotation.z = (0.051 * Math.sin(t * 2.763) + 0.079 * p * speed) * motion
  }
}

// The three seeds have the same glass eyes, but different silhouettes, fabric
// colours and rhythms. Their feet stay rooted while the tops breathe and sway.
function ribbon(v: Felt, y: number, z: number, light: number, dark: number) {
  for (const s of signs) {
    v.egg(s * 1.41, y + 0.11, z, 1.46, 1.013, 0.69, (_x, j) => blend(dark, light, 0.56 + j * 0.44), {
      turn: [0, s * 0.09, s * 0.37],
      round: 0.71,
      taper: 0.02,
      samples: 14,
    })
    v.egg(s * 1.46, y + 0.13, z + 0.632, 0.73, 0.164, 0.133, dark, {
      turn: [0, s * 0.074, s * 0.31],
      samples: 8,
    })
  }
  v.egg(0, y + 0.026, z + 0.45, 0.744, 0.733, 0.529, light, { round: 0.74, samples: 14 })
}
function strawberry(v: Felt) {
  v.thread(
    [
      [0, -1, 0],
      [-0.44, 1, 0],
      [0.46, 3.12, 0.04],
      [2.62, 4.24, 0.161],
      [4.84, 3.34, 0.39],
    ],
    0.41,
    0x5a8948,
    false,
    0.12,
    22,
    9,
  )
  v.egg(-1.38, 0.71, 0.03, 1.82, 0.738, 0.736, 0x98c65f, { turn: [0, -0.14, -0.39] })
  v.egg(4.91, 2.1, 0.41, 2.096, 2.33, 1.842, (_x, j) => blend(0xff745f, 0xffd290, smooth(0.33 + j * 0.62)), {
    turn: [0, 0, 0.096],
    taper: -0.27,
    samples: 18,
  })
  for (const s of signs)
    v.egg(4.89 + s * 1.16, 3.684, 0.76, 1.424, 0.482, 0.987, 0x6f9945, { turn: [0.14, 0, -0.49 * s] })
  v.egg(4.93, 3.52, 1.48, 0.746, 0.97, 0.724, 0xa7c84d, { turn: [0.42, 0, 0.28] })
}
function earOfWheat(v: Felt) {
  v.thread(
    [
      [0, -1, 0],
      [0, 3, 0],
      [0.12, 5.21, 0.14],
    ],
    0.37,
    0xca7337,
    false,
    0.05,
  )
  for (let j = 0; j < 3; j++) {
    for (const s of signs) {
      const u = 1 - j * 0.162
      v.egg(
        (1.316 - j * 0.19) * s,
        0.082 + j * 1.82 + 0.23 * s,
        0,
        u * 1.131,
        u * 2.01,
        u * 1.245,
        (_i, y) => blend(0xd38337, 0xffe090, 0.716 + y * 0.43),
        { turn: [0, 0, -0.618 * s], taper: 0.162, samples: 13 },
      )
    }
  }
  v.egg(0.155, 5.49, -0.02, 0.83, 1.56, 0.95, 0xffdb77, { turn: [0, 0, -0.14], taper: 0.163 })
}
function puff(v: Felt) {
  v.thread(
    [
      [0, -1, 0],
      [-0.05, 2, 0],
      [0, 5.37, 0],
    ],
    0.27,
    0xfec879,
    false,
    0.1,
  )
  for (let j = 0; j < 10; j++) {
    const a = (j * TAU) / 10,
      c = Math.cos(a),
      s = Math.sin(a),
      h = 4.19 + 0.3 * (j % 2)
    v.thread(
      [
        [0, -0.2, 0],
        [3.4 * c, 1.49, 3.4 * s],
        [5.97 * c, h, 5.97 * s],
      ],
      0.128,
      0xffd396,
      false,
      0.14,
      7,
      6,
    )
    v.egg(5.94 * c, h, 5.94 * s, 1.416, 1.064, 1.384, 0xfff4d7, { samples: 11 })
    v.egg(3.78 * c, h + 1.041, 3.78 * s, 1.91, 1.54, 1.879, 0xfffae6, { samples: 12 })
  }
  v.egg(0, 6.228, 0, 3.887, 1.978, 3.82, 0xfffae9, { samples: 18 })
}
class LittleSeed extends T.Group {
  chest = group(this)
  stem: T.Group
  eyes: T.Group
  feet: T.Group[] = []
  arms: T.Group[] = []
  constructor(public species: number) {
    super()
    this.scale.setScalar(0.062)
    const v = new Felt(),
      crown = new Felt(),
      id = species
    const [honey, mid, base] = [
      [0xe0f09b, 0xabcf65, 0x74a04b],
      [0xffe2a1, 0xffcc65, 0xe69438],
      [0xffc388, 0xca7c4a, 0x9a5137],
    ][id]
    const skin: Oval = [
      [0, 7.728, 0, 6.91, 6.41, 6.44],
      [0, 7.94, 0, 6.066, 6.917, 5.771],
      [0, 7.994, 0, 5.49, 6.89, 5.27],
    ][id] as Oval
    v.egg(
      ...skin,
      (_x, j, k) =>
        blend(blend(mid, base, -j * 0.93), honey, smooth((j + 0.27) * 0.54) + 0.187 * Math.max(0, k)),
      { samples: 28, rings: 18 },
    )
    this.eyes = face(
      v,
      this.chest,
      skin,
      mid,
      id === 2 ? 0.721 : 0.773,
      id === 0 ? 9.32 : 8.961,
      id === 1 ? 0.33 : 0.54,
    )
    this.stem = group(this.chest, 0, skin[1] + skin[4] - 0.386, 0)
    if (id === 0) {
      const loop: Triple[] = []
      for (let j = 0; j <= 24; j++) {
        const u = (TAU * j) / 24,
          dx = Math.sin(u),
          dz = Math.cos(u)
        loop.push([6.57 * dx, 5.77 + 0.41 * dx - 0.308 * dz, 6.24 * dz])
      }
      v.thread(loop, 1.323, 0xe7593f, false, 0.03, 44, 12)
      v.egg(6.273, 5.41, 3.644, 1.793, 1.45, 1.48, 0xfa7250, { turn: [0, 0.29, -0.36] })
      for (const j of [0, 1]) {
        v.egg(
          6.83 + j * 1.447,
          3.57 + j * 0.57,
          3.799 - j * 0.75,
          1.028,
          2.41,
          0.621,
          j ? 0xca402e : 0xef5035,
          { turn: [0, 0.5, 0.253 + j * 0.468], round: 0.64 },
        )
      }
      strawberry(crown)
    } else if (id === 1) {
      ribbon(v, 4.2, 5.16, 0x6094d4, 0x324e97)
      earOfWheat(crown)
    } else {
      ribbon(v, 14.036, 2.99, 0xc472c2, 0x773f9f)
      puff(crown)
    }
    v.apply(this.chest, ['豆点', '麦粒', '蒲绒'][id], true)
    crown.apply(this.stem, 'sprout', true)
    for (const s of signs) {
      const f = group(this, s * 2.41, 1.197, 0),
        boot = new Felt()
      boot.egg(0, 0.294, 0.31, 1.487, 1.499, 2.038, 0x90472f, { finish: 0.228, round: 0.745, samples: 13 })
      boot.apply(f, 'boot')
      this.feet.push(f)
      const a = group(this.chest, s * skin[3] * 0.94, 9.27, 0.68),
        arm = new Felt()
      arm.egg(0, -1.543, 0, 1.057, 2.378, 1.167, (_x, y) => blend(base, mid, 0.52 + y * 0.61), {
        samples: 14,
      })
      arm.apply(a, 'leaf')
      this.arms.push(a)
    }
    this.pose(0, false, false, false, false)
  }
  pose(t: number, moving: boolean, signal: boolean, reduced: boolean, sit: boolean, portrait = false) {
    const i = this.species,
      u = 2.697 * t + i * 1.97,
      step = moving ? Math.sin(t * 12.8 + i) : 0
    const amp = reduced ? 0.15 : 1,
      lift = Number(signal)
    const blink = Math.abs(((t + 0.73 + 1.737 * i) % (4.07 + 0.21 * i)) - 0.276)
    this.eyes.scale.y = reduced || portrait ? 1 : 0.1 + 0.9 * smooth((blink - 0.034) / 0.069)
    this.chest.position.y = (sit ? -0.87 : 0) + amp * (0.109 * Math.sin(u) + Math.abs(step) * 0.92)
    this.chest.rotation.z = amp * (0.031 * Math.sin(u) + step * 0.06 + lift * 0.123 * Math.sin(t * 7.22))
    this.stem.rotation.z = amp * (0.074 * Math.sin(u - 0.58) + 0.099 * step)
    for (let j = 0; j < 2; j++) {
      const s = signs[j],
        foot = this.feet[j],
        arm = this.arms[j]
      foot.scale.y = 1
      foot.position.y = 1.197 + (sit ? -0.22 : Math.max(0, step * s) * 2.21)
      foot.position.z = sit ? 5.08 : moving ? s * Math.cos(t * 12.8 + i) * 2.64 : 0
      foot.rotation.x = sit ? -0.64 : -0.31 * s * step
      arm.rotation.z =
        s * (0.26 + 0.029 * Math.cos(u) * amp + (j ? 0 : lift * (1.86 + 0.39 * Math.sin(t * 8.45) * amp)))
      arm.rotation.x = step * s * 0.38
    }
  }
}
export function friend(parent: T.Object3D, id: number) {
  const g = new LittleSeed(id)
  parent.add(g)
  return g
}

// A folded sheet and the guide share two wing pivots. Use one double-sided
// paper mesh per half instead of a staircase of separate slats.
const paper = new T.MeshLambertMaterial({ vertexColors: true, side: T.DoubleSide })
// Seats stay inside the wing, including a turning margin for the boots.
export const berths = [
  [0.913, 0.0897, -0.48],
  [-0.562, 0.082, -1.02],
  [-1.207, 0.0944, -1.006],
]
const ferryPaper = paper.clone()
ferryPaper.onBeforeCompile = (shader) => {
  shader.vertexShader =
    'varying vec3 vSheet;\n' +
    shader.vertexShader.replace(
      '#include <begin_vertex>',
      `#include <begin_vertex>
  vSheet=vec3(position.x, position.z, length(modelMatrix[0].xyz));`,
    )
  shader.fragmentShader =
    'varying vec3 vSheet;\n' +
    shader.fragmentShader.replace(
      '#include <color_fragment>',
      `#include <color_fragment>
    vec2 spot=vSheet.xy*vSheet.z;
    float shade = .49*exp(-dot(spot,spot)*3.864);
    if(vSheet.z>1.2){
      ${berths
        .map(
          ([x, , z]) => `
        spot=(vSheet.xy-vec2(${x},${z}))*vSheet.z;
        shade+=.481*exp(-dot(spot,spot)*6.859);`,
        )
        .join('')}
    }
    diffuseColor.rgb*=1.-vec3(.93,1.,.73)*shade;
  `,
    )
}
function fold(parent: T.Group, s: number, loaded: boolean) {
  const pos: number[] = [],
    color: number[] = []
  // The docked ferry bobs over the brass studs at the end of the pier.
  const end: Triple = [0, loaded ? -0.63 : -0.43, -2.14]
  let keel = 0
  const facet = (a: Triple, b: Triple, c: Triple, ink: number) => {
    const tone = new T.Color(ink)
    // Both wings use the upper face for shadow bias, including after mirroring.
    const up = (b[2] - a[2]) * (c[0] - a[0]) - (b[0] - a[0]) * (c[2] - a[2])
    for (const point of up * s > 0 ? [a, b, c] : [a, c, b]) {
      if (point === end) keel = pos.length / 3
      const [x, y, z] = point
      pos.push(s * x, y, z)
      color.push(tone.r, tone.g, tone.b)
    }
  }
  const tip: Triple = [0, 0.046, 2.13],
    root: Triple = [0.16, 0.035, -2.13]
  const crease: Triple = [1.09, 0.076, -1.66],
    hem: Triple = [1.93, 0.01, -1.984],
    outer: Triple = [2.084, 0.09, -2.069]
  facet(tip, end, root, 0x7796c7)
  facet(tip, root, [0, 0.044, -2.14], 0xc5d3ef)
  facet(tip, root, crease, 0xffedc9)
  facet(tip, crease, [1.165, 0.064, -1.683], 0xc8cbe0)
  facet(tip, [1.165, 0.064, -1.683], hem, 0xfff9e6)
  facet(tip, hem, outer, 0x98bce5)
  const shape = new T.BufferGeometry()
  const vertices = new T.Float32BufferAttribute(pos, 3)
  shape.setAttribute('position', vertices)
  shape.setAttribute('color', new T.Float32BufferAttribute(color, 3))
  shape.computeVertexNormals()
  const wing = new T.Mesh(shape, loaded ? ferryPaper : paper)
  wing.castShadow = true
  wing.receiveShadow = !loaded
  parent.add(wing)
  // Only the underside tucks up. The paper beneath the passengers stays level.
  return (height: number) => {
    if (Math.abs(vertices.getY(keel) - height) < 0.000001) return
    vertices.setY(keel, height)
    vertices.needsUpdate = true
    shape.computeVertexNormals()
    shape.computeBoundingSphere()
    if (shape.boundingBox) shape.computeBoundingBox()
  }
}
function butterfly(g: T.Group, s: number) {
  const v = new Felt()
  for (let j = 0; j < 2; j++) {
    const cross = j ? -0.726 : 0.642,
      r = j ? 0.293 : 0.324,
      c = Math.cos(cross),
      h = Math.sin(cross)
    v.surface(32, 18, (_a, _b, i, k, d) => {
      const u = (k + 1) * r,
        w = i * (j ? 0.155 : 0.193) * (0.987 + 0.264 * k)
      const x = 0.003 + c * u - h * w,
        z = (j ? -0.026 : 0.046) + h * u + c * w
      const edge = smooth((Math.sqrt(i * i + Math.max(0, k) ** 2) - 0.75) / 0.187)
      const center = blend(0x62baf2, 0xd6faff, smooth(0.391 - k * 0.513) + 0.091 * (1 - i * i))
      const tone = blend(center, j ? 0xb6a7fa : 0xc9bafa, edge)
      return [x * s, 0.047 + 0.16 * x * x + 0.023 * i * i + 0.031 * d * s, z, tone, 1, 1.464]
    })
  }
  v.egg(0.433 * s, 0.105, 0.328, 0.041, 0.062, 0.034, 0xfff8e6, { samples: 10, finish: 2 })
  v.thread(
    [
      [0, 0.029, 0.177],
      [0.061 * s, 0.101, 0.317],
      [0.128 * s, 0.079, 0.389],
    ],
    0.013,
    0xe2eeff,
    true,
    1.85,
    9,
    6,
  )
  v.egg(0.136 * s, 0.08, 0.395, 0.026, 0.026, 0.026, 0xffedaa, { finish: 2 })
  v.apply(g, 'folded wing')
}
export function paperWing(parent: T.Object3D, boat = false, loaded = false) {
  const p = group(parent)
  const folds: ReturnType<typeof fold>[] = []
  for (const s of signs) {
    const w = group(p)
    if (boat) folds.push(fold(w, s, loaded))
    else butterfly(w, s)
    w.rotation.z = s * (boat ? 0.045 : 0.137)
  }
  if (!boat) {
    const center = new Felt()
    center.egg(0, 0.049, -0.025, 0.057, 0.061, 0.246, 0x546b9c, { finish: 0.59, samples: 14, taper: -0.151 })
    center.egg(0, 0.081, 0.197, 0.073, 0.073, 0.073, 0x7588bf, { finish: 0.65, samples: 14 })
    center.apply(p, 'paper butterfly')
  }
  return Object.assign(p, {
    setKeel(height: number) {
      for (const half of folds) half(height)
    },
  })
}
