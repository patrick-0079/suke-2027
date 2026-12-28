import { build } from 'esbuild'
import { chromium } from 'playwright'
import sharp from 'sharp'
const src = `import * as T from 'three';import {Hero,friend,paperWing} from './src/actors'
import {foot} from './src/vox'
const c=document.createElement('canvas'),r=new T.WebGLRenderer({canvas:c,antialias:true,preserveDrawingBuffer:true})
r.setSize(1600,960)
const root=new T.Scene(),stage=new T.Group()
root.add(stage)
const cam=new T.OrthographicCamera(-4.7,4.7,2.82,-2.82,.01,60)
cam.position.set(0,4.28,17);cam.lookAt(0,1.05,0)
root.background=new T.Color(0xfbf2e5)
const hemi=new T.HemisphereLight(0xfff9ff,0xf9d7c9,1.82),sun=new T.DirectionalLight(0xffefce,2.2),rim=new T.DirectionalLight(0xc2dcff,1.23)
sun.position.set(-5,8,4.25);rim.position.set(3.5,5,-7.4)
root.add(sun,rim,hemi)
const a=[]
for(let i=0;i<4;i++){
 let g=new Hero(stage)
 g.flask.visible=i===2
 g.base.position.set((i-1.5)*2.27,1.22,0)
 g.base.rotation.y=[0,.85,Math.PI,-.5][i]
 g.pose(2.4,0,0,false,false,false,false,false,false,i===3?1:0,5)
 a.push(g);foot(stage,2.33).position.set((i-1.5)*2.27,1.23,0)
}
for(let i=0;i<4;i++){
 let g=i<3?friend(stage,i):paperWing(stage)
 if(i===3){g.rotation.x=-1.4;g.scale.setScalar(1.89)}
 else g.scale.multiplyScalar(1.5)
 g.position.set((i-1.5)*2.27,-1.21+(i===3?.96:0),0)
 foot(stage,2.33).position.set((i-1.5)*2.27,-1.21,0)
}
if(${JSON.stringify(process.argv[3] === 'close')}){cam.position.set(0,4.93,17);cam.lookAt(0,2.29,0);cam.zoom=1.4;cam.updateProjectionMatrix();stage.position.x=1};r.render(root,cam)
window.img=c.toDataURL();console.log('model triangles',r.info.render.triangles)
`
const b = await chromium.launch({ channel: 'msedge', headless: true })
try {
  const p = await b.newPage()
  p.on('pageerror', (e) => console.error(e))
  p.on('console', (m) => console.log(m.text().slice(0, 250)))
  const js = (
    await build({ stdin: { contents: src, resolveDir: process.cwd() }, bundle: true, write: false })
  ).outputFiles[0].text
  await p.addScriptTag({ content: js })
  const buf = Buffer.from((await p.evaluate(() => window.img)).split(',')[1], 'base64')
  const out = 'tmp/qa/' + (process.argv[2] || 'models')
  await sharp(buf)
    .png()
    .toFile(out + '.png')
  await sharp(buf)
    .resize(1080)
    .jpeg({ quality: 95 })
    .toFile(out + '.jpg')
} finally {
  await b.close()
}
