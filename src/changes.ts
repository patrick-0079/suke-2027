import * as T from 'three'
import { seed, PI, TAU, mix, smooth, tasks, secrets, side, type Save } from './lore'
import { Vox, group, tint, lamp, flower, lantern, glow, letter, clear } from './vox'
import { Ground } from './land'
import { bookSteps, rise } from './stairs'
import { RIVER_LEVEL } from './river'
import { paperWing } from './actors'

const gold = 0xf4b34e,
  light = lamp(0xffdc81)
// One broad leaf per puzzle tile. The stepped rim follows the same centre
// line as the collision surface so a diagonal choice remains easy to read.
function leaf(
  v: Vox,
  x: number,
  y: number,
  z: number,
  dx: number,
  dz: number,
  idx: number,
  radius = 1.64,
  slices = 9,
  arch = 0.049,
) {
  const length = Math.hypot(dx, dz),
    w = Math.abs(dx) / slices
  const light = idx % 2 === 0,
    body = light ? 0x8fba78 : 0x80ac6e
  const rim = light ? 0xc5d99a : 0xb9d196
  const rib = 0xf2d98e,
    down = 0x517b59
  for (let j = 0; j < slices; j++) {
    const t = (j + 0.5) / slices,
      X = x + dx * t,
      Z = z + dz * t
    const half = radius * (0.807 + 0.231 * Math.sin(PI * t))
    const top = y - 0.002 - arch * (1 - Math.sin(PI * t))
    v.b(X, top - 0.22, Z, w, 0.162, 2 * half - 0.12, down)
    v.b(X, top - 0.075, Z, w, 0.128, 2 * half, rim)
    v.b(X, top - 0.00175, Z, w, 0.0185, 2 * half - 0.278, body)
  }
  // A single continuous midrib and two pairs of veins.
  v.b(x + dx * 0.5, y + 0.026, z + dz * 0.5, length, 0.059, 0.126, rib, -Math.atan2(dz, dx))
  for (const t of [0.18, 0.56])
    for (const side of [-1, 1]) {
      const a = dx * 0.205,
        b = dz * 0.205 + side * radius * 0.633
      v.b(
        x + t * dx + a * 0.5,
        y + 0.017,
        z + t * dz + b * 0.5,
        Math.hypot(a, b),
        0.041,
        0.078,
        0xc0d48f,
        -Math.atan2(b, a),
      )
    }
  v.b(x + dx * 0.92, y + 0.052, z + dz * 0.92, 0.192, 0.081, 0.196, 0xffedb4)
}
export function sprout(v: Vox, x = 0, y = 0, z = 0, scale = 1, col = light) {
  v.b(x, y, z, 0.16 * scale, 0.94 * scale, 0.15 * scale, 0xd09740)
  for (let i of [-1, 1]) {
    v.b(
      x + 0.33 * i * scale,
      y + 0.23 * scale,
      z,
      0.84 * scale,
      0.45 * scale,
      0.23 * scale,
      col,
      0,
      0,
      i * 0.55,
    )
    v.b(
      x + 0.36 * i * scale,
      y + 0.14 * scale,
      z + 0.031 * scale,
      0.53 * scale,
      0.083 * scale,
      0.25 * scale,
      0xffb444,
      0,
      0,
      i * 0.55,
    )
  }
}
// Use the same geometry for the changing props and for their contacts.
function sugar(v: Vox, start: number, end: number) {
  for (let j = start; j < end; j++) {
    const x = 1.97 + (j % 2) * 0.926,
      z = 46.96 + ((j >> 1) % 2) * 0.926
    v.cube(x, 0.765 + Math.floor(j / 4) * 0.91, z, 0.91, 0xfff5da)
  }
}
function redMark(v: Vox) {
  v.b(69, 7.24, 47.39, 1.01, 2.48, 0.4, 0xe44339)
  v.b(69, 8.44, 47.39, 1.07, 0.17, 0.49, light)
}
function radioButton(v: Vox, pressed: boolean) {
  v.b(
    79,
    pressed ? 10.016 : 10.076,
    -47.61,
    2.89,
    pressed ? 0.052 : 0.172,
    1.96,
    pressed ? lamp(0x75ff9c) : lamp(0xff4931),
  )
}
function dryBud(v: Vox) {
  v.b(-34, 0.54, 55, 0.46, 1.11, 0.48, 0x557f42)
  v.b(-34.29, 1.03, 55, 1.29, 0.72, 0.64, 0x809e46, 0, 0, -0.67)
}
export class Changes {
  made: T.Group
  spoon: T.Group
  stairs: T.Group
  stones: T.Group[] = []
  bud: T.Group
  budTime = -100
  moveTime = -100
  animatedStep = -1
  crossing: T.Group
  mailbox: T.Group
  sailplane: T.Group
  coin: T.Group[] = []
  rewards: T.Group[] = []
  flag: T.Group[] = []
  effect: T.Group
  rings: T.Group[] = []
  water: T.Group
  fall: T.Group
  cup: T.Group
  winds: T.Group
  sign: T.Group
  needle: T.Group
  fleet: T.Group[] = []
  reading: T.Group
  page: T.Group
  pageTime = 0
  constructor(
    public root: T.Group,
    public w: Ground,
    public s: Save,
  ) {
    this.made = group(root)
    this.crossing = group(root)
    this.effect = group(root)
    this.spoon = group(root, 2, 0, 49)
    this.stairs = group(root, 0, 6, 0)
    this.bud = group(root)
    for (let i = 0; i < 3; i++) this.stones.push(group(root))
    this.sailplane = paperWing(root, true)
    this.sailplane.position.set(-60.35, this.w.paperY, 36)
    this.sailplane.rotation.y = PI / 2
    w.paper.register(this.sailplane)
    this.mailbox = group(root)
    const v = new Vox()
    for (let j = 0; j < 30; j++) {
      const x = j + 0.5
      v.b(x, -0.14, 0, 1, 0.349, 4.22, j % 2 ? 0xaab7cd : 0xbbc9de)
      for (const a of [-1, 1]) v.b(x, 0.06875, a * 1.99, 1, 0.0685, 0.16, j % 3 ? 0xe9ecf0 : gold)
    }
    v.buildSurface(this.spoon)
    const brackets = new Vox()
    for (let j = 0; j < bookSteps.count; j++) {
      const z = bookSteps.edge - (j + 0.5) * bookSteps.run,
        h = rise * (j + 1)
      // The riser, tread, ribbon and trim share boundaries, never faces.
      v.b(79, h - 0.0975, z, 8.5, 0.195, bookSteps.run, 0xffe3b2)
      v.b(79, h - 0.35, z, 8.66, 0.31, bookSteps.run, j % 2 ? 0xb58458 : 0xc29460)
      v.b(79, h + 0.02175, z, 2.62, 0.0435, bookSteps.run, 0xca5042)
      for (let a of [-1, 1]) {
        v.b(79 + a * 1.12, h + 0.04975, z, 0.11, 0.0125, bookSteps.run, gold)
        if (j % 6 === 1) {
          brackets.b(79 + a * 5.15, h - 0.222, z, 1.8, 0.15, 0.63, 0x965a38)
          brackets.b(79 + a * 5.594, h - 0.0655, z, 0.83, 0.163, 0.68, gold)
          lantern(brackets, 79 + a * 5.594, h + 0.016, z, 0.84)
        }
      }
    }
    v.blocks.push(...brackets.blocks)
    v.buildSurface(this.stairs)
    for (const b of brackets.blocks) b[1] += 6
    w.contacts.include(brackets, 'stair lamps', 4)
    sugar(v, 0, 2)
    w.contacts.include(v, 'sugar', 2)
    v.blocks.length = 0
    sugar(v, 2, 7)
    w.contacts.include(v, 'sugar', 1)
    v.blocks.length = 0
    redMark(v)
    w.contacts.include(v, 'bookmark', 3)
    v.blocks.length = 0
    dryBud(v)
    w.contacts.include(v, 'bud', 5)
    v.blocks.length = 0
    radioButton(v, false)
    w.contacts.include(v, 'switch', 6)
    v.blocks.length = 0
    radioButton(v, true)
    w.contacts.include(v, 'switch', 7)
    v.blocks.length = 0
    w.contacts.seal()
    // The group portrait reuses the double bookmark from the reading nook.
    this.reading = group(root)
    this.reading.visible = false
    this.page = group(this.reading, 0, 0.13, 0)
    for (const side of [-1, 1]) {
      const a = 0.103 * side
      v.b(0.39 * side, 0.021, 0, 0.81, 0.072, 1.04, 0x753753, 0, 0, a)
      v.b(0.382 * side, 0.104, 0, 0.74, 0.118, 0.969, 0xffe7b5, 0, 0, a)
      for (let k = 0; k < 4; k++)
        v.b(
          0.376 * side,
          0.176,
          k * 0.16 - 0.197,
          0.44 + (k % 2 === 0 ? 0.073 : 0),
          0.012,
          0.042,
          0xb78d64,
          0,
          0,
          a,
        )
    }
    v.b(-0.07, 0.164, 0.11, 0.114, 0.025, 1.26, 0xd64f44)
    v.b(-0.07, 0.103, 0.697, 0.125, 0.18, 0.064, 0xb03643)
    v.b(-0.07, 0.027, 0.697, 0.135, 0.062, 0.068, gold)
    // The open book is a foreground subject in both portraits. Keep
    // the spine, pages and cover together throughout the turn.
    v.buildSurface(this.reading)
    v.b(0.36, 0.044, 0, 0.718, 0.027, 0.95, 0xffefd1, 0, 0, 0.106)
    for (let k = 0; k < 4; k++)
      v.b(0.37, 0.063, k * 0.16 - 0.197, 0.428 + (k % 2 === 0 ? 0.09 : 0), 0.011, 0.04, 0xc08c69, 0, 0, 0.106)
    v.buildSurface(this.page)
    for (let j = 0; j < 3; j++) {
      const m = paperWing(root, true)
      m.scale.setScalar(0.183 + j * 0.037)
      this.fleet.push(m)
      m.position.set(-37.52 + j * 0.61, 0, 23.49 - j * 1.28)
      m.rotation.y = 2.57
    }
    letter(v, 0, 0, 0, 1.54)
    v.build(this.mailbox, false)
    glow(this.mailbox, 0, 0, 0, 4.4, 0xffad47, 0.69)
    this.water = group(root)
    for (let i = 0; i < 7; i++)
      v.b(
        0,
        (i - 3) * 0.141,
        0,
        [0.32, 0.63, 0.76, 0.73, 0.51, 0.31, 0.14][i],
        0.15,
        [0.32, 0.63, 0.71, 0.66, 0.5, 0.31, 0.14][i],
        i === 3 ? 0x68d6ee : 0x31b4da,
      )
    v.b(-0.14, 0.062, 0.352, 0.17, 0.17, 0.051, lamp(0xf5fff4))
    v.build(this.water, false)
    glow(this.water, 0, 0, 0.01, 3.7, 0x6acaff, 0.72)
    this.fall = group(root)
    this.cup = group(root)
    this.winds = group(root)
    this.sign = group(root)
    this.needle = group(root, 79, 13.58, -56.84)
    v.b(0, 1.37, 0, 0.18, 2.88, 0.17, 0xdb422d)
    v.b(0, 2.82, 0, 0.28, 0.37, 0.19, lamp(0xff7155))
    v.b(0, 0, 0, 0.62, 0.57, 0.27, gold)
    v.build(this.needle, false)
    // Three distinct wavefronts translate the knock into a readable, silent cue.
    for (let j = 0; j < 3; j++) {
      const g = group(root)
      this.rings.push(g)
      g.visible = false
      for (let k = 0; k < 40; k++) {
        const a = (k * TAU) / 40
        v.b(
          Math.sin(a),
          0,
          Math.cos(a),
          0.137,
          0.027,
          j === 1 ? 0.065 : 0.037,
          lamp(j === 1 ? 0xffd387 : 0xacf6ff),
          a,
        )
      }
      v.build(g, false)
    }
    const r = seed(634)
    for (const [x, z] of secrets) {
      const g = group(root, x, w.get(x, z) + 1.54, z)
      this.coin.push(g)
      sprout(v, 0, 0, 0, 0.96)
      for (let j = 0; j < 24; j++) {
        let a = (j * TAU) / 24
        v.b(0.89 * Math.cos(a), 0.89 * Math.sin(a), 0, 0.09, 0.26, 0.09, j % 3 ? light : 0xe5a447, 0, 0, a)
      }
      v.build(g, false)
      glow(g, 0, 0, 0, 3.63, 0xffa836, 0.59)
    }
    for (let i = 0; i < 3; i++) {
      const [x, y, z] = side[i].at,
        g = group(root, x, y + 1.58, z)
      v.b(0, 0, 0, 1.12, 1.41, 0.17, 0xf7dfaf)
      v.b(0, 0, 0, 0.93, 1.17, 0.22, [0x78955f, 0x9374ad, 0x5391b4][i])
      sprout(v, 0, -0.12, 0.14, 0.53)
      v.build(g)
      this.rewards.push(g)
      glow(g, 0, 0, 0, 3.55, 0xfeb050, 0.54)
    }
    for (let i = 0; i < 2; i++) {
      const g = group(root, 91 + 2 * i, 12.05, -49)
      v.b(0.74, 0, 0, 1.46, 0.65, 0.12, i ? 0xde4941 : 0x5da3b2)
      v.b(1.51, 0, 0, 0.16, 0.45, 0.1, light)
      v.build(g)
      this.flag.push(g)
    }
    // separate moving water highlights and warm tea mist
    for (let i = 0; i < 93; i++) {
      let j = i % 6
      v.b(
        -22 + j * 0.41 + r() * 2.3 - 1.14,
        2.54 * j + 1.1 + r() * 2.36,
        42.534 - j * 0.91,
        0.04 + r() * 0.076,
        0.19 + r() * 0.66,
        0.05,
        lamp(i % 3 ? 0xbfefff : 0x7de6ff),
      )
    }
    v.build(this.fall, false)
    for (let j = 0; j < 25; j++)
      v.cube(-22 + r() * 2.6 - 1.3, r() * 0.49, 42.72 + r() * 0.47, 0.081 + r() * 0.12, 0xf5fefe)
    v.build(this.cup, false)
    for (let j = 0; j < 12; j++) {
      let a = TAU * r(),
        b = 0.5 + r() * 0.94
      v.cube(Math.cos(a) * b, r() * 1.35, Math.sin(a) * b, 0.03 + r() * 0.062, lamp(0xffe8a2))
    }
    v.build(this.effect, false)
    for (let j = 0; j < 78; j++) {
      const z = -34 + r() * 40
      v.b(
        79 + (r() - 0.5) * 14,
        18 - (6 - z) * 0.18 + (r() - 0.5) * 8,
        z,
        0.051,
        0.051,
        r() * 0.53 + 0.23,
        lamp(j % 2 ? 0xffdd84 : 0xfff3c5),
      )
    }
    v.build(this.winds, false)
    for (let j = 0; j < 8; j++) {
      const a = (j * TAU) / 8
      v.b(1.54 * Math.sin(a), 0, 1.54 * Math.cos(a), 0.148, 0.025, 0.148, light)
    }
    v.build(this.sign, false)
    this.refresh()
  }
  bridges(path?: number[], end = false, heard = false) {
    const v = new Vox(),
      s = this.s
    clear(this.crossing)
    clear(this.bud)
    this.budTime = -100
    const tip = new Vox()
    if (path?.length) {
      const k = path.length - 1
      const x = end ? -49 - 1.5 * k : 53 + 2.25 * k
      const z = (end ? 36 : 49) + (path[k - 1] || 0) * (end ? 1.6 : 2.5)
      this.bud.position.set(x, 0, z)
      tip.ox = -x
      tip.oz = -z
    }
    // The two book routes can share the same first steps. Draw each common
    // leaf once, and stagger the slice seams at a branching point.
    const drawn = new Set<string>()
    const book = (rows: number[], layer = 0) => {
      const offset = layer * 0.027
      const seam = layer * 0.018
      for (let [i, row] of rows.entries()) {
        const a = rows[i - 1] || 0
        const key = i + ':' + a + ':' + row
        if (drawn.has(key)) continue
        drawn.add(key)
        const geometry = rows === path && i === rows.length - 1 ? tip : v
        leaf(
          geometry,
          53 + 2.25 * i - seam,
          6 + offset,
          49 + a * 2.5,
          2.25 + (i === 3 ? 2 * seam : 0),
          (row - a) * 2.5,
          i,
          1.64,
          9 + layer,
        )
        if (i === 1)
          flower(
            geometry,
            53 + 2.25 * (i + 0.5),
            6.04 + offset,
            49 + mix(a, row, 0.5) * 2.5 + 1.26,
            0.66,
            0xe3a2ba,
          )
      }
    }
    book(s.route)
    book(s.other, s.route.length ? 1 : 0)
    if (path && !end) book(path, Number(!!s.route.length) + Number(!!s.other.length))
    const list = path && end ? path : s.draftPath
    if (end || s.i >= 18) {
      for (let [i, row] of list.entries()) {
        let prev = list[i - 1] || 0
        leaf(
          path && i === list.length - 1 ? tip : v,
          -49 - 1.5 * i,
          0.12,
          36 + prev * 1.6,
          -1.5,
          (row - prev) * 1.6,
          i,
          1.48,
        )
      }
      if (heard || s.i >= 18)
        for (let k = 0; k < 4; k++) leaf(v, -61 + 1.5 * k, 0.12, 36, 1.5, 0, k + 1, 1.48)
      if (s.stamps & 1 && (heard || s.i >= 18)) {
        leaf(v, -56.84, 0.158, 37.5, 2.48, 0, 1, 1.79, 9, 0.03)
        flower(v, -56.58, 0.17, 36.94, 0.76)
      }
    }
    this.w.leafSurface(v)
    v.buildSurface(this.crossing)
    tip.buildSurface(this.bud)
  }
  refresh() {
    const s = this.s,
      i = s.i,
      v = new Vox()
    clear(this.made)
    for (const m of this.stones) clear(m)
    this.stairs.visible = i >= 8
    this.animatedStep = -1
    this.motion(100)
    if (i < 6) sugar(v, 0, i < 4 ? 7 : 2)
    radioButton(v, i >= 11)
    if (i < 8) redMark(v)
    if (!(s.stamps & 1)) dryBud(v)
    v.build(this.made)
    if (i >= 12)
      for (let j = 0; j < (i < 13 ? 4 : i < 14 ? 8 : 18); j++) {
        let X = 23 - 2 * j
        // Smooth, pale floating slates with just one vein of inlaid light.
        const shift = 0.18 * Math.sin(j * 1.22),
          Z = -38 + shift
        v.b(X, (0.379 + RIVER_LEVEL - 0.08) / 2, Z, 1.9, 0.379 - RIVER_LEVEL + 0.08, 5.19, 0x395a81)
        v.b(X, 0.376, Z, 1.937, 0.162, 4.62, tint(0x99b4ca, 1 + 0.036 * Math.cos(j * 3)))
        for (const a of [-1, 1]) {
          v.b(X, 0.348, Z + a * 2.47, 1.59, 0.198, 0.38, 0x7199b9)
          v.b(X, 0.323, Z + a * 2.76, 1.04, 0.211, 0.32, 0x456c94)
          if (j % 4 === 1 || j % 4 === 2) {
            v.b(X, 0.463, Z + a * 2.43, 0.71, 0.039, 0.114, lamp(0x96f7fb))
            v.b(X, 0.459, Z + a * 2.22, 0.33, 0.036, 0.22, lamp(0xc7faff))
          }
          if (j % 3 === 0) {
            for (let k = -3; k <= 3; k++)
              v.b(
                X + k * 0.45,
                RIVER_LEVEL + 0.024,
                Z + a * (2.88 + 0.38 * Math.cos(k * 0.45)),
                0.44,
                0.03,
                0.067,
                0x6093b1,
              )
          }
        }
        if (j === 3 || j === 7 || j === 17) v.buildSurface(this.stones[j === 3 ? 0 : j === 7 ? 1 : 2])
      }
    if (s.stamps & 2) {
      v.b(64, 6.274, 39, 2.8, 0.091, 1.86, 0xffefcd)
      for (const dx of [-0.97, 0.97]) {
        v.b(64 + dx, 6.324, 39, 0.33, 0.042, 2.93, 0xc63e42)
        v.b(64 + dx, 6.336, 40.41, 0.34, 0.068, 0.14, gold)
      }
    }
    if (s.stamps & 1) {
      leaf(v, -35.51, 0.48, 55, 3.02, 0, 0, 1.51)
      v.cube(-34, 0.21, 55, 0.53, 0x557f42)
      flower(v, -35.12, 0.49, 55, 0.77)
    }
    // connect the pressure plates to the story
    for (let k = 0; k < 81; k++) {
      v.b(
        ((k % 9) - 4) * 0.51,
        6.344,
        -86 + (((k / 9) | 0) - 4) * 0.51,
        0.47,
        0.11,
        0.47,
        s.mask[k] === '1' && i >= 21 ? light : 0xb97349,
      )
    }
    v.buildSurface(this.made)
    this.coin.forEach((a, j) => (a.visible = !(s.stars & (1 << j))))
    this.rewards.forEach((a, j) => (a.visible = i >= side[j].level && !(s.stamps & (1 << j))))
    this.bridges()
  }
  echo(left: number, position: T.Vector3, reduced: boolean) {
    for (let j = 0; j < 3; j++) {
      const g = this.rings[j],
        k = (1.39 - left - j * 0.29) / 0.81
      if ((g.visible = left > 0 && k >= 0 && k < 1)) {
        if (k < 0.25 || !g.userData.started) {
          g.position.copy(position)
          g.position.y += 0.073
          g.userData.started = true
        }
        const r = 0.69 + (0.5 - 0.5 * Math.cos(k * PI)) * (reduced ? 1.16 : 2.97)
        g.scale.set(r, 1, r)
      } else g.userData.started = false
    }
  }
  motion(t: number) {
    const d = t - this.moveTime,
      i = this.s.i,
      n = this.animatedStep
    const theta = i < 6 ? 0 : Math.atan(0.2) * (n === 6 ? smooth(d / 1.24) : 1)
    this.spoon.rotation.z = theta
    this.spoon.scale.x = 1 / Math.cos(theta)
    this.stairs.scale.y = n === 8 ? 0.038 + 0.962 * smooth(d / 1.04) : 1
    for (const [id, stone] of this.stones.entries())
      stone.position.y = n === 12 + id ? -0.47 * (1 - smooth(d / 0.39)) : 0
    const bud = 0.012 + 0.988 * smooth((t - this.budTime) / 0.265)
    this.bud.scale.set(bud, 1, bud)
  }
  step(t: number, i: number, position: T.Vector3, friends?: T.Object3D[]) {
    this.motion(t)
    if (this.reading.visible) this.page.rotation.z = smooth((t - this.pageTime - 0.42) / 0.88) * (PI - 0.21)
    this.fleet.forEach((m, j) => {
      m.visible = !!(this.s.stamps & 4) && i >= 10
      m.position.y = 1.36 + 0.2 * j + 0.14 * Math.sin(t * 1.72 + j)
      m.rotation.z = 0.13 * Math.sin(t * 1.89 + j)
    })
    this.needle.rotation.z =
      i < 11
        ? 0.91 * Math.cos(t * 1.23 + 0.38 * Math.sin(t * 3.14))
        : 0.43 * Math.cos(t * 2.8) + 0.21 * Math.sin(t * 5)
    const at = tasks[i].at
    this.effect.position.set(at[0], at[1] + ((t * 0.74) % 1), at[2])
    this.effect.rotation.y = t * 0.7
    this.effect.visible = i !== 21 && Math.hypot(position.x - at[0], position.z - at[2]) > 3
    this.sign.visible = i !== 21
    if (this.sign.visible) {
      this.sign.position.set(...at)
      this.sign.rotation.y = t * 0.24
      // Ground the eight guide lights on the surface they mark. Let each
      // point dim as a boot crosses it instead of orbiting through ankles.
      const marks = this.sign.children[0] as T.InstancedMesh
      const m = marks.instanceMatrix
      for (let j = 0; j < marks.count; j++) {
        const a = (j * TAU) / 8 + this.sign.rotation.y
        const x = at[0] + 1.54 * Math.sin(a),
          z = at[2] + 1.54 * Math.cos(a)
        const h = this.w.at(x, z, 0.057, false, at[1])
        let size = smooth((Math.hypot(x - position.x, z - position.z) - 0.57) / 0.34)
        if (friends)
          for (const f of friends) {
            if (f.visible) size *= smooth((Math.hypot(x - f.position.x, z - f.position.z) - 0.43) / 0.25)
          }
        const valid = h >= at[1] - 0.269 && h < at[1] + 0.64 && h > -0.22
        const lit = valid && size > 0.004
        m.array[j * 16 + 13] = valid ? h - at[1] + 0.041 : 0
        m.array[j * 16 + 5] = lit ? 0.025 * size : 0
        m.array[j * 16] = m.array[j * 16 + 10] = lit ? 0.148 * size : 0
      }
      m.needsUpdate = true
    }
    // Move the pickup above the ear tips while the player is approaching.
    // The renderer clears it from the sightline after the player passes it.
    const lift = 1 - smooth((Math.hypot(position.x - at[0], position.z - at[2]) - 1.8) / 1.9)
    this.mailbox.scale.setScalar(1 - 0.64 * lift)
    this.water.scale.setScalar(1 - 0.64 * lift)
    this.mailbox.visible = i === 0 || i === 14
    this.mailbox.position.set(at[0], at[1] + 1.53 + lift * 1.25 + 0.13 * Math.cos(t * 2), at[2])
    this.mailbox.rotation.y = (i === 14 ? PI / 2 : 0) + Math.sin(t) * 0.13
    this.water.visible = [2, 4, 16].includes(i)
    this.water.position.set(at[0], at[1] + 1.59 + lift * 1.18 + 0.12 * Math.sin(t * 2.8), at[2])
    this.water.rotation.y = t * 0.72
    this.sailplane.visible = i <= 1
    this.sailplane.position.y = this.w.paperY
    this.cup.position.y = 0.15 * Math.sin(t * 11) + 0.08
    this.fall.position.y = -((t * 3.5) % 1.3)
    this.winds.position.z = -((t * 5) % 4)
    for (let [j, g] of this.coin.entries())
      if (g.visible) {
        g.rotation.y = t * 1.4 + j
        const near =
          1 - smooth((Math.hypot(position.x - g.position.x, position.z - g.position.z) - 0.96) / 1.1)
        g.scale.setScalar(1 - 0.89 * near)
        g.position.y =
          1.54 + 1.61 * near + this.w.get(g.position.x, g.position.z) + 0.21 * Math.sin(2 * t + j)
      }
    for (let [j, g] of this.rewards.entries()) {
      g.rotation.y = t * 1.25
      const near = 1 - smooth((Math.hypot(position.x - g.position.x, position.z - g.position.z) - 0.6) / 1.17)
      g.scale.setScalar(1 - 0.8 * near)
      g.position.y = side[j].at[1] + 1.58 + 1.61 * near + 0.14 * Math.sin(2 * t)
    }
    for (let k = 0; k < 2; k++)
      this.flag[k].rotation.y = ((1 - this.s.flags[k]) * PI) / 2 + 0.19 * Math.sin(t * 3 + k)
  }
}
