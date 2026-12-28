import { build } from 'esbuild'
import { chromium } from 'playwright'
import fs from 'node:fs/promises'
import path from 'node:path'
import { pathToFileURL } from 'node:url'
import sharp from 'sharp'
let src = `import {World} from './src/world'
import {prefs,newSave} from './src/lore'
const s=newSave(),t0=performance.now()
const w=new World(document.querySelector('canvas'),s,prefs);
console.log('startup',performance.now()-t0)
window.see=(i,x,y,z,yaw,pitch=.24,len=5.7,face=false,hide=false,t=4)=>{
 Object.assign(s,{i,route:i>=7?[0,-1,-1,0]:[],draftPath:i>=18?[1,1,1,0]:[],stamps:i>=20?7:0})
 w.invalidate();w.position.set(x,y,z);w.hero.base.rotation.y=Math.PI-yaw+(face?Math.PI:0);w.hero.pose(t,0,0,false,i===9,i===3,false,false,false,i>=18?1:.01,1)
 w.guidePose(t,yaw,hide);w.companions(t,.1,false,false,true,i===21);w.rig(yaw,pitch,len,true,.1,hide)
 if(hide)w.hero.base.visible=false
 w.draw(t,.016,w.night,i===21,true);console.log(w.renderer.info.render.calls,w.renderer.info.render.triangles)
 return w.renderer.domElement.toDataURL('image/png')
}
window.perf=async()=>{let t=performance.now();for(let j=0;j<120;j++){w.draw(4+j/60,.016); await new Promise(requestAnimationFrame)}return (performance.now()-t)/120}
`
const js = (await build({ stdin: { contents: src, resolveDir: process.cwd() }, bundle: true, write: false }))
  .outputFiles[0].text
const where = path.resolve('tmp/qa/looks.html')
await fs.writeFile(
  where,
  '<!doctype html><meta charset=utf-8><style>body{margin:0}canvas{width:100%;height:100%;display:block}</style><canvas></canvas><script>' +
    js +
    '</script>',
)
const b = await chromium.launch({ channel: 'msedge', headless: true })
try {
  const p = await b.newPage({ viewport: { width: 1440, height: 900 } })
  p.on('pageerror', (e) => console.error(e))
  p.on('console', (m) => console.log(m.text().slice(0, 750)))
  await p.goto(pathToFileURL(where).href)
  const list = {
    start: [0, -100, 0, 36, 0, 0.23, 5.9],
    front: [3, -22, 0, 47, 0.38, 0.15, 4.2, true],
    tea: [3, -30, 0, 47, 0.65, 0.013, 7.8],
    post: [1, -69, 0, 36, 1.57, 0.16, 6.1],
    books: [7, 50, 6, 49, 1.57, 0.25, 6.1],
    fly: [9, 79, 18, 6, 0, 0.18, 6.4],
    mic: [10, 79, 9, -40, 0, 0.03, 7],
    sea: [14, 20, 0.45, -38, -1.57, 0.13, 5.94],
    bridge: [18, -46, 0, 36, -1.57, 0.32, 5.86],
    window: [21, 0, 6.37, -86, 0, 0, 6.9],
    desk: [20, -4, 0, -2, 0, 1.18, 134, false, true],
  }
  for (const [n, args] of Object.entries(list)) {
    if (process.argv.length > 2 && !process.argv.slice(2).includes(n)) continue
    const url = await p.evaluate((a) => window.see(...a), args)
    await sharp(Buffer.from(url.split(',')[1], 'base64'))
      .resize(1080)
      .jpeg({ quality: 92 })
      .toFile('tmp/qa/look-' + n + '.jpg')
  }
  if (process.argv.includes('fps')) console.log('ms/frame', await p.evaluate(() => window.perf()))
} finally {
  await b.close()
}
