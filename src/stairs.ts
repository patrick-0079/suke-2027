import { clamp, mix, smooth } from './lore'
import type { Hero } from './actors'

// Distances are measured uphill from the first visible riser. A stair is
// distinct from a wall beside it or a walkway under it.
export const radioSteps = { edge: 116.42, run: 0.6, count: 30, base: 0 }
export const windowSteps = { edge: -60.545, run: 0.69, count: 20, base: 0 }
export const bookSteps = { edge: 44, run: 0.65, count: 40, base: 6 }
export const rise = 0.3
type Flight = typeof radioSteps

export function flightAt(x: number, y: number, z: number, chapter: number) {
  const steps =
    Math.abs(z + 48) <= 4.13 && x > 97.9 && x < 117.3
      ? radioSteps
      : Math.abs(x) <= 6.18 && z > -74.7 && z < -59.7
        ? windowSteps
        : chapter >= 8 && y >= 5.99 && Math.abs(x - 79) <= 4.41 && z > 17.5 && z < 44.85
          ? bookSteps
          : null
  if (!steps) return null
  const t = (steps.edge - (steps === radioSteps ? x : z)) / steps.run
  if (t <= -1.12 || t >= steps.count + (steps === bookSteps ? 0.62 : 0.12)) return null
  const surface = steps.base + clamp(Math.ceil(t), 0, steps.count) * rise
  return Math.abs(y - surface) < 0.385 ? steps : null
}

// Keep the collision body on the tread. The rosette follows a continuous
// incline, and each shoe lifts before its toe moves across the vertical face.
// Spatial phase makes exactly the same gait work when backing down the stairs.
export class StairStride {
  private last = NaN
  private phase = [0, 0]
  private lateral = 0
  private pivot = 0
  reset() {
    this.last = NaN
  }
  climb(hero: Hero, steps: Flight, speed: number, dt: number, snap: boolean) {
    const { x, y, z } = hero.base.position
    const { base, edge, run, count } = steps
    const east = steps === radioSteps
    const t = (edge - (east ? x : z)) / run
    const inside = smooth((t + 1.12) / 0.62) * smooth(count + 0.12 - t)
    const unit = hero.puppet.scale.y
    const runner = (u: number) =>
      steps === bookSteps ? 0.0435 * smooth((1.48 - Math.abs(u - 79)) / 0.16) : 0
    const incline = base + rise * clamp(t + 0.5, 0, count)

    const yaw = hero.base.rotation.y
    const c = Math.cos(yaw),
      s = Math.sin(yaw)
    const lateral = east ? -c : s,
      forward = east ? -s : -c
    const across = smooth((Math.abs(lateral) - 0.24) / 0.64)
    const stride = Math.min(1, speed * 2.33) * (1 - across)
    const toe = 0.63 * unit
    const change = Math.abs(t - this.last)
    // Bring the boots together when facing up or down the flight. Across a
    // tread the real hip offsets still decide which foot is uphill.
    const settle = (1 - smooth(speed / 0.37)) * (1 - across) * inside
    // Tuck the low leaves, satchel and flask before the first riser arrives.
    const torso = incline + inside * (0.23 + runner(x))
    hero.head.position.y += (torso - y) / unit
    hero.head.scale.y *= 1 - 0.102 * inside
    hero.head.scale.x *= 1 - 0.055 * inside
    hero.head.scale.z *= 1 - 0.055 * inside
    const limit = Math.max(dt * 7.8, change)
    this.last = t
    // When turning across a riser, keep the low boot planted until the other
    // has reached the tread. Reversing both swings at once leaves no support.
    if (snap || !Number.isFinite(change) || change > 0.014) this.pivot = 0
    else if (change < 0.004 && Math.abs(lateral - this.lateral) > 0.06) this.pivot = 0.12
    else this.pivot = Math.max(0, this.pivot - dt)
    this.lateral = lateral
    for (let i = 0; i < hero.feet.length; i++) {
      const shoe = hero.feet[i]
      const dx = shoe.position.x * unit
      const dz = toe + shoe.position.z * unit * across
      const along = dx * lateral + dz * forward
      // Walking along a tread keeps both normal forward swings. During a
      // turn, gradually exchange the uphill gait for the actual hip offsets.
      const intended = t + mix(Math.sign(dx) * 0.25, along / run, across) * (1 - settle)
      const index = Math.round(intended)
      const rest = intended - index < -0.17 ? index - 0.5 : Math.max(index + 0.19, intended)
      const desired = mix(rest, intended, stride)
      const prior = this.phase[i]
      const held = this.pivot > 0 && this.phase[1 - i] > prior + 0.08 && Math.abs((prior % 1) - 0.5) < 0.04
      const phase = (this.phase[i] =
        snap || !(change < 0.6) ? desired : prior + clamp(desired - prior, -limit, held ? 0 : limit))
      const edgeIndex = Math.round(phase)
      const u = phase - edgeIndex
      const stepping = edgeIndex >= 0 && edgeIndex < count
      const step = smooth((u + 0.5) / 0.41)
      const over = smooth((u + 0.09) / 0.28)
      const surface = base + rise * clamp(edgeIndex + step, 0, count)
      const lift =
        (stepping ? 0.026 * Math.sin((Math.PI * (step + over)) / 2) : 0) +
        Math.max(0, shoe.position.y - 1.63) * unit * across * (this.pivot || held ? 0 : 1)
      const preferred = (intended - edgeIndex) * run
      const place = clamp(
        mix(Math.min(preferred, -0.141), Math.max(preferred, 0.074), over),
        0.074 - run,
        run - 0.141,
      )
      const target = (edgeIndex - t) * run + (stepping ? place : preferred)
      const shift = target - along
      shoe.position.x += (shift * lateral * inside) / unit
      shoe.position.z = mix(shoe.position.z, (dz - toe + shift * forward) / unit, inside)
      const footX = x + c * shoe.position.x * unit + s * (shoe.position.z * unit + toe)
      const footZ = z - s * shoe.position.x * unit + c * (shoe.position.z * unit + toe)
      // At the upper landing the trailing heel can still be on the carpet.
      const carpet = edgeIndex < 0 ? 0 : runner(footX) * (edgeIndex ? smooth((footZ - 17.82) / 0.08) : step)
      const level = surface + carpet + lift
      const rim = t >= count - 0.5 ? Math.max(0, surface + carpet - y) : 0
      const normalY = Math.max(
        shoe.position.y,
        1.63 + Math.max(0, Math.sin(shoe.rotation.x)) * 2.05 + rim / unit,
      )
      shoe.rotation.x *= 1 - inside * (1 - across * 0.32)
      shoe.position.y = mix(normalY, 1.63 + (level - y) / unit, inside)
      // The sock joins the boot to the rosette. Keep the sole rigid.
      const shin = hero.shins[i]
      const height = Math.max(0, (torso - level) / unit)
      shin.visible = height > 0.38
      shin.scale.y = 1.3 + height * 0.5
      shin.position.y = 1.85 + height * 0.5
    }
  }
}
