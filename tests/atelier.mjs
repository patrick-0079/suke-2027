import { build } from 'esbuild'
import { run, assert, fs, path, sharp } from './lib.mjs'
const label = process.argv[2] || 'sculpture'
const src = `import * as T from 'three'
import {Hero} from './src/actors'
import {foot} from './src/vox'
const r=new T.WebGLRenderer({antialias:true,alpha:true,preserveDrawingBuffer:true})
r.setSize(1560,1060)
const s=new T.Scene(),stage=new T.Group(),cam=new T.OrthographicCamera(-4.5,4.5,3.058,-3.058,.01,99)
s.add(stage)
cam.position.set(0,2.96,15);cam.lookAt(0,1.1,0)
s.background=new T.Color(0xf8eedc)
const hemi=new T.HemisphereLight(0xfffaff,0xf3c2ad,1.79),key=new T.DirectionalLight(0xffebc9,2.01),rim=new T.DirectionalLight(0xbdeaff,1.55)
key.position.set(-4.7,7,5);rim.position.set(4,6,-6.7)
s.add(hemi,key,rim)
const hero=[]
for(let i=0;i<8;i++){
 const h=new Hero(stage)
 const x=(i%4-1.5)*2.24,y=i<4?1.44:-1.532
 h.base.position.set(x,y,0)
 h.base.rotation.y=[0,.83,Math.PI,2.306,-.21,-1.55,.24,-.22][i]
 h.flask.visible=i===2||i===3||i===5
 h.pose(2.43,1.3,i===5?.84:0,false,false,i===6,false,false,i===4,+(i===7),4)
 hero.push(h);foot(stage,2.19).position.set(x,y+.016,0)
}
r.render(s,cam)
window.plate=r.domElement.toDataURL()
window.stats=[r.info.render.triangles,r.info.render.calls]
stage.clear();const h=hero[0];stage.add(h.base);h.base.position.set(0,0,0)
cam.position.set(0,1.89,12);cam.lookAt(0,1.026,0);cam.zoom=2.72;cam.updateProjectionMatrix()
s.background=new T.Color(0x3c5063)
window.single=(yaw)=>{
 h.base.rotation.y=yaw;h.pose(2.53,.0,0,false,false,false,false,false,false,0,3.7)
 r.render(s,cam)
 return r.domElement.toDataURL()
}`
await run('1.0/atelier', async ({ page, root, note }) => {
  const js = (
    await build({ stdin: { contents: src, resolveDir: process.cwd() }, write: false, bundle: true })
  ).outputFiles[0].text
  await page.addScriptTag({ content: js })
  const [image, stats] = await page.evaluate(() => [window.plate, window.stats])
  note('Plate size', stats)
  assert(image)
  for (let [name, data] of [
    [label, image],
    [label + '-close', await page.evaluate(() => window.single(-0.27))],
    [label + '-back', await page.evaluate(() => window.single(3.4))],
  ]) {
    const file = path.join(root, name)
    const raw = Buffer.from(data.split(',')[1], 'base64')
    await fs.writeFile(file + '.png', raw)
    await sharp(raw)
      .resize(name === label ? 1140 : 805)
      .jpeg({ quality: 94 })
      .toFile(file + '.jpg')
  }
})
