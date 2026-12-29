// Exercise edits and storage at different stopping points, with real recordings.
import assert from 'node:assert/strict'
import {spawnSync} from 'node:child_process'
import {createServer} from 'vite'
const vite=await createServer({configFile:false,cacheDir:'node_modules/.vite-film-tests',
  optimizeDeps:{noDiscovery:true},server:{middlewareMode:true,watch:null,hmr:false},appType:'custom'})
try{
 const {createProject,decodeProject,sourceOf,saveProject,saveNewFilms,library}=await vite.ssrLoadModule('/src/film/project.ts')
 const {variantProject,variantPoint,nextBranch}=await vite.ssrLoadModule('/src/film/variant.ts')
 const tape=['read','cmd 0 1 1 1 1 0','cmd 0 2 1 1 2 0','cmd 0 3 1 3 3 0','advance 14500 0','save']
 const run=lines=>{
  const r=spawnSync(process.env.PILOT??'../build/native/pilot',[],{
    input:[...tape,...lines].join('\n')+'\n',encoding:'utf8',maxBuffer:8*1024*1024})
  assert.equal(r.status,0,r.stderr)
  const replies=r.stdout.trim().split('\n').map(s=>JSON.parse(s))
  assert.ok(replies.every(r=>!r.result))
  return replies
 }
 const rows=run(['branch 1350 2','cmd 1350 4 5 2 10 550','advance 19400 0','save'])
 const source=r=>sourceOf(r.state,r.save)
 const original=createProject(source(rows[5]),1350)
 const events=rows.slice(0,5).flatMap(r=>r.events)
 const options=variantPoint(original,events)
 assert.equal(options.launch,1200)
 assert.equal(options.escape,1060)
 assert.ok(options.canBurn)
 const hold=run(['branch 1060 3','cmd 1060 4 1 3 4 0','advance 1460 0','cmd 1460 5 1 3 5 0','advance 19800 0','save'])
 const escape=run(['branch 1060 4','cmd 1060 4 1 1 48 2','advance 8000 0','save'])
 const cam=original.cameras[0],key=(tick,focal)=>({...cam.pose,tick,focal,curve:'linear'})
 cam.keys=[key(1100,11),key(13000,130)]
 original.speeds.push({tick:13100,rate:.5})
 original.output={start:1110,end:13900}
 const snapshot=JSON.stringify(original)
 const child=variantProject(original,source(rows.at(-1)),{kind:'short',tick:1350,seconds:550})
 assert.equal(child.tick,1350)
 assert.equal(child.source.end,12200)
 assert.equal(child.output.end,12200)
 assert.ok(child.cameras[0].keys.every(k=>k.tick<=12200))
 assert.ok(Math.abs(child.cameras[0].keys.at(-1).focal-122)<1e-7)
 assert.equal(child.speeds.length,1)
 assert.equal(child.origin.id,original.id)
 assert.notEqual(child.id,original.id)
 const delayed=variantProject(original,source(hold.at(-1)),{kind:'hold',tick:1060,seconds:20})
 assert.deepEqual(delayed.cameras[0].keys.map(k=>k.tick),[1500,13400])
 assert.equal(delayed.output.start,1510)
 assert.equal(delayed.tick,1060)
 const rocket=variantProject(original,source(escape.at(-1)),{kind:'escape',tick:1060})
 assert.equal(rocket.cuts.at(-1).tick,1060)
 assert.equal(rocket.cameras.at(-1).pose.mount,'chase')
 assert.equal(rocket.source.end,4801)
 for(const p of [child,delayed,rocket]){
  const portable=JSON.stringify(p)
  assert.deepEqual(decodeProject(portable),JSON.parse(portable))
  p.cameras[0].pose.pos[0]=32
  assert.throws(()=>decodeProject(JSON.stringify({...p,origin:{...p.origin,tick:-1}})))
 }
 assert.equal(JSON.stringify(original),snapshot)
 class Storage{
  db=new Map()
  get length(){return this.db.size}
  key(i){return [...this.db.keys()][i]}
  setItem(k,v){if(this.limit===this.length)throw Error('Quota');this.db.set(k,v)}
  removeItem(k){this.db.delete(k)}
  getItem(k){return this.db.get(k)??null}
 }
 const store=new Storage()
 store.limit=1
 assert.throws(()=>saveNewFilms([original,child],store),/Quota/)
 assert.equal(store.length,0)
 assert.equal(original.saved,0)
 assert.equal(child.saved,0)
 store.limit=4
 saveNewFilms([original,child],store)
 assert.equal(library(store).projects.length,2)
 const before=JSON.stringify([...store.db])
 assert.throws(()=>saveNewFilms([delayed,{...child,saved:0}],store))
 assert.equal(JSON.stringify([...store.db]),before)
 saveProject(delayed,store)
 assert.equal(nextBranch(original,library(store).projects),4)
 assert.equal(nextBranch({...original,source:{...original.source,branch:4294967295}},library(store).projects),4)
 console.log('Native branches, trimmed and shifted edits, rollback, quotas, collisions and portable validation passed')
}finally{await vite.close()}
