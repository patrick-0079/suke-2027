import * as T from 'three'

// A portrait lens for the camera only. The full resolution colour and depth
// buffer stays sharp at the focus plane. Reject nearer samples when gathering
// light at infinity, so the bright hairs never bleed onto a dark background.
const vertexShader = `
varying vec2 vUv;
void main(){
  vUv=uv;
  gl_Position=vec4(position.xy,0.,1.);
}
`
const fragmentShader = `
uniform sampler2D portrait;
uniform sampler2D depthMap;
uniform vec4 cameraInfo;
uniform vec2 radius;
varying vec2 vUv;
float distanceAt(vec2 uv){
  float v=texture2D(depthMap,uv).r;
  return cameraInfo.x*cameraInfo.y/(cameraInfo.y+v*(cameraInfo.x-cameraInfo.y));
}
void main(){
  float focus=cameraInfo.z;
  vec3 centre=texture2D(portrait,vUv).rgb;
  float farSide=distanceAt(vUv)-focus;
  float blur=smoothstep(1.27,10.75,farSide);
  if(blur>.02){
    vec3 accum=centre;
    float weight=1.;
    vec2 p=vec2(0.941,0.338);
    for(int j=0;j<22;j++){
      vec2 q=vUv+p*radius*blur*sqrt((float(j)+.66)/22.);
      float local=distanceAt(q)-focus;
      float w=smoothstep(1.16,2.5,local);
      vec3 sampleColor=texture2D(portrait,q).rgb;
      // Lift pin-point highlights a little, like a small aperture disk.
      w*=1.+.42*pow(dot(sampleColor,vec3(.25,.59,.16)),2.);
      accum+=sampleColor*w;
      weight+=w;
      p=mat2(-.7373689,.6754903,-.6754903,-.7373689)*p;
    }
    centre=accum/weight;
  }
  gl_FragColor=vec4(centre,1.);
  #include <colorspace_fragment>
}
`
export class PortraitLens {
  private target: T.WebGLRenderTarget
  private pane = new T.Scene()
  private quad = new T.OrthographicCamera(-1, 1, 1, -1, 0, 1)
  private ray = new T.Vector3()
  private cameraInfo = new T.Vector4()
  private radius = new T.Vector2()
  constructor(r: T.WebGLRenderer) {
    const depth = new T.DepthTexture(1, 1, T.UnsignedIntType)
    this.target = new T.WebGLRenderTarget(1, 1, {
      samples: Math.min(4, r.capabilities.maxSamples),
      colorSpace: T.SRGBColorSpace,
      depthTexture: depth,
      minFilter: T.LinearFilter,
      magFilter: T.LinearFilter,
      generateMipmaps: false,
    })
    const m = new T.ShaderMaterial({
      vertexShader,
      fragmentShader,
      depthTest: false,
      depthWrite: false,
      uniforms: {
        portrait: { value: this.target.texture },
        depthMap: { value: depth },
        cameraInfo: { value: this.cameraInfo },
        radius: { value: this.radius },
      },
    })
    this.pane.add(new T.Mesh(new T.PlaneGeometry(2, 2), m))
  }
  draw(r: T.WebGLRenderer, stage: T.Scene, c: T.PerspectiveCamera, base: T.Vector3) {
    const { width, height } = r.domElement
    this.target.setSize(width, height)
    c.updateMatrixWorld()
    const d = -this.ray
      .copy(base)
      .setY(base.y + 0.92)
      .applyMatrix4(c.matrixWorldInverse).z
    this.cameraInfo.set(c.near, c.far, d, 0)
    const scale = T.MathUtils.clamp(0.028 / Math.max(d, 1), 0.003, 0.0086)
    this.radius.set(scale * Math.min(1, 1 / c.aspect), scale * Math.min(1, c.aspect))
    r.setRenderTarget(this.target)
    try {
      r.render(stage, c)
    } finally {
      r.setRenderTarget(null)
    }
    r.render(this.pane, this.quad)
  }
  // Let a large render target go when switching back to exploration.
  release() {
    if (this.target.width > 1) this.target.setSize(1, 1)
  }
}
