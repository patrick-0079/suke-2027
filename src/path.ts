import { bodyHeight } from './contact'
import { dist, mix, type Triple } from './lore'
import type { Ground } from './land'
// The optional butterfly guide walks the physical terrain. Ordinary lanes
// must stay within step height and diagonals must clear both shoulders.
const stride = 1,
  width = 271,
  height = 201,
  N = width * height
const key = (x: number, z: number) => Math.round(x / stride) + 135 + (Math.round(z / stride) + 100) * width
const X = (i: number) => ((i % width) - 135) * stride,
  Z = (i: number) => (Math.floor((i % N) / width) - 100) * stride
const clearance = (distance: number) => Math.min(1, Math.max(0, (distance - 0.31) / 0.46))

// When the traveller is already standing on a small prop, look for a clear
// run off its edge. This segment is only available at the start of a route.
function walkOff(w: Ground, [x, y, z]: Triple, u: number, v: number, to: number, stopping: boolean) {
  const maxDrop = 1.75,
    maxApproach = 3.25
  if (to < -0.2 || y - to < 0.481 || y - to > maxDrop) return false
  const length = dist(x, z, u, v),
    n = Math.ceil(length / 0.073)
  let floor = y,
    edge = -1,
    lip = y,
    drop = 0
  for (let i = 1; i <= n; i++) {
    const k = i / n,
      d = length * k,
      a = mix(x, u, k),
      b = mix(z, v, k)
    // The body is still near the height of the lip just after leaving it.
    const feet = edge >= 0 && d - edge < 0.84 ? lip : floor,
      h = w.at(a, b, 0.18, false, feet)
    if (h < -0.2 || h > floor + 0.481 || w.contacts.climbing || y - h > maxDrop) return false
    if (floor - h > 0.481) {
      if (d > maxApproach) return false
      edge = d
      lip = Math.max(lip, floor)
    }
    // The narrow probe leaves the supporting edge slightly earlier and the
    // wide one slightly later. Never let either probe cross water or a wall.
    const extra = clearance(d),
      inside = w.at(a, b, 0.18 - 0.075 * extra, false, feet),
      outside = w.at(a, b, 0.18 + 0.071 * extra, false, feet)
    if (inside < -0.2 || y - inside > maxDrop || outside > (edge >= 0 && d - edge < 0.2 ? lip : h) + 0.492)
      return false
    if (edge < 0 && d > maxApproach) return false
    if (edge >= 0) {
      drop = Math.max(drop, lip - h)
      if ((d > maxApproach && inside < h - 0.492) || drop > maxDrop) return false
      // A low canopy may clear a grounded walker but hit a falling one.
      if (w.at(a, b, 0.18, false, lip) > h + 0.481) return false
    }
    floor = h
  }
  // Use the fastest guided pace and the normal gravity. Reserve the final
  // braking radius too if this node could already complete the route.
  const runway = 6.1 * Math.sqrt((2 * drop) / 14) + 0.12 + (stopping ? 1.16 : 0)
  return edge >= 0 && length - edge >= runway && Math.abs(floor - to) < 0.1
}
export function pathTo(w: Ground, start: Triple, goal: Triple, tolerance = 1.02) {
  let [x, y, z] = start,
    [gx, gy, gz] = goal
  function test(a: number, b: number, u: number, v: number, from: number, to: number) {
    let Y = from
    const length = dist(a, b, u, v),
      n = Math.ceil(length / 0.073)
    const leaving = a === start[0] && b === start[2]
    for (let i = 1; i <= n; i++) {
      let k = i / n,
        x = mix(a, u, k),
        z = mix(b, v, k),
        t = w.at(x, z, 0.18, false, Y)
      if (t < -0.2 || w.contacts.climbing || Math.abs(t - Y) > 0.481) return false
      if (t < Y && (Math.abs(w.at(x, z, 0.18, false, t) - t) > 0.001 || w.contacts.climbing)) return false
      // Leave enough extra room to round a corner at any frame rate. The two
      // narrower probes also keep smoothed shortcuts on the built leaf bridges.
      // Players can start exactly against a wall. Only grow the safety margin
      // once they have had space to take a physical step away from it.
      const extra = leaving ? clearance(length * k) : 1
      if (extra > 0) {
        const inside = w.at(x, z, 0.18 - 0.075 * extra, false, Y)
        if (
          inside < -0.2 ||
          inside < t - 0.492 ||
          w.at(x, z, 0.18 + 0.071 * extra, false, Y) > t + 0.492 ||
          w.contacts.climbing
        )
          return false
      }
      Y = t
    }
    return Math.abs(Y - to) < 0.96
  }
  if (test(x, z, gx, gz, y, gy)) return [goal]
  // Stairs and bridges have two walkable levels at the same x,z. Remember
  // both in the search, and retain the actual level when pruning corners.
  const best = new Float32Array(2 * N).fill(1e9),
    prev = new Int32Array(2 * N).fill(-1)
  const done = new Uint8Array(2 * N)
  const h = new Float32Array(2 * N).fill(NaN)
  const at = (k: number) => {
    if (Number.isNaN(h[k])) h[k] = w.at(X(k), Z(k), 0.18, false, k >= N ? 0 : undefined)
    return h[k]
  }
  const level = (k: number, feet: number) => {
    const top = at(k)
    return top > feet + 0.68 && w.hasUnderpass(X(k), Z(k)) && at(k + N) < top - bodyHeight ? k + N : k
  }
  const list: number[] = [],
    values: number[] = []
  const push = (k: number, priority: number) => {
    let i = list.length
    while (i) {
      let parent = (i - 1) >> 1
      if (values[parent] <= priority) break
      list[i] = list[parent]
      values[i] = values[parent]
      i = parent
    }
    list[i] = k
    values[i] = priority
  }
  const pop = () => {
    let k = list[0],
      last = list.pop()!,
      p = values.pop()!
    if (list.length) {
      let i = 0
      for (;;) {
        let j = i * 2 + 1
        if (j >= list.length) break
        if (j + 1 < list.length && values[j + 1] < values[j]) j++
        if (values[j] >= p) break
        list[i] = list[j]
        values[i] = values[j]
        i = j
      }
      list[i] = last
      values[i] = p
    }
    return k
  }
  const A = key(x, z),
    steps = [1, -1, width, -width, width + 1, width - 1, -width + 1, -width - 1]
  for (const flat of [A, ...steps.map((v) => A + v)]) {
    if (flat < 0 || flat >= N) continue
    const q = level(flat, y)
    if (Math.abs(X(q)) > 133.8 || Math.abs(Z(q)) > 98.8 || at(q) < -0.2 || !test(x, z, X(q), Z(q), y, at(q)))
      continue
    best[q] = dist(X(q), Z(q), x, z)
    push(q, best[q] + dist(gx, gz, X(q), Z(q)))
  }
  let end = -1,
    triedExit = false
  while (list.length || !triedExit) {
    if (!list.length) {
      triedExit = true
      const [x, y, z] = start
      // Preserve every normal route. Only after the connected walking area
      // is exhausted, seed the same search from verified landing points.
      if (y < 0.481 || Math.abs(w.at(x, z, 0.18, false, y) - y) > 0.05) break
      // Include nearby landings so a short trip back to the pier does not
      // send the traveller metres past the destination before turning around.
      const firstRing = dist(x, z, gx, gz) > 7 ? 6 : 3
      for (let dx = -6; dx <= 6; dx++) {
        for (let dz = -6; dz <= 6; dz++) {
          if (Math.max(Math.abs(dx), Math.abs(dz)) < firstRing) continue
          const u = X(A) + dx * stride,
            v = Z(A) + dz * stride
          if (Math.abs(u) > 133.8 || Math.abs(v) > 98.8) continue
          const q = level(key(u, v), y)
          if (done[q]) continue
          const remaining = dist(u, v, gx, gz)
          if (!walkOff(w, start, u, v, at(q), remaining < tolerance)) continue
          best[q] = dist(x, z, u, v)
          push(q, best[q] + remaining)
        }
      }
      if (!list.length) break
    }
    let k = pop()
    if (done[k]) continue
    done[k] = 1
    const x = X(k),
      z = Z(k),
      y = at(k)
    if (dist(gx, gz, x, z) < tolerance && Math.abs(y - gy) < 0.95) {
      end = k
      break
    }
    for (let j = 0; j < 8; j++) {
      const flat = (k % N) + steps[j]
      if (flat < 0 || flat >= N) continue
      const k2 = level(flat, y),
        u = X(k2),
        v = Z(k2)
      if (Math.abs(u) > 134 || Math.abs(v) > 99 || done[k2]) continue
      const b = at(k2)
      if (b < -0.2 || Math.abs(b - y) > 0.68) continue
      const cost = best[k] + (j >= 4 ? 1.415 : 1) + Math.abs(y - b) * 0.34
      if (cost >= best[k2] || !test(x, z, u, v, y, b)) continue
      prev[k2] = k
      best[k2] = cost
      push(k2, cost + dist(gx, gz, u, v) * 1.09)
    }
  }
  if (end < 0) return []
  const raw: Triple[] = []
  for (let k = end; k !== -1; k = prev[k]) raw.push([X(k), at(k), Z(k)])
  if (test(raw[0][0], raw[0][2], gx, gz, raw[0][1], gy)) raw.unshift(goal)
  const out: Triple[] = []
  for (let i = raw.length - 1; i >= 0;) {
    let k = i
    while (k > 0 && test(x, z, raw[k - 1][0], raw[k - 1][2], y, raw[k - 1][1])) k--
    if (dist(x, z, raw[k][0], raw[k][2]) > 0.08) out.push(raw[k])
    x = raw[k][0]
    y = raw[k][1]
    z = raw[k][2]
    i = k - 1
  }
  return out
}
