import fs from 'node:fs/promises'
import { build } from 'esbuild'
import { chromium } from 'playwright'
let script = `
import {World} from './src/world'
import {Traveller} from './src/player'
import {prefs,newSave,safePoints,tasks,side,secrets,stops} from './src/lore'
import {Soundscape} from './src/sounds'
const s=newSave(),w=new World(document.createElement('canvas'),s,prefs)
let msgs=[]
const p=new Traveller(w,new Soundscape(prefs),m=>msgs.push(m),()=>{})
const run=(i,start,end,route=[0,-1,-1,0],draftPath=[0,-1,-1,0],other=[],r=2.67)=>{
 msgs=[];Object.assign(s,{i,route,other,draftPath})
 p.teleport(start)
 let n=performance.now();p.navigate(end)
 const t=performance.now()-n
 let count=0
 while(p.route.length&&count<8000){p.update(1/60);count++}
 return {i,pos:p.here.map(n=>+n.toFixed(1)),target:end,ok:p.near(end,r),time:+(count/60).toFixed(1),ms:Math.round(t),notes:msgs}
}
let out=tasks.map((q,i)=>run(i,safePoints[i],q.at))
let other=side.map((item,i)=>run(21,stops[2+i].at,item.at,undefined,undefined,[-1,-2,-3,-4],2.42))
let extra=stops.flatMap(q=>secrets.map(([x,z],i)=>({...run(21,q.at,[x,0,z],undefined,undefined,[],1.75),from:q.name})))
let fail=[],checked={book:0,cross:0}
for(let k=0;k<81;k++){
 let val=k,row=0,arr=[]
 for(let i=0;i<4;i++){row+=val%3-1;arr.push(row);val=Math.floor(val/3)}
 if(row===0){
 if(arr[1]!==0&&Math.min(...arr)>=-4&&Math.max(...arr)<=1){
 checked.book++;const res=run(7,safePoints[7],tasks[7].at,arr);if(!res.ok)fail.push([arr,res])}
 if(arr[2]!==0&&Math.min(...arr)>=-1&&Math.max(...arr)<=1){
 for(let i of [18,19]){checked.cross++;const res=run(i,safePoints[i],tasks[i].at,undefined,arr);if(!res.ok)fail.push([arr,res])}
 }
 }}
other.push(run(6,[51,6,49],[64,6,39],[],[],[-1,-2,-3,-4],2.42))
Object.assign(s,{i:21,stamps:7,route:[0,-1,-1,0],other:[-1,-2,-3,-4],draftPath:[0,-1,-1,0]})
// Connected, step-height walkable area after the story, per half-metre grid.
const W=537,D=397,size=W*D,visited=new Uint8Array(size),heights=new Float32Array(size)
for(let k=0;k<size;k++)heights[k]=w.ground.at(k%W*.5-134,(k/W|0)*.5-99)
const queue=[68+270*W];visited[queue[0]]=1
for(let k=0;k<queue.length;k++){
 const a=queue[k]
 for(let offset of [-W,W,1,-1]){
 const m=a+offset
 if(m<0||m>=size||visited[m]||Math.abs(a%W-m%W)>1)continue
 if(heights[m]<-.25||Math.abs(heights[m]-heights[a])>.497)continue
 visited[m]=1;queue.push(m)
 }}
window.result={out,other,extra,fail,checked,area:queue.length*.25}
// Keep the route report comparable across releases. Independently verify that
// walking off a prop uses normal gravity and reaches a supported, dry stop.
msgs=[]
const departures=[]
for(const [i,from,to] of [
 [6,[-34,0,55],[-22,0,43]],          // curled bud, fountain on the south bank
 [6,[-34.52,1.4,55],[-22,0,43]],    // high edge of the same tilted leaf
 [19,[-44,0,32.77],[-41,0,23]],     // low rail
 [10,[79,9.4,-47.6],[79,9,-40]],    // raised radio switch
 [1,[-61,0,36],[-70,0,36]],         // paper wing, with water behind it
 [1,[-105.42,0,27.68],[-64,0,36]],  // north end of west post office hedge
 [1,[-105.34,0,30.64],[-64,0,36]],  // south end, above the post road
]){
 for(const hz of [30,60,90,144]){
  Object.assign(s,{i,stamps:0,other:[]})
  p.teleport(from)
  const start=p.here,accepted=p.navigate(to)
  let airborne=false,landed=false,unsafe=false
  for(let frame=0;p.onRoute&&frame<hz*16;frame++){
   const [x,y,z]=p.here
   p.update(1/hz)
   const [a,h,b]=p.here,ground=w.ground.at(a,b,.18,false,h)
   if(!p.grounded)airborne=true
   else if(airborne)landed=true
   if(p.lost||ground<-.2||h<ground-.001||Math.abs(h-y)>.499||Math.hypot(a-x,b-z)>6.101/hz)unsafe=true
  }
  const [x,y,z]=p.here
  const supported=Math.abs(y-w.ground.at(x,z,.18,false,y))<.001
  const bank=to[0]!==-22||Math.hypot(x+22,z-45.06)<.2
  if(!accepted||unsafe||!landed||p.onRoute||!p.grounded||!supported||!bank||!p.near(to))
   departures.push({i,start,to,hz,accepted,unsafe,landed,supported,bank,at:p.here})
 }
}
// A tall sugar cube and the unbuilt river crossing still have no walking exit.
for(const [i,from,to] of [[6,[-5,2.96,53],[-22,0,43]],[1,[-64,0,32.8],[-41,0,23]]]){
 s.i=i
 p.teleport(from)
 if(p.navigate(to)||p.onRoute)departures.push({i,from,to,unsafe:true})
}
window.departureFailures=departures
`
const js = (
  await build({ stdin: { contents: script, resolveDir: process.cwd() }, bundle: true, write: false })
).outputFiles[0].text
const b = await chromium.launch({ channel: 'msedge', headless: true })
try {
  const p = await b.newPage()
  p.on('pageerror', (e) => console.log(String(e)))
  await p.addScriptTag({ content: js })
  const data = await p.evaluate(() => window.result)
  const departures = await p.evaluate(() => window.departureFailures)
  const { out, other, extra, fail, checked, area } = data
  await fs.mkdir('tmp/qa', { recursive: true })
  await fs.writeFile('tmp/qa/routes.json', JSON.stringify(data, null, 2))
  console.log(
    'area m²',
    area,
    'main',
    out.length,
    'side',
    other.length,
    'routes',
    extra.length,
    'bridges',
    checked,
  )
  for (const list of [out, other, extra])
    for (const x of list)
      if (!x.ok)
        console.log(
          x.ok ? 'ok' : 'FAIL',
          x.i,
          x.target.join(),
          x.time + 's',
          x.ms + 'ms',
          x.ok ? '' : [x.pos, x.notes, x.from],
        )
  if (fail.length) console.log('Failed crossings', JSON.stringify(fail).slice(0, 750))
  if (departures.length) console.log('Failed departures', JSON.stringify(departures).slice(0, 1000))
  if (
    !checked.book ||
    !checked.cross ||
    area < 30000 ||
    fail.length ||
    departures.length ||
    [...out, ...other, ...extra].some((x) => !x.ok)
  )
    process.exitCode = 1
} finally {
  await b.close()
}
