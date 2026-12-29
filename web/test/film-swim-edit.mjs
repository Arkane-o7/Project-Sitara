// A change of camera side must preserve the paths, times and source of
// a real mission, including other mounts on a mixed camera track.
import assert from 'node:assert/strict'
import {spawnSync} from 'node:child_process'
import {createServer} from 'vite'

const native=spawnSync(process.env.PILOT??'../build/native/pilot',[],{
  input:'prepare 7\nwork 5146158\nadopt\nsave\n',encoding:'utf8',maxBuffer:16*1024*1024})
assert.equal(native.status,0,native.stderr)
const rows=native.stdout.trim().split('\n').map(v=>JSON.parse(v))
assert.ok(rows.every(r=>!r.result))
const {state,save}=rows.at(-1),events=rows.flatMap(r=>r.events)
const vite=await createServer({configFile:false,cacheDir:'node_modules/.vite-film-tests',
  optimizeDeps:{noDiscovery:true},server:{middlewareMode:true,watch:null,hmr:false},appType:'custom'})
try{
 const mod=key=>vite.ssrLoadModule('/src/film/'+key+'.ts')
 const {Edit}=await mod('edit')
 const {missionProject,scenes}=await mod('scenes')
 const {sourceOf,defaultLens,decodeProject,keyed,onAir}=await mod('project')
 const scene=scenes.find(s=>s[0]==='swim')
 const source=sourceOf(state,save)
 const p=missionProject(source,events,scene),edit=new Edit(p)
 const original=structuredClone(p)
 const camera=onAir(original),[start,end]=camera.keys.map(k=>k.tick)
 assert.equal(camera.pose.mount,'swimmer')
 edit.switchSide()
 const copy=decodeProject(JSON.stringify(p))
 assert.equal(copy.source.record,save)
 assert.deepEqual(copy.cuts,original.cuts)
 assert.deepEqual(copy.cameras.filter(c=>c.id!==camera.id),original.cameras.filter(c=>c.id!==camera.id))
 for(let t=start;t<=end;t+=.25){
   const l=keyed(camera,t)
   l.pos[0]*=-1
   assert.ok(l.pos[0]<=-3.2)
   assert.deepEqual(keyed(onAir(copy),t),l)
 }
 assert.ok(edit.undo())
 assert.deepEqual(p,original)
 assert.ok(edit.undo(true))
 assert.deepEqual(p,copy)
 assert.ok(edit.undo())
 edit.aim({...structuredClone(edit.lens),pos:[5.5,.3,.75]})
 edit.switchSide()
 assert.equal(edit.lens.pos[0],-5.5)
 assert.equal(edit.draft,true)
 edit.addKey()
 assert.equal(edit.track.keys.length,3)
 assert.equal(edit.crossesSwimmer,false)
 edit.aim({...structuredClone(edit.lens),pos:[5.5,.3,.75]})
 edit.addKey()
 assert.equal(edit.crossesSwimmer,true)
 // A hold changes framing at a cut and does not move through the subject.
 edit.track.keys[0].curve='hold'
 edit.track.keys[1].curve='hold'
 assert.equal(edit.crossesSwimmer,false)
 const other={...defaultLens('free'),tick:end+10,curve:'linear'}
 edit.track.keys.push(structuredClone(other))
 edit.switchSide()
 assert.deepEqual(edit.track.keys.at(-1),other)
 edit.seek(1200)
 assert.throws(()=>edit.switchSide(),/swimmer/i)
 const short=missionProject(source,events.filter(e=>e.kind!=='recovery-buoy'))
 assert.ok(!short.cameras.some(c=>c.pose.mount==='swimmer'))
 console.log('Verified',4*(end-start)+1,'subframe positions, mixed mounts, draft, history, hold and incomplete events')
}finally{await vite.close()}
