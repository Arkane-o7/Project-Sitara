// This input is independent of the browser exercise and all camera keys.
import assert from 'node:assert/strict'
import {spawnSync} from 'node:child_process'
import {createServer} from 'vite'
import {yardCommands,yardMilestones} from './yard-route.mjs'
const times=[...yardMilestones.map(([,t])=>t),1,1200,1201,4701,19301,19999,20000,32000,32001,
  114949,184372,184373,307551,307552,307612,307613,510500,620241,620242,620243,622442,625592,626792,629512]
const lines=[...yardCommands,...times.map(t=>'seek '+t)]
const r=spawnSync(process.env.PILOT??'../build/native/pilot',[],{
  input:lines.join('\n')+'\n',encoding:'utf8',maxBuffer:32*1024*1024})
assert.equal(r.status,0,r.stderr)
const rows=r.stdout.trim().split('\n').map(s=>JSON.parse(s))
assert.equal(rows.length,lines.length)
assert.ok(rows.every(r=>!r.result),rows.find(r=>r.result)?.message)
const source=rows[yardCommands.length-1],events=rows.slice(0,yardCommands.length).flatMap(row=>row.events)
const get=t=>rows[yardCommands.length+times.indexOf(t)].state
const at=yardMilestones.map(([id,t])=>{
  const f=get(t)
  assert.ok(f.yard?.live,id+' missing at '+t)
  assert.equal(f.yard.views.length,3)
  console.log(id,t,f.yard.step,f.yard.views.map(v=>v.label+' '+v.vertical).join(', '))
  return f
})
// Select the same module settings as the High browser preview.
globalThis.location=new URL('http://127.0.0.1/?quality=high')
const vite=await createServer({configFile:false,cacheDir:'node_modules/.vite-film-tests',
  optimizeDeps:{noDiscovery:true},server:{middlewareMode:true,watch:null,hmr:false},appType:'custom'})
try{
 const {missionProject,scenes,eventTick}=await vite.ssrLoadModule('/src/film/scenes.ts')
 const {keyed,onAir,decodeProject,sourceOf}=await vite.ssrLoadModule('/src/film/project.ts')
 const {visual}=await vite.ssrLoadModule('/src/film/output/sample.ts')
 const {available,preset,compose}=await vite.ssrLoadModule('/src/film/lens.ts')
 const {Frame}=await vite.ssrLoadModule('/src/coordinates.ts')
 const {placeWorkLens}=await vite.ssrLoadModule('/src/ground-optics.ts')
 const {PerspectiveCamera,Vector3}=await import('three/webgpu')
 const slots=['yardWide','yardDetail','yardAlternate']
 for(const [id,t] of yardMilestones){
   const s=scenes.find(s=>s[0]===id)
   assert.ok(s,'Scene missing for '+id)
   assert.equal(eventTick(events,s[2]),t)
 }
 const p=missionProject(sourceOf(source.state,source.save),events,scenes.find(s=>s[0]==='rollout'),at)
 assert.equal(p.tick,19860)
 assert.equal(p.source.end,634742)
 assert.deepEqual(decodeProject(JSON.stringify(p)),p)
 assert.ok(p.cameras.length<=29,'Keep three camera slots for the launch edit')
 const mount=t=>keyed(onAir(p,t),t).mount
 for(const [t,type] of [[620242,'fitting'],[620243,'fitting'],[622442,'van'],[625592,'seat'],[626792,'free'],[629512,'chase']]){
   assert.equal(mount(t),type,'crew handoff at '+t)
   assert.ok(available(type,get(t)))
   for(const m of slots)assert.equal(available(m,get(t)),false)
 }
 for(const state of at){
   const t=+state.tick,frame=new Frame(state)
   assert.ok(slots.includes(mount(t)))
   assert.equal(available('van',state),false)
   for(const [i,v] of state.yard.views.entries()){
     const m=slots[i]
     assert.equal(available(m,state),true)
     const edit=keyed(p.cameras.find(c=>c.pose.mount===m),t)
     const lens=preset(m,state)
     assert.ok(edit.focal<=lens.focal&&edit.focal>=lens.focal*.78,'Retain the survey framing range')
     assert.equal(lens.target,'native')
     if(!i){
       // The free camera starts at the same survey station. Its position
       // is stored in pad metres and must not follow the next train pose.
       const free=preset('free',state),cam=new PerspectiveCamera(40,16/9)
       compose(frame,cam,free,36)
       assert.ok(cam.position.distanceTo(frame.shipPoint(v.eye))<1e-6)
       assert.ok(cam.getWorldDirection(new Vector3()).dot(frame.shipPoint(v.aim).sub(cam.position).normalize())>.999999)
     }
     const c=new PerspectiveCamera(40,16/9)
     placeWorkLens(c,frame,v,0,0,1)
     const focus=compose(frame,c,lens,36)
     assert.ok(Math.abs(c.fov-v.vertical)<1e-6,m+' view at '+t)
     assert.ok(Math.abs(focus-frame.shipPoint(v.aim).distanceTo(c.position))<1e-5)
     assert.ok(c.position.distanceTo(frame.shipPoint(v.eye))<1e-6)
     assert.ok(c.getWorldDirection(new Vector3()).dot(frame.shipPoint(v.aim).sub(c.position).normalize())>.999999)
     assert.ok(!c.view?.enabled)
     if(['Junction','Approach','Trackside'].includes(v.label)){
       placeWorkLens(c,frame,v,0,0,1)
       compose(frame,c,edit,36)
       c.updateProjectionMatrix()
       c.updateMatrixWorld()
       const tip=frame.shipPoint([0,0,53]).project(c).y
       const deck=[]
       for(const x of [-9.75,9.75])for(const y of [-9.75,9.75]){
         const p=frame.shipPoint([x,y,-7-state.yard.jack]).project(c)
         assert.ok(Math.abs(p.x)<.94)
         deck.push(p.y)
       }
       const base=Math.min(...deck)
       console.log('Frame',v.label,'NDC tip',tip,'base',base)
       assert.ok(tip<.94&&base>-.94&&tip-base>.84,'Keep the entire load in frame')
     }
   }
 }
 for(const t of [1200,32000,184372,307551]){
   const a=get(t),b=get(t+1),copy=JSON.stringify(a),half=visual(a,b,.5)
   assert.notEqual(half.yard,a.yard)
   const mid=(x,y,z)=>assert.ok(Math.abs((x+y)/2-z)<1e-8)
   const m=half.yard
   mid(a.yard.distance,b.yard.distance,m.distance)
   for(const [i,v] of m.views.entries())for(const k of ['eye','aim'])
     v[k].forEach((z,j)=>mid(a.yard.views[i][k][j],b.yard.views[i][k][j],z))
   if(t===1200)assert.equal(m.hoist.length,6)
   for(const [i,v] of (m.hoist??[]).entries()){
     mid(a.yard.hoist[i].stretch,b.yard.hoist[i].stretch,v.stretch)
     v.offset.forEach((z,j)=>mid(a.yard.hoist[i].offset[j],b.yard.hoist[i].offset[j],z))
   }
   assert.equal(JSON.stringify(a),copy)
 }
 for(const t of [114949,307612,620241])assert.equal(visual(get(t),get(t+1),.7),get(t))
 console.log('51 lens comparisons, camera and crew handoffs, motion and hard boundaries passed.')
}finally{await vite.close()}
