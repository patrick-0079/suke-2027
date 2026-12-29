import * as T from 'three'
import type { Vox } from './vox'
import type { Save } from './lore'

// Stand on a boot, collide with the full travelling outfit. These distances
// include the moving strap, water flask, leaf joints and the final bloom.
// Enlarging a single footprint also enlarges the surface on which you can
// stand, leaving both boots hanging in the air beyond the edge of a shelf.
export const bodyHeight = 2.34
export const bodyRadius = 0.75
export const soleRadius = 0.18
export const wingRadius = 0.065
export const stepHeight = 0.498
const cell = 2.5
const tile = (x: number) => Math.floor(x / cell)
const rot = new T.Matrix4()
const X = new T.Vector3(1, 0, 0),
  Y = new T.Vector3(0, 1, 0),
  Z = new T.Vector3(0, 0, 1)
type Axis = [number, number, number, number, number]
type Solid = {
  x: number
  y: number
  z: number
  w: number
  d: number
  low: number
  high: number
  planes: Axis[] | null
  source: string
  verge?: boolean
  fades?: boolean
  condition: number
}
const active = (c: number, s: Save) => {
  switch (c) {
    case 1:
      return s.i < 4
    case 2:
      return s.i < 6
    case 3:
      return s.i < 8
    case 4:
      return s.i >= 8
    case 5:
      return !(s.stamps & 1)
    case 6:
      return s.i < 11
    case 7:
      return s.i >= 11
    default:
      return true
  }
}

// Precompute the separating axes of an oriented brick and an upright
// player. With x,z known, every axis gives an interval of valid y. This
// lets a tent have a real roof and still leaves its interior accessible.
function brick(
  source: string,
  x: number,
  y: number,
  z: number,
  w: number,
  h: number,
  d: number,
  ry: number,
  rx: number,
  rz: number,
  condition: number,
): Solid {
  const b: Solid = {
    x,
    y,
    z,
    w: w / 2,
    d: d / 2,
    low: y - h / 2,
    high: y + h / 2,
    planes: null,
    source,
    condition,
  }
  if (!ry && !rx && !rz) return b
  const matrix = rot.makeRotationFromEuler(new T.Euler(rx, ry, rz, 'YXZ'))
  const local = [0, 1, 2].map((i) => new T.Vector3().setFromMatrixColumn(matrix, i))
  const support = (n: T.Vector3) =>
    (Math.abs(local[0].dot(n)) * w + Math.abs(local[1].dot(n)) * h + Math.abs(local[2].dot(n)) * d) / 2
  b.w = support(X)
  b.d = support(Z)
  b.low = y - support(Y)
  b.high = y + support(Y)
  const normals = [X, Y, Z]
  const planes: Axis[] = []
  for (const n of [
    ...local,
    ...local.flatMap((v) => [X, Y, Z].map((axis) => new T.Vector3().crossVectors(axis, v))),
  ]) {
    if (n.lengthSq() < 1e-10) continue
    n.normalize()
    if (normals.some((v) => Math.abs(v.dot(n)) > 0.99999999)) continue
    normals.push(n)
    if (n.y < 0) n.negate()
    planes.push([n.x, Math.abs(n.y) < 1e-7 ? 0 : 1 / n.y, n.z, support(n), Math.hypot(n.x, n.z)])
  }
  if (planes.length) b.planes = planes
  return b
}

// The docked plane is a pair of folded triangular sheets. Retain the
// projection of the actual facets, so the tapered corners remain open.
export class PaperDeck {
  private faces: { plane: T.Triangle; heights: T.Vector3 }[] = []
  private point = new T.Vector3()
  private closest = new T.Vector3()
  private weights = new T.Vector3()
  dx = 0
  dz = 0
  register(plane: T.Group) {
    plane.updateWorldMatrix(true, true)
    const offset = plane.getWorldPosition(new T.Vector3()).y
    plane.traverse((child) => {
      if (!(child instanceof T.Mesh)) return
      const vertices = child.geometry.getAttribute('position')
      for (let i = 0; i < vertices.count; i += 3) {
        const triangle = new T.Triangle()
        const h = new T.Vector3()
        for (const [j, p] of [triangle.a, triangle.b, triangle.c].entries()) {
          p.fromBufferAttribute(vertices, i + j).applyMatrix4(child.matrixWorld)
          h.setComponent(j, p.y - offset)
          p.y = 0
        }
        // The downward central fold lies below the flat deck.
        if (Math.min(h.x, h.y, h.z) < -0.1 || triangle.getArea() < 0.0001) continue
        this.faces.push({ plane: triangle, heights: h })
      }
    })
  }
  height(x: number, z: number, r: number) {
    this.point.set(x, 0, z)
    let best = r * r + 1e-14,
      height = -Infinity
    for (const { plane, heights } of this.faces) {
      plane.closestPointToPoint(this.point, this.closest)
      const d = this.closest.distanceToSquared(this.point)
      if (d > best + 1e-14) continue
      plane.getBarycoord(this.closest, this.weights)
      const h = this.weights.dot(heights)
      height = d < best - 1e-14 ? h : Math.max(h, height)
      best = d
      this.dx = x - this.closest.x
      this.dz = z - this.closest.z
    }
    return height
  }
}
export class ContactMap {
  private tiles = new Map<number, Solid[]>()
  private boxes: Solid[] = []
  private bottom = 0
  private top = 0
  private steep = false
  climbing = false
  // Capture the same bricks the renderer consumes, before it packs them for
  // instancing. No hand-maintained list of lamp, railing or tree positions.
  include(batch: Vox, source: string, condition = 0) {
    for (const part of batch.blocks) {
      const [x, y, z, w, h, d, , ry, rx, rz] = part
      if (source === 'ground' && (y + h / 2 < 0.11 || (w === 2 && d === 2))) continue
      // Cords, hairline inlays and sparkles never hold up a person.
      if (source !== 'vein') {
        if ((w < 0.1 && h < 0.1) || (w < 0.1 && d < 0.1) || (d < 0.1 && h < 0.1)) continue
        if (h < 0.047 && (w < 0.21 || d < 0.21)) continue
      } else if (part.plant) continue
      const b = brick(source, x, y, z, w, h, d, ry, rx, rz, condition)
      if (part.verge) b.verge = true
      if (part.strand !== undefined || part.pillar !== undefined) b.fades = true
      const minimum = source === 'bank' ? -0.18 : -0.02
      if (b.high <= minimum || b.x - b.w > 135 || b.x + b.w < -135 || b.z - b.d > 100 || b.z + b.d < -100)
        continue
      this.boxes.push(b)
      for (let u = tile(x - b.w - 1.02); u <= tile(x + b.w + 1.02); u++)
        for (let v = tile(z - b.d - 1.02); v <= tile(z + b.d + 1.02); v++) {
          const id = u + v * 1000
          const group = this.tiles.get(id)
          if (group) group.push(b)
          else this.tiles.set(id, [b])
        }
    }
  }
  seal() {
    for (const group of this.tiles.values()) group.sort((a, b) => a.low - b.low)
  }
  private span(b: Solid, x: number, z: number, r: number) {
    const u = x - b.x,
      v = z - b.z
    if (Math.abs(u) >= b.w + r || Math.abs(v) >= b.d + r) return false
    // A round body can slide past a post diagonally. The rectangular
    // broad phase alone leaves an invisible square around every small lamp.
    if (r > 0) {
      const dx = Math.max(0, Math.abs(u) - b.w),
        dz = Math.max(0, Math.abs(v) - b.d)
      if (dx * dx + dz * dz >= r * r) return false
    }
    let bottom = b.low,
      top = b.high
    this.steep = false
    if (b.planes)
      for (const axis of b.planes) {
        const gap = u * axis[0] + v * axis[2],
          wide = axis[3] + r * axis[4]
        if (!axis[1]) {
          if (Math.abs(gap) >= wide) return false
        } else {
          bottom = Math.max(bottom, b.y + (-wide - gap) * axis[1])
          const cap = b.y + (wide - gap) * axis[1]
          if (cap < top) {
            top = cap
            this.steep = axis[1] > 1.33
          }
          if (top <= bottom) return false
        }
      }
    this.bottom = bottom
    this.top = top
    return true
  }
  // Test the actual 3D volume, including sloped faces. This query never
  // promotes an obstacle to a floor and never modifies walking state.
  intersects(
    x: number,
    z: number,
    radius: number,
    low: number,
    high: number,
    s: Save,
    view = false,
    groundLow = low,
  ) {
    const list = this.tiles.get(tile(x) + tile(z) * 1000)
    if (!list || high <= low) return false
    for (const b of list) {
      if (b.low >= high) break
      // Strings and crystal pillars fade as a unit for the camera only.
      if (view && b.fades) continue
      const base =
        view && (b.verge || b.source === 'surface' || b.source === 'ground' || b.source === 'bank')
          ? groundLow
          : low
      if (b.high <= base || (b.condition && !active(b.condition, s))) continue
      if (this.span(b, x, z, radius) && this.bottom < high && this.top > base) return true
    }
    return false
  }
  // A decorative ridge can support the sole without affecting navigation.
  // Never use these small heights for the capsule or the camera.
  sole(x: number, z: number, radius: number, y: number, s: Save) {
    const group = this.tiles.get(tile(x) + tile(z) * 1000)
    let h = y
    if (group)
      for (const b of group) {
        if (b.low > y + 0.096) break
        if (b.high <= h || (b.condition && !active(b.condition, s))) continue
        if (this.span(b, x, z, radius) && this.top > h && this.top <= y + 0.096) h = this.top
      }
    return h
  }
  // Without a foot height this query describes a walker on the connected
  // surface. With it, it describes this particular airborne / walking body.
  height(x: number, z: number, base: number, r: number, s: Save, feet?: number) {
    const list = this.tiles.get(tile(x) + tile(z) * 1000)
    this.climbing = false
    if (!list) return base
    let y = base,
      roof = Infinity,
      above = -Infinity
    for (const b of list) {
      // A step up must also leave room for the head at the new height.
      // Otherwise a low branch can pull the player onto it one frame later.
      const head = Math.max(y, feet ?? y) + bodyHeight - 0.0001
      if (b.low > head) break
      if (b.high <= y || (b.condition && !active(b.condition, s))) continue
      // A single boot can catch a narrow ledge. The much wider travelling
      // bag must never create a perch of its own on a switch or handrail.
      const foot =
        !b.planes && b.source !== 'surface' && b.source !== 'bank' && b.high > base + stepHeight
          ? Math.max(0, r - 0.124)
          : r
      if (!this.span(b, x, z, foot)) continue
      // A pitched roof can sort below a low step even when the underside
      // above this x,z is higher. Remember it until all steps are resolved.
      if (this.bottom > head) {
        if (this.bottom < roof) {
          roof = this.bottom
          above = this.top
        }
        continue
      }
      // A tilted root or a crystal has a nearly upright side. Sampling its
      // slope in short frames must not allow a walker to climb the wall.
      if (
        this.steep &&
        this.top > y &&
        b.high > y + 0.498 &&
        (feet === undefined || this.top > feet + 0.001)
      ) {
        if (feet === undefined) y = Math.max(y, b.high)
        else this.climbing = true
      }
      y = Math.max(y, this.top)
    }
    if (roof < y + bodyHeight - 0.0001) y = Math.max(above, y)
    if (feet !== undefined && r >= 0.1 && !this.climbing) {
      // Starting on a tread leaves enough room for the following riser.
      // Check the sides at the higher of the current and proposed heights.
      const baseY = Math.max(y, feet)
      this.climbing = this.intersects(
        x,
        z,
        r + bodyRadius - soleRadius,
        baseY + stepHeight,
        baseY + bodyHeight - 0.0001,
        s,
      )
    }
    return y
  }
  // When a held key grazes a post, project the step onto the tangent
  // of the round bag. A head-on approach should still stop squarely.
  corner(x: number, z: number, feet: number, dx: number, dz: number, s: Save) {
    const group = this.tiles.get(tile(x + dx) + tile(z + dz) * 1000)
    if (!group) return
    for (const b of group) {
      if (b.low >= feet + bodyHeight) break
      if (
        b.planes ||
        b.w > 0.32 ||
        b.d > 0.32 ||
        b.high <= feet + stepHeight ||
        (b.condition && !active(b.condition, s))
      )
        continue
      if (!this.span(b, x + dx, z + dz, bodyRadius)) continue
      const u = x - b.x,
        v = z - b.z
      const nx = Math.sign(u) * Math.max(0, Math.abs(u) - b.w),
        nz = Math.sign(v) * Math.max(0, Math.abs(v) - b.d)
      if (!nx || !nz) continue
      const nn = nx * nx + nz * nz,
        into = (dx * nx + dz * nz) / nn
      if (into >= 0 || into * into * nn > (dx * dx + dz * dz) * 0.78) continue
      return { dx: dx - into * nx, dz: dz - into * nz }
    }
  }
  // During descent the boots can miss a shelf which would still catch the
  // rounded underside of the bag. Return the closest outward normal while the
  // rim is near the soles, before a vertical collision becomes a wall.
  lip(x: number, z: number, feet: number, ground: number, s: Save) {
    const list = this.tiles.get(tile(x) + tile(z) * 1000)
    if (!list) return
    let gap = bodyRadius,
      nx = 0,
      nz = 0,
      edge = -Infinity
    for (const b of list) {
      if (b.low >= feet + stepHeight + 0.09) break
      if (
        b.high < feet - 0.27 ||
        b.high <= ground + stepHeight ||
        b.high <= edge ||
        (b.condition && !active(b.condition, s))
      )
        continue
      if (
        !this.span(b, x, z, bodyRadius) ||
        this.top > feet + stepHeight + 0.09 ||
        this.top <= ground + stepHeight ||
        this.top <= edge ||
        this.top < feet - 0.27
      )
        continue
      const u = x - b.x,
        v = z - b.z
      let dx = Math.sign(u) * Math.max(0, Math.abs(u) - b.w)
      let dz = Math.sign(v) * Math.max(0, Math.abs(v) - b.d)
      const top = this.top
      if (b.planes) {
        // Pick the nearest separating face of the expanded brick. Sampling
        // a few directions in fixed increments can select a tangent on a
        // grazing hit, pushing the courier all the way along a tent wall.
        let best = bodyRadius - Math.hypot(dx, dz)
        for (const [ax, inv, az, extent, len] of b.planes) {
          if (len < 0.00001) continue
          const proj = ax * u + az * v
          const width = extent + bodyRadius * len
          const limit = inv ? Math.max(b.low, ground + stepHeight) - b.y : 0
          const side = !inv && proj < 0 ? -1 : 1
          const depth = (width - side * proj - (inv ? limit / inv : 0)) / len
          if (depth < 0 || depth >= best) continue
          best = depth
          const scale = (side * (bodyRadius - best)) / len
          dx = ax * scale
          dz = az * scale
        }
      }
      const d = Math.hypot(dx, dz)
      if (d < 1e-5 || d >= bodyRadius) continue
      nx = dx / d
      nz = dz / d
      gap = d
      edge = top
    }
    return edge > -Infinity ? { nx, nz, gap, edge } : undefined
  }
  // Ceilings only constrain upward motion. Never snap a jumping player
  // from under a canopy onto its roof.
  ceiling(x: number, z: number, feet: number, s: Save) {
    const list = this.tiles.get(tile(x) + tile(z) * 1000)
    let ceiling = Infinity
    if (list)
      for (const b of list) {
        if (b.low >= ceiling || b.low > feet + bodyHeight + 0.55) break
        if (b.high <= feet + bodyHeight - 0.00001 || (b.condition && !active(b.condition, s))) continue
        if (this.span(b, x, z, bodyRadius) && this.bottom >= feet + bodyHeight - 0.0001)
          ceiling = Math.min(ceiling, this.bottom)
      }
    return ceiling - bodyHeight
  }
}
