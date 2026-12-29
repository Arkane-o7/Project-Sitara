// Compare program time with independently selected ranges on a native take.
import {spawnSync} from 'node:child_process'
import {createServer} from 'vite'
import assert from 'node:assert/strict'
import {yardCommands} from './yard-route.mjs'
const native=spawnSync(process.env.PILOT??'../build/native/pilot',[],{
  input:yardCommands.join('\n')+'\n',encoding:'utf8',maxBuffer:16*1024*1024})
assert.equal(native.status,0,native.stderr)
const rows=native.stdout.trim().split('\n').map(v=>JSON.parse(v))
assert.ok(rows.every(r=>!r.result))
const {state,save}=rows.at(-1),events=rows.flatMap(r=>r.events)
const vite=await createServer({configFile:false,cacheDir:'node_modules/.vite-film-tests',
  optimizeDeps:{noDiscovery:true},server:{middlewareMode:true,watch:null,hmr:false},appType:'custom'})
try{
 const {createProject,decodeProject,sourceOf}=await vite.ssrLoadModule('/src/film/project.ts')
 const {cadence,forecast}=await vite.ssrLoadModule('/src/film/output/cadence.ts')
 const {shutterPlan}=await vite.ssrLoadModule('/src/film/output/shutter.ts')
 const {Edit}=await vite.ssrLoadModule('/src/film/edit.ts')
 const {variantProject}=await vite.ssrLoadModule('/src/film/variant.ts')
 const p=createProject(sourceOf(state,save),626792)
 p.frame={...p.frame,width:960,height:540,fps:[24000,1001],shutter:360}
 const edit=new Edit(p)
 const reel=[
   {name:'Ignition',start:626782,end:626803},
   {name:'Junction',start:114925,end:114950},
   {name:'Gantry',start:625252,end:625282},
   {name:'Return to ignition',start:626788,end:626796}
 ]
 edit.remember()
 p.reel=structuredClone(reel)
 p.speeds.push({tick:626792,rate:.5})
 p.output={start:114925,end:626803,reel:true}
 const job={format:'movie',quality:'Low',backend:'WebGL 2',project:p,...p.output}
 const c=cadence(job)
 // 10 normal + 11 half-speed, 25 normal, 30 normal, 4 normal + 4 half.
 const durations=[1.6,1.25,1.5,.6]
 const starts=[0,1.6,2.85,4.35]
 const sum=4.95
 const EPS=1e-7,close=(a,b)=>assert.ok(Math.abs(a-b)<EPS,a+' versus '+b)
 close(c.duration,sum)
 assert.equal(c.count,119)
 assert.equal(c.samples,Math.round(c.count*48000*1001/24000))
 assert.equal(c.ticks,84)
 assert.equal(forecast(job).count,119)
 assert.deepEqual(c.spans.map(s=>s.name),reel.map(s=>s.name))
 const expose=shutterPlan(job,c,events)
 for(const [i,s] of c.spans.entries()){
   close(s.offset,starts[i]);close(s.stop,starts[i]+durations[i])
   assert.equal(c.span(starts[i]).index,i)
   close(c.tick(starts[i]),s.start)
   close(c.time(s.start,s),starts[i]);close(c.time(s.end,s),s.stop)
 }
 const ledger=c.ledger(events)
 assert.equal(ledger.filter(e=>e.kind==='turnback-stop').length,0,'out tick is exclusive')
 assert.ok(!ledger.some(e=>e.kind==='crew-van'))
 const fires=ledger.filter(e=>e.kind==='ignition')
 assert.deepEqual(fires.map(e=>e.clip),[0,3])
 assert.deepEqual(fires.map(e=>e.sample),[24000,218400])
 assert.equal(fires[0].index,fires[1].index)
 for(let i=0;i<c.count;i++){
   const t=i*1001/24000,s=c.span(t),tick=c.tick(t)
   assert.ok(s.start<=tick&&tick<s.end)
   close(c.time(tick,s),t)
   const exp=expose(i)
   assert.ok(exp.seconds>0&&exp.ticks.every(x=>x>=tick&&x<s.end))
   if(tick<626792&&s.end>626792)assert.ok(exp.ticks.every(x=>x<626792))
 }
 assert.deepEqual(decodeProject(JSON.stringify(p)),p)
 const invalid=[[],[{}],[{...reel[0],name:''}],[{...reel[0],end:634743}],
   [{...reel[0],start:-1}],[{...reel[0],end:626782}],[{...reel[0],start:123.4}]]
 for(const bad of invalid)assert.throws(()=>decodeProject(JSON.stringify({...p,reel:bad})))
 assert.ok(edit.undo());assert.equal(edit.project.reel,undefined)
 assert.ok(edit.undo(true));assert.deepEqual(edit.project.reel,reel)
 const child=variantProject(p,{...p.source,end:626801,branch:2},
   {kind:'short',tick:626800,seconds:10})
 assert.equal(child.reel[0].end,626801)
 assert.equal(p.reel[0].end,626803)
 const assembled=await vite.ssrLoadModule('/src/film/reel.ts')
 const example=assembled.highlights(events,p.source.end)
 assert.ok(example.some(r=>r.start<=114950&&r.end>114950))
 assert.ok(example.some(r=>r.start<=626792&&r.end>626792))
 assert.ok(!example.some(r=>r.name==='Splashdown'))
 assert.deepEqual(assembled.highlights([],p.source.end),[])
 // Reuse one interval at a new angle, ignoring a cut on the source edit.
 const {onAir,defaultLens}=await vite.ssrLoadModule('/src/film/project.ts')
 const pinned=structuredClone(p)
 pinned.speeds=[{tick:0,rate:1}]
 pinned.frame.fps=[20,1]
 pinned.frame.shutter=360
 pinned.cameras.push({id:2,name:'Range',pose:defaultLens('range'),keys:[]},
   {id:3,name:'Seat',pose:defaultLens('seat'),keys:[]})
 pinned.cuts.push({tick:626782,camera:2})
 pinned.reel=[{name:'Normal',start:626780,end:626784},{name:'Cabin',start:626780,end:626784,camera:3}]
 const active=cadence({...job,project:pinned})
 assert.equal(active.spans[1].camera,3)
 assert.equal(onAir(pinned,626783).id,2)
 assert.equal(onAir(pinned,626783,active.spans[1].camera).id,3)
 assert.throws(()=>decodeProject(JSON.stringify({...pinned,reel:[{...pinned.reel[1],camera:4}]})))
 assert.deepEqual(decodeProject(JSON.stringify(pinned)),pinned)
 const preview=new Edit(pinned)
 preview.watch(3,true)
 assert.throws(()=>preview.remove(),/reel/i)
 preview.watch(2,true)
 preview.seek(626781)
 assert.equal(preview.track.id,2,'a locked camera ignores an earlier cut')
 pinned.frame.fps=[24,1]
 const exposed=shutterPlan({...job,project:pinned},cadence({...job,project:pinned}),[])
 assert.ok(exposed(2).ticks.at(-1)<626782)
 assert.ok(exposed(7).ticks.at(-1)>626782,'unused source cut must not shorten the clipped exposure')
 const synthetic=[{kind:'crew-seated',tick:'0'},{kind:'stern-handoff',tick:'1000'},{kind:'crew-recovered',tick:'1010'}]
 const early=assembled.highlightEdit(pinned,synthetic)
 assert.equal(early.clips[0].camera,3)
 assert.equal(early.added,undefined)
 assert.ok(early.clips.some(c=>c.name==='Stern handoff'))
 const suggested=assembled.highlightEdit(p,synthetic)
 assert.equal(suggested.added.pose.mount,'cabin')
 assert.equal(suggested.added.name,'Crew wide')
 assert.equal(suggested.clips[0].camera,suggested.added.id)
 assert.equal(p.cameras.length,1,'preparing a suggestion cannot change cameras')
 assert.equal(p.source.record,save)
 // A film suggestion is pure. Only existing mission markers may supply
 // editorial coverage. Never synthesize flight after a short recording.
 assert.equal(typeof assembled.flightEdit,'function')
 const short=assembled.flightEdit(p,events,state)
 assert.deepEqual(short.tracks.map(c=>c.pose.mount),['range','cabin','onboard'])
 assert.equal(short.clips[0].start,626760)
 assert.equal(short.clips[0].end,626940)
 assert.equal(short.clips[1].start,short.clips[0].end)
 for(const clip of short.clips){
   const t=short.tracks.find(c=>c.id===clip.camera)
   assert.ok(t)
   assert.ok(!p.cameras.some(c=>c.id===clip.camera))
   assert.deepEqual(t.keys.map(k=>k.tick),[clip.start,clip.end-1])
   assert.ok(t.keys.every(k=>k.curve==='ease'))
 }
 const more=[...events,{kind:'earth-observed',tick:'633000'}]
 const full=assembled.flightEdit(p,more,state)
 assert.deepEqual(full.tracks.map(c=>c.pose.mount),['range','cabin','onboard','starboardProfile','right'])
 assert.equal(full.clips[3].end,632988)
 assert.equal(full.clips[4].start,632988)
 assert.deepEqual(full.clips.slice(0,3),short.clips)
 assert.equal(assembled.flightEdit(p,[],state),undefined)
 assert.equal(assembled.flightEdit({...p,source:{...p.source,end:626911}},events,state),undefined)
 const included=structuredClone(p)
 included.cameras.push(...full.tracks)
 included.reel.push(...full.clips)
 assert.deepEqual(decodeProject(JSON.stringify(included)).reel,included.reel)
 assert.equal(p.cameras.length,1)
 assert.equal(p.source.record,save)
 assert.equal(p.reel.length,4)
 const {screeningPlan}=await vite.ssrLoadModule('/src/film/prepare.ts')
 const run=assembled.program(included,full.clips)
 const before=JSON.stringify(included)
 const plan=screeningPlan(included,run,more)
 assert.deepEqual(plan.slice(0,5).map(s=>[s.tick,s.lens.mount]),
   full.clips.map((c,i)=>[c.start,full.tracks[i].pose.mount]))
 assert.ok(plan.length<=12)
 for(const kind of ['ignition','booster-release']){
   const next=Number(events.find(e=>e.kind===kind).tick)+1
   assert.ok(plan.some(s=>s.tick===next))
 }
 assert.deepEqual(screeningPlan(included,run,more),plan)
 assert.equal(JSON.stringify(included),before)
 const repeated=assembled.program(included,[full.clips[0],full.clips[0]])
 assert.deepEqual(screeningPlan(included,repeated,more).map(x=>x.tick),[626760,626793,626939])
 const cutaway={...included,cuts:[{tick:0,camera:full.tracks[0].id},{tick:626800,camera:full.tracks[1].id}]}
 const unpinned=assembled.program(cutaway,[{...full.clips[0],camera:undefined}])
 assert.deepEqual(screeningPlan(cutaway,unpinned,more).slice(0,2).map(x=>x.lens.mount),['range','cabin'])
 console.log('Reordered and repeated intervals, NTSC timing, varispeed, exclusivity, exposure, events, branch trim and undo passed.')
}finally{await vite.close()}
