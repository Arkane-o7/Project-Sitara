// Compare the edit with the unmodified pilot, including the home pass.
import {spawnSync} from 'node:child_process'
import assert from 'node:assert/strict'
import {createServer} from 'vite'
const commands=['prepare 7','work 5146158','adopt','save','seek 124917','seek 1192937','seek 234439','seek 124917']
const native=spawnSync(process.env.PILOT??'../build/native/pilot',[],{
 input:commands.join('\n')+'\n',encoding:'utf8',maxBuffer:32*1024*1024})
assert.equal(native.status,0,native.stderr)
const rows=native.stdout.trim().split('\n').map(v=>JSON.parse(v))
assert.ok(rows.every(r=>!r.result))
const {state,save}=rows[3],events=rows.slice(0,4).flatMap(r=>r.events)
const passState=rows.at(-1).state
assert.deepEqual(rows[4].state,passState)
assert.equal(passState.network.stations[0].name,'Sriharikota')
assert.ok(passState.network.stations[0].visible)
const vite=await createServer({configFile:false,cacheDir:'node_modules/.vite-film-tests',
 optimizeDeps:{noDiscovery:true},server:{middlewareMode:true,watch:null,hmr:false},appType:'custom'})
try{
 const mod=path=>vite.ssrLoadModule('/src/film/'+path+'.ts')
 const {decodeProject,sourceOf,onAir,keyed,validLens,defaultLens}=await mod('project')
 const {missionProject,scenes,sceneTick}=await mod('scenes')
 const {flightEdit,program}=await mod('reel')
 const india=scenes.find(s=>s[0]==='india')
 assert.ok(india,'Include contacts on both sides of Earth observation')
 const {indiaViews,homePasses}=await mod('overflight')
 const original=JSON.stringify(events)
 const passes=homePasses(events)
 assert.equal(passes.length,25)
 assert.deepEqual(passes[1],{start:239620,tick:242617,end:245614})
 const [pass,second]=indiaViews(events)
 assert.equal(sceneTick(events,india),124917)
 assert.equal(sceneTick(events,scenes.find(s=>s[0]==='longpass')),1192937)
 assert.equal(second.tick,1192937)
 assert.ok(rows[5].state.network.stations[0].visible)
 for(const subset of [
   events.filter(e=>+e.tick<245614),
   events.filter(e=>e.kind!=='earth-observed'),
   events.filter(e=>e.kind!=='signal-acquired'||e.value!==1)
 ])assert.deepEqual(indiaViews(subset),[])
 const project=missionProject(sourceOf(state,save),events,india)
 assert.equal(project.tick,pass.tick)
 const camera=onAir(project)
 const axis=keyed(camera,pass.tick)
 assert.equal(axis.mount,'earth')
 assert.equal(axis.target,'surface')
 assert.equal(onAir(project,234439).pose.mount,'right')
 assert.notEqual(onAir(project,pass.end).pose.mount,'earth')
 assert.equal(decodeProject(JSON.stringify(project)).source.record,save)
 assert.equal(JSON.stringify(events),original)
 const old=flightEdit(project,events,state)
 const take=flightEdit(project,events,state,true)
 assert.equal(take.clips.length,7)
 assert.deepEqual(take.clips.filter((_,i)=>i!==3&&i!==6).map(({name,start,end})=>[name,start,end]),
   old.clips.map(({name,start,end})=>[name,start,end]))
 for(const [i,view] of [[3,pass],[6,second]]){
   const clip=take.clips[i]
   const range=passes.find(p=>p.tick===view.tick)
   assert.ok(clip.start>range.start&&clip.end<range.end&&clip.start<view.tick&&clip.end>view.tick)
 }
 assert.ok(take.clips.every((clip,i)=>!i||clip.start>=take.clips[i-1].end))
 const p=decodeProject(JSON.stringify({...project,cameras:[...project.cameras,...take.tracks],reel:take.clips}))
 assert.equal(program(p,p.reel).ticks,740)
 for(const clean of [true,false])
   assert.equal(decodeProject(JSON.stringify({...p,screenClean:clean})).screenClean,clean)
 assert.throws(()=>decodeProject(JSON.stringify({...p,screenClean:'on'})),/Invalid film data/)
 for(const out of [{level:1},{latitude:91},{longitude:180.01},{latitude:NaN},{longitude:'0'}])
  assert.ok(!validLens({...axis,...out}))
 const seam=keyed({keys:[{...axis,tick:0,curve:'linear',longitude:179,latitude:-10},
  {...axis,tick:100,curve:'linear',longitude:-179,latitude:30}]},50)
 assert.equal(Math.abs(seam.longitude),180)
 assert.equal(seam.latitude,10)
 assert.ok(validLens(defaultLens('earth')))
 console.log(pass.tick,passState.network.stations[0].range,program(p,p.reel).ticks,'ticks, seven views, no invented events')
}finally{await vite.close()}
