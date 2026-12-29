import * as T from 'three'
import { Hero, friend, paperWing, berths } from './actors'
import { foot, group, aimPoint } from './vox'
import { ChaseView } from './sight'
import { Weather } from './sky'
import { PortraitLens } from './lens'
import { Ground } from './land'
import { Changes } from './changes'
import { buildLandmarks } from './scenes'
import { clamp, dist, mix, smooth, PI, type Save, type Triple, prefs, tasks, delta } from './lore'

const vec = new T.Vector3()
const markerSight = new T.Line3()
export class World {
  renderer: T.WebGLRenderer
  scene = new T.Scene()
  camera = new T.PerspectiveCamera(57, 1, 0.073, 336)
  weather = new Weather(this.scene)
  root = group(this.scene)
  hero = new Hero(this.scene)
  position = this.hero.base.position
  guide = paperWing(this.scene)
  plane = paperWing(this.scene, true, true)
  ground: Ground
  stage: Changes
  shadow = foot(this.scene, 2.36)
  crew = [0, 1, 2].map((i) => friend(this.scene, i))
  crewShadow = this.crew.map(() => foot(this.scene, 1.56))
  trail: T.Vector3[] = []
  trailAhead = 0
  stamp = new T.Vector3(9999, 999, 999)
  bench = ''
  greetingUntil = 0
  flightMoment = 0
  lastShadow = -10
  quality = -1
  eco = false
  slow = 0
  scale = 1
  useShadow = true
  portraitBlur = false
  private lens?: PortraitLens
  constructor(
    canvas: HTMLCanvasElement,
    public s: Save,
    public pref: typeof prefs,
  ) {
    this.renderer = new T.WebGLRenderer({
      canvas,
      antialias: true,
      alpha: false,
      powerPreference: 'high-performance',
    })
    this.renderer.setClearColor(0x664a64)
    this.root.userData.land = true
    this.ground = new Ground(this.root, s)
    buildLandmarks(this.ground)
    this.stage = new Changes(this.root, this.ground, s)
    this.renderer.shadowMap.type = T.PCFShadowMap
    this.renderer.shadowMap.autoUpdate = false
    this.plane.visible = false
    this.resize()
  }
  // Isolated shader compilation or a tab switch should not change the user's
  // settings. Only sustained missed frames activate a session-local fallback.
  pace(seconds: number) {
    if (!this.pref.autoQuality || this.eco) return false
    this.slow = seconds > 0.072 ? this.slow + Math.min(0.222, seconds) : Math.max(0, this.slow - 0.14)
    if (this.slow < 1.97) return false
    this.eco = true
    this.slow = 0
    this.resize()
    return true
  }
  setSurface(width: number, height: number, scale: number) {
    // The canvas rounds fractional pixel sizes down. Three rounds a newly
    // resized viewport to the nearest pixel but uses the canvas rule when
    // binding the screen. Bind it before the first draw, including for PNGs.
    this.renderer.setDrawingBufferSize(width, height, scale)
    this.renderer.setRenderTarget(null)
  }
  resize() {
    const q = this.eco ? 0 : this.pref.quality,
      r = this.renderer
    const pixelRatio = Math.min([1, 1.35, 2][q], devicePixelRatio)
    const w = innerWidth,
      h = innerHeight
    this.camera.aspect = w / h
    this.camera.fov = clamp(57 + Math.max(0, 1.28 - w / h) * 22, 55, 77)
    this.camera.updateProjectionMatrix()
    this.scale = Math.min(
      pixelRatio,
      Math.sqrt((this.eco ? 384000 : [810000, 2300000, 4100000][q]) / (w * h)),
    )
    this.setSurface(w, h, this.scale)
    if (q !== this.quality) {
      this.quality = q
      this.useShadow = q !== 0
      r.shadowMap.enabled = this.useShadow
      this.weather.sun.shadow.mapSize.setScalar(q === 2 ? 2048 : 1536)
      this.weather.sun.shadow.map?.dispose()
      this.weather.sun.shadow.map = null
      this.lastShadow = -10
    }
  }
  invalidate() {
    this.stage.refresh()
    this.lastShadow = -10
  }
  get night() {
    const i = this.s.i
    if (i === 21) return this.s.day ? 0.97 : 0.13
    return i <= 1
      ? 0.12
      : i <= 5
        ? 0.17
        : i <= 8
          ? 0.3
          : i <= 10
            ? 0.53
            : i <= 15
              ? 0.92
              : i <= 19
                ? 0.75
                : 0.97
  }
  private readonly chase = new ChaseView()
  rig(
    yaw: number,
    pitch: number,
    len: number,
    snap: boolean,
    dt: number,
    skip = false,
    baseY = this.position.y,
    portrait = false,
  ) {
    const { position: p, camera: c } = this
    let y = baseY + Math.min(1.97, 0.91 + 0.154 * len)
    const D = Math.max(portrait ? 1.965 / c.aspect : 0, len * (innerWidth < 0.78 * innerHeight ? 1.19 : 1))
    const sy = Math.sin(yaw),
      cy = Math.cos(yaw)
    let lift = 0
    if (!skip) {
      // A friend walking between the lens and the courier should keep its
      // footing. Raise the sightline instead of pushing it sideways off a leaf.
      if (!this.bench) {
        for (const [i, friend] of this.crew.entries()) {
          if (!friend.visible) continue
          const dx = friend.position.x - p.x,
            dz = friend.position.z - p.z
          const behind = dz * cy - dx * sy,
            lateral = Math.abs(dx * cy + dz * sy)
          if (behind < 0.62 || behind >= D || lateral > 1.19) continue
          const top = (i === 2 ? 1.54 : 1.26) + friend.position.y - baseY
          const clear = clamp(Math.atan2(top, behind) - Math.atan2(y - baseY, D), -0.12, 0.64)
          lift = Math.max(lift, (clear - pitch) * smooth((1.19 - lateral) / 0.7))
        }
      }
    }
    if (skip) this.chase.reset()
    const view = skip
      ? { angle: pitch, yaw, reach: D }
      : this.chase.fit(this.ground, c, p, baseY, yaw, pitch, y, D, dt, snap, this.hero.flower.visible, lift)
    const angle = view.angle,
      L = view.reach
    c.userData.dist = L
    c.userData.lift = angle - pitch
    y = Math.min(y, baseY + 0.62 + L * 0.2)
    if (portrait) y = Math.min(y, baseY + 0.919 + (L - 2.89) * 0.122 + (this.hero.flower.visible ? 0.11 : 0))
    c.position.set(
      p.x - Math.sin(view.yaw) * Math.cos(angle) * L,
      y + Math.sin(angle) * L,
      p.z + Math.cos(view.yaw) * Math.cos(angle) * L,
    )
    c.lookAt(p.x, y, p.z)
    this.hero.base.visible = true
  }
  protectSubject() {
    this.chase.protectSubject(this.camera, this.hero.base)
  }
  // Sample the actual walk by distance, independently of render rate. All three
  // companions follow that walk when it curves, even after the player has left
  // the bridge. Never use the viewing direction to decide which lane to walk in.
  trackWalk(yaw: number) {
    const p = this.position,
      trail = this.trail,
      stride = 0.16
    if (!trail.length || p.distanceTo(trail[0]) > 6) {
      const dock = p.x >= -75 && p.x <= -46.6 && Math.abs(p.z - 36) < 6
      const dx = dock ? -1 : -Math.sin(yaw),
        dz = dock ? 0 : Math.cos(yaw)
      trail.length = 0
      for (let j = 0; j < 32; j++)
        trail.push(new T.Vector3(p.x + dx * j * stride, p.y, p.z + dz * j * stride))
    }
    let gap = p.distanceTo(trail[0])
    while (gap >= stride) {
      const q = trail.pop()!
      q.copy(trail[0]).lerp(p, stride / gap)
      trail.unshift(q)
      gap = p.distanceTo(q)
    }
    this.trailAhead = gap / stride
  }
  escort(i: number, snap: boolean, dt: number) {
    const trail = this.trail,
      k = 8 * (i + 1)
    const fx = trail[k - 3].x - trail[k + 3].x,
      fz = trail[k - 3].z - trail[k + 3].z,
      d = Math.hypot(fx, fz) || 1
    const ax = mix(trail[k].x, trail[k - 1].x, this.trailAhead),
      ay = mix(trail[k].y, trail[k - 1].y, this.trailAhead),
      az = mix(trail[k].z, trail[k - 1].z, this.trailAhead)
    const lane = i === 1 ? 1 : -1,
      bank = smooth(Math.max(-61 - ax, ax + 49) / 2.5)
    let x = ax - (fz / d) * lane * bank * 1.12,
      z = az + (fx / d) * lane * bank * 1.12
    // Stay on the bent leaves while the traveller's trail straightens out.
    if (x > -61 && x < -49) {
      const u = (-49 - x) / 1.5,
        j = Math.floor(u),
        bridge = this.s.draftPath,
        center = 36 + 1.6 * mix(bridge[j - 1] || 0, bridge[j] || 0, u - j)
      z = center + clamp((z - center) * 0.21 + lane * 0.34, -0.82, 0.82)
    }
    const support = this.ground.at(ax, az, 0.06, false, ay)
    const floor = support >= -0.2 && support - ay < 0.49 && ay - support < 1.65 ? support : ay
    const point = this.sidestep(i, x, floor, z, dt, snap, { x: ax, z: az, nx: -fz / d, nz: fx / d })
    const seed = this.crew[i],
      feet = seed.position.y
    const surface = this.ground.at(point.x, point.z, 0.06, false, snap ? floor : feet)
    // Follow a drop off the edge of a book without snapping to the floor.
    let y = surface
    if (!snap && surface < feet - 0.01 && (surface < feet - 0.5 || seed.userData.fall)) {
      const speed = Math.min(16, (seed.userData.fall || 0) + dt * 18)
      y = Math.max(surface, feet - speed * dt)
      seed.userData.fall = speed
    } else seed.userData.fall = 0
    return { ...point, y, angle: Math.atan2(fx, fz) }
  }
  // Choose a short step around the traveller, then ease back to the original
  // spot. Turning the camera to compose a photo never moves the subjects.
  private sidestep(
    i: number,
    x: number,
    y: number,
    z: number,
    dt: number,
    snap: boolean,
    trail?: { x: number; z: number; nx: number; nz: number },
  ) {
    const a = this.crew[i].position,
      p = this.position,
      g = this.ground
    const gap = dist(a.x, a.z, x, z)
    if (!trail && gap < 0.001 && dist(p.x, p.z, x, z) > 4.1) return { x, z }
    const reset = snap || gap > 6
    // Each silhouette includes the moving arms, life ring and seed head.
    // Only the boots determine the landing height, including on an overpass.
    const radius = i === 0 ? 0.66 : i === 1 ? 0.51 : 0.6,
      height = i === 0 ? 1.28 : i === 1 ? 1.41 : 1.49
    const clear = (u: number, v: number, moving = false) => {
      if (!trail && this.s.i < 2 && u > -63.04) return false
      const base = moving && trail ? a.y : y
      const h = g.at(u, v, 0.06, false, base)
      const stepping = moving && (dist(u, v, x, z) > 0.42 || h < y - 0.08)
      if (moving && trail && this.crew[i].userData.fall && h > base + 0.01) return false
      const drop = moving && trail && h < base - 0.49 && (y < base - 0.48 || this.crew[i].userData.fall)
      if (
        h < -0.2 ||
        (!drop && Math.abs(h - base) >= 0.5) ||
        g.obscures(u, v, radius, h + (stepping ? 0.498 : 0.31), h + height)
      )
        return false
      if (trail && h > 0) {
        if (Math.abs(g.at(u, v, 0.015, false, h) - h) > 0.17) return false
        // Leave room for the toes and the lower chest at the next riser.
        if (
          !stepping &&
          g.hasUnderpass(u, v) &&
          g.at(u + trail.nz * 0.38, v - trail.nx * 0.38, 0.06, false, h) > h + 0.15
        )
          return false
      }
      if (trail && u > -61 && u < -49) {
        if (g.at(u, v - 0.2, 0.06, false, h) < -0.2 || g.at(u, v + 0.2, 0.06, false, h) < -0.2) return false
      }
      return stepping || !g.obscures(u, v, radius * 0.72, h + 0.17, h + 0.4)
    }
    // Drop into the traveller's lane before reaching an obstacle. Test the
    // interpolated step too, since a clear endpoint may lie across a post.
    if (
      trail &&
      (Math.abs(g.at(x, z, 0.06, false, y) - y) > 0.18 ||
        !clear(x, z) ||
        g.obscures((x + trail.x) / 2, (z + trail.z) / 2, 0.25, y + 0.4, y + height))
    ) {
      x = trail.x
      z = trail.z
      if (!clear(x, z)) {
        for (const offset of [0.33, -0.33, 0.68, -0.68, 1, -1, 1.38, -1.38]) {
          const cx = x + offset * trail.nx,
            cz = z + offset * trail.nz
          if (clear(cx, cz) && !g.obscures((x + cx) / 2, (z + cz) / 2, 0.14, y + 0.4, y + height)) {
            x = cx
            z = cz
            break
          }
        }
      }
    }
    // A new trail after a warp is a straight estimate. Keep its tail
    // inside the same room if that estimate went through a roof or post.
    if (reset && trail) {
      for (const f of [0.5, 0.75, 1]) {
        const cx = mix(p.x, trail.x, f),
          cz = mix(p.z, trail.z, f)
        if (!g.obscures(cx, cz, 0.24, y + 0.49, y + height)) continue
        x = mix(p.x, trail.x, f - 0.25)
        z = mix(p.z, trail.z, f - 0.25)
        break
      }
    }
    const pace = reset
      ? 1
      : Math.min(
          1 - Math.exp(-dt * (trail ? 17 : 13)),
          (dt * (trail ? 8 : 5.1)) / (dist(a.x, a.z, x, z) || 0.001),
        )
    const u = mix(a.x, x, pace),
      v = mix(a.z, z, pace)
    let best = Infinity,
      bx = u,
      bz = v
    const distance = (cx: number, cz: number, other: T.Vector3) => {
      const rise = trail ? (reset ? y : a.y) - other.y : 0
      const fall = !reset && this.crew[i].userData.fall
      if (fall && rise > 0) {
        const approach = clamp(1 - (rise - 1.45) / (fall * 0.27), 0, 1)
        const flat = dist(cx, cz, other.x, other.z)
        return mix(Math.hypot(flat, rise), (1 - approach) * 1.74 + flat, clamp(fall / 9, 0, 1))
      }
      return Math.hypot(cx - other.x, cz - other.z, rise)
    }
    const consider = (cx: number, cz: number) => {
      const player = distance(cx, cz, p)
      if (player < radius + 0.75) return
      let margin = 4 * Math.max(0, radius + 0.86 - player)
      // Start moving sideways while a runner is still approaching the dock.
      if (!trail && this.s.i < 2)
        margin += 2 * Math.max(0, 0.95 - Math.abs(cz - p.z)) * clamp((2.1 - Math.abs(cx - p.x)) * 3, 0, 1)
      for (let j = 0; j < this.crew.length; j++) {
        if (j === i || ((reset || trail) && j > i)) continue
        const b = this.crew[j].position,
          d = distance(cx, cz, b),
          limit = radius + (j === 0 ? 0.66 : j === 1 ? 0.51 : 0.6)
        if (j < i && d < limit) return
        margin += 2 * Math.max(0, limit + 0.08 - d)
      }
      const cost = dist(cx, cz, x, z) + margin
      if (cost >= best || !clear(cx, cz, !reset)) return
      best = cost
      bx = cx
      bz = cz
      return margin === 0
    }
    if (consider(u, v)) return { x: u, z: v }
    if (!reset) consider(a.x, a.z)
    const ox = reset ? x : a.x,
      oz = reset ? z : a.z
    for (let r = reset ? 0.34 : Math.max(0.03, dt * 8); r < 3.4; r *= 1.45) {
      for (let j = 0; j < 16; j++) {
        const angle = (j * PI) / 8
        consider(ox - r * Math.cos(angle), oz + r * Math.sin(angle))
      }
      if (best < Infinity) break
    }
    if (best === Infinity && !reset && clear(a.x, a.z, true)) return { x: a.x, z: a.z }
    return { x: bx, z: bz }
  }
  get groupInReach() {
    return this.crew.every((a) => a.position.distanceToSquared(this.position) < 6.2 * 6.2)
  }
  companions(
    t: number,
    dt: number,
    gathered = false,
    ride = false,
    snap = false,
    ending = false,
    yaw = 0,
    portrait = false,
  ) {
    const s = this.s,
      p = this.position
    const trail = this.trail
    const follow = s.i === 19 && !gathered && !ride && !this.bench && !ending
    const waiting = !follow && !gathered && !ride && !this.bench && !ending
    if (!follow || snap) trail.length = 0
    if (follow) this.trackWalk(yaw)
    for (const [i, a] of this.crew.entries()) {
      // Keep both boots on the planks and clear of the brass ruler.
      let x = i === 1 ? -63.26 : -63.52,
        z = 34.24 + i * 1.63,
        y = 0,
        angle = -PI / 2
      if (s.i <= 1) z = [34.13, 35.46, 37.5][i]
      if (s.i >= 2 && s.i <= 18) angle = p.x < -62 ? -PI / 2 : PI / 2
      if (gathered || s.i >= 20 || ending) {
        x = [-2.2, 1.62, 2.92][i]
        y = 6.39
        z = -86.6 + i * 0.36
        angle = ending ? PI : 0
      }
      if (this.bench) {
        const seat = i === (this.bench === 'book' ? 1 : 0)
        a.visible = this.crewShadow[i].visible = seat
        if (!seat) continue
        x = p.x + 1.217
        z = p.z + 0.031
        y = p.y
        angle = -0.21
      } else a.visible = true
      if (gathered) {
        x = [-2.04, 0.54, 1.97][i]
        z = [-86.04, -86.27, -85.97][i]
        y = i === 2 ? 6.36 : 6.39
        angle = (1 - i) * 0.21
      }
      if (ride) {
        vec
          .fromArray(berths[i])
          .multiply(this.plane.scale)
          .applyQuaternion(this.plane.quaternion)
          .add(this.plane.position)
        x = vec.x
        y = vec.y
        z = vec.z
        angle = this.plane.rotation.y
      }
      if (follow) ({ x, y, z, angle } = this.escort(i, snap, dt))
      const speed = snap || ride ? 1 : 1 - Math.exp(-dt * 13)
      if (waiting) ({ x, z } = this.sidestep(i, x, y, z, dt, snap))
      const d = dist(x, z, a.position.x, a.position.z)
      a.position.lerp(vec.set(x, y, z), follow || waiting ? 1 : speed)
      if (ride) a.rotation.copy(this.plane.rotation)
      else a.rotation.set(0, a.rotation.y + delta(a.rotation.y, angle) * speed, 0, 'YXZ')
      // A sidestep can take a seed from the planks onto the lower path.
      const floor = this.ground.at(a.position.x, a.position.z, 0.06, false, y)
      a.position.y = waiting && floor > -0.18 && Math.abs(floor - y) < 0.5 ? floor : y
      a.pose(
        t,
        !snap && !ride && !this.bench && d > (waiting ? dt * 0.6 : 0.047),
        (s.i === 2 && t < this.greetingUntil) ||
          (s.i === 18 && i === 0 && !this.bench) ||
          (ride && this.flightMoment > 4.1 + i * 0.39 && this.flightMoment < 6.68 + i * 0.37),
        this.pref.reduced,
        !!this.bench,
        portrait,
      )
      if (!ride && !this.bench && !gathered && !ending) {
        const c = Math.cos(a.rotation.y),
          s = Math.sin(a.rotation.y)
        const rise = this.ground.riser(a.position.x, a.position.z, a.position.y, 0.469)
        a.chest.position.y += Math.max(0, rise - 0.059) / a.scale.y
        for (const boot of a.feet) {
          const u = boot.position.x * a.scale.x,
            v = boot.position.z * a.scale.z
          const x = a.position.x + c * u + s * v,
            z = a.position.z + c * v - s * u
          const trim = this.ground.shoe(x, z, a.position.y, 0.127)
          const step = this.ground.riser(x, z, a.position.y, 0.158)
          const h = Math.max(trim, step)
          const tilt = Math.max(0, Math.sin(boot.rotation.x) * 0.061)
          boot.position.y += Math.max(0, (h + tilt) / a.scale.y - (boot.position.y - 1.197))
          const stretch = Math.max(0, rise - h - 0.144)
          boot.scale.y = 1 + stretch / 0.181
          boot.position.y += (stretch * 0.43) / a.scale.y
        }
      }
      if (ride) this.crewShadow[i].visible = false
      else this.contact(this.crewShadow[i], a.position, floor)
    }
  }
  private contact(shade: ReturnType<typeof foot>, p: T.Vector3, floor: number) {
    // Keep the soft contact on the surface even on the lightweight setting.
    // The full-resolution sun shadow handles the silhouette above a jump.
    const rise = p.y - floor,
      reach = this.useShadow ? 1.6 : 2.4
    shade.visible = floor > -0.18 && rise > -0.2 && rise < reach
    if (!shade.visible) return
    shade.material.opacity = 0.74 * (1 - smooth(rise / reach))
    shade.position.set(p.x, floor + 0.062, p.z)
    // Follow a continuous incline, never a ledge or a discrete stair riser.
    const left = this.ground.at(p.x - 0.25, p.z, 0.06, false, p.y),
      right = this.ground.at(p.x + 0.25, p.z, 0.06, false, p.y)
    const slope = Math.abs(left + right - 2 * floor) < 0.01 && Math.abs(right - left) < 0.2
    shade.rotation.set(-PI / 2, 0, slope ? Math.atan2(right - left, 0.5) : 0, 'ZXY')
  }
  guidePose(t: number, yaw: number, disabled = false, a: Triple = tasks[this.s.i].at) {
    const k = this.guide,
      p = this.position
    const visible = this.s.i >= 2 && !disabled && !this.plane.visible
    const targetX = a[0] - p.x,
      targetZ = a[2] - p.z
    const u = Math.atan2(targetX, -targetZ)
    const dx = Math.cos(yaw) * 1.34 + 0.46 * Math.sin(u),
      dz = Math.sin(yaw) * 1.34 - 0.46 * Math.cos(u),
      y = p.y + 1.67 + 0.21 * Math.sin(t * 2.46)
    const spread = Math.max(1, 1.19 / Math.hypot(dx, dz))
    let x = p.x + dx * spread,
      z = p.z + dz * spread,
      h = y
    const prior = k.userData
    if (visible) {
      // The folded wings sweep farther up than down. Also check the short
      // line back to the shoulder, so a thin wall cannot split the pair.
      const clear = (x: number, y: number, z: number, pad = 0) =>
        dist(x, z, p.x, p.z) > 1.16 &&
        !this.ground.obscures(x, z, 0.64 + pad, y - 0.29 - pad, y + 0.65 + pad) &&
        !this.ground.obscures(
          mix(p.x, x, 0.55),
          mix(p.z, z, 0.55),
          0.21 + pad,
          y - 0.16 - pad,
          y + 0.26 + pad,
        )
      const dt = t - prior.time
      const follow = k.visible && dt > 0 && dt < 0.18 && k.position.distanceToSquared(p) < 14
      const blocked = !clear(x, h, z, 0.09)
      if (blocked) {
        const r = clamp(Math.hypot(dx, dz), 1.34, 1.67),
          start = Math.atan2(dz, dx)
        let best = Infinity
        for (let j = 0; j < 16; j++) {
          const turn = ((j % 2 ? -1 : 1) * Math.ceil(j / 2) * PI) / 8
          const cx = p.x + Math.cos(start + turn) * r,
            cz = p.z + Math.sin(start + turn) * r
          for (const lift of [0, 0.54, -0.53, -0.97]) {
            const cy = y + lift
            const cost =
              Math.abs(turn) +
              Math.abs(lift) * 1.23 +
              (follow ? 0.46 * dist(cx, cz, k.position.x, k.position.z) : 0)
            if (cost >= best || !clear(cx, cy, cz, 0.09)) continue
            best = cost
            x = cx
            z = cz
            h = cy
          }
        }
      }
      // Rise over a seed's crown as the group changes direction.
      for (const seed of this.crew) {
        if (!seed.visible || Math.abs(seed.position.y - p.y) > 1.1) continue
        const gap = dist(x, z, seed.position.x, seed.position.z)
        if (gap > 1.5) continue
        const top = seed.position.y + (seed.species === 0 ? 1.62 : seed.species === 1 ? 1.75 : 1.83)
        const lift = mix(h, top, smooth((1.5 - gap) / 0.52))
        if (lift > h && clear(x, lift, z)) h = lift
      }
      // Swing around the courier instead of cutting through their head
      // when a post or the camera changes the preferred side.
      if (follow) {
        const from = Math.atan2(k.position.z - p.z, k.position.x - p.x),
          to = Math.atan2(z - p.z, x - p.x),
          r0 = dist(k.position.x, k.position.z, p.x, p.z),
          stride = dt * 8,
          reach = clamp(dist(x, z, p.x, p.z), Math.max(1.17, r0 - stride), Math.max(1.18, r0 + stride)),
          cy = clamp(h, prior.altitude - stride, prior.altitude + stride)
        let turn = delta(from, to)
        const mid = from + turn * 0.5
        if (Math.abs(turn) > 1.4 && !clear(p.x + reach * Math.cos(mid), cy, p.z + reach * Math.sin(mid)))
          turn -= Math.sign(turn) * 2 * PI
        const step = clamp(turn, -stride / reach, stride / reach)
        const tryStep = (angle: number, altitude: number) => {
          const cx = p.x + Math.cos(angle) * reach,
            cz = p.z + Math.sin(angle) * reach
          if (!clear(cx, altitude, cz)) return false
          x = cx
          z = cz
          h = altitude
          return true
        }
        tryStep(from + step, cy) ||
          tryStep(from + step, prior.altitude) ||
          tryStep(from, cy) ||
          tryStep(from - step, cy) ||
          tryStep(from, prior.altitude)
      }
      prior.altitude = h
      prior.time = t
    }
    k.visible = visible
    k.position.set(x, h, z)
    k.rotation.set(-0.63 + 0.13 * Math.cos(t * 4), PI - u, 0.064 * Math.sin(t * 2.1), 'YXZ')
    for (let j = 0; j < 2; j++)
      k.children[j].rotation.z = (j ? 1 : -1) * (0.41 + 0.39 * Math.sin(t * (this.pref.reduced ? 5 : 13)))
    if (this.plane.visible) this.shadow.visible = false
    else this.contact(this.shadow, p, this.ground.at(p.x, p.z, 0.18, false, p.y))
  }
  protectView() {
    aimPoint.value.copy(this.position)
    aimPoint.value.y += 1.02
    this.ground.props.protectSight(this.camera.position, aimPoint.value)
  }
  // The pickup may still be within reach after the courier runs past it.
  // Clear the view without changing its interaction radius or collected flag.
  private clearMarker(marker: T.Group) {
    if (!marker.visible) return
    const t = markerSight.closestPointToPointParameter(marker.position, true)
    const gap = markerSight.at(t, vec).distanceTo(marker.position)
    // A tiny object next to a close lens can still fill much of the screen.
    const radius = 1.12 + 0.44 * smooth(1 - t)
    if (gap < 2) marker.scale.multiplyScalar(smooth((gap - radius) / (2 - radius)))
  }
  draw(t: number, dt: number, dark = this.night, show = false, force = false) {
    const { position: p, renderer: r, weather, ground } = this
    this.protectView()
    ground.animate(t, p.x, p.z, this.eco && !show)
    this.stage.step(t, this.s.i, p, this.crew)
    // step restores the animated scale every frame, including after turning.
    markerSight.set(this.camera.position, aimPoint.value)
    for (const marker of this.stage.rewards) this.clearMarker(marker)
    for (const marker of this.stage.coin) this.clearMarker(marker)
    this.clearMarker(this.stage.mailbox)
    this.clearMarker(this.stage.water)
    if (this.plane.visible) this.stage.sailplane.visible = false
    if (show) {
      this.stage.sign.visible = false
      this.stage.effect.visible = false
      this.stage.water.visible = false
      this.stage.mailbox.visible = false
    }
    weather.step(
      t,
      dt,
      this.camera,
      p,
      dark,
      show ? 1 : smooth((10 - dist(p.x, p.z, 0, -86)) / 10),
      this.pref.reduced ? 0.19 : show ? 0.5 : 0.96,
      force,
      !show && this.s.i === 21 && !this.s.day,
    )
    if (this.useShadow) {
      if (force || this.lastShadow < 0 || !this.stamp.equals(p)) {
        weather.anchor(p.x, p.y, p.z)
        this.stamp.copy(p)
      }
      // Refresh once per animated frame, including idle poses and companions.
      // A still or a second pass through the portrait lens can reuse that map.
      this.lastShadow = t
      r.shadowMap.needsUpdate = true
    }
    this.expose()
  }
  expose() {
    const r = this.renderer
    if (this.portraitBlur && this.hero.portrait) {
      this.lens ??= new PortraitLens(r)
      this.lens.draw(r, this.scene, this.camera, this.position)
    } else {
      this.lens?.release()
      r.render(this.scene, this.camera)
    }
  }
  // Re-render the same view at print size on low resolution displays, then
  // restore the canvas synchronously. No extra simulation frame or HUD.
  still() {
    const r = this.renderer,
      e = r.domElement
    const before = r.getPixelRatio()
    const side = Math.max(e.width, e.height)
    const ratio = side < 1920 ? 1920 / Math.max(innerWidth, innerHeight) : before
    const take = () => {
      this.expose()
      return e.toDataURL('image/png')
    }
    if (before >= ratio) return take()
    let png = ''
    try {
      this.setSurface(innerWidth, innerHeight, ratio)
      png = take()
    } finally {
      this.setSurface(innerWidth, innerHeight, before)
      this.expose()
    }
    return png.startsWith('data:image/png') ? png : take()
  }
}
