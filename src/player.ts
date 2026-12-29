import * as T from 'three'
import { PI, TAU, mix, clamp, dist, delta, smooth, type Triple, tasks, safePoints, side } from './lore'
import { bodyRadius, stepHeight } from './contact'
import { StairStride, flightAt } from './stairs'
import { pathTo } from './path'
import type { World } from './world'
import type { Soundscape } from './sounds'
const tmp = new T.Vector3()
const destination = new T.Vector3()
const up = new T.Vector3(0, 1, 0)
// Same clearance for a fence board and its slightly wider snow-capped post.
const limitX = 133.794,
  limitZ = 98.794
export type Ride = 'fold' | 'glide' | 'wire' | 'wind' | 'lift'
export const journeys: Record<
  Ride,
  { start: Triple; end: Triple; length: number; height: number; level: number }
> = {
  fold: { start: [-60.35, 0.76, 36], end: [-45, 0, 36], length: 3.8, height: 4.5, level: 2 },
  glide: { start: [79, 18.35, 6], end: [79, 9, -39], length: 7.8, height: 1.86, level: 10 },
  wire: { start: [74, 9, -41], end: [28, 0, -38], length: 5.5, height: 4.7, level: 11 },
  wind: { start: [-14, 0, -38], end: [-40, 0, 36], length: 8.5, height: 28, level: 16 },
  lift: { start: [-41, 0.26, 23], end: [0, 6, -80], length: 12, height: 36, level: 20 },
}
export type Pose = 'idle' | 'root' | 'listen' | 'wave' | 'smile' | 'bridge'
export class Traveller {
  yaw = 0
  pitch = 0.158
  len = 6.36
  targetAngle: number | null = null
  vz = 0
  vx = 0
  vy = 0
  grounded = true
  gliding = false
  jumping = false
  jumpGrace = 0
  buffer = 0
  speed = 0
  walkPhase = 0
  stride = 0
  keys = new Set<string>()
  joyX = 0
  joyY = 0
  joySprint = false
  pose: Pose = 'idle'
  wave = 0
  listening = 0
  ride: Ride | null = null
  elapsed = 0
  passed = 0
  sway = 0
  windX = 0
  route: Triple[] = []
  stuck = 0
  followBend: boolean | 'stamp' = false
  snap = true
  lastSafe: Triple | null = null
  private slideTarget: Triple | null = null
  private glideAway: { x: number; z: number } | null = null
  survived = 0
  wetTip = 0
  lost = 0
  bloomPreview = true
  bonus = false
  floatY = 0
  private viewSpeedY = 0
  private braking = false
  partyBack = 0
  private partyShift = 0
  constructor(
    public w: World,
    public sound: Soundscape,
    public note: (m: string) => void,
    public landed: (ride: Ride) => void,
  ) {}
  get s() {
    return this.w.s
  }
  get p() {
    return this.w.position
  }
  get water() {
    return [3, 5, 17].includes(this.s.i) || this.bonus
  }
  get target() {
    return tasks[this.s.i]
  }
  get here() {
    return this.p.toArray() as Triple
  }
  get onRoute() {
    return this.route.length > 0
  }
  near(at: Triple, r = 2.7) {
    return Math.abs(this.p.y - at[1]) < 2 && dist(this.p.x, this.p.z, at[0], at[2]) <= r
  }
  resetKeys() {
    this.keys.clear()
    this.joyX = this.joyY = this.buffer = 0
    this.jumping = false
    this.joySprint = false
  }
  stop() {
    this.followBend = false
    this.vx = this.vz = this.speed = this.vy = 0
    this.resetKeys()
    this.route = []
    this.stuck = 0
    this.targetAngle = null
  }
  turnAt(pos: Triple, snap = false) {
    const [x, , z] = pos,
      p = this.p
    if (dist(p.x, p.z, x, z) < 0.32) return
    const a = Math.atan2(x - p.x, p.z - z)
    if (snap || this.w.pref.reduced) {
      this.yaw = a
      this.targetAngle = null
    } else this.targetAngle = a
  }
  // Look just beyond the traveller's feet on a curved bridge. Looking at the
  // first leaf after crossing it would tell a player to walk backwards.
  bend(stamp = false): Triple | undefined {
    const { i, route, other, draftPath } = this.s,
      p = this.p
    const sample = (rows: number[], u: number) => {
      const j = Math.floor(u)
      return mix(rows[j - 1] || 0, rows[j] || 0, u - j)
    }
    // Stay on the stone road when the letter is read at the post window.
    // A straight line to the dock runs across the parcels and the lamppost.
    if (i === 1 && p.x > -104 && p.x < -73 && p.z > 23 && p.z < 39) {
      if (p.z < 32.4 && p.x < -97.15) return [-99.65, 0, 35.78]
      if (p.x < -96.4) return [-96, 0, 35.37]
      if (p.x < -88) return [-85.6, 0, 33.6]
      return [-72, 0, 36]
    }
    // Follow the curve around the saucer. The little lights delineate the
    // edge of the path; either direction should stay between the two rows.
    if (i === 2 && p.x >= -48 && p.x < -27 && p.z > 32.8 && p.z < 44.7) {
      if (p.x < -42.8) return [-41, 0, 36]
      return [-24, 0, 44.45]
    }
    if ((i === 3 || i === 5) && p.x > -26 && p.x < -8 && p.z > 39 && p.z < 51) {
      if (p.x < -18.7 && p.z < 44.3) return [-20.1, 0, 45.34]
      if (p.x < -15.6) return [-14.6, 0, 47.91]
      return [-6.5, 0, 48.77]
    }
    if (i === 4 && p.x > -19 && p.x < 4 && p.z > 43 && p.z < 52) {
      if (p.x > -11.5) return [-13.2, 0, 48.74]
      return [-21.8, 0, 44.8]
    }
    // Line up with the handle before leaving the bowl, even if the player
    // poured the water from the edge. A fixed point here sent W off the ramp.
    if (i === 6 && p.x < 10 && Math.abs(p.z - 49) < 5 && p.x > -4) {
      if (p.x > 4.4 && p.y < (p.x - 2) * 0.2 - 0.42) return [3.52, 0, 49]
      return [Math.max(2.7, p.x + (Math.abs(p.z - 49) > 1.8 ? 0.5 : 2.12)), 0, 49]
    }
    if (stamp || i === 7) {
      const leaves = stamp ? other : route
      if (leaves.length !== 4 || p.y <= 4 || p.x >= (stamp ? 63.5 : 62.8)) return
      const x = clamp(p.x + 1.85, 53, 63.9)
      return [x, 6, 49 + sample(leaves, Math.min(4, (x - 53) / 2.25)) * 2.5]
    }
    if (i === 8 && p.z > 43.8 && Math.abs(p.x - 79) > 1.4) return [79, 6, 48.6]
    if ((i === 18 || i === 19) && draftPath.length === 4 && (i === 18 ? p.x > -61.8 : p.x < -48.5)) {
      const east = i === 19,
        x = clamp(p.x + (east ? 1.46 : -1.46), east ? -61 : -63, east ? -47 : -49)
      return [x, 0.12, 36 + sample(draftPath, Math.max(0, (-49 - x) / 1.5)) * 1.6]
    }
    // Clear the east railing on the path before turning toward the launch pad.
    if (i === 19 && p.x < -42.8 && p.z > 33.2 && p.z < 38.8) return [-41, 0, 36]
  }
  resumeBend() {
    const point = this.bend()
    if (!this.w.pref.assist || !point) return
    const angle = Math.atan2(point[0] - this.p.x, this.p.z - point[2])
    this.followBend = Math.abs(delta(this.yaw, angle)) < 1.2
  }
  aim(snap = false, follow = this.w.pref.assist) {
    const bend = this.bend()
    this.followBend = follow && !!bend
    this.turnAt(bend || this.target.at, snap)
    this.pitch = this.s.i === 8 ? 0.054 : this.s.i === 0 ? 0.14 : bend ? 0.31 : 0.194
  }
  // A legacy save can put the strap in the wall or the boots past the lip.
  // Keep the same side of the wall, same storey and facing whenever possible.
  private landing(pos: Triple, maxY = Infinity): Triple | null {
    const [x, y, z] = pos,
      g = this.w.ground
    // The underside of the opening spoon slopes up to the east. Legacy
    // saves under its lower half need a nearby dry place on the same side,
    // not the current chapter's checkpoint on the far side of the map.
    const underSpoon = this.s.i >= 6 && y < 1.4 && x >= 10 && x < 17.02 && Math.abs(z - 49) < 2.92
    for (let ring = 0; ring <= (maxY === Infinity ? 42 : 18); ring++) {
      if (underSpoon && maxY === Infinity && ring === 1 && Math.abs(z - 49) < 0.84 && 17.02 - x < 3.6) {
        const floor = g.at(17.02, z, 0.18, false, y)
        if (!g.contacts.climbing && floor >= -0.2 && floor < 1.4) return [17.02, floor, z]
      }
      const n = Math.max(1, Math.ceil(ring * Math.PI))
      for (let i = 0; i < n; i++) {
        const a = (TAU * i) / n
        const u = clamp(x + Math.sin(a) * ring * 0.085, -limitX, limitX)
        const v = clamp(z + Math.cos(a) * ring * 0.085, -limitZ, limitZ)
        const base = g.at(u, v, 0.18, false, y)
        if (
          base < -0.2 ||
          base > maxY ||
          base > y + (ring === 0 && !underSpoon ? 1.6 : 0.5) ||
          g.contacts.climbing
        )
          continue
        if (Math.abs(g.at(u, v, 0.18, false, base) - base) < 0.001 && !g.contacts.climbing)
          return [u, base, v]
      }
    }
    return null
  }
  teleport(pos: Triple, yaw?: number, aim = true) {
    this.stop()
    this.ride = null
    this.w.plane.visible = false
    this.w.hero.base.visible = true
    const backup = safePoints[this.s.i]
    this.p.fromArray(this.landing(pos) ?? this.landing(backup) ?? backup)
    this.w.hero.base.rotation.set(0, PI - (yaw ?? 0), 0, 'YXZ')
    this.yaw = yaw ?? this.target.face
    this.pitch = this.s.i === 0 ? 0.14 : 0.21
    if (aim) this.aim(true)
    this.w.hero.base.rotation.y = PI - this.yaw
    this.lastSafe = this.here
    this.slideTarget = this.glideAway = null
    this.gliding = false
    this.grounded = true
    this.snap = true
    this.lost = 0
    this.w.lastShadow = -10
    this.pose = 'idle'
    this.listening = 0
    this.survived = 0
    this.floatY = this.p.y
    this.viewSpeedY = 0
  }
  home() {
    this.teleport(safePoints[this.s.i])
    this.note(this.s.i === 21 ? '折页带你回到了窗台。' : '折页带你回到了这一步的起点。')
  }
  navigate(goal = this.target.at) {
    if (this.onRoute) {
      this.route = []
      this.vx = this.vz = 0
      this.note('已停下脚步。')
      return false
    }
    if (!this.grounded || this.ride) return false
    if (this.near(goal, 1.41)) {
      this.turnAt(goal)
      this.note(this.w.pref.touch ? '到了，点金色按钮互动。' : '到了，按 E 或点金色按钮互动。')
      return true
    }
    // Stop on the south bank of the pool. The stream itself remains the
    // interaction target, so manual approaches work from either side.
    const stop: Triple =
      goal[0] === -22 && goal[2] === 43
        ? [-22, 0, 45.06]
        : goal[0] === -34 && goal[2] === 55
          ? [-34, 0, 53.66]
          : goal[0] === 79 && goal[2] === -46
            ? [79, 9, -44.78]
            : goal
    this.route = pathTo(this.w.ground, this.here, stop)
    this.stuck = 0
    if (!this.route.length) {
      this.note('这里没有步行路线。打开地图，回到任务起点再出发。')
      return false
    }
    this.targetAngle = null
    return true
  }
  jump() {
    this.jumping = true
    this.buffer = 0.17
  }
  listen() {
    this.listening = 1.39
    this.wave = 0
    this.sound.pattern()
  }
  begin(ride: Ride) {
    this.stop()
    this.ride = ride
    this.wave = this.listening = 0
    this.elapsed = this.passed = this.sway = this.windX = 0
    const j = journeys[ride]
    this.p.fromArray(j.start)
    this.yaw = 0
    this.turnAt(j.end, true)
    this.w.hero.base.rotation.y = PI - this.yaw
    this.pitch = 0.241
    this.grounded = false
    this.w.plane.visible = ride === 'fold' || ride === 'lift'
    this.w.stage.sailplane.visible = false
    if (this.w.plane.visible) this.fly(0)
    this.snap = true
    this.sound.wind(0.17)
    this.sound.page()
  }
  fly(dt: number, finish = false) {
    const mode = this.ride!
    const j = journeys[mode],
      p = this.p,
      keys = this.keys
    const dir = clamp(
      Number(keys.has('KeyD') || keys.has('ArrowRight')) -
        Number(keys.has('KeyA') || keys.has('ArrowLeft')) +
        this.joyX,
      -1,
      1,
    )
    this.elapsed += dt
    let k = finish ? 1 : Math.min(1, this.elapsed / j.length),
      a = Math.sin(PI * k)
    let u = k * 0.63 + smooth(k) * 0.37
    // The return glider unfolds on the pad. Gain clearance above the
    // mast before travelling horizontally, including both swept wingtips.
    if (mode === 'lift') u *= smooth((k - 0.075) / 0.172)
    const h = a * j.height
    p.lerpVectors(tmp.fromArray(j.start), destination.fromArray(j.end), u)
    p.y += h
    this.gliding = !this.w.plane.visible
    if (mode === 'glide') {
      this.sway = mix(this.sway, dir * 5.13, 1 - Math.exp(-dt * 6.9))
      this.windX = clamp(
        this.windX + this.sway * dt + Math.sin(u * TAU * 2) * dt * (this.w.pref.assist ? 0.72 : 1.8),
        -9,
        9,
      )
      this.windX *= Math.exp(-dt * (this.w.pref.assist ? 0.54 : 0.16))
      p.x += this.windX * (1 - smooth((k - 0.86) / 0.14) * 0.66)
      if (!finish)
        for (let n = 0; n < 3; n++)
          if (p.z <= -6 - n * 12 && !(this.passed & (1 << n))) {
            this.passed |= 1 << n
            if (Math.abs(p.x - 79) < 3.89) {
              this.passed |= 8 << n
              this.sound.grow()
              this.note('穿过风圈　' + ((this.passed >> 3).toString(2).split('1').length - 1) + ' / 3')
            } else this.note('风圈从身边划过。向中间靠一靠。')
          }
      this.pitch = 0.21 + 0.11 * a
    } else if (mode === 'wind') {
      p.x -= 11 * a
      this.pitch = 0.29 + 0.31 * a
    } else if (mode === 'lift') {
      p.x -= 9 * a * smooth(k / 0.22)
      this.pitch = 0.22 + 0.38 * a
    } else this.pitch = 0.23 + 0.12 * a
    if (this.w.plane.visible && k < 1) {
      const b = this.w.plane,
        ferry = mode === 'lift'
      // Start level with the pier and tuck the low crease away before touchdown.
      const airborne = smooth((Math.min(k, 1 - k) * j.length) / 0.44)
      const pier = !ferry && k < 0.5
      const clearance = pier ? this.w.ground.paperY + 0.0521 - j.start[1] : 0.061
      p.y += clearance * (1 - airborne)
      b.setKeel(mix(pier ? -0.43 : 0.035, -0.63, airborne))
      // Bank alongside the moon tray so the long edge lands parallel to its rim.
      const dock = ferry ? smooth((this.elapsed - j.length + 1.84) / 1.71) : 0
      const sway = (this.w.pref.reduced ? 0.2 : 1) * airborne
      this.pitch += 0.14 * dock
      b.rotation.set(
        -0.163 * Math.cos(k * PI) * sway,
        mix(PI - this.yaw, 2.03, dock),
        (dir * 0.06 + Math.sin(u * TAU) * 0.065) * sway,
        'YXZ',
      )
      const scale = ferry ? 1.85 : 1,
        span = scale * (1 - 0.058 * dock)
      b.scale.set(span, scale, span)
      b.position.copy(p).sub(tmp.set(0, ferry ? 0.0838 : 0.0521, 0).applyQuaternion(b.quaternion))
      this.w.hero.base.rotation.copy(b.rotation)
    } else this.w.hero.base.rotation.z = mode === 'glide' ? -0.072 * this.sway : 0
    if (k >= 1) {
      this.w.hero.base.rotation.set(0, PI - this.yaw, 0, 'YXZ')
      this.ride = null
      this.w.plane.visible = false
      this.sound.wind(0.036)
      this.landed(mode)
    }
  }
  update(dt: number) {
    if (this.ride) {
      this.fly(dt)
      return
    }
    this.wave = Math.max(0, this.wave - dt)
    this.listening = Math.max(0, this.listening - dt)
    this.wetTip = Math.max(0, this.wetTip - dt)
    this.lost = Math.max(0, this.lost - dt)
    const p = this.p,
      k = this.keys,
      g = this.w.ground
    const key = (id: string) => Number(k.has(id))
    const w = key('KeyW') - key('KeyS') - this.joyY,
      r = key('KeyD') - key('KeyA') + this.joyX
    const joy = Math.sqrt(w * w + r * r)
    const turn = key('ArrowRight') - key('ArrowLeft')
    const steer = turn || Math.abs(r) > 0.15 || w < -0.05 || this.buffer > 0
    if (steer || this.onRoute) {
      if (this.followBend) this.targetAngle = null
      this.followBend = false
      // Forward takes over the pace immediately. At the fork the camera can
      // still face the main bridge, so keep steering along the chosen leaves.
      if (!steer && w > 0.12 && this.w.pref.assist && this.onRoute) {
        const end = this.route.at(-1)
        const book = p.x >= 46 && p.x < 62 && p.z > 37 && p.z < 52 && p.y > 5 && this.route[0][0] > p.x
        if (book && end === side[1].at) this.followBend = 'stamp'
        else if (book && this.s.i === 7 && end === this.target.at) this.followBend = true
      }
    }
    if (this.followBend && w > 0.12) {
      const stamp = this.followBend === 'stamp'
      const point = this.bend(stamp)
      if (point) this.turnAt(point)
      else {
        if (!stamp) this.turnAt(this.target.at)
        this.followBend = false
      }
    }
    if (turn) {
      this.targetAngle = null
      this.yaw += turn * dt * 2.15
    }
    this.pitch = clamp(this.pitch + (key('ArrowDown') - key('ArrowUp')) * dt * 1.48, -0.58, 1.24)
    if (this.targetAngle !== null) {
      const offset = delta(this.yaw, this.targetAngle)
      this.yaw += offset * (1 - Math.exp(-dt * 8.5))
      if (Math.abs(offset) < 0.003) this.targetAngle = null
    }
    if (joy > 0.12 || this.buffer > 0) this.route = []
    // The camera turns smoothly even if the player starts on the very edge.
    // Place the next step along the leaf instead of waiting for the lens.
    const onLeaves = this.followBend && (this.followBend === 'stamp' || this.s.i === 7)
    const heading = onLeaves ? (this.targetAngle ?? this.yaw) : this.yaw
    let f = clamp(joy, 0, 1),
      a = heading + Math.atan2(r, w),
      auto = this.onRoute
    let run = k.has('ShiftLeft') || k.has('ShiftRight') || this.joySprint || auto
    let speed = this.water ? (run ? 4.22 : 3.08) : run ? 6.1 : 3.69
    let hold = Infinity
    if (auto) {
      let [u, y, v] = this.route[0]
      hold = dist(p.x, p.z, u, v)
      const landing =
        (u === -22 && v === 45.06) || (u === -34 && v === 53.66) || (u === 79 && v === -44.78) ? 0.19 : 1.16
      if (hold < (this.route.length === 1 ? landing : 0.00001)) {
        this.route.shift()
        if (!this.route.length) {
          this.vx = this.vz = 0
          f = 0
        } else {
          ;[u, y, v] = this.route[0]
          hold = dist(p.x, p.z, u, v)
        }
      }
      if (this.route.length) {
        a = Math.atan2(u - p.x, p.z - v)
        f = 1
        // Keep the waterfall in the background when arriving from either bank.
        const end = this.route[this.route.length - 1]
        const inlet = end[0] === -22 && end[2] === 45.06 ? smooth((10 - dist(p.x, p.z, -22, 43)) / 6) : 0
        const view = a + delta(a, p.x < -22 ? 0.47 : -0.47) * inlet
        this.yaw += delta(this.yaw, view) * (1 - Math.exp(-dt * 5.43))
        const Y = clamp((y - p.y) / Math.max(2, hold), -0.5, 0.5)
        const pier = this.s.i === 1 && end[0] === -64 ? smooth((11 - dist(p.x, p.z, -64, 36)) / 6) : 0
        this.pitch = mix(this.pitch, 0.234 - Y * 0.6 - inlet * 0.132 + pier * 0.185, 1 - Math.exp(-dt * 3.14))
      }
    }
    if (this.grounded) this.jumpGrace = 0.119
    else this.jumpGrace -= dt
    this.buffer -= dt
    if (this.buffer > 0 && this.jumpGrace > 0) {
      if (!this.water) {
        this.vy = 6.46
        this.grounded = false
        this.jumpGrace = 0
        this.sound.jump()
      } else if (!this.wetTip) {
        this.wetTip = 1.9
        this.note('双叶正捧着露水，沿着平缓的小路走吧。')
      }
      this.buffer = 0
    }
    this.gliding =
      !this.grounded &&
      this.jumping &&
      !this.water &&
      this.vy < 0.48 &&
      this.s.i >= 9 &&
      !(Math.abs(p.x - 6) < 19 && Math.abs(p.z + 38) < 12)
    if (this.gliding) speed = 6.86
    const ease = auto ? 1 : 1 - Math.exp(-dt * (this.grounded ? 19 : 9))
    let dx = Math.sin(a) * speed * f,
      dz = -Math.cos(a) * speed * f
    if (this.grounded || this.vy > 0) this.slideTarget = this.glideAway = null
    if (this.glideAway) {
      const { x, z } = this.glideAway
      const inward = Math.min(0, x * dx + z * dz)
      dx -= inward * x
      dz -= inward * z
    }
    this.braking = f < 0.01
    this.vx = mix(this.vx, dx, ease)
    this.vz = mix(this.vz, dz, ease)
    const step = this.slideTarget ? 0 : Math.min(dt, hold / speed)
    const startX = p.x,
      startZ = p.z
    const floor = (x: number, z: number) => g.at(x, z, 0.18, false, p.y)
    // Step over small ledges only while walking. An airborne foot must
    // clear the rim before crossing, otherwise take-off snaps to the top.
    const stepUp = this.grounded ? stepHeight : 0.001
    const accept = (x: number, z: number) => {
      const h = floor(x, z)
      if (h > p.y + stepUp || g.contacts.climbing) return false
      // The old height can clear a lamp or a stone even when there is no
      // room for the bag at the lower one. Never commit an invalid step.
      if (this.grounded && h < p.y - 0.0001 && h >= p.y - 0.496 && h >= -0.2) {
        const landed = g.at(x, z, 0.18, false, h)
        if (g.contacts.climbing || Math.abs(landed - h) > 0.001) return false
      }
      return true
    }
    const X = clamp(p.x + this.vx * step, -limitX, limitX),
      Z = clamp(p.z + this.vz * step, -limitZ, limitZ)
    if (accept(X, Z)) {
      p.x = X
      p.z = Z
    } else {
      const slide =
        !auto &&
        this.grounded &&
        f > 0 &&
        step > 0 &&
        g.contacts.corner(p.x, p.z, p.y, X - p.x, Z - p.z, this.s)
      if (
        slide &&
        Math.abs(p.x + slide.dx) <= limitX &&
        Math.abs(p.z + slide.dz) <= limitZ &&
        accept(p.x + slide.dx, p.z + slide.dz)
      ) {
        p.x += slide.dx
        p.z += slide.dz
        this.vx = slide.dx / step
        this.vz = slide.dz / step
      } else {
        if (accept(X, p.z)) p.x = X
        else this.vx = 0
        if (accept(p.x, Z)) p.z = Z
        else this.vz = 0
      }
    }
    let ground = floor(p.x, p.z)
    if (auto && ground < -0.2) {
      p.x = startX
      p.z = startZ
      ground = floor(p.x, p.z)
    }
    let walk = dist(p.x, p.z, startX, startZ)
    if (auto && walk < dt * 0.34) {
      this.stuck += dt
      if (this.stuck > 0.49) {
        this.route = []
        this.note('前面有障碍。试试跳过去，或从地图回任务起点。')
      }
    } else this.stuck = 0
    this.vy = Math.max(this.gliding ? -1.69 : -28, this.vy - dt * (this.gliding ? 4.5 : 14))
    let nextY = p.y + this.vy * dt
    if (this.vy > 0) {
      const roof = g.ceiling(p.x, p.z, p.y)
      if (nextY >= roof) {
        nextY = Math.max(p.y, roof)
        this.vy = 0
      }
    }
    if (!this.slideTarget && !auto && !this.grounded && this.vy < 0 && nextY < p.y && p.y > ground) {
      const rim = g.wingLip(p.x, p.z, nextY, ground) ?? g.contacts.lip(p.x, p.z, nextY, ground, this.s)
      if (rim) {
        // Continue down the rounded lower edge. Release even when the player
        // lets go of all keys in mid-air, without popping up onto the prop.
        const travel = Math.min(bodyRadius - rim.gap + 0.008, dt * 6.98)
        const u = clamp(p.x + rim.nx * travel, -limitX, limitX)
        const v = clamp(p.z + rim.nz * travel, -limitZ, limitZ)
        const h = floor(u, v)
        const moved = (u - p.x) * rim.nx + (v - p.z) * rim.nz
        // A branch can point out of the playable area. If the clamp
        // cancels the motion it must not suspend the fall or block reversal.
        if (moved > 0.00001 && h <= p.y + 0.001 && !g.contacts.climbing && (h >= -0.2 || ground < -0.2)) {
          p.x = u
          p.z = v
          ground = h
          this.glideAway = { x: rim.nx, z: rim.nz }
          const inward = Math.min(0, rim.nx * this.vx + rim.nz * this.vz)
          this.vx -= inward * rim.nx
          this.vz -= inward * rim.nz
          const edge = rim.edge - 0.05 - (rim.gap + moved) ** 2 * 0.736
          if (nextY < edge && rim.gap + moved < bodyRadius) {
            nextY = Math.min(p.y, edge)
            this.vy = Math.max(this.vy, -1.46)
          }
        }
      }
    }
    // A second rim alongside the first can pinch a falling shoulder even
    // when the projected boot position looks free. Test the *next* height
    // before entering that gap, while a nearby tread is still usable.
    let sliding = false
    let trapped = false
    if (this.slideTarget || (!this.grounded && this.vy <= 0 && ground >= -0.2)) {
      const below = !auto && nextY <= ground + stepHeight + 0.06 ? ground : Math.max(nextY, ground)
      const landed = g.at(p.x, p.z, 0.18, false, below)
      if (
        this.slideTarget ||
        g.contacts.climbing ||
        landed > p.y + 0.001 ||
        (below === ground && Math.abs(landed - ground) > 0.001)
      ) {
        // Commit to a single clear spot. Re-picking it every substep lets
        // a sloping wall push the courier straight back to the previous one.
        const clear =
          this.slideTarget ??
          this.landing([p.x, ground, p.z], p.y + 0.001) ??
          this.landing([p.x, ground, p.z], p.y + stepHeight)
        this.slideTarget = null
        if (clear) {
          const length = dist(p.x, p.z, clear[0], clear[2])
          if (length > 0.001) {
            this.glideAway = { x: (clear[0] - p.x) / length, z: (clear[2] - p.z) / length }
            const k = Math.min(1, (dt * 6.1) / length)
            p.x = mix(p.x, clear[0], k)
            p.z = mix(p.z, clear[2], k)
            ground = floor(p.x, p.z)
            if (k < 1) {
              this.slideTarget = clear
              sliding = true
              nextY = p.y
              this.vx = this.vz = this.vy = 0
            }
          }
        } else {
          // There is no way to fit the body between these rims. Don't let
          // gravity force it through, or save the bottom of the gap as safe.
          trapped = true
        }
      }
    }
    const wet = ground < -0.2
    if (
      !trapped &&
      !sliding &&
      !wet &&
      (nextY <= ground || (this.grounded && this.vy <= 0 && ground >= p.y - 0.496))
    ) {
      if (!this.grounded && this.vy < -4.7) this.sound.foot()
      this.grounded = true
      p.y = ground
      this.vy = 0
      this.gliding = false
    } else {
      this.grounded = false
      p.y = nextY
    }
    if (
      trapped ||
      (wet && p.y <= ground) ||
      p.y < -2.18 ||
      (p.y < 3.2 &&
        p.x > 53 &&
        p.x < 62 &&
        p.z > 32 &&
        p.z < 62 &&
        (this.lastSafe?.[1] ?? 0) > 4 &&
        this.vy < -4)
    ) {
      this.sound.fall()
      const back = this.lastSafe ?? safePoints[this.s.i]
      const pitch = this.pitch
      this.teleport(back, this.yaw, false)
      if (this.w.pref.assist && this.bend()) this.aim(true)
      this.pitch = pitch
      this.lost = 1.5
      this.note('折页接住了你。路和邮包都还在。')
      return
    }
    if (this.grounded && ground > -0.18) {
      this.survived += dt
      if (this.survived > 0.24) {
        this.survived = 0
        const flat = [
          [0.83, 0],
          [-0.83, 0],
          [0, 0.83],
          [0, -0.83],
        ].every(([x, z]) => {
          const y = floor(p.x + x, p.z + z)
          return y > -0.2 && y > p.y - 1
        })
        if (flat && Math.abs(floor(p.x, p.z) - p.y) < 0.001 && !g.contacts.climbing) this.lastSafe = this.here
      }
    }
    const v = walk / (dt || 1)
    this.speed = mix(this.speed, clamp(v / 4.63, 0, 1), 1 - Math.exp(-dt * 14))
    const model = this.w.hero.base
    if (f > 0.1) model.rotation.y += delta(model.rotation.y, PI - a) * (1 - Math.exp(-dt * 16.8))
    this.walkPhase += walk * 3.49
    if (this.grounded) {
      this.stride += walk
      if (this.stride > 1.59) {
        this.sound.foot()
        this.stride = 0
      }
    }
  }
  // In free photo mode keep the feet and the tips of the leaves inside the
  // gap between the controls. Adjust the lens, never the actors' positions.
  private frameFriends() {
    const w = this.w,
      camera = w.camera,
      W = innerWidth,
      H = innerHeight
    const amount = smooth((this.len - 4.6) / 1.75)
    if (!amount) return
    const top = ((document.getElementById('lensBtn')?.getBoundingClientRect().bottom ?? H * 0.11) + 5) / H
    const bottom =
      ((document.querySelector('#photo .choices')?.getBoundingClientRect().top ?? H * 0.88) - 7) / H
    if (bottom <= top + 0.25) return
    let left = 1,
      right = 0,
      low = 0,
      high = 1
    camera.updateMatrixWorld()
    for (let j = -1; j < w.crew.length; j++) {
      const v = j < 0 ? this.p : w.crew[j].position
      const radius = j < 0 ? 1.02 : 0.72
      for (let k = 0; k < 4; k++) {
        const edge = k & 1 ? radius : -radius
        tmp.copy(v)
        tmp.y += k < 2 ? -0.12 : j < 0 ? (w.hero.flower.visible ? 2.38 : 2.16) : 1.64
        tmp.x += Math.cos(this.yaw) * edge
        tmp.z += Math.sin(this.yaw) * edge
        tmp.project(camera)
        if (tmp.z > 1 || tmp.z < -1) return
        const x = (1 + tmp.x) * 0.5,
          y = (1 - tmp.y) * 0.5
        left = Math.min(left, x)
        right = Math.max(right, x)
        high = Math.min(high, y)
        low = Math.max(low, y)
      }
    }
    // A wheel or pinch toward the subject always wins over the automatic fit.
    const scale = Math.max(1, (right - left) / 0.9, (low - high) / (bottom - top))
    const X = clamp((1 - scale) * 0.5, right - 0.95 * scale, left - 0.05 * scale)
    const balance = clamp((high + low) * 0.5 - 0.545, -0.05, 0.105)
    const Y = clamp((1 - scale) * 0.5 + balance, low - bottom * scale, high - top * scale)
    const zoom = mix(1, scale, amount)
    if (zoom > 1.0001 || Math.abs(X) + Math.abs(Y) > 0.0001)
      camera.setViewOffset(W, H, W * X * amount, H * Y * amount, W * zoom, H * zoom)
  }
  // The step resolver works at the centre of the body. Match the two boots
  // and the soft lower rosette to the actual tread before the centre crosses
  // the riser. The raised leaves tuck in so the bloom still clears the roof.
  private stairStride = new StairStride()
  private stanceY = NaN
  private tuck = 0
  private brace(dt: number) {
    const { p, w } = this,
      hero = w.hero
    const stairs = flightAt(p.x, p.y, p.z, this.s.i)
    if (stairs) {
      this.stanceY = NaN
      return this.stairStride.climb(hero, stairs, this.speed, dt, this.snap)
    }
    this.stairStride.reset()
    const yaw = hero.base.rotation.y,
      c = Math.cos(yaw),
      s = Math.sin(yaw)
    const unit = hero.puppet.scale.y
    const tread = (x: number, z: number, r: number) => {
      const dy = w.ground.at(p.x + x, p.z + z, r, false, p.y) - p.y
      return dy > 0.006 && dy <= stepHeight ? dy : 0
    }
    let edge = 0
    for (let j = 0; j < 8; j++) {
      const dx = Math.sin((j * PI) / 4),
        dz = Math.cos((j * PI) / 4)
      edge = Math.max(edge, tread(dx * 0.374, dz * 0.374, 0.116), tread(dx * 0.53, dz * 0.53, 0.085) * 0.64)
    }
    const lip = w.ground.riser(p.x, p.z, p.y, 0.36)
    const lift = Math.min(lip ? 0.264 : 0.205, Math.max(0, edge - 0.062, lip - 0.045))
    // A verge has two edges: first a toe meets it, then the capsule
    // changes height. Interpolate the resulting pose in world space so
    // neither crossing can add a one-frame impulse to the face or ears.
    const target = p.y + lift
    if (this.snap || !Number.isFinite(this.stanceY) || Math.abs(target - this.stanceY) > 0.58) {
      this.stanceY = target
      this.tuck = lift
    } else {
      const blend = 1 - Math.exp(-dt * 10)
      this.stanceY = mix(this.stanceY, target, blend)
      this.tuck = mix(this.tuck, lift, blend)
    }
    const offset = this.stanceY - p.y
    hero.head.position.y += offset / unit
    hero.head.scale.y *= 1 - this.tuck / (hero.flower.visible ? 2.18 : 1.86)
    for (const shoe of hero.feet) {
      const x = shoe.position.x * unit,
        z = (shoe.position.z + 0.63) * unit
      const dx = x * c + z * s,
        dz = z * c - x * s
      const slope =
        this.s.i >= 6 &&
        p.x > 2 &&
        p.x < 32.25 &&
        Math.abs(p.z - 49) < 2.31 &&
        Math.abs(p.y - (p.x - 2) * 0.2) < 0.12
      const toe = Math.max(0, Math.sin(shoe.rotation.x) * 0.14)
      const h = slope
        ? dx * 0.2
        : Math.max(
            tread(dx, dz, 0.133),
            w.ground.shoe(p.x + dx, p.z + dz, p.y, 0.116),
            w.ground.riser(p.x + dx, p.z + dz, p.y, 0.137),
          )
      const height = Math.max(0, (shoe.position.y - 1.63) * unit)
      shoe.position.y += (slope ? h + Math.max(0, toe - height) : Math.max(0, h + toe - height)) / unit
      if (slope) {
        shoe.rotation.x -= s * Math.atan(0.2)
        shoe.rotation.z = c * Math.atan(0.2)
      }
      const stretch = Math.max(0, offset - h - 0.072)
      shoe.scale.y = 1 + stretch / 0.174
      shoe.position.y += (stretch * 0.46) / unit
    }
  }
  // Keep the lens independent of the walking animation. Preview the
  // connected ground in the direction of travel, regardless of camera yaw.
  private followHeight(dt: number, fixed: boolean) {
    const { p, w } = this
    if (this.snap || fixed) {
      this.floatY = p.y
      this.viewSpeedY = 0
      return
    }
    // Half the preview window compensates for the delay of the spring.
    // With no movement input the horizontal velocity decays at 19/s.
    // Limit the preview to the remaining coast to avoid a dip on stopping.
    const span = this.braking ? 1 / 19 : 0.25
    // After a drop, settle on the landing before looking past its edge.
    const landing = this.grounded && this.viewSpeedY < -4 && this.floatY > p.y
    const target =
      this.grounded && !landing && this.vx * this.vx + this.vz * this.vz > 0.01
        ? w.ground.viewGrade(p.x, p.z, p.y, this.vx * span, this.vz * span)
        : p.y
    // Exact critically damped step. Airborne motion has no treads and
    // needs a quicker response to keep the courier framed on long drops.
    // Follow a long drop more closely as speed increases. Otherwise the
    // camera can still be a metre above the player after their feet land.
    const falling = smooth((-this.vy - 3) / 10)
    const close = smooth((4.5 - Math.min(this.len, w.camera.userData.dist ?? this.len)) / 2)
    const rate = landing ? 52 : this.grounded ? 14 : 26 + Math.max(66 * falling, 122 * close)
    const decay = Math.exp(-rate * dt)
    const offset = this.floatY - target
    // Absorb the remaining fall speed on landing without overshooting.
    if (this.grounded) {
      const speed = Math.max(3.6, Math.abs(offset) * rate)
      this.viewSpeedY = clamp(this.viewSpeedY, -speed, speed)
    }
    const motion = (this.viewSpeedY + rate * offset) * dt
    this.floatY = target + (offset + motion) * decay
    this.viewSpeedY = (this.viewSpeedY - rate * motion) * decay
  }
  draw(t: number, dt: number, photo = false, show = false, gathered = false, solo = false) {
    const { w, p } = this
    if (this.s.i <= 1 && !this.ride) {
      // Advance the docked wing and its rider together, even in the photo
      // view. Physics in the next frame sees the same plane that was drawn.
      const g = w.ground,
        height = 0.71 + (w.pref.reduced ? 0 : 0.09 * Math.sin(t * 2.73))
      if (this.grounded && Math.abs(g.paperHeight(p.x, p.z) - p.y) < 0.015) p.y += height - g.paperY
      g.paperY = height
    }
    if (w.camera.view?.enabled) w.camera.clearViewOffset()
    if (w.camera.near !== 0.073) {
      w.camera.near = 0.073
      w.camera.updateProjectionMatrix()
    }
    let high = this.pose === 'root' || this.pose === 'bridge'
    w.hero.flask.visible = this.s.i >= 6 && !show && this.s.i < 21
    w.stage.echo(show || photo ? 0 : this.listening, p, w.pref.reduced)
    w.hero.reduced = w.pref.reduced
    const ferry = (w.flightMoment = this.ride === 'lift' && !w.pref.reduced ? this.elapsed : 0)
    w.hero.portrait = photo || ferry > 0
    w.hero.cheerful = (photo && this.pose === 'smile') || (ferry > 5.54 && ferry < 6.79)
    // At a tight corner the long soft leaves fold up around the satchel.
    // The probe catches the approaching wall before the tip reaches it.
    const crowded = (r: number) => w.ground.obscures(p.x, p.z, r, p.y + 0.94, p.y + 2.28, p.y + 0.94, false)
    const branch = !this.ride && !show && crowded(1.38)
    const tight = branch && crowded(1.08)
    w.hero.fold = tight ? 1 : mix(w.hero.fold, branch ? 1 : 0, 1 - Math.exp(-dt * (branch ? 27 : 9)))
    w.hero.pose(
      t,
      this.walkPhase,
      this.speed,
      !this.grounded && !w.plane.visible,
      this.gliding,
      this.water && !show,
      high,
      this.listening > 0 || this.pose === 'listen',
      this.wave > 0 || this.pose === 'wave' || this.pose === 'smile' || (ferry > 4.4 && ferry < 7.35),
      this.bloomPreview && (this.s.i >= 21 || show) ? 1 : 0,
      dt,
    )
    if (this.grounded && !w.bench && !high && !show && !this.ride) this.brace(dt)
    else {
      this.stairStride.reset()
      this.stanceY = NaN
    }
    if (w.bench) {
      w.hero.head.position.y -= 1.09
      for (const foot of w.hero.feet) {
        foot.position.z = 8.16
        foot.position.y = 1.3
        foot.rotation.x = -0.72
      }
    }
    w.guidePose(
      t,
      this.yaw,
      show ||
        high ||
        !!w.bench ||
        this.ride !== null ||
        (photo && !gathered && (this.pose !== 'idle' || this.len < 4.22)),
      this.route.at(-1),
    )
    const desk =
      this.s.i === 20 && !gathered && !photo && !this.ride && !show
        ? smooth((8 - dist(p.x, p.z, 0, -86)) / 3)
        : 0
    w.guide.position.y += desk * (0.55 + 1.37 * smooth((dist(p.x, p.z, 0, -86) - 2) / 3.8))
    if (gathered) {
      const b = w.guide
      b.position.set(-2.24, 8.51 + 0.12 * Math.sin(t * 2.17), -86.48)
      b.rotation.set(-1.32, 0.12, 0.14, 'YXZ')
      for (let j = 0; j < 2; j++) b.children[j].rotation.z = (j ? 1 : -1) * (0.23 + 0.2 * Math.sin(t * 10))
    }
    w.companions(t, dt, gathered, this.ride === 'lift', this.snap, show, this.yaw, photo)
    w.ground.detail.bendPlants(p, w.crew)
    const normalPhoto = photo && !gathered && !w.bench && !show && !this.ride
    const together = normalPhoto && !solo && w.groupInReach
    if (normalPhoto && solo) {
      for (let i = 0; i < w.crew.length; i++) w.crew[i].visible = w.crewShadow[i].visible = false
    }
    if (this.ride === 'fold') w.stage.sailplane.position.y = -6
    if (!show) {
      if (high) {
        const book = this.pose === 'root'
        const W = innerWidth,
          H = innerHeight,
          portrait = H > W && W < 631,
          c = w.camera
        // Compose the whole bridge inside the visible area beside the controls.
        const box = document.querySelector('.rootPanel')?.getBoundingClientRect()
        const aw = portrait ? W : Math.max(W * 0.28, box?.left || W * 0.63)
        const ah = portrait ? Math.max(H * 0.23, box?.top || H * 0.43) : H
        const x = book ? 56.5 : -54.7,
          z = book ? 45.6 : 36,
          h = book ? 6 : 0
        const d =
          (Math.max((book ? 19.9 : 23) / aw, (book ? 18.8 : 11.8) / ah) * H) /
          (2 * Math.tan((c.fov * PI) / 360))
        c.position.set(x, h + d * 0.966, z + d * 0.259)
        c.lookAt(x, h, z)
        c.setViewOffset(W, H, (W - aw) * 0.5, (H - ah) * 0.5, W, H)
        w.hero.base.visible = true
      } else {
        const wide = this.s.i === 19 && !photo && !this.ride && !gathered
        const arrival = wide ? smooth((10 - dist(p.x, p.z, -41, 23)) / 5) : 0
        const lift = arrival * smooth((475 - innerHeight) / 130)
        const party = wide
          ? (3.9 + lift * 1.72) * smooth((this.len - 3) / 3.36)
          : together && this.s.i === 19
            ? 3.05 * smooth((this.len - 4) / 2.36)
            : 0
        this.partyBack =
          this.snap || w.pref.reduced || this.ride || photo
            ? party
            : mix(this.partyBack, party, 1 - Math.exp(-dt * 5.4))
        const l = gathered
          ? Math.max(this.len, 4.74 / Math.min(1.13, w.camera.aspect))
          : this.ride
            ? this.ride === 'fold'
              ? 7.4
              : this.ride === 'glide'
                ? 7.2
                : 8.7
            : this.len +
              this.partyBack +
              Math.max(0, 3.54 / w.camera.aspect - this.len) * desk * smooth((this.len - 3) / 3.1)
        this.followHeight(dt, !!this.ride || photo || !!w.bench || gathered)
        w.rig(
          this.yaw,
          Math.min(1.28, this.pitch + this.partyBack * 0.037),
          l,
          (this.snap && !this.lost) || together,
          dt,
          this.ride !== null,
          this.floatY,
          photo && !gathered && !w.bench,
        )
        if (together) {
          const eye = w.camera.position
          for (const a of w.crew) a.rotation.y = Math.atan2(eye.x - a.position.x, eye.z - a.position.z)
          this.frameFriends()
        }
        // On the launch pad and windowsill, reserve space below the group for
        // the action button. Its position depends on the screen and input.
        if ((wide || desk) && (arrival || desk || this.partyShift > 0.0001)) {
          const camera = w.camera
          const ui = document.getElementById('act')?.getBoundingClientRect()
          const fallback = w.pref.touch || innerHeight > innerWidth ? 0.82 : innerHeight < 696 ? 0.747 : 0.855
          const limit = ui?.height ? ui.top / innerHeight : fallback
          camera.updateMatrixWorld()
          let floor = (1 - tmp.copy(p).project(camera).y) * 0.5
          for (const friend of w.crew) {
            tmp.copy(friend.position).project(camera)
            if (tmp.z < 1 && Math.abs(tmp.x) < 1) floor = Math.max(floor, (1 - tmp.y) * 0.5)
          }
          const required =
            (arrival || desk) * smooth((this.len - 3) / 2.8) * clamp(floor + 0.038 - limit, 0, 0.24)
          this.partyShift =
            this.snap || w.pref.reduced ? required : mix(this.partyShift, required, 1 - Math.exp(-dt * 11))
          if (this.partyShift > 0.0001)
            camera.setViewOffset(
              innerWidth,
              innerHeight,
              0,
              innerHeight * this.partyShift,
              innerWidth,
              innerHeight,
            )
        } else this.partyShift = 0
        // A few quiet seconds at cruising height to see everyone on board.
        // The short tracking shot looks back at the route we have crossed.
        if (ferry >= 3.62 && ferry < 8.18) {
          const k = smooth((ferry - 3.62) / 4.56),
            lens = w.camera
          const travel = Math.max(4.12 + k * 0.889, 4.37 / lens.aspect)
          lens.position.set(-0.726 + 0.351 * k, 2.21 + 0.638 * k, travel)
          lens.position.applyAxisAngle(up, w.plane.rotation.y).add(p)
          tmp.set(-0.166, 1.002, -0.41).applyAxisAngle(up, w.plane.rotation.y).add(p)
          lens.lookAt(tmp)
        }
        if (gathered || w.bench) {
          const X = gathered ? 0.67 : 0.603
          w.camera.position.x += X
          w.camera.lookAt(p.x + X, p.y + (gathered ? 1.11 : 0.94), p.z)
        }
      }
    }
    w.protectSubject()
    this.snap = false
  }
}
