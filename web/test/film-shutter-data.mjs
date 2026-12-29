// Check the exposure against presentation time, including boundaries which
// fall between adjacent output frames. No wall clock or rendering backend.
import assert from 'node:assert/strict'
import {spawnSync} from 'node:child_process'
import {createServer} from 'vite'
const vite=await createServer({configFile:false,cacheDir:'node_modules/.vite-shutter-test',
  optimizeDeps:{noDiscovery:true},server:{middlewareMode:true,watch:null,hmr:false},appType:'custom'})
try{
 const load=file=>vite.ssrLoadModule('/src/film/'+file+'.ts')
 const {createProject,sourceOf,decodeProject,defaultLens,onAir}=await load('project')
 const {cadences,cadence}=await load('output/cadence')
 const tape=['read','cmd 0 1 1 1 1 0','cmd 0 2 1 1 2 0','cmd 0 3 1 3 3 0','advance 14500 0','save']
 const r=spawnSync(process.env.PILOT??'../build/native/pilot',[],{input:tape.join('\n')+'\n',encoding:'utf8'})
 assert.equal(r.status,0,r.stderr)
 const rows=r.stdout.trim().split('\n').map(x=>JSON.parse(x))
 const {state,save}=rows.at(-1),events=rows.flatMap(r=>r.events)
 const project=createProject(sourceOf(state,save),1200),frame=project.frame
 const job={project,start:1198,end:1206,format:'frames'}
 const legacy=JSON.stringify(project)
 assert.equal(JSON.stringify(decodeProject(legacy)),legacy)
 for(const v of [null,-1,13,720,'180',{}]){
   frame.shutter=v
   assert.throws(()=>decodeProject(JSON.stringify(project)),/Invalid film data/)
   assert.throws(()=>cadence(job),/shutter/)
 }
 const {shutterPlan}=await load('output/shutter')
 const plan=(markers=events)=>shutterPlan(job,cadence(job),markers)
 frame.shutter=0
 assert.equal(plan()(0),undefined)
 const close=(a,b)=>assert(Math.abs(a-b)<1e-7,a+' differs from '+b)
 frame.fps=[25,1]
 frame.shutter=180
 const first=plan()(0)
 close(first.seconds,.02)
 close(first.ticks[0],1198+.2/first.ticks.length)
 close(first.ticks.at(-1),1198.4-.2/first.ticks.length)
 assert.deepEqual(plan()(0),first)
 frame.shutter=360
 // Ignition is 20 ms after frame two. Its two concurrent events must not
 // shorten the first post-ignition exposure.
 const ignition=plan()
 close(ignition(2).seconds,.02)
 assert(ignition(2).ticks.every(t=>t<1200))
 close(ignition(3).seconds,.04)
 assert(ignition(3).ticks.every(t=>t>1200))
 frame.fps=[20,1]
 close(plan()(2).seconds,.05)
 project.speeds[0].rate=8
 project.cameras.push({id:2,name:'Rider',pose:defaultLens('onboard'),keys:[]})
 project.cuts.push({tick:1203,camera:2})
 for(const [name,bound] of [['cut',1203],['rate',1202],['mount',1201],['target',1200],['hold',1199]]){
   if(name==='rate')project.speeds.push({tick:1202,rate:.5})
   if(['mount','target','hold'].includes(name)){
     const a={...defaultLens('range'),tick:1198,curve:name==='hold'?'hold':'linear'}
     project.cameras[0].keys=[a,{...a,tick:bound,mount:name==='mount'?'chase':'range',target:name==='target'?'pad':'stack'}]
   }
   const shot=plan([])(0)
   close(shot.seconds,(bound-1198)/160)
   assert(shot.ticks.every(t=>t<bound&&t>1198),name)
 }
 project.cameras[0].keys=[]
 // Unrelated cameras' keys must never shorten the active shot.
 project.cameras[1].keys=[1198,1199].map(tick=>({...defaultLens('onboard'),tick,curve:'hold'}))
 close(plan([])(0).seconds,4/160)
 project.speeds=[{tick:0,rate:.5}]
 for(const fps of cadences)for(const angle of [90,180,270,360]){
   frame.fps=fps.split('/').map(Number)
   frame.shutter=angle
   const snapshot=JSON.stringify(project),clock=cadence(job),expose=plan()
   assert.equal(decodeProject(snapshot).frame.shutter,angle)
   for(let i=0;i<clock.count;i++){
     const t=i*clock.d/clock.n,begin=clock.tick(t),shot=expose(i)
     assert.equal(shot.ticks.length,angle/90*4)
     const boundary=[1200,1203,1206].find(b=>b>begin)
     close(shot.seconds,Math.min(clock.d*angle/(360*clock.n),(boundary-begin)/10))
     for(const [j,u] of shot.ticks.entries()){
       close(u,begin+10*shot.seconds*(j+.5)/shot.ticks.length)
       assert.equal(onAir(project,u).id,onAir(project,begin).id)
       assert(u<boundary)
     }
   }
   assert.equal(JSON.stringify(project),snapshot)
 }
 console.log('8 cadences × 4 shutter angles, retiming, ignition, out, cuts, held and discontinuous optics passed')
}finally{await vite.close()}
