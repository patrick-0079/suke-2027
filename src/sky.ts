import * as T from 'three'
import { clamp, seed, TAU, mix } from './lore'
import { Vox, lamp } from './vox'

const sunOffset = new T.Vector3(24, 40, 18)
const shadowRight = new T.Vector3().crossVectors(T.Object3D.DEFAULT_UP, sunOffset).normalize()
const shadowUp = new T.Vector3().crossVectors(sunOffset, shadowRight).normalize()

export class Weather {
  dome: T.Mesh<T.SphereGeometry, T.ShaderMaterial>
  sky: T.ShaderMaterial
  sun = new T.DirectionalLight(0xffdeaa, 2.18)
  fill = new T.HemisphereLight(0xfff1f8, 0xf49b99, 2.16)
  edge = new T.DirectionalLight(0xbaceff, 1.03)
  rim = new T.PointLight(0xffe0b5, 2.4, 6.46, 0.36)
  fog = new T.FogExp2(0xc998ae, 0.0102)
  snow: T.Points<T.BufferGeometry, T.ShaderMaterial>
  night = 0
  tint = new T.Color()
  shell = new T.Group()
  stars: T.Points<T.BufferGeometry, T.PointsMaterial>
  constructor(public scene: T.Scene) {
    scene.fog = this.fog
    scene.background = new T.Color(0x675493)
    this.sky = new T.ShaderMaterial({
      uniforms: { night: { value: 0 }, morning: { value: 0 } },
      vertexShader: `
 varying vec3 eye;
 void main(){eye=position;gl_Position=projectionMatrix * modelViewMatrix * vec4(position,1.0);gl_Position.z=gl_Position.w*.99995;}
 `,
      fragmentShader: `
 varying vec3 eye;
 uniform float night;
 uniform float morning;
 void main(){
 vec3 dir=normalize(eye);float h=clamp(dir.y+.06,0.0,1.0);
 vec3 b=mix(vec3(.84,.43,.43), vec3(.096,.048,.139),night);
 vec3 m=mix(vec3(.187,.162,.392),vec3(.018,.021,.088),night);
 vec3 t=mix(vec3(.046,.069,.232),vec3(.003,.007,.042),night);
 vec3 s=mix(b,m,smoothstep(-.095,.49,h));
 s=mix(s,t,smoothstep(.31,.93,h));
 float g=pow(max(0.,dot(dir,normalize(vec3(-.72,.22,-.5)))),8.);
 s+=vec3(.54,.185,.087)*g*(1.-night);
 vec3 day=mix(vec3(1.,.658,.49),vec3(.383,.595,.86),smoothstep(.0,.44,h));
 day=mix(day,vec3(.16,.358,.68),smoothstep(.34,.94,h));
 vec3 sunrise=normalize(vec3(.39,.155,-1.));
 float spot=max(0.,dot(dir,sunrise));
 day+=vec3(.52,.271,.082)*pow(spot,24.);
 vec3 tile=floor((dir-sunrise)*146.+.5)/146.;
 day+=vec3(.66,.5,.37)*(1.-step(.06,length(tile)));
 s=mix(s,day,morning);
 gl_FragColor=vec4(s,1.);
 #include <colorspace_fragment>
 }
 `,
      side: T.BackSide,
      depthWrite: false,
    })
    this.dome = new T.Mesh(new T.SphereGeometry(260, 32, 23), this.sky)
    this.dome.renderOrder = -3
    this.shell.add(this.dome)
    scene.add(this.shell)
    const v = new Vox(),
      r = seed(602)
    const stars = []
    for (let i = 0; i < 1550; i++) {
      let a = r() * TAU,
        y = r(),
        w = Math.sqrt(1 - y * y)
      let x = 217 * Math.sin(a) * w,
        z = 217 * Math.cos(a) * w
      if (i % 28 === 0) {
        v.b(x, 217 * y, z, 0.24, 1.56, 0.24, lamp(0xffe4b0))
        v.b(x, 217 * y, z, 1.05, 0.21, 1.05, lamp(0xffffcb))
      } else stars.push(x, y * 217, z)
    }
    const geo = new T.BufferGeometry()
    geo.setAttribute('position', new T.Float32BufferAttribute(stars, 3))
    this.stars = new T.Points(
      geo,
      new T.PointsMaterial({
        color: 0xffedda,
        size: 1.72,
        transparent: true,
        sizeAttenuation: false,
        depthWrite: false,
        fog: false,
      }),
    )
    this.stars.renderOrder = -1
    this.shell.add(this.stars)
    v.build(this.shell, false)
    this.shell.traverse((o) => {
      if (o instanceof T.InstancedMesh) {
        o.material = o.material.clone()
        o.material.fog = false
        o.renderOrder = -1
      }
    })
    this.sun.position.copy(sunOffset)
    this.sun.castShadow = true
    Object.assign(this.sun.shadow.camera, { left: -28, right: 28, bottom: -28, top: 28, near: 0.5, far: 117 })
    this.sun.shadow.camera.updateProjectionMatrix()
    this.sun.shadow.mapSize.set(1536, 1536)
    this.sun.shadow.bias = -0.00034
    this.sun.shadow.normalBias = 0.033
    this.sun.shadow.radius = 1.8
    this.edge.position.set(-7, 5, -9)
    scene.add(this.sun, this.sun.target, this.fill, this.edge, this.rim)
    const snow = new T.BufferGeometry(),
      coords = []
    for (let i = 0; i < 1790; i++) coords.push(r() * 60 - 30, r() * 34 - 10, r() * 60 - 30)
    snow.setAttribute('position', new T.Float32BufferAttribute(coords, 3))
    let shader = new T.ShaderMaterial({
      uniforms: {
        time: { value: 0 },
        size: { value: 1 },
        center: { value: new T.Vector3() },
        alpha: { value: 0.87 },
      },
      vertexShader: `
 uniform float time; uniform float size; uniform vec3 center;
 varying float shine;
 void main(){
  vec3 p=position;
  float i=fract(p.x*3.331+p.z*4.565);
  p.x+=sin(p.y+time*.79)*.79+time*.23;
  p.z+=cos(p.x+time*.61)*.51;
  p.y-=time*(.51+i*.72);
  p=mod(p-center+vec3(30.,11.,30.),vec3(60.,34.,60.))-vec3(30.,11.,30.);
  vec4 mv=modelViewMatrix*vec4(p+center,1.);
  shine=(1.-smoothstep(18.,29.5,length(p)))*(.52+.41*sin(i*6.+time*2.21))*smoothstep(1.5,3.4,-mv.z);
  gl_Position=projectionMatrix*mv;
  gl_PointSize=clamp(size*(.02+.051*i)/max(1.,-mv.z),1.,6.);
 }
 `,
      fragmentShader: `
 varying float shine; uniform float alpha;
 void main(){gl_FragColor=vec4(1.,.94,.81,shine*alpha);}
 `,
      depthWrite: false,
      transparent: true,
    })
    this.snow = new T.Points(snow, shader)
    this.snow.frustumCulled = false
    scene.add(this.snow)
  }
  anchor(x: number, y: number, z: number) {
    // Move the light in whole shadow texels in its own image plane. Static
    // silhouettes then stay still while the traveller moves and jumps.
    const { shadow, target, position } = this.sun
    const texel = (shadow.camera.right - shadow.camera.left) / shadow.mapSize.x
    const center = target.position.set(x, y, z)
    const u = center.dot(shadowRight),
      v = center.dot(shadowUp)
    center.addScaledVector(shadowRight, Math.round(u / texel) * texel - u)
    center.addScaledVector(shadowUp, Math.round(v / texel) * texel - v)
    position.copy(center).add(sunOffset)
  }
  step(
    t: number,
    dt: number,
    camera: T.PerspectiveCamera,
    player: T.Vector3,
    target: number,
    sill: number,
    density: number,
    force = false,
    sunrise = false,
  ) {
    this.night = mix(this.night, target, force ? 1 : 1 - Math.exp(-dt * 0.67))
    const k = this.night
    const u = this.sky.uniforms.morning
    u.value = mix(u.value, Number(sunrise), force ? 1 : 1 - Math.exp(-dt * 1.1))
    const dawn = u.value
    this.shell.position.copy(camera.position)
    this.shell.visible = true
    this.sky.uniforms.night.value = k
    this.stars.material.opacity = (0.34 + k * 0.4) * (1 - dawn)
    this.stars.material.size = clamp(innerHeight * 0.0019, 0.84, 1.85)
    this.snow.material.uniforms.time.value = t
    this.snow.material.uniforms.center.value.copy(camera.position)
    this.snow.material.uniforms.size.value = innerHeight * 0.89
    this.snow.material.uniforms.alpha.value = density
    this.fill.color.setHex(0xf5efff).lerp(this.tint.setHex(0xbecaff), k)
    this.fill.groundColor.setHex(0xdf9fa9).lerp(this.tint.setHex(0xbf8cab), k)
    this.fill.intensity = 1.71 - k * 0.23
    this.sun.color.setHex(0xffe0ae).lerp(this.tint.setHex(0xf0ddff), k)
    this.sun.intensity = 2.11 - k * 0.89
    this.edge.intensity = 1.21 - k * 0.31
    this.rim.position.copy(player)
    // A broad bounce light keeps the veins visible. Avoid an inverse-square
    // hotspot following the player's head across the spines of the books.
    this.rim.position.y += 3.63
    this.rim.intensity = 1.82 + k * 1.58
    this.fog.color.setHex(0xb78fac).lerp(this.tint.setHex(0x51477e), k)
    this.fog.color.lerp(this.tint.setHex(0xe2c6bf), dawn)
    this.fill.color.lerp(this.tint.setHex(0xd7ebff), dawn)
    this.fill.groundColor.lerp(this.tint.setHex(0xecbd93), dawn)
    this.fog.density = mix(0.0103, 0.0084, k) - sill * 0.0042
  }
}
