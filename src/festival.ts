import * as T from 'three'
import { Vox, lamp, glow, clear, group } from './vox'
import { TAU, mix, smooth, seed, midnight } from './lore'
import type { World } from './world'
import type { Soundscape } from './sounds'
const colors = [0xffac41, 0xf288dc, 0x49cafa, 0xff6945, 0x5deeb0, 0xffc54e, 0xb195ff]
const digits = [
  '111101101101111',
  '010110010010111',
  '111001111100111',
  '111001111001111',
  '101101111001001',
  '111100111001111',
  '111100111101111',
  '111001001010010',
]
// The village sits between the window and the fireworks. The year, the
// sugar drawing and its last burst must share the same clear patch of sky.
const moonY = 33.45
const max = 24000
type Particle = {
  x: number
  y: number
  z: number
  dx: number
  dy: number
  dz: number
  life: number
  birth: number
  size: number
  c: T.Color
  trail: number
  lock: boolean
}
export const timeLeft = (time: number) => {
  let sec = Math.max(0, Math.ceil(time / 1000)),
    d = Math.floor(sec / 86400)
  return (
    (d ? d + ' 天　' : '') +
    [Math.floor(sec / 3600) % 24, Math.floor(sec / 60) % 60, sec % 60]
      .map((q) => String(q).padStart(2, '0'))
      .join(':')
  )
}
export class Festival {
  root: T.Group
  moon: T.Group
  shine: T.Sprite
  title: T.Group
  fire: T.Points<T.BufferGeometry, T.ShaderMaterial>
  ps: Particle[] = []
  schedule: { when: number; run: () => void }[] = []
  r = seed(2027)
  coords = new Float32Array(3 * max)
  color = new Float32Array(3 * max)
  alpha = new Float32Array(max)
  size = new Float32Array(max)
  time = 0
  last = -100
  index = 0
  start = 0
  real = false
  on = false
  story = true
  track: T.Group
  shot = 0
  fade = 0
  constructor(
    public w: World,
    public sound: Soundscape,
  ) {
    this.root = group(w.scene)
    this.root.visible = false
    this.track = group(this.root)
    const v = new Vox()
    const course = [
      [-100, 0.48, 25],
      [-100, 0.48, 36],
      [-64, 0.44, 36],
      [-46, 0.47, 36],
      [-22, 0.75, 43],
      [2, 0.67, 49],
      [32, 6.61, 49],
      [51, 6.77, 49],
      [69, 6.8, 49],
      [79, 6.47, 44],
      [79, 18.55, 18],
      [79, 18.67, 6],
      [79, 10, -39],
      [79, 10, -47],
      [60, 9.97, -38],
      [28, 0.62, -38],
      [6, 0.87, -38],
      [-14, 0.49, -38],
      [-41, 0.41, -12],
      [-41, 0.44, 23],
      [-47, 0.43, 36],
    ]
    for (let j = 1; j < course.length; j++) {
      const [x, y, z] = course[j - 1],
        [u, q, vz] = course[j]
      const n = Math.ceil(Math.hypot(x - u, y - q, z - vz) / 2.6)
      for (let k = 0; k < n; k++)
        v.cube(mix(x, u, k / n), mix(y, q, k / n), mix(z, vz, k / n), 0.61, lamp(k % 2 ? 0xffce69 : 0xfff19f))
    }
    v.build(this.track, false)
    this.track.visible = false
    this.moon = group(this.root, 0, moonY, -130)
    this.shine = glow(this.root, 0, moonY, -132, 34, 0xffbd5b, 0.64)
    this.title = group(this.root, 0, moonY - 10.11, -129)
    this.title.visible = false
    const n = new Vox()
    for (let i = 0; i < 4; i++) {
      const a = digits[Number('2027'[i])]
      for (let j = 0; j < 15; j++)
        if (a[j] === '1')
          n.cube((i * 4 + (j % 3) - 7) * 0.72, (2 - Math.floor(j / 3)) * 0.72, 0, 0.66, lamp(0xffdda2))
    }
    n.build(this.title, false)
    const geo = new T.BufferGeometry()
    for (const [name, arr, size] of [
      ['position', this.coords, 3],
      ['color', this.color, 3],
      ['opacity', this.alpha, 1],
      ['size', this.size, 1],
    ] as const)
      geo.setAttribute(name, new T.BufferAttribute(arr, size).setUsage(T.DynamicDrawUsage))
    this.fire = new T.Points(
      geo,
      new T.ShaderMaterial({
        uniforms: { screen: { value: 1 } },
        vertexShader: `
 attribute float size;
 attribute vec3 color;
 attribute float opacity;
 uniform float screen;
 varying vec3 spark; varying float brightness;
 void main(){
  spark=color;brightness=opacity;
  vec4 p=modelViewMatrix*vec4(position,1.);
  gl_PointSize=clamp(screen*size/(-p.z),1.,90.);gl_Position=projectionMatrix*p;
 }
 `,
        fragmentShader: `
 varying vec3 spark; varying float brightness;
 void main(){
  vec2 c=abs(gl_PointCoord-.5)*2.;
  float r=max(c.x,c.y),a=length(c);
  float center=1.-smoothstep(.169,.243,r);
  float l=pow(max(0.,1.-a),2.);
  gl_FragColor=vec4(mix(spark,vec3(1.),center*.088),brightness*(.91*center+l*.49));
 }
 `,
        blending: T.AdditiveBlending,
        transparent: true,
        depthWrite: false,
      }),
    )
    this.fire.frustumCulled = false
    this.fire.renderOrder = 2
    this.root.add(this.fire)
  }
  setMoon(mask: string) {
    clear(this.moon)
    const v = new Vox()
    for (let j = 0; j < 81; j++)
      if (mask[j] === '1') {
        let x = ((j % 9) - 4) * 1.21,
          y = (4 - Math.floor(j / 9)) * 1.21
        v.b(x, y, 0, 1.202, 1.202, 0.8, lamp(0xffb440))
        v.b(x, y, 0.44, 1.112, 1.112, 0.09, lamp((j * 73) % 5 ? 0xffdf73 : 0xffec9d))
        v.b(x - 0.28, y + 0.34, 0.51, 0.41, 0.11, 0.077, lamp(0xfffbd4))
      }
    v.build(this.moon, false)
    this.moon.traverse((o) => {
      if (o instanceof T.InstancedMesh) o.frustumCulled = false
    })
  }
  burst(x: number, y: number, z: number, id: number, c: number, t: number, amount = 1) {
    const rnd = this.r,
      col = new T.Color(c)
    const shape = id === 1 || id === 2 || id === 3
    const num = Math.ceil(amount * (this.w.pref.reduced ? 33 : shape ? 81 : 90))
    this.sound.burst(this.w.pref.reduced ? 0.37 : 0.78)
    for (let k = 0; k < num; k++) {
      const a = (k / num) * TAU
      let radius = (rnd() * 0.43 + 0.63) * (6.9 + rnd() * 1.7)
      let dx = Math.cos(a) * radius,
        dy = Math.sin(a) * radius,
        dz = (rnd() - 0.5) * 8
      if (id === 1) {
        radius = 6.7 * (0.64 + 0.42 * Math.pow(Math.cos(2.5 * a), 2))
        dx = Math.cos(a) * radius
        dy = Math.sin(a) * radius
        dz *= 0.18
      } else if (id === 2) {
        dx = Math.pow(Math.sin(a), 3) * 6.94
        dy = (13 * Math.cos(a) - 5 * Math.cos(2 * a) - 2 * Math.cos(3 * a) - Math.cos(4 * a)) * 0.405
        dz *= 0.1
      } else if (id === 3) {
        dx = 8.67 * Math.cos(a)
        dy = 7 * Math.sin(a)
        dz *= 0.37
      } else if (id === 4) {
        dx = (rnd() - 0.5) * 13
        dy = 3 + rnd() * 8
        dz *= 1.56
      }
      this.ps.push({
        x,
        y,
        z,
        dx,
        dy: dy + 1.56,
        dz,
        life: 1.52 + rnd() * 1.2,
        birth: t + rnd() * 0.084,
        size: 0.78 + rnd() * 0.69,
        c: k % 14 ? col : new T.Color(1, 0.68, 0.29),
        trail: shape ? 4 : 8,
        lock: false,
      })
    }
  }
  glyph(mask: string, t: number) {
    this.sound.burst(0.97)
    for (let j = 0; j < 81; j++)
      if (mask[j] === '1') {
        let x = ((j % 9) - 4) * 1.21,
          y = (4 - Math.floor(j / 9)) * 1.21
        this.ps.push({
          x: 0,
          y: moonY,
          z: -128,
          dx: x,
          dy: y,
          dz: 0,
          life: 3.7,
          birth: t,
          size: 2.6,
          c: new T.Color(1, 0.8, 0.3),
          trail: 4,
          lock: true,
        })
      }
  }
  launch(mask: string, offset = -10, real = false, story = true) {
    this.story = story
    this.track.visible = false
    this.setMoon(mask)
    this.r = seed(27)
    this.ps = []
    this.schedule = []
    this.index = 0
    this.time = offset
    this.start = performance.now() - offset * 1000
    this.real = real
    this.on = true
    this.last = -20
    this.root.visible = true
    const add = (when: number, run: () => void) => this.schedule.push({ when, run })
    for (let j = -10; j < 0; j++) add(j, () => this.sound.knock(j >= -3))
    const plant = (t: number, x: number, y: number, id: number, c: number, z = -129, amount = 1) => {
      y += Math.min(3.65, Math.max(0, 40 - y) * 0.35)
      const col = colors[c % colors.length]
      add(t - 0.94, () => {
        this.sound.sound(900, 2750, 0.033, 0.84, 0, true)
        this.ps.push({
          x: x * 0.74,
          y: 5,
          z,
          dx: x * 0.33,
          dy: (y - 5) * 1.26 + 2.28,
          dz: 0,
          life: 0.94,
          birth: t - 0.94,
          size: 1.52,
          c: new T.Color(1, 0.86, 0.58),
          trail: 9,
          lock: false,
        })
      })
      add(t, () => this.burst(x, y, z, id, col, t, amount))
    }
    add(0.51, () => this.sound.pattern())
    add(8.87, () => this.sound.drop())
    add(13.68, () => this.sound.page())
    if (story) {
      add(21.27, () => this.sound.page())
      add(32.67, () => this.sound.pattern())
      add(41.32, () => this.sound.grow())
    }
    for (let n = 0; n < 8; n++) {
      if (story && !this.w.pref.reduced && n >= 3 && n <= 6) continue
      const t = n * 6.8
      for (let s of [-1, 1]) {
        plant(t + 0.24, 19 * s, 24 + (n % 3) * 4, n % 4, n % 7, -130, 1.16)
        plant(t + 2.31 + (s === 1 ? 0.58 : 0), 26 * s, 32, (n + 1) % 4, (n + 1 + (s === 1 ? 1 : 0)) % 7, -135)
        plant(t + 4.62, 14 * s, 20.7 + (n % 3), (n + 2) % 4, n + 4, -128, 0.81)
        if (n === 2 || n === 4 || n === 6) plant(t + 5.77, 31 * s, 24, 4, 4 + n, -138, 0.76)
      }
      if (n % 2 === 1) plant(t + 3.63, 0, 41, 3, n, -146, 0.79)
    }
    for (let i = 0; i < 5; i++)
      for (const s of [-1, 1])
        plant(54.61 + i * 0.81, (12 + i * 4) * s, 19.41 + i * 3.66, (i + 1) % 5, 5 + i, -131, 0.95)
    add(54.72, () => this.glyph(mask, 54.72))
    this.schedule.sort((a, b) => a.when - b.when)
    // A late visitor sees the current blooms, without hearing old reports in a rush.
    if (offset > 0) {
      const mute = this.sound.suppressed
      this.sound.suppressed = true
      try {
        for (let t = offset - 4; t < offset; t += 0.16) this.update(t)
      } finally {
        this.sound.suppressed = mute
      }
    }
    this.update(offset)
  }
  stop() {
    this.root.visible = false
    this.on = false
    this.ps = []
    this.schedule = []
  }
  clock() {
    return this.real ? (Date.now() - midnight) / 1000 : (performance.now() - this.start) / 1000
  }
  camera() {
    const c = this.w.camera,
      portrait = c.aspect < 1,
      t = this.time
    const scenes = this.story && !this.w.pref.reduced
    this.shot = !scenes || t < 20.34 || t >= 46.8 ? 0 : t < 32.39 ? 1 : 2
    this.fade = scenes
      ? 0.84 * (1 - smooth(Math.min(Math.abs(t - 20.34), Math.abs(t - 32.39), Math.abs(t - 46.8)) / 0.68))
      : 0
    this.track.visible = this.shot === 2
    if (this.shot === 1) {
      const a = smooth((t - 20.34) / 12.05)
      c.position.set(
        mix(1.63, -0.64, a),
        mix(8.29, 7.85, a),
        -86.31 - (portrait ? Math.max(6.75, 4.34 / c.aspect) : mix(5.88, 4.89, a)),
      )
      c.lookAt(0.38, 7.44, -86.23)
      return
    }
    if (this.shot === 2) {
      const a = smooth((t - 32.39) / 14.41)
      if (portrait) {
        c.position.set(-33 + 52 * a, 139, 122)
        c.lookAt(-36 + 62 * a, 3, 0)
      } else {
        c.position.set(mix(32, -31, a), mix(99, 145, a), mix(108, 134, a))
        c.lookAt(0, 2, 0)
      }
      return
    }
    c.position.set(0, 7.64, portrait ? -74.63 : -78.31)
    c.rotation.set(portrait ? 0.297 : 0.185, 0, 0)
  }
  update(t: number) {
    this.time = t
    this.camera()
    while (this.index < this.schedule.length && this.schedule[this.index].when <= t) {
      let beat = this.schedule[this.index++]
      if (t - beat.when < 0.46 || (beat.when === 54.72 && t < 56.4)) beat.run()
    }
    const s = this.w.pref.reduced
    this.moon.visible = t >= 0
    this.shine.visible = t >= 0
    this.title.visible = (t > 2.6 && t < 14.3) || t > 56.5
    const shift = t > 54.66 && t < 56.38
    this.moon.visible &&= !shift
    this.moon.position.y = moonY - (1 - smooth(t / 3.8)) * (s ? 0 : 14)
    this.shine.position.y = this.moon.position.y
    this.shine.material.opacity = (shift ? 0.28 : 0.56) + 0.06 * Math.cos(t * 1.6)
    this.shine.scale.setScalar(28 + Math.sin(t * 1.81) * 1.7)
    this.moon.scale.setScalar(s ? 1 : Math.max(0.004, smooth(t / 2.7)))
    this.title.scale.setScalar(
      t < 55 ? Math.max(0.001, smooth((t - 2.6) * 1.09) * (1 - smooth((t - 13.4) * 1.21))) : 0.87,
    )
    const v = this.fire.geometry
    let n = 0
    const view = this.w.camera.aspect
    const zoom = smooth((1.36 - view) / 0.84)
    const kx = 1 - 0.44 * zoom
    const ksize = 1 - 0.53 * zoom
    this.ps = this.ps.filter((p) => p.birth + p.life > t)
    for (let p of this.ps) {
      const age = t - p.birth
      if (age < 0) continue
      const base = (1 - age / p.life) ** 0.66
      for (let j = 0; j < (s ? 1 : p.trail); j++) {
        if (n >= max) break
        let h = age - j * 0.036
        if (h < 0) break
        let a = p.lock ? mix(smooth(h / 0.91), 1.12, smooth((h - 2) / 2)) : Math.log(1 + h * 0.6) / 0.6
        const shoot = p.trail === 9,
          sign = Math.sign(p.x)
        const centerX = mix(p.x, sign * (8.91 + Math.abs(p.x) * 0.108), zoom)
        const lift = p.y >= 27.6 ? 12.65 : p.y < 10 ? 0 : -1.1
        this.coords[n * 3] = p.lock ? p.x + p.dx * a : centerX + p.dx * a * (shoot ? kx : ksize)
        this.coords[n * 3 + 1] = p.lock
          ? p.y + p.dy * a
          : p.y + lift * zoom + (p.dy * a - h * h * 1.68) * (shoot ? 1 + 0.31 * zoom : ksize)
        this.coords[n * 3 + 2] = p.z + p.dz * a
        this.size[n] = p.size * (1 - j * 0.067) * (p.lock ? 0.97 : 1 - 0.24 * zoom)
        this.color[n * 3] = p.c.r
        this.color[n * 3 + 1] = p.c.g
        this.color[n * 3 + 2] = p.c.b
        this.alpha[n] = base * (j === 0 ? (s ? 0.81 : 1.09) : 0.56 / (j + 0.85))
        n++
      }
    }
    for (let attr of Object.values(v.attributes)) {
      if (attr instanceof T.BufferAttribute) {
        attr.clearUpdateRanges()
        if (n) attr.addUpdateRange(0, n * attr.itemSize)
        attr.needsUpdate = true
      }
    }
    v.setDrawRange(0, n)
    this.fire.material.uniforms.screen.value = innerHeight * this.w.scale * 1.22
    this.last = t
  }
}
