import { orbit } from './orbit.mjs'
import { build } from 'esbuild'
import { run, assert, fs, path, sharp } from './lib.mjs'
const src = `import * as T from 'three'
import {World} from './src/world'
import {Traveller,journeys} from './src/player'
import {Soundscape} from './src/sounds'
import {newSave,prefs,stops,tasks,safePoints,side,secrets} from './src/lore'
const s=newSave();const cfg={...prefs,quality:0,sound:false}
const w=new World(document.createElement('canvas'),s,cfg),p=new Traveller(w,new Soundscape(cfg),()=>{},()=>{})
const r=w.renderer,c=w.camera
const hero=new Set,character=w.hero.base;character.traverse(o=>hero.add(o))
const red=new T.MeshBasicMaterial({color:0xff0000,fog:false})
const black=new T.MeshBasicMaterial({color:0x000000,fog:false})
const wd=272,ht=153,layer=new T.WebGLRenderTarget(wd,ht)
const buf=new Uint8Array(wd*ht*4)
function visibility(){
 w.protectView()
 let state=[],r0=w.scene.background
 w.scene.background=new T.Color(0)
 for(const o of [w.weather.shell,w.weather.snow,w.shadow,...w.crewShadow]){state.push([o,'visible',o.visible]);o.visible=false}
 w.scene.traverse(o=>{
 if(o.isSprite){state.push([o,'visible',o.visible]);o.visible=false}
 else if(o.isMesh&&hero.has(o)){
 state.push([o,'material',o.material]);o.material=hero.has(o)?red:black
 if(o.instanceColor){state.push([o,'instanceColor',o.instanceColor]);o.instanceColor=null}}
 })
 r.setRenderTarget(layer)
 function sample(){
 r.render(w.scene,c);r.readRenderTargetPixels(layer,0,0,wd,ht,buf)
 let n=0,bottom=0
 for(let i=0;i<wd*ht;i++)if(buf[i*4]>250&&buf[i*4+1]<1&&buf[i*4+2]<1){n++;if(i<wd)bottom++}
 return [n,bottom]
 }
 let [shown]=sample()
 const hidden=w.scene.children.filter(o=>o!==character&&o.visible)
 hidden.forEach(o=>o.visible=false);let [total,clipped]=sample()
 hidden.forEach(o=>o.visible=true)
 r.setRenderTarget(null)
 for(const [o,k,v] of state.reverse())o[k]=v
 w.scene.background=r0
 return [Math.round(shown/Math.max(1,total)*100),total,clipped,Number(c.userData.dist.toFixed(2))]
}
const segments={fold:1,glide:9,wire:10,wind:15,lift:19}
const configure=i=>{Object.assign(s,{i,route:i>=7?[0,-1,-1,0]:[],draftPath:i>=18?[0,1,1,0]:[]});w.invalidate()}
window.ride=(name,n,photo)=>{
 configure(segments[name]);p.begin(name)
 const duration=journeys[name].length
 for(let j=0;j<n;j++)p.fly(duration/24)
 const t=2+n/24*duration
 p.draw(t,1);w.ground.animate(t,p.p.x,p.p.z);w.stage.step(t,s.i,p.p);if(w.plane.visible)w.stage.sailplane.visible=false
 const [ratio,size,feet,dist]=visibility()
 let data=null
 if(photo){w.draw(t,.02,w.night,false,true);data=r.domElement.toDataURL('image/jpeg',.85)}
 p.ride=null;w.plane.visible=false
 return {id:name+'-'+('0'+n).slice(-2),ratio,size,feet,dist,data}
}
const cases=[]
for(let i=0;i<tasks.length;i++){cases.push({id:'point'+i,i,xyz:tasks[i].at});cases.push({id:'safe'+i,i,xyz:safePoints[i]})}
for(let [i,k] of stops.entries())cases.push({id:'stop'+i,i:21,xyz:k.at})
for(let [i,k] of side.entries())cases.push({id:'side'+i,i:21,xyz:k.at})
for(let [i,k] of secrets.entries())cases.push({id:'leaf'+i,i:21,xyz:[k[0],0,k[1]]})
// Approach a pickup, pass it by one step, then turn back. Measure real
// hero pixels, and ensure the uncollected marker comes back at full size.
window.pickups=()=>{
 const results=[]
 for(const [id,chapter,marker,xyz,yaw] of [
  ['stamp',7,w.stage.rewards[1],[65.96,6,38.35],1.25],
  ['leaf',7,w.stage.coin[0],[-116.6,0,65],Math.PI/2],
  ['letter',14,w.stage.mailbox,[-5.85,.45,-38],-Math.PI/2],
  ['dew',2,w.stage.water,[-22,0,46.88],Math.PI]
 ]){
  configure(chapter)
  for(const direction of [0,Math.PI,0]){
   p.teleport(xyz,yaw+direction,false);p.pitch=.21
   p.draw(1.06,1)
   w.draw(1.06,1/30,w.night,false,true)
   const [ratio,size,feet]=visibility()
   results.push({id,front:!!direction,ratio,size,feet,visible:marker.visible,scale:marker.scale.x})
  }
 }
 return results
}
// Sweep past both leaning west pillars, including the low reverse view.
// The physical collider stays put. The rendered crystal must give way to
// the courier, then return as soon as the line of sight clears.
window.crystalViews=()=>{
 configure(2)
 s.stars=79
 const results=[]
 for(const [x,z,start] of [[49.75,-78.61,1.499],[49.866,-78.755,2.655]]){
  p.teleport([x,0,z],start,false)
  p.pitch=-.122;p.len=6.36
  for(let j=0;j<36;j++){
   p.yaw=start+Math.PI*j/18
   p.draw(j/60,1/60)
   w.draw(4+j/60,1/60,w.night,false,true)
   const [ratio,size,feet,dist]=visibility()
   const opacity=w.ground.props.pillars.map(({parts})=>parts[0].mesh.material.opacity)
   results.push({x,z,j,ratio,size,feet,dist,opacity,tilt:c.userData.lift})
  }
 }
 return results
}
window.cameraCases=cases
window.checkOrbit=()=> (${orbit.toString()})(w,p,s,configure)
window.probe=(index,steps)=>{
 let {id,i,xyz}=cases[index]
 configure(i)
 let results=[]
 for(let j=0;j<steps;j++){
 p.teleport(xyz,Math.PI*2*j/steps,false);p.pitch=.207
 p.draw(3,1);w.ground.animate(3,p.p.x,p.p.z);w.stage.step(3,i,p.p)
 const [ratio,size,feet,dist]=visibility()
 results.push({id:id+'-'+j,ratio,size,feet,dist,p:p.here})
 }
 return results
}
`
const name = process.argv[2] || 'camera'
await run(name, async ({ page, root, note }) => {
  const js = (
    await build({ stdin: { contents: src, resolveDir: process.cwd() }, bundle: true, write: false })
  ).outputFiles[0].text
  await page.setViewportSize({ width: 896, height: 504 })
  await page.addScriptTag({ content: js })
  let rides = [],
    angles = []
  for (let id of ['fold', 'glide', 'wire', 'wind', 'lift'])
    for (let j = 0; j < 24; j++) {
      const { data, ...stats } = await page.evaluate(([id, j]) => window.ride(id, j, j % 4 === 0), [id, j])
      rides.push(stats)
      if (data)
        await sharp(Buffer.from(data.split(',')[1], 'base64'))
          .resize(640)
          .jpeg()
          .toFile(path.join(root, stats.id + '.jpg'))
    }
  note('rides', rides.length)
  const n = await page.evaluate(() => window.cameraCases.length)
  for (let i = 0; i < n; i++) angles.push(...(await page.evaluate((i) => window.probe(i, 8), i)))
  note('angles', angles.length)
  const pickups = await page.evaluate(() => window.pickups())
  note('跑过邮票、叶印、信封和露珠后转身，再转回来', pickups)
  await fs.writeFile(path.join(root, 'visibility.json'), JSON.stringify({ angles, rides, pickups }, null, 1))
  for (const item of pickups) {
    assert(item.visible && item.ratio >= 95 && item.feet === 0, JSON.stringify(item))
    assert(item.front ? item.scale > 0.98 : item.scale < 0.03, JSON.stringify(item))
  }
  for (const [key, items] of [
    ['rides', rides],
    ['angles', angles],
  ]) {
    for (const [measure, bad] of [
      ['bottom', (x) => x.feet > 0],
      ['occlusion', (x) => x.ratio < 90],
      ['cropped', (x) => x.size < 107],
    ]) {
      let matches = items.filter(bad)
      note(
        key + ' ' + measure + ' ' + matches.length,
        matches.slice(0, 30).map((x) => x.id + ':' + x.ratio + '%'),
      )
    }
  }
  const crystals = await page.evaluate(() => window.crystalViews())
  await fs.writeFile(path.join(root, 'crystals.json'), JSON.stringify(crystals, null, 2))
  note('蓝晶雪林贴柱转身', { views: crystals.length, minimum: Math.min(...crystals.map((v) => v.ratio)) })
  for (const v of crystals) assert(v.ratio >= 90 && v.feet === 0 && v.size >= 107, JSON.stringify(v))
  for (const [index, opacity] of crystals[0].opacity.entries()) {
    if (opacity < 0.99) assert(crystals.some((v) => v.opacity[index] === 1))
  }
  const sweeps = await page.evaluate(() => window.checkOrbit())
  await fs.writeFile(path.join(root, 'orbits.json'), JSON.stringify(sweeps, null, 2))
  note(
    'orbits',
    sweeps.length,
    'frames',
    sweeps.length * 304,
    'largest step',
    Math.max(...sweeps.map((s) => s.peak)),
  )
  assert.equal(sweeps.length, 40)
  const posed = sweeps.reduce((a, r) => a + r.vertices, 0)
  note('vertices at close range', posed)
  assert(posed > 0)
  for (const sweep of sweeps) {
    assert(
      sweep.jerks === 0 && sweep.bad === 0 && sweep.blocked === 0 && sweep.clippedParts === 0,
      'Obstructed or jumping view ' + JSON.stringify(sweep),
    )
  }
  assert.equal(angles.length, n * 8)
  assert.equal(rides.length, 120)
  for (const sample of [...angles, ...rides]) {
    assert(
      sample.ratio >= 90 && sample.feet === 0 && sample.size >= 107,
      'Camera failed at ' + JSON.stringify(sample),
    )
  }
})
