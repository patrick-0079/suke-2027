import * as T from 'three'
import { clamp, PI, TAU, type Triple } from './lore'

// Small hand-shaped surfaces. Each articulated piece, including all its fine
// details, goes to the GPU in one indexed mesh with a single shared material.
export type Shade = number | T.Color
type Ink = Shade | ((x: number, y: number, z: number) => Shade)
interface Form {
  turn?: Triple
  round?: number
  taper?: number
  finish?: number
  samples?: number
  rings?: number
  shade?: number
}
const colors = new Map<number, T.Color>()
function dye(color: Shade) {
  if (typeof color !== 'number') return color
  let c = colors.get(color)
  if (!c) {
    c = new T.Color(color)
    colors.set(color, c)
  }
  return c
}
export const blend = (a: Shade, b: Shade, amount: number) =>
  dye(a)
    .clone()
    .lerp(dye(b), clamp(amount, 0, 1))
const pow = (x: number, a: number) => Math.sign(x) * Math.abs(x) ** a
const cloth = new T.MeshLambertMaterial({ vertexColors: true })
// The edge of a wool surface catches a pale grazing light. Keep the nap in
// object space and filter it out at game distance to avoid moving speckles.
// Finish 0 is felt, .5 is leather, 1 is glossy glass and 2 is self-lit.
cloth.onBeforeCompile = (s) => {
  s.vertexShader =
    'attribute float finish; varying float vFinish; varying vec3 vFibre;\n' +
    s.vertexShader.replace(
      '#include <begin_vertex>',
      `#include <begin_vertex>
    vFibre = position;
    vFinish = finish;`,
    )
  s.fragmentShader =
    'varying float vFinish; varying vec3 vFibre;\n' +
    s.fragmentShader.replace(
      '#include <opaque_fragment>',
      `
    vec3 viewRay=normalize(vViewPosition);
    float grazing=1.-clamp(dot(normal,viewRay),0.,1.);
    float plush=1.-smoothstep(.05,.54,vFinish);
    vec3 diffuseTint = outgoingLight/max(diffuseColor.rgb, vec3(.0001));
    vec3 baseLight = .255+.79*diffuseTint/(1.+.255*diffuseTint);
    baseLight *= 1.+.11*normal.y;
    float rim = grazing*grazing;
    vec3 filament=floor(vFibre*7.8);
    float lint = fract(52.982*fract(dot(filament,vec3(.06711,.0551,.1923))))-.5;
    float filterWidth=length(fwidth(vFibre));
    float visibility=1.-smoothstep(.046,.23,filterWidth);
    if(vFinish < -10.){
      float t=clamp(vFibre.y/-vFinish,0.,1.);
      float side=sign(20.+vFinish);
      float u=abs(vFibre.x-1.13*side*t*t)/5.41;
      float veins=t-.12*u-.124*u*u;
      float line=abs(fract((veins-.241)*4.8+.5)-.5)/4.8;
      float mask=smoothstep(.02,.093,u)*(1.-smoothstep(.41,.735,u))
                 *smoothstep(.12,.19,veins)*(1.-smoothstep(.69,.735,veins));
      float aa=clamp(fwidth(veins)*.51,.001,.061);
      float v=1.-smoothstep(.007-aa,.011+aa,line);
      diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.908,.871,.66),.47*mask*v*(1.-smoothstep(.016,.08,aa)));
    }
    vec3 soft=diffuseColor.rgb*baseLight;
    soft *= 1.+plush*visibility*lint*.105;
    soft += (.042+.185*plush)*rim*mix(diffuseColor.rgb,vec3(.92,.955,1.),.59);
    float glass=smoothstep(.32,1.,vFinish);
    vec3 specDir=normalize(vec3(-.4,.66,.81)+viewRay);
    soft += glass*vec3(.93,.85,.73)*.275*pow(max(0.,dot(normal,specDir)),39.);
    outgoingLight=mix(soft,diffuseColor.rgb,smoothstep(1.,2.,vFinish));
    #include <opaque_fragment>`,
    )
}
export class Felt {
  private xyz: number[] = []
  private colors: number[] = []
  private kind: number[] = []
  private indices: number[] = []
  private vertex(x: number, y: number, z: number, color: Shade, amount = 1, finish = 0) {
    const c = dye(color)
    this.xyz.push(x, y, z)
    this.colors.push(c.r * amount, c.g * amount, c.b * amount)
    this.kind.push(finish)
  }
  // Closed latitude rings with shared poles and a continuous normal at the seam.
  surface(
    n: number,
    m: number,
    fn: (
      u: number,
      v: number,
      x: number,
      y: number,
      z: number,
    ) => [number, number, number, Shade, number?, number?],
  ) {
    let prev = 0
    for (let j = 0; j <= m; j++) {
      const t = j / m,
        angle = (t - 0.5) * PI,
        r = j === 0 || j === m ? 0 : Math.cos(angle)
      const begin = this.xyz.length / 3
      for (let i = 0; i < (r ? n : 1); i++) {
        const u = (i * TAU) / n
        this.vertex(...fn(u, t, r * Math.sin(u), Math.sin(angle), r * Math.cos(u)))
      }
      if (j)
        for (let i = 0; i < n; i++) {
          const b = (i + 1) % n
          if (j > 1) this.indices.push(prev + i, prev + b, j === m ? begin : begin + i)
          if (j < m) this.indices.push(j === 1 ? prev : prev + b, begin + b, begin + i)
        }
      prev = begin
    }
  }
  egg(x: number, y: number, z: number, w: number, h: number, d: number, color: Ink, opts: Form = {}) {
    const { turn, round = 1, taper = 0, finish = 0, shade = 0.095 } = opts
    const size = Math.max(w, h, d),
      n = opts.samples ?? (size > 5 ? 28 : size > 2.25 ? 18 : size > 1 ? 14 : 10)
    const m = opts.rings ?? Math.max(6, Math.floor(n * 0.62))
    const a = turn ? new T.Quaternion().setFromEuler(new T.Euler(...turn, 'YXZ')) : undefined
    const p = new T.Vector3()
    this.surface(n, m, (_u, _t, i, j, k) => {
      const s = 1 - taper * j
      p.set(w * pow(i, round) * s, h * pow(j, round), d * pow(k, round) * s)
      if (a) p.applyQuaternion(a)
      return [
        x + p.x,
        y + p.y,
        z + p.z,
        typeof color === 'function' ? color(i, j, k) : color,
        1 + shade * j,
        finish,
      ]
    })
  }
  thread(
    path: Triple[],
    radius: number,
    color: Shade,
    round = true,
    finish = 0.44,
    steps = (path.length - 1) * 4,
    sides = 7,
  ) {
    const points = path.map((p) => new T.Vector3(...p))
    const closed = points[0].distanceToSquared(points[points.length - 1]) < 0.00001
    if (closed) points.pop()
    const geometry = new T.TubeGeometry(new T.CatmullRomCurve3(points, closed), steps, radius, sides, closed)
    const start = this.xyz.length / 3
    const p = geometry.getAttribute('position')
    for (let i = 0; i < p.count; i++) this.vertex(p.getX(i), p.getY(i), p.getZ(i), color, 1, finish)
    for (const j of geometry.index!.array) this.indices.push(start + j)
    if (round)
      for (const a of [path[0], path[path.length - 1]])
        this.egg(...a, radius, radius, radius, color, { samples: 8, finish })
    geometry.dispose()
  }
  apply(parent: T.Object3D, name: string, cast = false) {
    const shape = new T.BufferGeometry()
    shape.setAttribute('position', new T.Float32BufferAttribute(this.xyz, 3))
    shape.setAttribute('color', new T.Float32BufferAttribute(this.colors, 3))
    shape.setAttribute('finish', new T.Float32BufferAttribute(this.kind, 1))
    shape.setIndex(this.indices)
    shape.computeVertexNormals()
    shape.computeBoundingSphere()
    const mesh = new T.Mesh(shape, cloth)
    mesh.name = name
    mesh.castShadow = cast
    mesh.receiveShadow = false
    parent.add(mesh)
    return mesh
  }
}
