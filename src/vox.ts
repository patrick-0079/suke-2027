import * as T from 'three'
import { clamp, smooth, PI, type Triple } from './lore'
const cube = new T.BoxGeometry(1, 1, 1)
export const mat = new T.MeshLambertMaterial()
const unlit = new T.MeshBasicMaterial()
const col = new T.Color(),
  transform = new T.Object3D()
// A little block-to-block variation and a soft baked gradient at each foot.
mat.onBeforeCompile = (s) => {
  s.vertexShader =
    'varying vec3 vLocal;\nvarying vec3 vBrick;\n' +
    s.vertexShader.replace(
      '#include <begin_vertex>',
      `#include <begin_vertex>
 vLocal=position;
 vBrick=vec3(1.);
 #ifdef USE_INSTANCING
 vBrick=vec3(length(instanceMatrix[0].xyz),length(instanceMatrix[1].xyz),length(instanceMatrix[2].xyz));
 #endif`,
    )
  s.fragmentShader =
    'varying vec3 vLocal;\nvarying vec3 vBrick;\n' +
    s.fragmentShader.replace(
      '#include <color_fragment>',
      `#include <color_fragment>
 vec3 t=floor((vLocal+.501)*vBrick*3.5);
 float grain=fract(52.982*fract(dot(t,vec3(.0671,.0711,.0963))));
 diffuseColor.rgb *= (0.936+grain*0.115)*(0.94+0.12*vLocal.y);`,
    )
}
// Keep scenery whole. Obstructions are handled by the physical camera in
// sight.ts. The same focus point controls the opacity of entire light strings.
export const aimPoint = { value: new T.Vector3(1e4, 1e4, 1e4) }
export const tint = (c: number, v: number) =>
  ((clamp(((c >> 16) & 255) * v, 0, 255) | 0) << 16) |
  ((clamp(((c >> 8) & 255) * v, 0, 255) | 0) << 8) |
  (clamp((c & 255) * v, 0, 255) | 0)
export const lamp = (c: number) => c + 0x1000000
export function group(parent: T.Object3D, x = 0, y = 0, z = 0) {
  const g = new T.Group()
  g.position.set(x, y, z)
  parent.add(g)
  return g
}
type Brick = [number, number, number, number, number, number, number, number, number, number] & {
  verge?: boolean
  strand?: number
  pillar?: number
  plant?: Plant
}
type Plant = {
  x: number
  y: number
  z: number
  height: number
  parts: { mesh: T.InstancedMesh; index: number; rest: Float32Array }[]
  strength: number
  leanX: number
  leanZ: number
}
const sight = new T.Line3()
const closest = new T.Vector3()
export class Vox {
  private plants = new Map<number, Plant[]>()
  private bent = new Set<Plant>()
  // The stem, petals and leaves share a root even when they fall into
  // different render chunks. Flexible ground cover has no solid collider.
  plant(start: number, x: number, y: number, z: number, height: number) {
    const plant: Plant = {
      x: x + this.ox,
      y: y + this.oy,
      z: z + this.oz,
      height,
      parts: [],
      strength: 0,
      leanX: 0,
      leanZ: 0,
    }
    for (let i = start; i < this.blocks.length; i++) this.blocks[i].plant = plant
    const cell = Math.floor(plant.x / 4) + Math.floor(plant.z / 4) * 1000
    if (!this.plants.has(cell)) this.plants.set(cell, [])
    this.plants.get(cell)!.push(plant)
  }
  private brush(p: T.Vector3, radius: number) {
    for (let i = Math.floor((p.x - radius) / 4); i <= Math.floor((p.x + radius) / 4); i++)
      for (let j = Math.floor((p.z - radius) / 4); j <= Math.floor((p.z + radius) / 4); j++) {
        const local = this.plants.get(i + 1000 * j)
        if (!local) continue
        for (const plant of local) {
          const x = plant.x - p.x,
            z = plant.z - p.z
          const d = Math.sqrt(x * x + z * z) / radius
          if (d >= 1) continue
          const h = p.y - plant.y
          const press =
            smooth((1 - d) / 0.65) * smooth((plant.height + 0.06 - h) / 0.31) * smooth((h + 0.83) / 0.37)
          if (press <= plant.strength) continue
          this.bent.add(plant)
          plant.strength = press
          const lean = (press * Math.min(1.8, 0.52 / Math.max(0.05, d))) / Math.max(0.66, plant.height)
          plant.leanX = x * lean
          plant.leanZ = z * lean
        }
      }
  }
  bendPlants(p: T.Vector3, crew: T.Object3D[]) {
    this.brush(p, 1.26)
    for (const friend of crew) if (friend.visible) this.brush(friend.position, 1.01)
    for (const plant of this.bent) {
      const { strength, leanX, leanZ } = plant
      // Always transform the original matrix, never a previous bent pose.
      // Restore it once when the last pair of boots has gone by.
      for (const { mesh, index, rest } of plant.parts) {
        const buffer = mesh.instanceMatrix,
          out = buffer.array
        for (let n = 0; n < 16; n += 4) {
          const k = 16 * index + n
          const x = rest[n],
            y = rest[n + 1],
            z = rest[n + 2]
          const rise = n === 12 ? y - plant.y : y
          out[k] = x + leanX * rise
          out[k + 1] = y - strength * 0.993 * rise
          out[k + 2] = z + leanZ * rise
        }
        buffer.needsUpdate = true
      }
      if (!strength) this.bent.delete(plant)
      plant.strength = plant.leanX = plant.leanZ = 0
    }
  }
  // Keep the four pieces of a crystal together, including the glowing tip.
  // Samples follow its tilted axis so passing behind the tip is enough.
  private pillars: {
    points: T.Vector3[]
    bounds: T.Sphere
    parts: { mesh: T.InstancedMesh; solid: T.Material; faded: T.Material }[]
  }[] = []
  pillar(start: number) {
    const points: T.Vector3[] = []
    for (let i = start; i < this.blocks.length; i++) {
      const b = this.blocks[i]
      b.pillar = this.pillars.length
      const [x, y, z, , h, , , yaw, pitch] = b
      const n = Math.ceil(h / 0.32)
      for (let k = 0; k <= n; k++) {
        const d = h * (k / n - 0.5)
        const out = d * Math.sin(pitch)
        points.push(new T.Vector3(x + Math.sin(yaw) * out, y + d * Math.cos(pitch), z + Math.cos(yaw) * out))
      }
    }
    this.pillars.push({ points, bounds: new T.Sphere().setFromPoints(points), parts: [] })
  }
  private hanging: { material: T.MeshBasicMaterial; points: T.Vector3[]; bounds: T.Sphere }[] = []
  blocks: Brick[] = []
  constructor(
    public ox = 0,
    public oy = 0,
    public oz = 0,
  ) {}
  b(x: number, y: number, z: number, w: number, h: number, d: number, c: number, rot = 0, rx = 0, rz = 0) {
    this.blocks.push([x + this.ox, y + this.oy, z + this.oz, w, h, d, c, rot, rx, rz])
  }
  roadside(start: number) {
    for (let i = start; i < this.blocks.length; i++) this.blocks[i].verge = true
  }
  cube(x: number, y: number, z: number, w: number, c: number) {
    this.b(x, y, z, w, w, w, c)
  }
  beam(a: Triple, b: Triple, width: number, c: number, depth = width) {
    const x = b[0] - a[0],
      y = b[1] - a[1],
      z = b[2] - a[2],
      l = Math.hypot(x, y, z)
    this.b(
      (a[0] + b[0]) / 2,
      (a[1] + b[1]) / 2,
      (a[2] + b[2]) / 2,
      width,
      depth,
      l + 0.01,
      c,
      Math.atan2(x, z),
      -Math.asin(y / (l || 1)),
    )
  }
  disk(x: number, y: number, z: number, r: number, h: number, c: number, step = 0.5, hole = 0) {
    for (let i = -r + step / 2; i < r; i += step) {
      const a = Math.sqrt(Math.max(0.01, r * r - i * i)),
        b = Math.sqrt(Math.max(0, hole * hole - i * i))
      if (b > 0) for (const sign of [-1, 1]) this.b(x + ((a + b) / 2) * sign, y, z + i, a - b, h, step, c)
      else this.b(x, y, z + i, a * 2, h, step, c)
    }
  }
  // Sagging fairy lights are geometric so they still read at low resolution.
  cable(a: Triple, b: Triple, sag: number, n: number, lights = true, c = 0x533c4d) {
    const first = this.blocks.length
    let p = a
    for (let i = 1; i <= n; i++) {
      let k = i / n
      const t: Triple = [
        a[0] + (b[0] - a[0]) * k,
        a[1] + (b[1] - a[1]) * k - sag * 4 * k * (1 - k),
        a[2] + (b[2] - a[2]) * k,
      ]
      this.beam(p, t, 0.065, c)
      p = t
      if (lights && i % 2 === 1) {
        this.b(t[0], t[1] - 0.1, t[2], 0.12, 0.19, 0.12, 0x74413b)
        this.b(t[0], t[1] - 0.25, t[2], 0.17, 0.25, 0.17, lamp(i % 4 === 1 ? 0xffde7d : 0xffefb0))
      }
    }
    for (let i = first; i < this.blocks.length; i++) this.blocks[i].strand = first
  }
  // Cutaway circles break thin lines into floating ends. Instead, fade the
  // whole string as it enters the sightline, leaving its collision untouched.
  protectSight(camera: T.Vector3, target: T.Vector3) {
    sight.set(camera, target)
    const length = sight.distance()
    for (const { points, bounds, parts } of this.pillars) {
      let alpha = 1
      sight.closestPointToPoint(bounds.center, true, closest)
      if (bounds.distanceToPoint(closest) < 2.1) {
        for (const point of points) {
          const depth = sight.closestPointToPointParameter(point, false)
          const ahead = (depth - 1) * length
          if (ahead >= 0.22) continue
          sight.at(Math.max(0, depth), closest)
          const gap = closest.distanceTo(point) - 0.68 - 0.55 * depth
          alpha = Math.min(alpha, Math.max(smooth(gap / 0.54), smooth((ahead + 0.54) / 0.76)))
          if (!alpha) break
        }
      }
      for (const { mesh, solid, faded } of parts) {
        mesh.material = alpha === 1 ? solid : faded
        faded.opacity = alpha
      }
    }
    const clear = 1.8,
      fade = 1.2
    for (const { material, points, bounds } of this.hanging) {
      let alpha = 1
      sight.closestPointToPoint(bounds.center, true, closest)
      if (bounds.distanceToPoint(closest) < clear + fade) {
        for (const point of points) {
          const depth = sight.closestPointToPointParameter(point, true)
          sight.at(depth, closest)
          const gap = closest.distanceTo(point) - 0.085 - depth * 0.57
          // An off-centre bulb can fill the upper screen without crossing
          // the focus line. Fade the entire string before it reaches the lens.
          const lens = smooth((camera.distanceTo(point) - clear) / fade)
          alpha = Math.min(alpha, lens, smooth(gap / 0.255))
          if (!alpha) break
        }
      }
      material.opacity = alpha
      material.depthWrite = alpha === 1
    }
  }
  buildSurface(parent: T.Object3D, shadow = true, chunk = 0, maxDist = 0) {
    return this.build(parent, shadow, chunk, maxDist)
  }
  build(parent: T.Object3D, shadow = true, chunk = 0, maxDist = 0) {
    const groups = new Map<string, Brick[]>()
    for (const b of this.blocks) {
      const key =
        b.strand !== undefined
          ? 'c' + b.strand
          : (b[6] > 0xffffff ? 'g' : 'm') +
            (b.pillar !== undefined
              ? 'p' + b.pillar
              : chunk
                ? Math.floor(b[0] / chunk) + ':' + Math.floor(b[2] / chunk)
                : '')
      if (!groups.has(key)) groups.set(key, [])
      groups.get(key)!.push(b)
    }
    for (const [k, arr] of groups) {
      const glow = k[0] === 'g'
      let material: T.MeshBasicMaterial | T.MeshLambertMaterial = glow ? unlit : mat
      if (k[0] === 'c') {
        material = new T.MeshBasicMaterial({ transparent: true })
        const points = arr.map(([x, y, z]) => new T.Vector3(x, y, z))
        this.hanging.push({ material, points, bounds: new T.Sphere().setFromPoints(points) })
      }
      const m = new T.InstancedMesh(cube, material, arr.length)
      if (arr[0].pillar !== undefined) {
        const faded = material.clone()
        faded.onBeforeCompile = material.onBeforeCompile
        faded.transparent = true
        faded.depthWrite = false
        this.pillars[arr[0].pillar].parts.push({ mesh: m, solid: material, faded })
      }
      let j = 0
      for (const [x, y, z, w, h, d, c, rot, rx, rz] of arr) {
        transform.position.set(x, y, z)
        transform.rotation.set(rx, rot, rz, 'YXZ')
        transform.scale.set(w, h, d)
        transform.updateMatrix()
        m.setMatrixAt(j, transform.matrix)
        const plant = arr[j].plant
        if (plant) {
          m.instanceMatrix.setUsage(T.DynamicDrawUsage)
          plant.parts.push({ mesh: m, index: j, rest: new Float32Array(transform.matrix.elements) })
        }
        m.setColorAt(j++, col.setHex(c & 0xffffff))
      }
      m.castShadow = shadow && !glow
      m.receiveShadow = !glow
      if (maxDist) {
        m.computeBoundingSphere()
        m.userData.range = maxDist
      }
      parent.add(m)
    }
    this.blocks.length = 0
    return parent
  }
}
export function clear(g: T.Object3D) {
  g.traverse((x) => {
    if (x instanceof T.InstancedMesh) x.dispose()
  })
  g.clear()
}
export function canvasTex(w: number, h: number, draw: (ctx: CanvasRenderingContext2D) => void) {
  const el = document.createElement('canvas')
  el.width = w
  el.height = h
  draw(el.getContext('2d')!)
  const tex = new T.CanvasTexture(el)
  tex.colorSpace = T.SRGBColorSpace
  tex.anisotropy = 4
  return tex
}
export const halo = canvasTex(128, 128, (c) => {
  const g = c.createRadialGradient(64, 64, 0, 64, 64, 64)
  g.addColorStop(0, '#fff')
  g.addColorStop(0.23, 'rgba(255,255,255,.56)')
  g.addColorStop(0.55, 'rgba(255,255,255,.15)')
  g.addColorStop(1, 'rgba(255,255,255,0)')
  c.fillStyle = g
  c.fillRect(0, 0, 128, 128)
})
export function glow(g: T.Object3D, x: number, y: number, z: number, w: number, c = 0xffbc56, o = 0.4) {
  let s = new T.Sprite(
    new T.SpriteMaterial({
      map: halo,
      color: c,
      transparent: true,
      depthWrite: false,
      blending: T.AdditiveBlending,
      opacity: o,
    }),
  )
  s.position.set(x, y, z)
  s.scale.setScalar(w)
  g.add(s)
  return s
}
export function foot(g: T.Object3D, r: number) {
  const m = new T.Mesh(
    new T.PlaneGeometry(r, r),
    new T.MeshBasicMaterial({
      map: halo,
      color: 0x391d35,
      opacity: 0.74,
      transparent: true,
      depthWrite: false,
      polygonOffset: true,
      polygonOffsetFactor: -2,
    }),
  )
  m.rotation.x = -PI / 2
  g.add(m)
  return m
}
export function signText(g: T.Object3D, x: number, y: number, z: number, w: number, text: string, rot = 0) {
  const h = (w / (text.length + 0.65)) * 1.36
  const tex = canvasTex(160 * text.length, 190, (c) => {
    c.fillStyle = '#fff1c5'
    c.textBaseline = 'middle'
    c.font = 'bold 132px "Microsoft YaHei",sans-serif'
    c.textAlign = 'center'
    c.fillText(text, c.canvas.width / 2, 94)
  })
  const m = new T.Mesh(
    new T.PlaneGeometry(w, h),
    new T.MeshBasicMaterial({ transparent: true, map: tex, alphaTest: 0.04 }),
  )
  m.position.set(x, y, z)
  m.rotation.y = rot
  g.add(m)
  return m
}
export const palette = {
  leaf: 0x9ebd8a,
  light: 0xcfe1a8,
  cream: 0xfff2cd,
  brown: 0x875133,
  wood: 0x9e5b38,
  dark: 0x542d37,
  plum: 0x724771,
  gold: 0xefab45,
  red: 0xc84a43,
  snow: 0xfff6f5,
  lav: 0xab7bca,
}
export function flower(v: Vox, x: number, y: number, z: number, s: number, c = 0xb177de) {
  const start = v.blocks.length
  v.b(x, y + 0.36 * s, z, 0.07 * s, s * 0.72, s * 0.09, 0x62904a)
  v.b(x - 0.11 * s, y + 0.26 * s, z, 0.31 * s, 0.11 * s, 0.14 * s, 0x92b867, 0, 0, -0.47)
  v.b(x + 0.11 * s, y + 0.38 * s, z, 0.28 * s, 0.09 * s, 0.11 * s, 0x769c4d, 0, 0, 0.46)
  for (let i = 0; i < 3; i++)
    v.b(
      x,
      y + (0.59 + i * 0.17) * s,
      z,
      (0.32 - i * 0.072) * s,
      0.188 * s,
      (0.31 - i * 0.069) * s,
      tint(c, 1 + i * 0.09),
    )
  v.cube(x + 0.11 * s, y + 0.63 * s, z + 0.15 * s, 0.077 * s, 0xffdb8c)
  v.plant(start, x, y, z, s)
}
export function letter(v: Vox, x: number, y: number, z: number, s = 1) {
  v.b(x, y, z, 0.99 * s, 0.7 * s, 0.16 * s, 0xffedcb)
  v.b(x, y + 0.055 * s, z + 0.09 * s, 0.6 * s, 0.38 * s, 0.04 * s, 0xe0ad78)
  for (let i = 0; i < 5; i++)
    v.b(x, y + (0.31 - i * 0.071) * s, z + 0.119 * s, (0.96 - i * 0.175) * s, 0.078 * s, 0.046 * s, 0xfff5dc)
  for (let a of [-1, 1]) {
    v.b(
      x + 0.293 * a * s,
      y - 0.224 * s,
      z + 0.093 * s,
      0.026 * s,
      0.392 * s,
      0.027 * s,
      0xe4bf90,
      0,
      0,
      a * 0.966,
    )
    v.b(
      x + 0.236 * a * s,
      y + 0.197 * s,
      z + 0.149 * s,
      0.029 * s,
      0.527 * s,
      0.039 * s,
      0xedc176,
      0,
      0,
      -a * 0.982,
    )
  }
  v.b(x, y - 0.053 * s, z + 0.167 * s, 0.245 * s, 0.172 * s, 0.09 * s, 0xc25e31)
  v.b(x, y - 0.053 * s, z + 0.167 * s, 0.172 * s, 0.245 * s, 0.101 * s, 0xc25e31)
  v.b(x, y - 0.051 * s, z + 0.226 * s, 0.17 * s, 0.17 * s, 0.041 * s, 0xf5ac40)
  for (const a of [-1, 1])
    v.b(
      x + a * 0.035 * s,
      y - 0.043 * s,
      z + 0.255 * s,
      0.078 * s,
      0.039 * s,
      0.017 * s,
      lamp(0xfff6a7),
      0,
      0,
      a * 0.79,
    )
  v.b(x, y - 0.072 * s, z + 0.253 * s, 0.019 * s, 0.091 * s, 0.022 * s, lamp(0xfff092))
}
export function lantern(v: Vox, x: number, y: number, z: number, s = 1) {
  v.b(x, y + 0.42 * s, z, 0.615 * s, 0.85 * s, 0.615 * s, 0x5f3540)
  v.b(x, y + 0.54 * s, z, 0.632 * s, 0.575 * s, 0.483 * s, lamp(0xffca67))
  v.b(x, y + 0.54 * s, z, 0.48 * s, 0.578 * s, 0.637 * s, lamp(0xffdf87))
  v.b(x, y + 0.99 * s, z, 0.48 * s, 0.15 * s, 0.48 * s, 0x7a4737)
  v.cube(x, y + 1.12 * s, z, 0.19 * s, 0xe2a65b)
  v.b(x, y + 0.807 * s, z, 0.672 * s, 0.062 * s, 0.671 * s, 0xd49144)
  v.b(x, y + 0.91 * s, z, 0.79 * s, 0.14 * s, 0.79 * s, 0x522e39)
  v.b(x, y + 0.14 * s, z, 0.73 * s, 0.16 * s, 0.73 * s, 0xc47e38)
}
