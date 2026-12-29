import { mix, clamp, delta, smooth } from './lore'
import type { Ground } from './land'
import { Matrix4, type Mesh, type Object3D, type PerspectiveCamera, type Vector3 } from 'three'

// Keep the view from the courier to the near plane clear, without discarding
// any fragment of the world. The focus cone is wider at the shoulders and
// narrows towards the lens. A wall next to the courier is outside the cone.
export class ChaseView {
  private modelView = new Matrix4()
  // A camera looking at the side of a raised leaf can meet its tip before
  // it meets the shoulders. Test the posed mesh against the final lens.
  // Only inspect vertices when a bounds check says the plane can touch.
  protectSubject(camera: PerspectiveCamera, subject: Object3D) {
    if (camera.near <= 0.073 || !subject.visible) return
    camera.updateMatrixWorld()
    subject.updateWorldMatrix(true, true)
    let near = camera.near
    const margin = 0.004
    subject.traverseVisible((o) => {
      const mesh = o as Mesh
      if (!mesh.isMesh) return
      const geometry = mesh.geometry
      if (!geometry.boundingBox) geometry.computeBoundingBox()
      const bounds = geometry.boundingBox
      if (!bounds) return
      const m = this.modelView.multiplyMatrices(camera.matrixWorldInverse, o.matrixWorld).elements
      const x = m[2],
        y = m[6],
        z = m[10],
        offset = m[14] + margin
      const a = bounds.min,
        b = bounds.max
      if (offset + x * (x > 0 ? b.x : a.x) + y * (y > 0 ? b.y : a.y) + z * (z > 0 ? b.z : a.z) <= -near)
        return
      const pos = geometry.getAttribute('position')
      for (let j = 0; j < pos.count; j++) {
        const depth = -(x * pos.getX(j) + y * pos.getY(j) + z * pos.getZ(j) + offset)
        near = Math.min(near, depth)
      }
    })
    if (near < camera.near) {
      camera.near = Math.max(0.073, near)
      camera.updateProjectionMatrix()
    }
  }
  private manual = 0
  private pitch = 0
  private heading = 0
  private steering = 0
  private rate = 0
  private targetHeight = 0
  private reach = 0
  private outward = 0
  private aimY = 0
  private tallest = 0
  private eye = 0
  private x = 0
  private z = 0
  private floor = 0

  // Find the longest unbroken ray, including the space below the focus
  // point. Shortening a boom also moves its focus down, so check the new
  // eye position before committing to the shorter ray.
  private ray(g: Ground, yaw: number, angle: number, distance: number, tight: boolean, padding = 0) {
    const sy = Math.sin(yaw),
      cy = Math.cos(yaw)
    const flat = Math.cos(angle),
      rise = Math.sin(angle)
    const sx = -sy * flat,
      sz = cy * flat
    const eye = Math.min(this.aimY, this.targetHeight + 0.62 + distance * 0.2) + rise * distance
    // A verge, a kerb and a tread can all meet the boots. None of them
    // obstructs the body. Taper the clearance to the *actual* lens volume,
    // so a low camera still cannot pass through a raised flower bed.
    const low = this.floor + (tight ? 0.38 : 0.155)
    const ground = this.floor + (tight ? 0.94 : 0.88)
    const high = this.floor + (tight ? 1.72 : this.tallest)
    const count = Math.ceil(distance / 0.185)
    const near = tight ? 0.354 : 0.567
    for (let j = 1; j <= count; j++) {
      const t = j / count,
        k = t * distance
      const x = this.x + sx * k,
        z = this.z + sz * k
      const bottom = mix(low, eye - this.eye, t)
      const top = mix(high, eye + this.eye, t)
      if (g.obscures(x, z, mix(near, this.eye, t) + padding, bottom, top, mix(ground, eye - this.eye, t)))
        return Math.max(0, k - 0.229)
    }
    return distance
  }

  fit(
    g: Ground,
    c: PerspectiveCamera,
    origin: Vector3,
    floor: number,
    yaw: number,
    pitch: number,
    focusY: number,
    distance: number,
    dt: number,
    snap: boolean,
    bloom: boolean,
    friendLift: number,
  ) {
    // Only damp corrections from the scenery. Reserve the full player's
    // vertical input so mouse movement and photo controls stay responsive.
    const manual = Math.abs(pitch - this.manual)
    this.manual = pitch
    // A companion crossing the sightline is automatic framing, not mouse input.
    pitch += friendLift
    this.x = origin.x
    this.z = origin.z
    this.floor = origin.y
    this.targetHeight = floor
    this.aimY = focusY
    this.tallest = bloom ? 2.296 : 2.055
    this.eye = Math.max(0.155, Math.min(0.26, 0.064 + 0.046 * c.aspect))
    if (pitch < 0) {
      const level = g.lensGround(
        origin.x - distance * Math.sin(yaw),
        origin.z + distance * Math.cos(yaw),
        floor,
      )
      const aim = Math.min(focusY, floor + 0.62 + 0.2 * distance)
      pitch = Math.max(pitch, Math.asin(clamp((level + this.eye + 0.31 - aim) / distance, -1, 0)))
    }
    // While descending, keep a single angle clear of the entire flight
    // rather than choosing a new distance or pitch for each passing step.
    const slopeAngle = 0.51 - Math.atan2(focusY - floor - 0.85, distance)
    if (pitch < slopeAngle) {
      const rise =
        g.viewGrade(origin.x, origin.z, origin.y, -3.84 * Math.sin(yaw), 3.84 * Math.cos(yaw)) - floor
      pitch = mix(pitch, slopeAngle, smooth((rise - 0.43) / 0.23))
    }
    const follow = !snap && !!this.reach
    const steer = follow ? delta(this.steering, yaw) : 0
    this.steering = yaw
    this.rate = follow
      ? mix(this.rate, clamp(steer / Math.max(0.001, dt), -3.2, 3.2), 1 - Math.exp(-dt * 26))
      : 0
    const lead = this.rate * 0.13
    let score = Infinity,
      tilt = 0,
      side = 0,
      reach = 0
    const tryRay = (angle: number, turn: number, tight = false) => {
      const cost = Math.abs(angle - pitch) + Math.abs(turn) * 1.45 + (tight ? 0.68 : 0)
      if (cost >= score || Math.abs(angle - pitch) > 0.16 || angle > 1.545 || angle < -0.58) return
      let length = this.ray(g, yaw + turn, angle, distance, tight)
      // Short obstructions near the feet can be cleared by lifting a little.
      // Reject a shortened view whose lower eye would run into the obstacle.
      if (length < distance && length >= 2.45) {
        length = this.ray(g, yaw + turn, angle, length, tight)
      }
      const warning =
        Math.abs(lead) > 0.035 && !turn && !tight && length > 3.1
          ? Math.max(0, length - this.ray(g, yaw + lead, angle, distance, tight)) / distance
          : 0
      const penalty =
        cost +
        warning * 1.31 +
        (1 - length / distance) * 0.64 +
        Math.max(0, Math.min(4.06, distance) - length) * 0.54 +
        Math.max(0, 3.01 - length) * 1.75
      if (penalty < score) {
        score = penalty
        reach = length
        tilt = angle - pitch
        side = turn
      }
    }
    tryRay(pitch, 0)
    if (score > 0.025) {
      for (let i = 1; i <= 3 && i * 0.052 < score; i++) {
        tryRay(pitch + i * 0.052, 0)
        if (pitch - i * 0.052 >= -0.31) tryRay(pitch - i * 0.052, 0)
      }
    }
    if (reach < Math.min(distance, 3.3)) {
      // An open side is useful in a recess, but turning the view through
      // 180 degrees would invert WASD. Always preserve the requested heading.
      for (const a of [pitch, pitch + 0.12, pitch - 0.12]) {
        tryRay(a, 0, true)
        for (const turn of [-0.132, 0.132]) tryRay(a, turn, true)
      }
    }
    // Reserve a little side clearance before the boom rounds a post.
    // Waiting for the lens itself to touch can trap a low view between
    // the post and the floor before the camera has time to move closer.
    const through = (h: number) => {
      for (const a of [pitch, pitch + 0.15, pitch - 0.15])
        if (this.ray(g, h, a, 3.2, true, 0.22) >= 3.2) return true
      return false
    }
    const tightAhead =
      Math.abs(lead) > 0.031 &&
      (!through(yaw + lead * 1.78) || !through(yaw + lead * 0.81) || !through(yaw - lead * 0.48))
    const confined = reach < 2.39 || tightAhead || !through(yaw)
    if (confined) {
      // Directly under a lintel the physical boom may not fit behind the
      // player. Look out along the passage, at the ordinary shoulder height.
      reach = 2.654
      tilt = clamp(0.018 - pitch, -0.21, 0.21)
      side = 0
    }
    reach = Math.max(2.45, Math.min(distance, reach))
    if (follow) {
      // Slide along an edge when rotating. A slightly narrower cone buys
      // time for the spring to clear the obstacle. Never jump across a roof
      // when its nearer opening changes from one side to the other.
      const t = 1 - Math.exp(-dt * 8.75)
      const limit = 1.15 * dt + manual,
        distLimit = (confined ? 11.5 : 9.9) * dt
      const a = this.pitch + clamp((pitch + tilt - this.pitch) * t, -limit, limit)
      const u = this.heading + steer
      const b = u + clamp(delta(u, yaw + side) * t, -limit, limit)
      const d =
        this.reach + clamp((reach - this.reach) * (reach < this.reach ? t * 2 : t), -distLimit, distLimit)
      const clear = (h: number, v: number, r: number) => this.ray(g, h, v, r, true) >= r
      const v = Math.min(1.542, a)
      if (confined || clear(b, v, d)) {
        tilt = v - pitch
        side = b - yaw
        reach = d
      } else {
        let offset = Infinity
        const tryStep = (h: number, e: number, r: number) => {
          if (e > 1.542 || e < -0.58 || Math.abs(e - pitch) > 0.16 || r < 2.38) return
          const change = Math.abs(h - b) * 1.24 + Math.abs(e - v) * 0.63 + Math.abs(r - d) * 0.192
          if (change >= offset || !clear(h, e, r)) return
          offset = change
          side = h - yaw
          tilt = e - pitch
          reach = r
        }
        for (const f of [1, 1.5, 2]) {
          const r = Math.max(2.45, d - distLimit * f)
          tryStep(b, v, r)
          tryStep(b, Math.min(1.542, v + limit * f), d)
          tryStep(b, v - limit * f, d)
          if (offset < limit * 0.64) break
        }
        tryStep(this.heading, v, d)
        tryStep(this.heading, this.pitch, this.reach)
      }
    }
    // Rounding an overhang must not pin the camera while the player turns.
    side = clamp(delta(yaw, yaw + side), -0.154, 0.154)
    if (follow) {
      const offset = delta(yaw, this.heading + steer)
      side = offset + clamp(side - offset, -1.44 * dt, 1.44 * dt)
      const speed = Math.min((18.28 * dt) / Math.max(3.2, this.reach), 1.15 * dt + manual)
      tilt = this.pitch + clamp(pitch + tilt - this.pitch, -speed, speed) - pitch
      // A post can leave the frame on the same step that a boot meets a
      // verge. Ease out of the close-up without delaying an inward dodge.
      const release = Math.min(9, this.outward + 72 * dt)
      reach = this.reach + clamp(reach - this.reach, -13 * dt, release * dt)
    }
    let angle = pitch + tilt
    // The body can fit in less space than a third-person camera. For the
    // fraction of a turn where there is no room, move the lens' near plane
    // forward as a unit. No part of the character or wall is punched out.
    let free = this.ray(g, yaw + side, angle, reach, true)
    if (free < reach) {
      // When the ground limits the near plane, a moving camera can
      // briefly graze the underside of an overhang. Check both sides
      // of the step while retaining the user's horizontal heading.
      const focus = Math.min(focusY - floor, 0.62 + 0.2 * reach)
      const tan = Math.tan((c.fov * Math.PI) / 360) / c.zoom
      const sy = Math.sin(yaw + side),
        cy = Math.cos(yaw + side)
      let cut = 0.073
      for (const adjust of [0, 0.016, -0.016, 0.034, -0.034, 0.05, -0.05]) {
        const a = pitch + tilt + adjust
        if (adjust) {
          if (a > 1.542 || a < -0.58) continue
          free = this.ray(g, yaw + side, a, reach, true)
        }
        const sin = Math.sin(a),
          cos = Math.cos(a)
        const clearance = Math.max(0.661, Math.abs(sin) * 0.87 + 0.619 * cos)
        const lower = (focus + sin * reach - 0.06) / Math.max(0.001, sin + tan * cos)
        const candidate =
          free >= reach ? 0.073 : Math.max(0.073, Math.min(lower, reach - Math.max(clearance, free - 0.105)))
        const along = (reach - candidate) * cos
        const y = floor + focus + sin * (reach - candidate)
        if (!adjust) cut = candidate
        if (!g.obscures(this.x - sy * along, this.z + cy * along, 0.084, y - 0.08, y + 0.08)) {
          angle = a
          cut = candidate
          break
        }
      }
      if (cut > 0.073) {
        c.near = cut
        c.updateProjectionMatrix()
      }
    }
    this.outward = follow && dt > 0 ? Math.max(0, (reach - this.reach) / dt) : 0
    this.reach = reach
    this.pitch = angle
    this.heading = yaw + side
    return { angle, yaw: yaw + side, reach }
  }
  reset() {
    this.reach = this.rate = 0
  }
}
