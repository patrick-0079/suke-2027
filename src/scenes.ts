import { seed, PI, TAU, secrets, bookStacks } from './lore'
import { Vox, group, tint, lamp, flower, signText, glow, letter } from './vox'
import { Ground } from './land'
import { radioSteps, windowSteps, rise } from './stairs'
import { RIVER_LEVEL } from './river'
const gold = 0xe7a650,
  cream = 0xffefce,
  bark = 0x693731,
  night = 0x342639,
  plum = 0x76466c,
  light = lamp(0xffdb78)
function vine(v: Vox, x: number, y: number, z: number, n: number, r: () => number, rot = 0) {
  const dr = () => 0.68 + r() * 0.42
  for (let i = 0; i < n; i++) {
    const u = Math.round(Math.sin(0.63 * i) * 1.5) * 0.22
    let a = x + u * Math.cos(rot),
      b = z - u * Math.sin(rot),
      h = y - i * 0.28
    v.b(a, h, b, 0.105, 0.4, 0.11, 0x456438)
    let sign = i % 2 === 0 ? -1 : 1,
      s = dr()
    v.b(
      a + sign * 0.21 * Math.cos(rot),
      h,
      b - sign * 0.21 * Math.sin(rot),
      0.56 * s,
      0.45 * s,
      0.38 * s,
      tint(i % 3 ? 0x85a352 : 0x557a48, dr()),
      rot,
      0,
      -sign * 0.42,
    )
    if (r() < 0.16)
      v.cube(
        a + 0.18 * Math.sin(rot),
        h - 0.12,
        b + 0.18 * Math.cos(rot),
        0.3,
        r() > 0.5 ? 0xe5a7eb : 0xefcc83,
      )
  }
}
function pencil(v: Vox, x: number, y: number, z: number, s: number, c: number, tilt = 0) {
  const b = (y1: number, w: number, h: number, col: number) =>
    v.b(x - Math.sin(tilt) * s * y1, y + Math.cos(tilt) * s * y1, z, w * s, h * s, w * s, col, 0, 0, tilt)
  b(3, 1, 6, c)
  b(0.31, 1.03, 0.52, gold)
  b(-0.47, 1, 0.95, 0xba5261)
  b(5.92, 1, 0.18, gold)
  for (let i = 0; i < 5; i++) b(6.12 + i * 0.27, 0.94 - i * 0.177, 0.3, i < 3 ? 0xecc592 : night)
}
function stump(w: Ground) {
  const v = w.props,
    d = w.detail,
    r = seed(9)
  // Inside its rim the old post office still holds six full-sized pencils.
  for (let i = 0; i < 34; i++) {
    const a = (TAU * i) / 34,
      x = -100 + Math.sin(a) * 8,
      z = 13 + Math.cos(a) * 8,
      h = 15 + Math.round(r() * 2),
      c = tint(0x995236, 0.72 + r() * 0.43)
    v.b(x, h / 2 - 0.3, z, 1.65, h + 1, 1.39, c, a)
    w.patch(x, z, 1.7, 1.63, h - 0.25)
    v.b(x, h + 0.23, z, 1.68, 0.38, 1.43, 0xd29757, a)
    if (r() > 0.41) v.b(x, h + 0.59, z, 1.72, 0.45, 1.55, 0xfff3f9, a)
    if (a > 1 && a < TAU - 1 && i % 3 === 0) {
      v.beam([x, h * 0.48, z], [-100 + Math.sin(a) * 11, 0, 13 + Math.cos(a) * 11], 1.79, c)
      // Only the feet of the splayed roots extend beyond the trunk.
      for (const radius of [9.52, 10.69])
        w.patch(
          -100 + Math.sin(a) * radius,
          13 + Math.cos(a) * radius,
          1.77,
          1.77,
          (11.8 - radius) * h * 0.16,
        )
    }
    for (let j = 0; j < 6; j++) {
      let p = (r() - 0.5) * 1.35
      v.b(
        x + Math.sin(a) * 0.71 + Math.cos(a) * p,
        0.76 + r() * (h - 2),
        z + Math.cos(a) * 0.71 - Math.sin(a) * p,
        0.26 + r() * 0.28,
        0.57 + r() * 2.3,
        0.17,
        tint(c, 0.78 + r() * 0.44),
        a,
      )
    }
    if (i % 3 === 1) vine(d, x + Math.sin(a), h + 0.46, z + Math.cos(a), 11 + r() * 18, r, a)
  }
  v.disk(-100, 7.32, 13, 7.56, 14.82, 0x71402e, 0.62)
  for (let i = 0; i < 6; i++) {
    let a = (i * TAU) / 6
    pencil(
      v,
      -100 + Math.sin(a) * 4.9,
      14.76 + r() * 1.17,
      13 + Math.cos(a) * 4.9,
      1.65 + r() * 0.66,
      [0x388ea3, 0xc54b4c, 0xe99f47, 0x915784, 0x508566, 0x4f5598][i],
      (r() - 0.5) * 0.59,
    )
  }
  // Arched front of the hollow.
  w.patch(-100, 22.12, 7.26, 1.97, 6.87)
  for (let i = 0; i < 6; i++) {
    let width = [6.8, 6.8, 6.8, 6, 4.8, 3][i]
    v.b(-100, i + 0.48, 21.48, width + 0.9, 1.02, 2, 0x602f28)
    v.b(-100, i + 0.48, 22.52, width, 1.03, 0.28, 0xaa5a34)
    v.b(-100, i + 0.48, 22.7, width - 0.73, 1.04, 0.11, 0x3c202d)
    v.b(-100, i + 0.48, 22.78, Math.max(0.5, width - 1.48), 1.05, 0.071, 0x85452f)
    v.b(-100, i + 0.48, 22.84, 0.062, 1.016, 0.052, night)
    if (i > 2) v.b(-100, i + 0.37, 22.95, width - 1.81, 0.76, 0.21, light)
  }
  for (const a of [-1, 1]) {
    for (let j = 0; j < 3; j++) {
      const x = -100 + a * (3 - j * 0.83)
      v.b(x, 4.2 + j, 22.63, 1.36, 0.59, 1.33, 0xe69745)
      v.b(x, 4.56 + j, 22.72, 1.46, 0.24, 1.36, 0x95ae59)
      for (let k = 0; k < 2; k++)
        flower(d, x - 0.52 + k * 0.53, 4.69 + j, 23.05, 0.64 + k * 0.1, k ? 0xf5b6b5 : 0xc182d3)
    }
    v.b(-100 + 0.47 * a, 1.89, 22.94, 0.29, 0.33, 0.28, gold)
    v.b(-100 + 3.29 * a, 2.2, 22.8, 0.56, 4.4, 0.71, 0x704029)
    v.b(-100 + 3.25 * a, 2.303, 23.39, 1.07, 0.214, 1.22, bark)
    v.b(-100 + 3.25 * a, 2.002, 23.15, 0.34, 0.49, 0.49, 0xaa5a34)
    w.lantern(-100 + 3.25 * a, 2.41, 23.51, 1.16)
    for (const j of [0, 1]) {
      let x = -100 + a * (j === 0 ? 5.83 : 4.23),
        y = j === 0 ? 5 : 11.86,
        z = j === 0 ? 19.8 : 21
      v.b(x, y, z, 3.36, 3.83, 0.58, bark)
      v.b(x, y, z + 0.31, 2.81, 3.17, 0.23, light)
      for (let i = -1; i <= 1; i += 2) v.b(x + i * 0.53, y, z + 0.53, 0.14, 3.36, 0.21, bark)
      for (let i = 0; i < 2; i++) v.b(x, y + (i - 0.48) * 1.17, z + 0.57, 2.99, 0.14, 0.21, bark)
      v.b(x, y - 1.85, z + 0.43, 4, 0.46, 1.12, 0xa56534)
      v.b(x, y + 2.11, z, 3.91, 0.5, 1.46, 0x53773d)
      v.b(x, y + 2.45, z, 3.46, 0.28, 1.46, 0xe5edfa)
      vine(d, x + 1.36 * a, y - 1.76, z + 0.98, 7 + r() * 7, r)
      glow(w.root, x, y, z + 0.87, 6.3, 0xff9a3e, 0.38)
    }
    // bushes, velvet flowers and firefly lamps framing the paved path
    for (let j = 0; j < 9; j++) {
      let x = -100 + a * (4.51 + r() * 1.35),
        z = 26.94 + j * 0.74,
        h = 0.25 + Math.round(r() * 3) * 0.21
      v.b(x, h / 2, z, 1.24, h, 0.739, tint(0x729449, 0.92 + r() * 0.27))
      for (let k = 0; k < 2; k++)
        flower(
          d,
          x + r() - 0.5,
          h,
          z + (r() - 0.5) * 0.54,
          0.64 + r() * 0.53,
          j % 4 === 1 ? 0xe8aa98 : 0xb79ada,
        )
    }
    for (let j = 0; j < 3; j++)
      w.lantern(-100 + a * (j === 0 ? 3.59 : 3.21), 0, 25.64 + j * 3.5, 0.64, j === 1)
    w.tree(-100 + a * 10, 0, 28, 7.72, 1)
    w.tree(-100 + a * 13, 0, 40.6, 6.2)
  }
  v.b(-100, 7.64, 22.48, 6.88, 2.02, 0.63, 0x592834)
  for (const i of [-1, 1]) v.b(-100, 7.64 + i, 22.51, 7.26, 0.23, 0.78, gold)
  signText(w.root, -100, 7.66, 22.82, 5.71, '树洞邮局')
  v.b(-100, 0.072, 23.35, 3.82, 0.194, 1.21, 0x643333)
  v.b(-100, 1.24, 23.35, 3.58, 2.16, 1.01, bark)
  v.b(-100, 1.61, 23.89, 3.26, 0.88, 0.22, gold)
  v.b(-100, 1.57, 24.02, 2.95, 0.48, 0.13, night)
  v.b(-100, 2.34, 23.31, 3.82, 0.22, 1.18, 0xc27137)
  w.patch(-100, 23.5, 3.66, 1.02, 2.43)
  v.b(-100, 2.44, 23.6, 3.34, 0.048, 0.28, light)
  // The carved envelope sits on the cabinet front. Other letters are
  // slotted into mail trays, resting on a solid shelf above each drawer.
  v.b(-100, 0.657, 23.914, 3.21, 0.883, 0.142, 0x884023)
  for (const i of [-1, 0, 1]) letter(v, -100 + 1.014 * i, 0.664, 24.046, 0.851)
  for (const a of [-1, 1]) {
    const u = -100 + 9 * a
    v.cable([-100, 10.52, 22.37], [u, 7.41, 27.3], 1, 19)
    v.cable([u, 6.39, 27.3], [-100 + a * 14, 4.02, 34.23], 0.95, 13)
    for (let j = 0; j < 3; j++) {
      const x = -100 + a * (4.8 + j * 1.68),
        z = 24.584 + r() * 0.42,
        top = 0.84 + r() * 0.43
      w.solid(x, z, 1.6, 1.46, top, 0xad5d36)
      v.b(x, top - 0.335, z + 0.739, 1.31, 0.49, 0.085, bark)
      v.b(x, top - 0.349, z + 0.798, 0.45, 0.113, 0.11, gold)
      v.b(x, top + 0.32, z - 0.361, 1.55, 0.64, 0.196, 0x864329)
      for (const k of [-1, 1]) v.b(x + k * 0.714, top + 0.167, z, 0.16, 0.334, 0.85, 0xd88b48)
      letter(v, x, top + 0.406, z - 0.177, 1.17)
      v.b(x, top + 0.116, z + 0.38, 1.6, 0.232, 0.18, 0xde9955)
    }
  }
  w.sign(-94.47, 0, 32.37, '纸渡口 →', -0.33)
  // Reading lamp
  const X = -117,
    Z = -4
  w.platforms.disk(X, 0.9, Z, 8, 1.84, plum)
  w.platforms.disk(X, 1.9825, Z, 7, 0.325, gold)
  for (const [radius, top] of [
    [8, 1.82],
    [7, 2.145],
  ]) {
    for (let j = -radius + 0.25; j < radius; j += 0.5)
      w.patch(X, Z + j, 2 * Math.sqrt(radius ** 2 - j ** 2), 0.5, top)
  }
  for (const a of [-1, 1]) {
    v.beam([X + a * 0.8, 2, Z], [X - 9 + a * 0.8, 21, Z + 3], 1.32, bark)
    w.patch(X + a * 0.8 - 0.45, Z + 0.15, 1.47, 1.32, 5.4)
    v.beam([X - 9 + a * 0.8, 21, Z + 3], [X + 6 + a * 0.8, 35, Z + 5], 1.32, 0xb67636)
  }
  for (let i = 0; i < 8; i++)
    v.disk(X + 7, 34 - i * 0.85, Z + 5, 2 + i * 0.76, 0.85, i === 7 ? gold : plum, 0.96)
  v.disk(X + 7, 27.54, Z + 5, 7, 0.24, light)
  glow(w.root, X + 7, 26.25, Z + 5, 24, 0xffb654, 0.79)
  for (const x of [-67, -43]) {
    for (const s of [-1, 1]) {
      w.lantern(x, 0, 36 + s * 3.36, 1, true, 1.1)
      for (let j = 0; j < 4; j++)
        v.b(x + j * (x === -67 ? 1 : -1), 0.32, 36 + s * 3.36, 0.99, 0.64, 0.38, 0x955631)
    }
    v.cable([x, 4.4, 32.64], [x, 4.4, 39.36], 0.46, 20)
  }
  w.sign(-75, 0, 31.9, '纸渡口', -0.74)
  for (let i = 0; i < 11; i++)
    w.platforms.b(-61.123 - i * 0.246, 0.06, 36, 0.236, 0.12, 4.6, tint(0xbd8242, 0.76 + (i % 3) * 0.09))
  // A brass ruler which is too short
  v.b(-62.73, 0.18, 38.31, 4.46, 0.16, 0.66, gold, -0.11)
  for (let i = 0; i < 22; i++)
    v.b(-64.8 + i * 0.2, 0.267, 38.02 + i * 0.022, 0.046, 0.02, i % 5 ? 0.25 : 0.45, bark, -0.11)
}

function teacup(w: Ground) {
  const v = w.props,
    d = w.detail,
    r = seed(206),
    x = -12,
    z = 27
  w.platforms.disk(x, 0.13, z, 17, 0.32, cream, 0.55)
  w.platforms.disk(x, 0.3375, z, 16.8, 0.095, gold, 0.47, 16.2)
  for (let i = 0; i < 15; i++) {
    let radius = 9.45 + 4.06 * Math.sin(i * 0.105)
    v.disk(
      x,
      i === 0 ? 0.825 : i + 0.86,
      z,
      radius,
      i === 0 ? 1.09 : 1.02,
      i === 2 || i === 12 ? gold : i === 13 ? 0xc99054 : tint(0xffe5bf, 0.9 + i * 0.007),
      0.53,
      Math.max(0, radius - 1.45),
    )
    if (i === 14) v.disk(x, i + 1.19, z, radius + 0.33, 0.64, 0xffedc6, 0.49, radius - 1.19)
  }
  v.disk(x, 14.57, z, 12.94, 0.13, 0xe57a2b, 0.62)
  for (let i = 0; i < 12; i++) v.b(x + r() * 12 - 6, 14.66, z + r() * 12 - 6, 1.1 + r(), 0.027, 0.47, light)
  for (let i = 0; i < 13; i++) {
    let a = (PI * i) / 12
    v.b(
      x + 11.26 + 7.8 * Math.sin(a),
      8.37 + 5.01 * Math.cos(a),
      z,
      2.69,
      2.15,
      i === 6 ? 2.445 : 2.36,
      i === 6 ? gold : cream,
    )
  }
  // Restrained repeating ceramic sprigs just below the gold line.
  for (let i = 0; i < 14; i++) {
    const a = (i * TAU) / 14
    for (let k = -1; k <= 1; k++) {
      const b = a + 0.048 * k,
        R = 12.56 + 0.24 * Math.abs(k)
      const X = x + Math.sin(b) * R,
        Z = z + Math.cos(b) * R
      v.b(X, 8.42 + 0.39 * Math.abs(k), Z, 0.5, 1.19, 0.37, k ? 0x6b9468 : 0x94ae72, b, 0, -k * 0.71)
    }
  }
  for (let i = 0; i < 29; i++) {
    let a = (i * TAU) / 29,
      u = x + 13.91 * Math.sin(a),
      b = z + 13.91 * Math.cos(a)
    v.b(u, 15.74, b, 1.18, 0.16, 0.31, gold, a)
    if (i % 3 !== 1) vine(d, u, 15.65, b, 11 + r() * 18, r, a)
  }
  const water = 0x41a6be
  for (let j = 0; j < 6; j++) {
    let y = 2.54 * j,
      u = -22 + j * 0.41,
      b = 40 - j * 0.91
    v.b(u, y + 1, b, 7 - j * 0.53, 2.86, 4, 0x657047)
    v.b(u, y + 2.34, b, 7.4 - j * 0.53, 0.45, 4.21, 0x83a945)
    w.patch(u, b, 7 - j * 0.53, 4.19, y + 2.54)
    w.patch(u, b + 2.18, 2.64, 0.59, y + 2.67)
    for (let s of [-1, 1]) {
      let X = u + s * (2.39 - j * 0.18)
      flower(d, X, y + 2.62, b + 1.44, 1.03 + r() * 0.9)
      v.b(X, y + 2.03, b + 1.82, 0.7, 1.14, 0.49, 0x9fc05a)
    }
    for (let i = -3; i <= 3; i++) {
      let X = u + i * 0.36,
        c = [0x53b6d2, 0x97ddf0, 0x58cae8, 0x41b9c6][(i + 3 + j) % 4]
      v.b(X, y + 1.26, b + 2.23, 0.37, 2.81, 0.53, c)
      v.b(X, y + 2.64, b + 1.06, 0.37, 0.12, 2.61, c)
      v.cube(X, y + 0.17, b + 2.5, 0.55, 0xc1f6ff)
    }
  }
  w.platforms.disk(-22, 0.056, 43, 2.38, 0.152, water, 0.26)
  for (let i = 0; i < 9; i++) v.b(-23 + r() * 2, 0.147, 42.7 + r() * 1.52, 0.47, 0.028, 0.093, lamp(0xacf2ff))
  for (let j = 0; j < 32; j++) {
    let u = -22 - j * 0.7,
      b = 43 - Math.sin(j * 0.055) * 4.62
    w.platforms.b(u, 0.019, b, 0.7, 0.071, 1.18, tint(0x5db9d3, 0.85 + r() * 0.2))
    if (j % 3 === 1) v.b(u, 0.07, b, 0.39, 0.06, 0.79, 0xabddf2)
  }
  w.platforms.disk(-43, 0.07, 38, 1.45, 0.17, water, 0.22)
  w.sign(-27.18, 0, 39.91, '茶雾谷', -0.44)
  w.sign(-32, 0, 50, '歇脚处', PI / 2)
  for (const s of [-1, 1]) {
    for (let j = 0; j < 6; j++) {
      let u = -18 + 2.71 * j,
        b = 47 + Math.min(j, 2) + 2.45 * s
      w.lantern(u, 0, b, 0.51)
      for (let k = 0; k < 4; k++)
        flower(d, u + 0.46 + 0.48 * k, 0, b + r() * 0.61, 0.68 + r() * 0.57, s === 1 ? 0xa972d1 : 0xf6cb69)
    }
  }
  w.tree(-31, 0, 29, 6.1, 1)
  // Three enormous sugar cubes framing the bowl of the spoon
  for (const [u, b, s] of [
    [-5, 53, 2.96],
    [-6, 56, 2.5],
    [-1.63, 54, 2.52],
    [2.87, 44, 2.46],
  ]) {
    w.solid(u, b, s, s, s, 0xffefd7)
    for (let i = 0; i < 34; i++)
      d.b(
        u + r() * s - s * 0.5,
        s + 0.04,
        b + r() * s - s * 0.5,
        0.25,
        0.09,
        0.28,
        r() > 0.5 ? 0xecd8bd : 0xffffff,
      )
  }
  w.platforms.disk(1, 0.093, 48, 4, 0.21, 0x8097ae, 0.23)
  w.platforms.disk(1, 0.254, 48, 3.91, 0.112, 0xc6d0d9, 0.21)
  w.platforms.disk(1, 0.335, 48, 3.82, 0.05, 0xffedd8, 0.23, 3.42)
  w.sign(4.45, 0, 53.16, '银匙径', -2.31)
  // Return sail
  w.platforms.disk(-41, 0.1, 23, 3.67, 0.32, 0xb48055, 0.32)
  w.platforms.disk(-41, 0.278, 23, 3.5, 0.036, gold, 0.32, 3.03)
  for (let s of [1, -1]) w.lantern(-41 + s * 4.37, 0, 21.82, 0.91)
  sail(w, -41, 0, 18.5)
  w.sign(-44.87, 0, 29.21, '升风台', 0.62)
}
function sail(w: Ground, x: number, y: number, z: number) {
  let v = w.props
  // A timber foot and brass collar carry both spars. The rope cleat has
  // the same footprint from all four approaches, including the book mast.
  v.b(x, y + 0.37, z, 1.04, 0.764, 1.04, 0x965635)
  v.b(x, y + 0.204, z, 1.052, 0.092, 1.052, 0xc7834c)
  v.b(x, y + 0.802, z, 1.06, 0.113, 1.06, gold)
  v.b(x, y + 0.936, z, 0.63, 0.177, 0.63, 0x84422d)
  v.b(x, y + 4.516, z, 0.25, 7.38, 0.25, bark)
  w.patch(x, z, 0.25, 0.25, y + 8.21, y, true)
  for (let i = 0; i < 11; i++) {
    let l = 4.28 - i * 0.37
    v.b(x + l / 2 + 0.124, y + 2.84 + i * 0.49, z, l, 0.49, 0.13, i % 4 === 1 ? 0x8eb7d2 : 0xffebcd)
    v.b(
      x - l * 0.315 - 0.124,
      y + 2.84 + i * 0.49,
      z,
      l * 0.63,
      0.49,
      0.11,
      i % 4 === 1 ? 0xf5977b : 0xfff4df,
    )
  }
  v.b(x + 1, y + 8.15, z, 2, 0.76, 0.14, 0xdc5846)
}
function book(
  w: Ground,
  x: number,
  z: number,
  width: number,
  depth: number,
  bottom: number,
  top: number,
  c: number,
  spine = -1,
) {
  const v = w.props,
    h = top - bottom,
    t = Math.min(h / 4, 0.39),
    u = x + ((width - 0.82) * spine) / 2
  v.b(x, bottom + h / 2, z, width - 1.28, h - 0.36, depth - 0.76, 0xf0cf9d)
  for (let j = 1; j < Math.floor((h - t * 2) / 0.33); j++) {
    let Y = bottom + t + 0.33 * j
    v.b(x, Y, z, width - 1.26, 0.046, depth - 0.74, j % 2 ? 0xc08459 : 0xffe8b8)
  }
  for (let i of [-1, 1]) {
    const cover = i === 1 ? w.platforms : v
    cover.b(x, bottom + h / 2 + (i * (h - t)) / 2, z, width, t, depth, c)
    cover.b(u - spine * 0.73, bottom + h / 2 + (i * (h - t)) / 2, z, 0.16, t + 0.021, depth + 0.03, gold)
    for (let s of [-1, 1])
      v.b(
        x + i * (width / 2 - 0.52),
        bottom + h / 2 + (s * (h - t)) / 2,
        z + spine * (depth / 2 - 0.51),
        1.09,
        t + 0.02,
        1.09,
        gold,
      )
  }
  v.b(u, bottom + h / 2, z, 1.58, h - 0.04, depth - 0.04, c)
  for (const q of [-1, 1]) {
    v.b(u + spine * 0.801, bottom + h / 2 + q * (h * 0.5 - 0.37), z, 0.09, 0.096, depth - 0.93, 0xd7a058)
    v.b(x, bottom + h / 2 + q * (h * 0.5 - 0.16), z, width - 0.83, 0.097, depth + 0.039, tint(c, 1.23))
  }
  v.b(u + spine * 0.84, bottom + h / 2, z, 0.12, h * 0.59, depth * 0.33, tint(c, 0.66))
  v.b(u + spine * 0.94, bottom + h / 2, z, 0.11, h * 0.33, h * 0.33, 0xdd9a4b, 0, PI * 0.25)
  for (let j of [-1, 1, -0.86, 0.86])
    v.b(
      u,
      bottom + h / 2,
      z + j * (depth * 0.5 - 0.84),
      1.68,
      h + 0.05,
      Math.min(0.32, (depth * 0.5 - 0.84) * 0.13),
      gold,
    )
  // The spine and both covers form one binding. Close the tiny gap
  // behind the lip of the cover, including on stacked books.
  w.bindings.b(x, bottom + h / 2, z, width, h, depth, c)
  if (!(z === 79 && x === 114 && bottom > 6)) w.patch(x, z, width, depth, top)
}
function library(w: Ground) {
  let v = w.props,
    r = seed(801)
  book(w, 42.5, 49, 21, 14, 0, 3, 0x60704d)
  book(w, 42.5, 49, 21, 14, 3, 6, plum)
  book(w, 76, 49, 28, 14, 0, 2.8, 0x71416c, 1)
  book(w, 76, 49, 28, 14, 2.8, 6, 0xa03d3b, 1)
  // The stamp book abuts the red cover at z=42. A slit between their
  // spines used to let the boots drop through while trapping both shoulders.
  book(w, 64.5, 39.125, 5, 5.75, 0, 6, 0x425288, 1)
  // The high balcony and two enormous page towers.
  for (let i = 0; i < 5; i++)
    book(
      w,
      79,
      10,
      20,
      16,
      i * 3.6,
      (i + 1) * 3.6,
      [0x456150, 0x643857, 0x82443e, 0x455f7c, 0x644878][i],
      i % 2 ? 1 : -1,
    )
  for (const [x, z, h, a, b] of bookStacks) {
    for (let i = 0; i < h; i++)
      book(
        w,
        x,
        z,
        a - i * 0.42,
        b - i * 0.3,
        i * 3.3,
        (i + 1) * 3.3,
        [0x974339, 0x4e785f, 0x455d8a, 0x974c65, 0x634177][(i + h) % 5],
      )
    for (let j = 0; j < 5; j++)
      vine(w.detail, x - a * 0.41 + r() * a * 0.84, h * 3.3, z + (b - h * 0.3) * 0.5 + 0.49, 6 + r() * 23, r)
    w.lantern(x, h * 3.3, z + b * 0.41, 0.96, true)
  }
  for (let side of [-1, 1]) {
    for (let i = 0; i < 2; i++) {
      let X = i === 0 ? 42.5 : 76,
        W = i === 0 ? 19.5 : 26.5
      v.b(X, 6.03, 49 + side * 5.89, W, 0.08, 0.21, gold)
      for (let j = 0; j < 4; j++) {
        let u = X + ((j - 1.5) * W) / 3
        // Keep the landing light clear of the second unfolded tread.
        const lightX = side === -1 && i === 1 && j === 2 ? 86.53 : u
        w.lantern(lightX, 6.05, 49 + side * 5.89, 0.88, j === 1)
        vine(w.detail, u, 5.98, 49 + side * 7.1, 5 + r() * 12, r, side === 1 ? 0 : PI)
      }
    }
    v.b(79 + side * 8.65, 18.07, 10, 0.2, 0.14, 13, gold)
    for (let j = 0; j < 3; j++) w.lantern(79 + side * 8.41, 18, 4 + 5.9 * j, 0.78, true)
  }
  // Gilt edges of a spread book, and two receipts in lieu of an obvious path
  for (let i = 0; i < 20; i++) {
    const x = 36.55 + i * 0.79
    for (let s of [-1, 1]) {
      const h = Math.sin((i / 19) * PI) * 0.18
      w.platforms.b(x, 6.08 + h, 49 + s * 1.9, 0.79, 0.19, 3.74, 0xffe7bb)
      if (i % 5) w.platforms.b(x, 6.19 + h, 49 + s * 2, 0.15, 0.022, 0.86 + r() * 1.42, 0xdcb587)
    }
  }
  w.platforms.disk(51, 6.26, 49, 1.83, 0.26, 0x885738, 0.203)
  w.platforms.disk(51, 6.405, 49, 1.73, 0.03, 0xc88a43, 0.17, 1.52)
  w.sign(49, 6, 45.41, '书山土座', -1.04)
  w.platforms.b(69, 6.065, 49, 3, 0.13, 14.2, 0xe04a37)
  v.b(69, 3.65, 56.14, 2.98, 4.98, 0.23, 0xd73739)
  for (let i of [-1, 1]) {
    w.platforms.b(69 + i * 1.26, 6.14, 49, 0.11, 0.024, 13.97, gold)
    v.b(69 + i * 1.26, 3.75, 56.27, 0.11, 4.74, 0.031, gold)
  }
  v.b(64, 6.13, 39, 3.53, 0.23, 3.33, 0xffdc96)
  sail(w, 73, 18, 11)
  w.sign(84.6, 18, 10, '乘风口', -0.46)
  for (let i = 0; i < 5; i++) v.b(79, 18.035, 3.3 + i * 1.19, 6.27, 0.068, 1, 0x88a2bc)
}

function radio(w: Ground) {
  const v = w.props,
    d = w.detail,
    r = seed(33),
    X = 79,
    Z = -62
  for (let i = 0; i < 3; i++)
    w.solid(
      79,
      -56,
      40 - i * 0.3,
      44 - i * 0.3,
      (i + 1) * 3,
      [0x453458, 0x5c4261, 0x423857][i],
      3 * i,
      w.platforms,
    )
  for (let j = 0; j < 3; j++) v.b(79, 2.62 + j * 3, -56, 40.17 - 0.3 * j, 0.15, 44.11 - 0.3 * j, gold)
  for (const s of [-1, 1]) {
    // amber edge guides
    v.b(79 + s * 18.63, 9.04, -56, 0.2, 0.09, 40, gold)
    for (let k = 0; k < 5; k++) {
      let x = 79 + s * 17.96,
        z = -38 - k * 9 - (s === 1 && k === 1 ? 2.7 : 0)
      // Keep the sagging light string above the courier's ears.
      w.lantern(x, 9, z, 0.97, true, 2.478)
      if (k < 4) v.cable([x, 14, z], [x, 14, -38 - (k + 1) * 9 - (s === 1 && k === 0 ? 2.7 : 0)], 0.61, 19)
    }
  }
  // Wide polished eastern steps.
  for (let i = 0; i < radioSteps.count; i++) {
    const y = 9 - i * rise,
      x = radioSteps.edge - (radioSteps.count - i - 0.5) * radioSteps.run,
      left = i === 0 ? 98.7 : x - radioSteps.run / 2,
      right = x + radioSteps.run / 2
    w.platforms.b(
      (left + right) / 2,
      (y - 0.25) / 2,
      -48,
      right - left,
      y + 0.25,
      7.9,
      i % 3 ? 0x6c4d5c : 0xaa7051,
    )
    w.patch(x, -48, 0.61, 7.9, y, -0.25)
    if (i % 7 === 0)
      for (const s of [-1, 1]) {
        const u = i === 0 ? 98.89 : x
        w.platforms.b(u, y - 0.132, -48 + 4.87 * s, 0.59, 0.24, 1.86, 0x834957)
        w.platforms.b(u, y - 0.008, -48 + 5.418 * s, 0.64, 0.044, 0.66, gold)
        w.lantern(u, y + 0.014, -48 + 5.418 * s, 0.71)
      }
  }
  for (let i = 0; i < 4; i++) {
    w.platforms.disk(X, 9 + i * 0.8 + 0.4, Z, 11 - i * 0.52, 0.8, i === 1 ? gold : plum, 0.5)
  }
  for (let i = -9; i <= 9; i++) w.patch(X, Z + i, Math.sqrt(11 * 11 - i * i) * 2, 1.1, 12.1)
  // A working red power key
  v.b(X, 9.39, -47.61, 4.7, 0.8, 3.62, 0x77313d)
  v.b(X, 9.89, -47.61, 4.7, 0.2, 3.62, gold)
  w.patch(X, -47.61, 4.7, 3.62, 9.99)
  for (const s of [-1, 1]) {
    v.b(X + s * 8, 20.85, Z, 1.73, 17.33, 2.86, 0x93603b)
    v.b(X + s * 8, 29.22, Z, 2.13, 3.7, 4.04, 0xdd9d4c)
    v.b(X + s * 7.01, 29.17, Z, 4, 2.17, 2.23, 0x5d393c)
  }
  v.b(X, 15.27, Z, 13, 6.6, 9, 0x2a253a)
  v.b(X, 13.21, Z + 4.61, 11.6, 0.3, 0.45, 0xbb6e37)
  for (let k of [-1, 1]) {
    v.b(X + k * 6.07, 15.4, Z + 4.6, 0.19, 5.24, 0.42, gold)
    v.b(X + k * 5.61, 27.75, Z + 4.27, 0.29, 15.54, 0.77, 0x9c7445)
    v.b(X + k * 8.01, 23.1, Z + 1.5, 0.37, 9.68, 0.11, 0xeec081)
    for (let i = 0; i < 4; i++) v.b(X + k * (5.6 - i * 0.2), 9.03, -40.76 - i * 1.79, 0.18, 0.075, 1.49, gold)
  }
  for (let i = 0; i < 34; i++) {
    let u = (i - 16.5) / 16.5
    v.b(
      X + u * 5.26,
      13.58 + 1.22 * Math.cos((u * PI) / 2),
      Z + 4.61,
      0.26,
      2.14 + Math.cos((u * PI) / 2) * 1.59,
      0.18,
      light,
    )
    if (i % 3 === 1)
      v.b(X + u * 5.26, 14.19 + 1.92 * Math.cos((u * PI) / 2), Z + 4.79, 0.15, 0.66, 0.11, bark)
  }
  v.b(X, 13.57, Z + 4.94, 1.36, 0.66, 0.51, 0xaa6141)
  glow(w.root, X, 14.3, Z + 5, 11, 0xffb137, 0.48)
  for (let i = 0; i < 17; i++) {
    let c = i < 3 || i >= 14 ? Math.abs(i - 8) - 5 : 0,
      width = 13 - c * 1.66,
      z = 8 - c * 0.72
    v.b(X, 20.01 + i * 1.22, Z, width, 1.23, z, 0x2b2035)
    if (i % 2 === 0) v.b(X, 20.01 + i * 1.22, Z, width + 0.41, 0.85, z + 0.49, i === 8 ? gold : 0xffdbab)
  }
  for (const s of [0, 1, -1])
    v.b(X + s * 4.49, 29.81, Z + 4.19, 1.05, 19.23 - Math.abs(s) * 2, 0.74, 0xf1bc79)
  // A recessed enamel nameplate fixes the lettering to the radio plinth.
  v.b(X, 11.07, -51.88, 6.96, 1.677, 1.72, 0x77313d)
  for (let edge of [-1, 1]) {
    v.b(X, 11.07 + edge * 0.799, -51.012, 6.99, 0.105, 0.105, gold)
    v.b(X + edge * 3.194, 11.08, -51.005, 0.105, 0.105, 0.121, 0xf8d786)
  }
  signText(w.root, 79, 11.046, -50.99, 5.85, '风口电台')
  for (let i = 0; i < 28; i++) {
    let x = 61 + r() * 35,
      z = -76 + r() * 40
    if (Math.abs(x - X) > 11.4 && Math.abs(z + 49) > 3 && Math.abs(z + 38) > 2)
      for (let j = 0; j < 6; j++) flower(d, x + r(), 9, z + r(), 0.74 + r() * 0.81, 0xb98bda)
  }
  // glowing airline rings
  // Centre each gate on the actual arcing flight and allow for the height
  // of the courier, rather than aiming the feet at a sloping straight line.
  for (const [z, y] of [
    [-6, 18.69],
    [-18, 16.58],
    [-30, 13.43],
  ]) {
    for (let j = 0; j < 40; j++) {
      let a = (j * TAU) / 40
      v.b(
        79 + 4.24 * Math.cos(a),
        y + 4.24 * Math.sin(a),
        z,
        0.139,
        0.69,
        0.18,
        j % 5 === 0 ? lamp(0xfffaf1) : light,
        0,
        0,
        a,
      )
      if (j % 5 === 0) v.cube(79 + 4.53 * Math.cos(a), y + 4.53 * Math.sin(a), z, 0.32, light)
    }
  }
  // moving air and bent grasses by the vane
  for (let s of [-1, 1]) {
    v.b(92 + s, 10.68, -49, 0.12, 3.47, 0.12, gold)
    v.cube(92 + s, 12.51, -49, 0.3, light)
    w.patch(92 + s, -49, 0.12, 0.12, 12.66, 9, true)
  }
  w.sign(88.6, 9, -48.31, '对风旗', -0.49)
}
function shore(w: Ground) {
  let v = w.props
  // Headphones, each ear cup wider than the player can see across.
  const pond = w.pond
  for (let i = -11; i <= 10; i++) {
    pond.b(6, RIVER_LEVEL - 0.12, -37.5 + i, 36, 0.24, 1, tint(0x254879, 0.95 + 0.06 * Math.sin(i * 4)))
    for (let j = 0; j < 4; j++) {
      let x = 6 + Math.sin(i * 25 + j * 34) * 16
      pond.b(
        x,
        RIVER_LEVEL + 0.012,
        -37.5 + i,
        0.061,
        0.03,
        0.19 + Math.abs(Math.cos(i * 2 + j * 3)) * 0.97,
        lamp(j % 3 ? 0x5987b2 : 0x6da7ce),
      )
    }
  }
  for (let s of [-1, 1]) {
    for (let i = 0; i < 6; i++)
      v.b(
        6,
        i ? 0.72 + i * 1.09 : 0.45,
        -38 + s * (12.14 + Math.sin((i / 5) * PI)),
        39 + i * 0.53,
        i ? 1.09 : 1.63,
        3.1,
        i === 2 ? 0x9a614e : i === 4 ? 0x493553 : 0x43304c,
      )
    w.patch(6, -38 + 13 * s, 40.2, 4.29, 6.79)
    for (let k = 0; k < 13; k++) {
      const u = -12 + 3 * k
      v.b(u, 3.54, -38 + s * 11.21, 2.86, 4.56, 0.83, k % 2 ? 0x584461 : 0x533e5b)
      v.b(u, 5.98, -38 + s * 10.81, 2.74, 0.37, 0.64, 0x92604e)
      v.b(u, 0.94, -38 + s * 10.25, 2.79, 0.183, 0.74, 0x294367)
      if (k % 2 === 1) v.b(u, 0.7, -38 + s * 10.09, 1.13, 0.072, 0.78, lamp(0x63accd))
    }
    v.b(6, 6.62, -38 + s * 10.87, 40, 0.22, 0.48, 0xc88a5c)
    for (let j = 0; j < 4; j++) {
      let X = 6 + 20 * s
      v.b(X, 2.1, -38 + (j < 2 ? -1 : 1) * (8 + (j % 2) * 1.56), 3, 4.2, 1.86, plum)
      w.patch(X, -38 + (j < 2 ? -1 : 1) * (8 + (j % 2) * 1.56), 3, 1.86, 4.2)
    }
    for (let i = 0; i < 9; i++) {
      let x = -11.5 + i * 4.5
      w.lantern(x, 6.715, -38 + s * 12.77, 0.7)
    }
    // Encircling padded headband. The open sides are the route across the bowl.
    for (let i = 0; i <= 32; i++) {
      let a = ((i + 0.5) / 33) * PI,
        u = 6 + 21.42 * Math.cos(a),
        h = 3 + 23.7 * Math.sin(a)
      v.b(u, h, -38 + s * 11.75, 2.34, 2.41, 2.83, 0x423454, 0, 0, a)
      v.b(u + 1.19 * Math.cos(a), h + 1.19 * Math.sin(a), -38 + s * 11.75, 0.19, 2.42, 2.94, gold, 0, 0, a)
      if (i % 3 === 1) v.b(u, h, -38 + s * 11.75, 2.45, 0.34, 2.95, 0x6f5266, 0, 0, a)
    }
  }
  // A sheathed lead between the radio socket and the east earcup.
  // Short overlaps take up the angle at every bend. The ferrules slip over
  // the dark insulation, so there is no open cut or flashing shared face.
  const wireZ = -34.44
  const cord = (j: number) => [59.51 - j * 1.77, 0.337 + 9.36 * (1 - j / 18) ** 1.71]
  for (let i = 0; i < 18; i++) {
    const [x, y] = cord(i),
      [u, h] = cord(i + 1)
    const pitch = Math.atan2(y - h, x - u)
    v.b(
      (x + u) / 2,
      (y + h) / 2,
      wireZ,
      Math.hypot(x - u, y - h) + 0.054,
      0.665,
      i % 2 ? 0.668 : 0.665,
      0x392642,
      0,
      0,
      pitch,
    )
    if (i === 0 || i === 7 || i === 14)
      v.b((x + u) / 2, (y + h) / 2, wireZ, i === 0 ? 1.32 : 0.81, 0.745, 0.748, gold, 0, 0, pitch)
  }
  v.b(59.46, 9.38, wireZ, 0.98, 1.64, 1.09, plum)
  v.b(59.46, 10.155, wireZ, 1.02, 0.135, 1.12, gold)
  v.b(27.207, 0.352, wireZ, 1.074, 0.73, 0.75, 0x392642)
  v.b(26.97, 0.357, -32.568, 0.674, 0.687, 3.04, 0x392642)
  v.b(26.97, 0.387, -31.4, 0.84, 0.802, 0.97, gold)
  v.b(26.97, 0.5, -31.033, 1.01, 1.05, 0.45, plum)
  w.sign(26.5, 0, -42.56, '静音海', 1.22)
  for (let j = 0; j < 11; j++) {
    const x = j * 3.37 - 11.1,
      z = -38 + (j % 2 === 0 ? -1 : 1) * (5.7 + Math.sin(j * 23) * 1.6)
    const col = j % 2 ? 0x78b5ca : 0xb7b4dd
    pond.disk(x, RIVER_LEVEL + 0.053, z, 0.79, 0.107, 0x447990, 0.23)
    for (let k = 0; k < 4; k++)
      pond.b(
        x + Math.sin(k * 1.57) * 0.27,
        RIVER_LEVEL + 0.17,
        z + Math.cos(k * 1.57) * 0.27,
        0.37,
        0.29,
        0.42,
        col,
        k * 1.57,
      )
    pond.cube(x, RIVER_LEVEL + 0.36, z, 0.23, lamp(0xffe888))
  }
  for (let i = 0; i < 5; i++) {
    let X = 24.6 + i * 0.63
    w.platforms.b(X, 0.06, -38, 0.59, 0.12, 6.72, 0x896553)
  }
  for (let i = 0; i < 5; i++) {
    let X = -12.55 - i * 0.63
    w.platforms.b(X, 0.06, -38, 0.59, 0.12, 6.72, 0x896553)
  }
  for (const x of [-14, 26])
    for (const s of [-1, 1]) {
      w.platforms.b(x, 0.06, -38 + 3.88 * s, 0.85, 0.12, 1.04, 0x896553)
      w.lantern(x, 0.12, -38 + 4.08 * s, 0.71)
    }
}
function sill(w: Ground) {
  const v = w.props,
    r = seed(915)
  for (let i = 0; i < 3; i++)
    w.solid(
      0,
      -87,
      52 - i * 0.21,
      25.6 - i * 0.25,
      2 + i * 2,
      [0x733a3d, 0x9a5639, 0x704340][i],
      i * 2 - 0.1,
      w.platforms,
    )
  for (let i = 0; i < windowSteps.count; i++) {
    const z = windowSteps.edge - (windowSteps.count - i - 0.5) * windowSteps.run,
      top = 6 - rise * i,
      back = i ? z - windowSteps.run / 2 : -74.45,
      front = z + windowSteps.run / 2
    w.platforms.b(
      0,
      (top - 0.21) / 2,
      (back + front) / 2,
      12,
      top + 0.21,
      front - back,
      i % 3 === 0 ? 0xc48447 : 0xb66b41,
    )
    w.patch(0, z, 12, 0.71, top, -0.21)
  }
  for (let s of [-1, 1]) {
    for (let i = 0; i < 3; i++) {
      // Mount the lights beside the steps so the entire flight stays clear.
      const x = s * 7.26,
        y = 6 - i * 2.1,
        z = -74 + i * 4.83
      w.platforms.b(s * 6.85, y / 2, z, 1.7, y, 0.69, 0x995538)
      w.patch(s * 6.85, z, 1.7, 0.69, y, 0)
      w.lantern(x, y, z, 0.85, true)
    }
    for (let i = 0; i < 6; i++) {
      const X = s * (5 + i * 3.85)
      w.lantern(X, 6, -94.25, 0.86)
      v.b(X, 6.31, -95.27, 3.85, 0.64, 1.5, 0xffefeb)
      for (let j = 0; j < 12; j++)
        flower(w.detail, X + r() * 3 - 1.5, 6.6, -95 - r() * 0.78, 0.81 + r() * 0.87)
    }
    // Tall frosted north window and velvet drapes
    v.b(s * 25, 28, -98, 2.5, 67, 2.5, bark)
    v.b(s * 26, 24, -97.6, 4.6, 56, 1.63, 0x6e3859)
    w.patch(s * 25, -98, 2.5, 2.5, 61.5)
    w.patch(s * 26, -97.6, 4.6, 1.63, 52)
    for (let j = 0; j < 13; j++) {
      v.b(
        s * (24.3 - j * 0.64),
        48 + j * 0.27,
        -97.14,
        0.64,
        37 - j * 0.72,
        j % 2 ? 1.72 : 1.34,
        j % 2 ? plum : 0x7a3952,
      )
    }
    v.cable([s * 24.25, 28, -97], [0, 43, -97], 4, 62)
    for (let j = 0; j < 5; j++) {
      let x = 11 + j * 2
      w.platforms.b(s * x, 6.14, -82.92, 1.94, 0.28, 9.36, 0x885438)
      if (j % 2) w.lantern(s * x, 6.28, -86, 1.12, true)
    }
  }
  v.b(0, 44, -98, 57, 2.67, 2.67, bark)
  w.platforms.b(0, 6.18, -97.673, 52, 0.44, 3.066, 0xf7f5fd)
  w.platforms.disk(0, 6.08, -86, 4.32, 0.17, 0xc07b42, 0.21)
  w.platforms.disk(0, 6.2825, -86, 4.18, 0.235, 0x633953, 0.21)
  w.platforms.disk(0, 6.4175, -86, 4, 0.035, 0xecbc5e, 0.21, 3.78)
  for (let j = 0; j < 32; j++) {
    let a = (j * TAU) / 32
    v.b(3.44 * Math.sin(a), 6.402, -86 + 3.44 * Math.cos(a), 0.18, 0.012, 0.18, light)
  }
  w.sign(10.32, 6, -81.2, '月盘', -0.59)
}

// The four faces of each snowy bough carry their own short length of cord.
type OutpostPoint = import('./lore').Triple
function garlandFir(w: Ground, x: number, y: number, z: number) {
  const v = w.props
  w.tree(x, y, z, 15)
  for (let tier = 0; tier < 3; tier++) {
    const width = 15 * 0.31 * (2.21 - tier * 0.485),
      h = y + 15 * (0.34 + 0.169 * tier)
    for (let side = 0; side < 4; side++) {
      const a = (side * PI) / 2
      const at = (u: number, lift: number, out: number): OutpostPoint => [
        x + Math.cos(a) * u + Math.sin(a) * out,
        h + lift,
        z - Math.sin(a) * u + Math.cos(a) * out,
      ]
      const reach = width * 0.5 + 0.14
      let last = at(-width * 0.28, 0.04, reach - 0.28)
      for (let j = -2; j <= 2; j++) {
        const point = at(j * width * 0.14, j * j * 0.15 - 0.68, reach)
        v.beam(last, point, 0.065, 0x8a6239)
        if (j % 2 === 0) {
          const [u, b, t] = point
          v.b(u, b - 0.12, t, 0.11, 0.28, 0.11, gold)
          v.cube(u, b - 0.37, t, 0.36, lamp([0xffcf64, 0xff9a80, 0xfff4b5][(tier + side + j + 2) % 3]))
        }
        last = point
      }
      v.beam(last, at(width * 0.28, 0.04, reach - 0.28), 0.065, 0x8a6239)
    }
  }
  v.b(x, y + 16.68, z, 0.23, 1.18, 0.23, gold)
  v.b(x, y + 17.49, z, 1.12, 1.12, 0.43, lamp(0xffcb57), 0, 0, PI / 4)
  v.b(x, y + 17.49, z, 0.42, 2.14, 0.38, light)
  v.b(x, y + 17.49, z, 2.07, 0.41, 0.39, light)
  glow(w.root, x, y + 17.49, z + 0.24, 3.3, 0xffc758, 0.52)
}

function villageTower(w: Ground, x: number, z: number, beacon: boolean) {
  const v = w.props,
    roof = beacon ? 0xb04b46 : 0x476a6e,
    frame = beacon ? 0x424361 : 0x834b3a
  // Symmetric courses with no overlap between successive colour bands.
  const course = (y: number, radius: number, h: number, color: number) =>
    v.disk(x, y, z, radius, h, color, (2 * radius) / Math.ceil(radius * 3.25))
  for (let j = 0; j < 9; j++) {
    const radius = 4.2 - j * 0.24,
      h = j * 1.55 + 0.775
    course(h, radius, 1.55, beacon && j % 4 < 2 ? 0xc05246 : 0xffe5bd)
    if (j === 2 || j === 4 || j === 6)
      for (const side of [-1, 1]) {
        const u = x + side * radius
        v.b(u, h, z, 0.33, 1.31, 1.08, frame)
        v.b(u + side * 0.19, h, z, 0.13, 1.02, 0.8, light)
        v.b(u + side * 0.26, h, z, 0.08, 1.08, 0.09, frame)
        v.b(u + side * 0.21, h - 0.62, z, 0.36, 0.16, 1.36, cream)
      }
    if (j === 3 || (beacon && j === 6)) {
      v.b(x, h, z + radius, 1.24, 1.37, 0.35, frame)
      v.b(x, h, z + radius + 0.19, 0.89, 1.04, 0.12, light)
      v.b(x, h, z + radius + 0.255, 0.11, 1.11, 0.08, frame)
      v.b(x, h - 0.6, z + radius + 0.15, 1.53, 0.21, 0.46, cream)
    }
  }
  w.patch(x, z, 7.64, 7.54, 15.2)
  course(0.17, 4.34, 0.4, frame)
  const front = z + 4.23
  v.b(x, 1.19, front - 0.12, 1.97, 2.45, 0.59, frame)
  v.b(x, 2.47, front - 0.17, 1.48, 0.48, 0.56, frame)
  for (let i = -2; i <= 2; i++) {
    const h = 2.44 - 0.12 * Math.abs(i)
    v.b(x + i * 0.307, h / 2, front + 0.19, 0.287, h, 0.12, i % 2 ? 0x995644 : 0xb16845)
  }
  v.b(x, 1.81, front + 0.27, 0.58, 0.58, 0.11, gold, 0, 0, PI / 4)
  v.b(x, 1.81, front + 0.34, 0.39, 0.39, 0.09, light, 0, 0, PI / 4)
  v.cube(x + 0.48, 0.96, front + 0.29, 0.16, gold)
  course(14.16, 2.99, 0.46, frame)
  course(14.46, 3.12, 0.14, gold)
  course(15.43, 2.15, 1.8, lamp(beacon ? 0xffdf82 : 0xffb96b))
  for (let j = 0; j < 8; j++) {
    const a = (j * TAU) / 8
    v.b(x + 2.31 * Math.sin(a), 15.42, z + 2.31 * Math.cos(a), 0.22, 1.94, 0.24, frame, a)
  }
  for (let j = 0; j < 5; j++) course(16.54 + j * 0.48, 3.42 - j * 0.64, 0.48, j === 0 ? frame : roof)
  v.b(x, 18.98, z, 0.27, 1.2, 0.27, gold)
  v.cube(x, 19.68, z, 0.52, light)
  glow(w.root, x, 15.36, z + 2, 12, 0xffb44e, 0.76)
  if (beacon) {
    let last: OutpostPoint = [x, 15.29, z + 2.79]
    for (let i = 1; i <= 12; i++) {
      const a = (i * TAU) / 12,
        u = x + Math.sin(a) * 2.79,
        b = z + Math.cos(a) * 2.79
      v.b(u, 14.9, b, 0.11, 0.85, 0.11, frame)
      v.beam(last, [u, 15.29, b], 0.14, frame)
      last = [u, 15.29, b]
    }
    return
  }
  // The fixed bearing bites into the stone and reaches inside the moving hub.
  v.b(x, 11, z + 3.58, 0.83, 0.83, 3.12, bark)
  v.b(x, 11, z + 2.72, 1.61, 1.61, 0.67, frame)
  v.b(x, 11, z + 3.13, 1.28, 1.28, 0.21, gold)
  const wheel = group(w.root, x, 11, z + 5),
    p = new Vox()
  for (let k = 0; k < 4; k++) {
    const a = (PI * k) / 2,
      c = Math.cos(a),
      s = Math.sin(a)
    p.b(c * 4.13, s * 4.13, 0, 7.34, 0.33, 0.29, bark, 0, 0, a)
    for (let i = 0; i < 9; i++) {
      const u = 2.1 + i * 0.64,
        h = 1.13 + i * 0.113,
        b = h / 2 + 0.091
      p.b(c * u - s * b, s * u + c * b, 0, 0.62, h, 0.155, i === 1 || i === 7 ? 0xe77651 : cream, 0, 0, a)
    }
  }
  p.b(0, 0, 0.21, 1.53, 1.53, 0.88, frame)
  p.b(0, 0, 0.68, 1.21, 1.21, 0.21, gold)
  p.cube(0, 0, 0.83, 0.55, roof)
  p.build(wheel)
  w.spinner.push({ g: wheel, rate: 0.23 })
}

function yarnBasket(w: Ground, x: number, z: number) {
  const v = w.props
  for (let i = -6; i <= 6; i++) {
    const radius = Math.sqrt(1 - (i * i) / 45) * 4.99
    v.disk(x, 4.63 + i * 0.72, z, radius, 0.72, i % 3 ? 0xaf537a : 0xd57192, 0.5)
  }
  w.patch(x, z, 9.3, 8.9, 9.75)
  // Paired skeins wind diagonally around the ball, with a loose end on the snow.
  for (const sign of [-1, 1])
    for (const offset of [-0.77, 0, 0.77]) {
      let prev: OutpostPoint | undefined
      for (let i = 0; i <= 24; i++) {
        const a = (i * TAU) / 24,
          r = sign < 0 ? 5.03 : 5.15,
          u = Math.sin(a) * r,
          point: OutpostPoint = [
            x + u * 0.78 + sign * offset * 0.626,
            4.63 + sign * u * 0.626 - offset * 0.78,
            z + Math.cos(a) * r,
          ]
        if (prev) v.beam(prev, point, 0.29, sign < 0 ? 0xf49aa6 : 0xd982a4)
        prev = point
      }
    }
  for (const s of [-1, 1]) {
    const end: OutpostPoint = [x + s * 4.22, 14.14, z + 0.51 * s]
    v.beam([x + s * 0.54, 6, z + 0.51 * s], end, 0.38, gold)
    v.cube(...end, 0.79, 0xbb593e)
    v.cube(end[0], end[1] + 0.36, end[2], 0.48, cream)
  }
  let p: OutpostPoint = [x - 1.45, 0.084, z + 0.34]
  for (let i = 1; i <= 30; i++) {
    const a = i / 30,
      q: OutpostPoint = [x - 1.45 - 3.1 * a - 1.25 * Math.sin(a * TAU), 0.084, z + 0.34 + a * 7.1]
    w.platforms.beam(p, q, 0.27, 0xe88598, 0.183)
    p = q
  }
}

function paperHarbor(w: Ground, x: number, z: number) {
  const v = w.props,
    ice = w.platforms
  ice.b(x, 0.014, z, 23, 0.128, 8, 0x77b9d7)
  ice.b(x, 0.068, z, 22.58, 0.083, 7.58, 0x90d3e6)
  for (const side of [-1, 1]) {
    for (let i = 0; i < 4; i++) {
      const u = x + side * (1.82 + i * 2.43)
      ice.b(u, 0.112, z + side * (2.41 + (i % 2) * 0.51), 1.72, 0.029, 0.126, 0xcaeff6)
    }
    for (let i = 0; i < 3; i++)
      ice.b(x + side * (10.82 - i * 0.67), 0.09, z - side * 3.39, 0.67, 0.13 + i * 0.058, 0.62, 0xe5f3ff)
  }
  for (let j = 0; j < 3; j++) {
    const X = x + (j - 1) * 7.54,
      Z = z + [0.57, 0.16, -0.36][j],
      paint = [0xd96953, 0x3986a6, 0xe39346][j],
      mast = X - 0.52
    // Each hull is 5.04 wide. Its raised lips turn into folded paper tips.
    for (let k = 0; k < 4; k++)
      ice.b(X, 0.222 + k * 0.254, Z, 2.64 + k * 0.77, 0.254, 1.39 + k * 0.48, k === 2 ? paint : cream)
    ice.b(X, 1.154, Z, 5.04, 0.09, 2.81, 0xf4c581)
    ice.b(X, 1.218, Z, 4.64, 0.06, 2.46, 0xd39468)
    for (const side of [-1, 1]) {
      ice.b(X, 1.277, Z + side * 1.341, 4.99, 0.215, 0.18, 0xfff1cc)
      ice.b(X + side * 2.27, 1.363, Z, 0.47, 0.37, 2.69, cream)
      ice.b(X + side * 2.37, 1.603, Z, 0.26, 0.113, 2.49, 0xfff8e8)
    }
    w.patch(X, Z, 5, 2.82, 1.39)
    v.b(mast, 3.195, Z, 0.19, 4.11, 0.19, bark)
    v.b(mast, 1.37, Z, 0.58, 0.36, 0.57, 0xb67346)
    for (let k = 0; k < 6; k++) {
      const sail = 2.38 - k * 0.379
      v.b(mast + sail / 2 + 0.048, 1.907 + k * 0.507, Z, sail, 0.507, 0.136, k === 1 ? cream : paint)
      if (k < 5) {
        const jib = 1.42 - k * 0.286
        v.b(mast - jib / 2 - 0.042, 1.943 + k * 0.484, Z, jib, 0.484, 0.119, 0xfff6d6)
      }
    }
    v.b(mast - 0.434, 4.936, Z, 0.83, 0.315, 0.11, paint)
    v.b(mast - 1.018, 4.936, Z, 0.36, 0.173, 0.116, paint)
    v.cube(mast, 5.271, Z, 0.238, gold)
  }
}

function biscuitPicnic(w: Ground, x: number, z: number, r: () => number) {
  const v = w.props,
    cloth = w.platforms
  cloth.b(x, 0.012, z, 8.14, 0.08, 5.1, 0xa33c55)
  for (let j = 0; j < 8; j++)
    for (let k = 0; k < 5; k++) {
      const color = j % 2 === k % 2 ? cream : j % 2 ? 0xd45456 : 0xe57060
      cloth.b(x + j - 3.5, 0.067, z + k - 2, 0.983, 0.058, 0.983, color)
    }
  for (const side of [-1, 1])
    for (let i = -5; i <= 5; i++)
      cloth.b(x + side * 4.142, 0.028, z + i * 0.443, 0.22, 0.066, 0.155, i % 2 ? 0xe48971 : cream)
  for (let i = 0; i < 8; i++) {
    const X = x + ((i % 4) - 1.5) * 1.94 + r() * 0.12 - 0.06,
      Z = z + (i < 4 ? -1 : 1) * 1.092 + r() * 0.16 - 0.08,
      dark = i === 2 || i === 5
    // Each biscuit rests on its own saucer, which spans the woven checks.
    v.disk(X, 0.126, Z, 0.808, 0.085, 0xffedc0, 0.202)
    v.disk(X, 0.245, Z, 0.669, 0.16, dark ? 0x613336 : 0xb26834, 0.223)
    v.disk(X, 0.347, Z, 0.587, 0.072, dark ? 0x90503b : 0xefab55, 0.587 / 3)
    for (let j = 0; j < 5; j++) {
      const a = (j * TAU) / 4 + r() * 0.35 + i,
        radius = (j === 4 ? 0.04 : 0.341) + 0.055 * r()
      v.b(
        X + radius * Math.cos(a),
        0.391,
        Z + radius * Math.sin(a),
        0.176,
        0.104,
        0.162,
        dark ? 0xffdf96 : j === 4 && i % 2 ? 0xbf384f : bark,
        a,
      )
    }
  }
}

function wishHouse(w: Ground, x: number, z: number, r: () => number) {
  const v = w.props,
    jade = 0x477665
  for (let j = -2; j <= 2; j++) {
    const Z = z + 3 * j
    for (const s of [-1, 1]) {
      const X = x + s * 5,
        u = x + s * 3.717,
        b = z + j * 2.414,
        sign = s > 0 && j === -1
      v.b(X, 3.14, Z, 0.25, 6.34, 0.25, jade)
      w.patch(X, Z, 0.25, 0.25, 6.31, 0, true)
      v.b(X, 0.246, Z, 0.355, 0.51, 0.356, 0x74564b)
      v.b(X, 6.11, Z, 0.404, 0.49, 0.396, gold)
      v.beam([X, 6.3, Z], [x, 9.1, Z], 0.29, jade)
      if (j < 2) v.b(X, 6.23, Z + 1.5, 0.23, 0.23, 3, light)
      if (sign) {
        // The plaque shares the planter sill. Leave no ankle-deep pocket
        // between its post and the two neighbouring beds.
        v.b(u, 0.16, b, 2.115, 0.356, 2.107, 0x9c5e46)
        v.b(u, 0.354, b, 2.18, 0.112, 2.22, 0xdc8c54)
      } else {
        v.b(u, 0.19, b, 2.115, 0.43, 2.107, 0x9c5e46)
        v.b(u, 0.425, b, 2.18, 0.138, 2.22, 0xdc8c54)
        v.b(u, 0.47, b, 1.962, 0.087, 2.058, 0x5e4643)
      }
      for (let k = 0; k < 9; k++) {
        const col = (k % 3) - 1,
          row = Math.floor(k / 3) - 1,
          U = u + col * 0.716 + (r() - 0.5) * 0.036,
          B = b + row * 0.704 + (r() - 0.5) * 0.074,
          scale = 1.02 + col * s * 0.13 + r() * 0.11
        if (!sign) flower(w.detail, U, 0.502, B, scale, [0xf67c84, 0xffca5f, 0xcc8ee2][(k + j + 3) % 3])
      }
    }
  }
  v.b(x, 9.17, z, 0.44, 0.29, 12.45, jade)
  for (const s of [-1, 1]) {
    v.b(x, 6.71, z + s * 6, 8.74, 0.19, 0.21, jade)
    v.b(x, 7.69, z + s * 6, 0.18, 2.83, 0.16, gold)
    v.b(x, 7.76, z + s * 6.13, 0.94, 0.94, 0.18, light, 0, 0, PI / 4)
  }
  v.cable([x, 8.89, z - 6], [x, 8.89, z + 6], 1, 31)
}

function crystalGrove(w: Ground, x: number, z: number, r: () => number) {
  const v = w.props,
    tilt = 0.18
  // The west wall of the radio starts at x=59. Leave room for the
  // whole satchel even when landing alongside a tilted crystal.
  const east = [
    [1.88, 5.52],
    [2.33, 3.91],
    [2.38, 2.22],
    [2.45, 0.54],
  ]
  for (let j = 0; j < 19; j++) {
    const h = 1.7 + 5 * r()
    // The north-east road arrives between the grove and the radio.
    // One long diagonal gap leaves the path and the sign readable.
    if (j % 6 === 0 || j === 5) continue
    const angle = (j * TAU) / 19,
      [dx, dz] = east[j - 1] ?? [Math.sin(angle) * 6, Math.cos(angle) * 6],
      a = Math.atan2(dx, dz),
      u = x + dx,
      b = z + dz
    // Each tip continues along the very same local Y axis as the crystal.
    const layer = (mid: number, width: number, height: number, color: number) => {
      const out = mid * Math.sin(tilt)
      v.b(
        u + Math.sin(a) * out,
        h / 2 + mid * Math.cos(tilt),
        b + Math.cos(a) * out,
        width,
        height,
        width,
        color,
        a,
        tilt,
      )
    }
    const first = v.blocks.length
    layer(-0.19, 0.93, h - 0.08, j % 2 ? 0x8dd5e0 : 0x6399c7)
    layer(h / 2 - 0.098, 0.731, 0.264, 0x9eebf3)
    layer(h / 2 + 0.145, 0.47, 0.222, lamp(0xbdeeff))
    layer(h / 2 + 0.339, 0.236, 0.166, lamp(0xe5ffff))
    v.pillar(first)
    const offset = (0.85 - h / 2) * Math.tan(tilt)
    w.patch(u + offset * Math.sin(a), b + offset * Math.cos(a), 0.95, 0.95, h)
  }
}

function pencilWalk(w: Ground, x: number, z: number, r: () => number) {
  const v = w.props
  for (let j = -4; j <= 4; j++)
    for (const s of [-1, 1]) {
      const u = x + 5.9 * s,
        b = z + j * 3.2,
        size = 0.86 + r() * 0.62,
        tilt = -s * r() * 0.22,
        paint = [0xd75c63, 0x418784, 0xdc9c4c][(j + 5) % 3]
      const band = (lo: number, hi: number, width: number, color: number) => {
        const mid = ((lo + hi) * size) / 2
        v.b(
          u - Math.sin(tilt) * mid,
          Math.cos(tilt) * mid,
          b,
          width * size,
          (hi - lo) * size,
          width * size,
          color,
          0,
          0,
          tilt,
        )
      }
      band(-0.24, 0.31, 1, 0xb95c69)
      band(0.31, 0.71, 1.035, gold)
      band(0.71, 5.85, 1, paint)
      band(5.85, 6.01, 1.012, 0xffda79)
      for (let k = 0; k < 5; k++)
        band(6.01 + k * 0.27, 6.28 + k * 0.27, 0.94 - k * 0.177, k < 3 ? 0xecc592 : night)
      w.patch(
        u - 0.84 * Math.tan(tilt),
        b,
        size + 0.98 * Math.abs(Math.sin(tilt)),
        size,
        7.3 * size * Math.cos(tilt),
      )
    }
}

function bookPavilion(w: Ground, x: number, z: number) {
  const v = w.props
  for (const s of [-1, 1]) {
    for (let j = 0; j < 4; j++)
      book(w, x + 6 * s, z, 4, 9, j * 1.66, (j + 1) * 1.66, [0x427653, plum, bark, 0x464783][j])
    // Short hanging reading lights and paired cloth bookmarks frame the arch.
    const u = x + s * 3.28,
      b = z + 3.82
    v.b(u, 6.29, b, 0.106, 0.78, 0.107, gold)
    w.lantern(u, 5.14, b, 0.72)
    const X = x + s * 5.82
    v.b(X, 6.78, z + 4.88, 0.78, 0.18, 0.76, 0xca5252)
    v.b(X, 5.76, z + 5.17, 0.77, 2.17, 0.135, 0xc5494a)
    v.b(X, 5.18, z + 5.25, 0.38, 0.38, 0.082, gold, 0, 0, PI / 4)
    for (const side of [-1, 1]) v.b(X + side * 0.248, 4.596, z + 5.17, 0.274, 0.158, 0.132, 0xc5494a)
  }
  book(w, x, z, 17, 10, 6.64, 7.94, 0xa64435)
}

function moonGarden(w: Ground, x: number, z: number, r: () => number) {
  const v = w.props,
    X = x - 4.31,
    Z = z - 4.33
  // Leave the four entrances clear, including the lane past the signboard.
  for (let j = 0; j < 80; j++) {
    const outer = j >= 32,
      a = outer ? ((j - 31.5) * TAU) / 48 : ((j + 0.5) * TAU) / 32,
      h = (outer ? 6.07 : 4.18) + 0.18 * r(),
      u = x + Math.cos(a) * h,
      b = z + Math.sin(a) * h,
      size = (outer ? 1.31 : 0.89) + 0.35 * r()
    if (Math.abs(u - x) < 1.69 || Math.abs(b - z) < 1.69) continue
    if (Math.abs(u - X) < 1.62 && Math.abs(b - Z) < 0.73) continue
    if (Math.abs(u - x - 2.86) < 1.9 && Math.abs(b - z + 2.43) < 0.83) continue
    flower(w.detail, u, -0.008, b, size, outer ? 0xe7a3d6 : 0xffed96)
  }
  // A gold crescent on a short stem, cut from stacked strips.
  v.b(X, 0.136, Z, 1.6, 0.31, 0.86, 0x845148)
  v.b(X - 0.24, 0.685, Z, 0.23, 0.85, 0.22, gold)
  for (let k = -6; k <= 6; k++) {
    const h = k * 0.211,
      rim = Math.sqrt(1.39 ** 2 - h * h),
      cut = Math.sqrt(Math.max(0, 1.217 ** 2 - h * h)),
      right = Math.min(rim, 0.58 - cut)
    v.b(X + (right - rim) / 2, 2.35 + h, Z, rim + right, 0.211, 0.318, lamp(0xffcf61))
  }
  glow(w.root, X - 0.6, 2.32, Z + 0.18, 3.2, 0xffcd71, 0.32)
}

function postTent(w: Ground, x: number, z: number) {
  const v = w.props,
    mat = w.platforms,
    rise = 5.95,
    run = 4.46,
    tilt = Math.atan2(rise, run)
  v.b(x, 5.91, z, 0.35, 0.34, 8.43, bark)
  mat.b(x, 0.022, z, 4.63, 0.085, 7.65, 0xad4f49)
  for (const s of [-1, 1]) {
    const u = x + s * run
    v.b(
      x + (s * run) / 2,
      rise / 2 - 0.06,
      z,
      Math.hypot(run, rise) - 0.11,
      0.19,
      7.88,
      s === 1 ? 0x4c8e86 : 0x487688,
      0,
      0,
      -s * tilt,
    )
    v.b(u, 0.089, z, 0.25, 0.23, 7.99, 0x335060)
    for (const t of [-1, 1]) {
      v.beam([u, -0.025, z + t * 3.967], [x, 5.89, z + t * 3.967], 0.205, bark)
      v.b(u, 0.16, z + t * 3.96, 0.34, 0.36, 0.38, gold)
      mat.b(x, 0.067, z + s * (3.32 + t * 0.156), 4.52, 0.041, 0.12, cream)
    }
    // Bedrolls stay close to the eaves, outside both walking lanes.
    v.b(x + s * 3.1, 0.181, z - s * 1.65, 1.074, 0.412, 3.45, 0xc17a50)
    v.b(x + s * 3.1, 0.46, z - s * 1.65, 1.034, 0.189, 3.38, s > 0 ? 0xe0a044 : 0x648f88)
    v.b(x + s * 3.1, 0.68, z - s * 2.83, 0.93, 0.313, 0.81, cream)
  }
  w.lantern(x, 0.063, z + 0.9, 1.74)
}

function outposts(w: Ground) {
  const r = seed(807)
  // A twelve-stop walk around the margins of the letter.
  for (const [i, [x, z, name]] of secrets.entries()) {
    const y = w.get(x, z)
    w.platforms.disk(x, y + 0.042, z, 1.53, 0.116, 0x80624f, 0.25)
    w.platforms.disk(x, y + 0.119, z, 1.49, 0.038, 0xefc65e, 0.22, 1.21)
    if (i === 6) {
      // The lens can pass between these crystals. Set the two entry lights
      // into the flagstones so their hoods cannot hide the courier on a turn.
      for (const [u, b] of [
        [x - 2.55, z - 1.71],
        [x + 3.29, z - 3.03],
      ]) {
        w.platforms.b(u, y + 0.019, b, 0.74, 0.092, 0.74, 0x43506e)
        w.platforms.b(u, y + 0.077, b, 0.59, 0.026, 0.59, gold)
        w.platforms.b(u, y + 0.094, b, 0.5, 0.016, 0.5, lamp(0xffe398))
        w.sunLights.push(glow(w.root, u, y + 0.19, b, 1.76, 0xffbd5b, 0.45))
      }
    } else {
      const spread = i === 11 ? 3.22 : 2
      for (const a of [-1, 1]) w.lantern(x + a * spread, y, z - (i === 11 ? 1.21 : 1.71), 0.74)
    }
    if (i === 5) w.sign(x + 3.53, y + 0.392, z - 2.414, name, -0.08)
    else if (i === 6) w.sign(x + 1.31, y, z - 3.91, name, -0.24)
    else if (i === 1 || i === 7) w.sign(x + 3.37, y, z - 1.82, name, -0.24)
    else if (i === 9) w.sign(x + 2.27, y, z - 2.91, name, -0.93)
    else if (i === 11) w.sign(x + 4.28, y, z - 1.19, name, -0.24)
    else w.sign(x + 2.86, y, z - (i === 4 ? 2.04 : 2.43), name, -0.24)
    switch (i) {
      case 0:
        garlandFir(w, x - 2.6, y, z - 6.9)
        break
      case 1:
      case 7:
        villageTower(w, x, z - 7, i === 7)
        break
      case 2:
        yarnBasket(w, x - 2, z - 7)
        break
      case 3:
        paperHarbor(w, x - 1, z + 5)
        break
      case 4:
        biscuitPicnic(w, x, z - 5.5, r)
        break
      case 5:
        wishHouse(w, x, z, r)
        break
      case 6:
        crystalGrove(w, x, z, r)
        break
      case 8:
        pencilWalk(w, x, z, r)
        break
      case 9:
        bookPavilion(w, x, z)
        break
      case 10:
        moonGarden(w, x, z, r)
        break
      case 11:
        postTent(w, x, z - 6)
    }
  }
}

function snowVillage(w: Ground) {
  const v = w.props,
    street = w.pond,
    r = seed(18031)
  const snow = 0xe1e7fc,
    wood = 0x48304a,
    rock = 0x635871
  // Align the front doors with the two towpaths and keep both rows clear
  // of the water. Each house starts at street level, including its plinth.
  const rowX = (k: number, row = 0) =>
    k < 0 ? -69.6 + (k + 1) * 14.5 - row * 3.1 : -40.4 + k * 14.5 + row * 3.1
  const spruce = (x: number, z: number, h: number) => {
    v.b(x, h * 0.28 - 0.12, z, 0.41, h * 0.56, 0.42, wood)
    for (let i = 0; i < 4; i++) {
      const extent = h * (0.56 - i * 0.124),
        y = h * (0.27 + 0.191 * i)
      v.b(x, y, z, extent, h * 0.162, extent * 0.73, 0x335969)
      v.b(x, y + h * 0.107, z, extent * 0.91, h * 0.074, extent * 0.68, snow)
      if (i < 3) {
        v.b(x, y, z, extent * 0.61, h * 0.17, extent, 0x39665f)
        v.b(x, y + h * 0.118, z, extent * 0.59, h * 0.075, extent * 0.93, 0xf3f2fe)
      }
    }
  }
  for (const z of [-105.4, -131, 108.4]) {
    for (const [a, b] of [
      [-153, -61],
      [-49, 171],
    ]) {
      street.b((a + b) / 2, -0.0225, z, b - a, 0.055, 3.45, 0xa6a0b6)
      for (let x = a; x < b; x += 4) {
        street.b(x + 2, 0.018, z, 3.94, 0.038, 3.36, tint(0xb6aec2, 0.91 + r() * 0.17))
        if (r() < 0.38) street.b(x + 2, 0.059, z + 1.71, 3.16, 0.19, 0.64, snow)
      }
    }
  }
  for (let row = 0; row < 2; row++) {
    const road = row ? -131 : -105.4
    for (let k = -6; k <= 14; k++) {
      const x = rowX(k, row),
        z = road - 13.3 - r() * 2.8,
        width = 10.15 + r() * 1.42,
        depth = 12.2 + r() * 1.8,
        front = z + depth / 2,
        floors = 2 + row + Math.floor(r() * 1.59),
        h = floors * 3.3 + 0.79,
        c = [0x484b73, 0x735775, 0x3e6271, 0x624561, 0x6f4e59][Math.floor(r() * 5)]
      v.b(x, 0.195, z, width + 0.36, 0.79, depth + 0.42, rock)
      v.b(x, (h + 0.59) / 2, z, width, h - 0.59, depth, c)
      for (const side of [-1, 1]) {
        v.b(x + side * (width / 2 - 0.19), (h + 0.59) / 2, front, 0.38, h - 0.59, 0.39, wood)
        for (let f = 0; f < floors; f++) {
          const y = 2.4 + f * 3.3
          v.b(x + side * 3.28, y, front + 0.055, 1.98, 2.03, 0.15, lamp(r() < 0.5 ? 0xffbf78 : 0xffda92))
          v.b(x + side * 3.28, y, front + 0.17, 0.15, 2.08, 0.13, wood)
          v.b(x + side * 3.28, y + 0.17, front + 0.19, 2.09, 0.15, 0.16, wood)
          v.b(x + side * 3.28, y - 1.06, front + 0.19, 2.28, 0.18, 0.51, snow)
          if (f === 0 || r() > 0.41)
            v.b(x + (side * width) / 2, y, z + 2.19, 0.13, 1.91, 1.64, lamp(0xfbc37c))
        }
      }
      for (let j = 0; j < 6; j++) {
        const y = h + (j + 0.5) * 0.81,
          span = width + 1.18 - j * 1.94
        v.b(x, y, z, span, 0.81, depth + 1.19, c)
        for (const side of [-1, 1])
          v.b(x + side * (span / 2 - 0.36), y + 0.45, z, 1.15, 0.81, depth + 1.5, snow)
      }
      v.b(x, h + 5.04, z, width - 9.57, 0.5, depth + 1.24, snow)
      v.b(x, h, front + 0.6, width + 1.25, 0.37, 0.29, wood)
      v.b(x + 3.3, h + 3.7, z - 1.9, 1.16, 4.78, 1.24, 0x664256)
      v.b(x + 3.3, h + 6.22, z - 1.9, 1.37, 0.33, 1.44, snow)
      v.b(x, h + 1.64, front + 0.64, 1.54, 1.46, 0.18, light)
      v.b(x, h + 1.64, front + 0.73, 0.13, 1.56, 0.19, c)
      v.b(x, h + 0.83, front + 0.74, 1.98, 0.18, 0.56, snow)
      v.b(x, 1.87, front + 0.16, 2.03, 3.23, 0.33, wood)
      v.b(x, 2.47, front + 0.34, 1.28, 1.17, 0.15, light)
      v.b(x + 0.61, 1.31, front + 0.42, 0.21, 0.21, 0.19, gold)
      v.b(x, 3.64, front + 0.77, 3.08, 0.39, 1.63, snow)
      v.b(x, 0.16, front + 0.81, 2.72, 0.49, 1.61, rock)
      for (let floor = 1; floor < floors; floor++) {
        const y = 2.4 + floor * 3.3
        v.b(x, y, front + 0.071, 1.47, 1.86, 0.19, (k + floor) % 3 ? lamp(0xe9ac72) : 0x303756)
        v.b(x, y, front + 0.21, 0.14, 1.94, 0.16, wood)
        v.b(x, y - 0.96, front + 0.32, 1.93, 0.21, 0.77, snow)
      }
      const entrance = road - 1.72 - front
      street.b(x, -0.032, front + entrance / 2, 2.36, 0.12, entrance, 0xbcb3c8)
      if (!row) {
        if (k % 3 === 0) {
          v.b(x - 4.91, 1.23, road - 2.05, 0.17, 2.61, 0.18, wood)
          v.b(x - 4.91, 2.67, road - 2.05, 0.56, 0.76, 0.56, light)
          v.b(x - 4.91, 3.13, road - 2.05, 0.85, 0.21, 0.86, snow)
        }
        if (r() < 0.77) spruce(x + 5.39, road - 3.99, 3.2 + r() * 3.92)
      }
    }
  }
  // Lower neighbourhoods on the remaining sides, set back behind firs.
  for (let edge = 0; edge < 3; edge++) {
    for (let k = -6; k <= (edge === 0 ? 14 : 7); k++) {
      const side = edge === 1 ? -1 : 1,
        x = edge ? side * (156 + 8 * r()) : rowX(k),
        z = edge ? (k - 0.5) * 14.6 : 124 + r() * 9,
        h = 7.9 + r() * 7.31
      const width = edge ? 12.62 : 11.93,
        depth = edge ? 11.93 : 12.62
      const palette = [0x594861, 0x455677, 0x664b61, 0x3f636a, 0x755556]
      const colour = palette[(13 + k + edge * 3) % palette.length]
      const front = depth / 2,
        gabled = (k + edge) % 3 !== 0
      // Local +Z points towards the playable street on each of the three
      // distant rows. Glazing is recessed into just one elevation at a time.
      const place = (u: number, y: number, b: number, w: number, height: number, d: number, c: number) => {
        if (edge) v.b(x - side * b, y, z + side * u, d, height, w, c)
        else v.b(x + u, y, z - b, w, height, d, c)
      }
      place(0, 0.18, 0, width + 0.38, 0.74, depth + 0.42, rock)
      place(0, (h + 0.55) / 2, 0, width, h - 0.55, depth, colour)
      for (const a of [-1, 1])
        place(a * (width / 2 - 0.18), (h + 0.55) / 2, front, 0.36, h - 0.55, 0.38, wood)
      place(0, h + 0.124, 0, width + 1.26, 0.248, depth + 1.18, wood)
      const rise = gabled ? 0.94 : 0.72
      for (let n = 0; n < 5; n++) {
        const span = width + 1.42 - n * 2.63,
          level = h + 0.248 + n * rise
        if (gabled) {
          place(0, level + rise / 2, 0, span - 0.42, rise, depth + 0.42, colour)
          for (const a of [-1, 1])
            place(a * (span / 2 - 0.643), level + rise / 2, 0, 1.395, rise, depth + 1.52, snow)
        } else place(0, level + rise / 2, 0, span, rise, depth + 1.39 - n * 2.64, snow)
      }
      if (gabled) {
        place(0, h + 5.126, 0, width - 9.18, 0.366, depth + 1.48, snow)
        place(0, h + 1.91, front + 0.22, 1.69, 1.56, 0.19, lamp(0xffda94))
        place(0, h + 1.94, front + 0.33, 0.14, 1.62, 0.16, wood)
        place(0, h + 1.08, front + 0.38, 2.17, 0.19, 0.69, snow)
      }
      const flue = (k % 2 ? 1 : -1) * 3.29
      place(flue, h + rise * 3.55, -1.67, 1.17, rise * 4.5, 1.1, 0x6e4855)
      place(flue, h + rise * 5.8 + 0.131, -1.67, 1.46, 0.285, 1.49, snow)
      place(0, 1.9, front + 0.129, 2.02, 3.09, 0.32, wood)
      place(0, 2.39, front + 0.302, 1.32, 1.05, 0.16, lamp(0xffc878))
      place(0.63, 1.28, front + 0.338, 0.19, 0.21, 0.15, gold)
      place(0, 3.56, front + 0.703, 3.1, 0.337, 1.58, snow)
      place(0, 0.138, front + 0.9, 2.66, 0.53, 1.68, rock)
      for (let n = 0; n < 3 && 3.95 + n * 3.38 < h; n++)
        for (let m = -1; m <= 1; m++) {
          const y = 2.65 + n * 3.38,
            u = m * 3.76
          const lit = r() < 0.76,
            flank = r() < 0.73
          const pane = lit ? lamp((k + m + n) % 3 ? 0xffd287 : 0xffb678) : 0x313653
          if (n || m) {
            place(u, y, front + 0.066, 1.934, 1.924, 0.16, pane)
            place(u, y, front + 0.18, 0.144, 1.97, 0.144, wood)
            place(u, y + 0.164, front + 0.199, 2.014, 0.144, 0.17, wood)
            place(u, y - 1.015, front + 0.221, 2.24, 0.17, 0.58, snow)
          }
          if (flank && m !== 0)
            for (const a of [-1, 1]) {
              place(a * (width / 2 + 0.064), y, u, 0.16, 1.86, 1.62, pane)
              place(a * (width / 2 + 0.175), y, u, 0.14, 1.93, 0.16, wood)
              place(a * (width / 2 + 0.182), y - 1.01, u, 0.46, 0.194, 1.99, snow)
            }
        }
      for (let i = -1; i <= 1; i++) {
        const a = i * 4.23 + r() * 1.8 - 0.91
        spruce(edge ? side * (139 + 8 * r()) : x + a, edge ? z + a : 113 + 3 * r(), 3.1 + 7.3 * r())
      }
    }
  }
  // Let the roofs give way to smaller firs and then to fog, keeping the
  // river's centre open all the way through the far stretch.
  for (const side of [-1, 1])
    for (const end of [-1, 1])
      for (let i = 0; i < 11; i++) {
        const z = end * (151 + i * 5.16 + r() * 3.4)
        spruce(-55 + side * (7.42 + r() * 7.19), z, 3.2 + r() * 7.3)
      }
}
export function buildLandmarks(w: Ground) {
  stump(w)
  teacup(w)
  library(w)
  radio(w)
  shore(w)
  sill(w)
  outposts(w)
  snowVillage(w)
  w.finish()
}
