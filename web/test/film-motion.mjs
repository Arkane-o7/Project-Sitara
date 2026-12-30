import assert from 'node:assert/strict'
import {spawnSync} from 'node:child_process'
import {createServer} from 'vite'
import {departureCommands} from './crew-route.mjs'

function frames(inputs,starts){
  const commands=[...inputs,...starts.flatMap(t=>['seek '+t,'seek '+(t+1)])]
  const reply=spawnSync(process.env.PILOT??'../build/native/pilot',[],{
    input:commands.join('\n')+'\n',encoding:'utf8',maxBuffer:24*1024*1024
  })
  assert.equal(reply.status,0,reply.stderr)
  const rows=reply.stdout.trim().split('\n').map(s=>JSON.parse(s))
  assert.equal(rows.length,commands.length)
  assert.ok(rows.every(r=>!r.result))
  return new Map(starts.map((t,i)=>[t,rows.slice(inputs.length+2*i,inputs.length+2*i+2).map(r=>r.state)]))
}
const vite=await createServer({configFile:false,cacheDir:'node_modules/.vite-film-tests',
  optimizeDeps:{noDiscovery:true},server:{middlewareMode:true,watch:null,hmr:false},appType:'custom'})
try{
  const {visual,sampler}=await vite.ssrLoadModule('/src/film/output/sample.ts')
  function test(rows,t,get,label){
    const [a,b]=rows.get(t),raw=JSON.stringify([a,b])
    assert.equal(a.events,b.events,'event at '+t)
    const p=get(a),q=get(b),half=visual(a,b,.5),r=get(half)
    assert.notDeepEqual(p,q,label+' inactive')
    assert.notDeepEqual(r,p,label+' held')
    assert.notDeepEqual(r,q,label+' advanced too early')
    assert.equal(p.length,q.length)
    for(let i=0;i<p.length;i++)assert.ok(Math.abs((p[i]+q[i])*.5-r[i])<1e-7,label+' midpoint')
    assert.equal(JSON.stringify([a,b]),raw,'mutated source')
    assert.equal(visual(a,b,0),a)
    assert.deepEqual(visual(a,b,.5),half)
    console.log(t,label,'half-step checked')
  }
  const crew=frames(departureCommands,[1714,2323,3123,4650,5150,5212,5260,6549])
  test(crew,2323,s=>s.cirrusDeck,'cirrus displacement')
  test(crew,2323,s=>s.cloudDeck,'main cloud displacement')
  test(crew,2323,s=>s.prep.trip.rear,'van')
  test(crew,2323,s=>s.prep.rig.flatMap(r=>r.r),'passengers and wheels')
  test(crew,3123,s=>s.prep.trip.feet,'stairs')
  test(crew,4650,s=>s.access.feet,'lift')
  test(crew,5150,s=>s.access.feet,'approach')
  test(crew,5212,s=>[s.access.travel,...s.access.outer,...s.access.inner],'covers')
  const nominal=frames(['prepare 7','work 5146158','adopt'],[17568,17840,5102100,5106281,5110400,5138010,5144871])
  test(nominal,17840,s=>s.habitat.wings.flatMap(r=>r.offset),'wing sweep')
  test(nominal,5102100,s=>s.rig.canopies.flatMap(r=>r.r&&!r.landed?r.r:[]),'suspension')
  const [waterA,waterB]=nominal.get(5110400)
  assert.deepEqual(waterA.sea.water.origin,waterB.sea.water.origin)
  assert.deepEqual(visual(waterA,waterB,.5).sea.water.origin,waterA.sea.water.origin)
  test(nominal,5110400,s=>[s.sea.water.clearance,s.sea.water.level],'waterline')
  test(nominal,5138010,s=>s.recovery.view.poses.flatMap(r=>r.r),'recovery')
  test(nominal,5144871,s=>s.recovery.view.shot.centre,'handover lens')
  for(const t of [1714,5260,6549,17568,5106281]){
    const [a,b]=(crew.get(t)??nominal.get(t))
    assert.notEqual(a.events,b.events)
    assert.equal(visual(a,b,.999),a)
    const sample=sampler(async tick=>({state:tick===t?a:b}))
    assert.equal(await sample.holdAt(t+.8,t+1.6),t+1)
    assert.deepEqual((await sample(t+.9)).source,[t,t])
  }
  const [left,right]=nominal.get(17840)
  const smooth=sampler(async t=>({state:t===17840?left:right}))
  assert.equal(await smooth.holdAt(17840,17840.5),undefined)
  const encounter=structuredClone(right)
  encounter.parts[0].landed='17841'
  const impact=sampler(async t=>({state:t===17840?left:encounter}))
  assert.equal(await impact.holdAt(17840.25,17841),17841)
  console.log('Event boundaries held. Native snapshots unchanged.')
}finally{await vite.close()}
