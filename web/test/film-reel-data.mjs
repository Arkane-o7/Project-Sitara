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
 assert.equal(p.source.record,save)
 console.log('Reordered and repeated intervals, NTSC timing, varispeed, exclusivity, exposure, events, branch trim and undo passed.')
}finally{await vite.close()}
