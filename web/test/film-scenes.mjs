// Compare every featured frame and its complete history with the native pilot.
import assert from 'node:assert/strict'
import {spawnSync} from 'node:child_process'
import {createHash} from 'node:crypto'
import {mkdir,writeFile} from 'node:fs/promises'
import {openBrowser} from './browser.mjs'

const out=process.env.ART??'../artifacts/film-scenes'
const base=process.env.BASE??'http://127.0.0.1:4185'
const native=(commands)=>{
  const r=spawnSync(process.env.PILOT??'../build/native/pilot',[],{
    input:commands.join('\n')+'\n',encoding:'utf8',maxBuffer:16*1024*1024
  })
  assert.equal(r.status,0,r.stderr)
  const rows=r.stdout.trim().split('\n').map(v=>JSON.parse(v))
  assert.equal(rows.length,commands.length)
  assert.ok(rows.every(row=>!row.result),rows.find(row=>row.result)?.message)
  return rows
}
const scenes={
  orbit:176595,india:124917,window:234439,longpass:1192937,separation:17569,deorbit:5084415,entry:5088110,plasma:5090047,
  chutes:5101978,splash:5106282,boat:5110348,swim:5110433,stern:5136220,recovery:5146158,
  launch:1200,stage:3920
}
const hash=x=>createHash('sha256').update(JSON.stringify(x)).digest('hex')
const expected=()=>native(['prepare 7','work 5146158','adopt','save',
  ...Object.values(scenes).map(t=>'seek '+t)])
await mkdir(out,{recursive:true})
const browser=await openBrowser()
let reference
try{
 for(const tier of ['gl','gpu']){
  if(process.env.ONLY&&process.env.ONLY!==tier)continue
  const page=await browser.newPage({viewport:{width:1366,height:768},acceptDownloads:true,reducedMotion:'reduce'})
  const errors=[],proof=[]
  page.on('pageerror',e=>{errors.push(e.message);console.error(e.message)})
  page.on('console',e=>{if(e.type()==='error'||/shader error|validation error/i.test(e.text()))errors.push(e.text())})
  const url=base+'/flight.html?film=launch&mute&probe&'+(tier==='gl'?'backend=gl&quality=low':'quality=high')
  const click=id=>page.locator(id).click({timeout:4000})
  const read=()=>page.evaluate(()=>JSON.parse(window.render_game_to_text()))
  const shot=async name=>page.screenshot({path:out+'/'+tier+'-'+name+'.jpg',quality:89})
  const ready=t=>page.waitForFunction(t=>window.render_game_to_text&&JSON.parse(window.render_game_to_text()).presented===String(t),t,{timeout:65000})
  const openScenes=async()=>{await click('#filmScenes');await page.locator('#filmScenePanel[open]').waitFor()}
  const scene=id=>click('[data-scene="'+id+'"]')
  const jump=async id=>{await openScenes();await scene(id);await ready(scenes[id])}
  const assertSource=async id=>{
    const f=await read(),target=reference[4+Object.keys(scenes).indexOf(id)]
    assert.deepEqual(f.state,target.state)
    assert.deepEqual(f.events,target.events)
    assert.equal(f.film.source.record,reference[3].save)
    assert.equal(f.film.source.end,5146158)
    if(id==='india'||id==='longpass'){
      assert.equal(f.film.mount,'earth')
      assert.equal(f.film.target,'surface')
      assert.ok(f.state.network.stations[0].visible)
    }
    if(id==='swim'){
      assert.equal(f.film.mount,'swimmer')
      assert.ok(f.state.recovery.view.poses.some(v=>v.id==='REC.Swimmer'))
    }
    if(id==='window'){
      // Reconstruct local forward in ECI with the site quaternion. The
      // pilot observes along +X of the capsule, through the starboard glass.
      const [x,y,z]=f.optics.forward,[w,a,b,c]=f.state.site
      const u=[x,-z,y],v=[a,b,c]
      const cross=([p,q,r],[l,m,n])=>[q*n-r*m,r*l-p*n,p*m-q*l]
      const d=cross(v,u),e=cross(v,d)
      const ray=u.map((n,i)=>n+2*(w*d[i]+e[i]))
      const [qw,qx,qy,qz]=f.state.q
      const want=[1-2*(qy*qy+qz*qz),2*(qx*qy+qw*qz),2*(qx*qz-qw*qy)]
      assert.ok(Math.hypot(...ray.map((n,i)=>n-want[i]))<1e-8)
      assert.ok(f.state.steering.sight.hit&&f.state.steering.sight.daylight)
    }
    const status=await page.locator('#filmStatus').innerText()
    assert.doesNotMatch(status,/unavailable/i)
    const data={id,tick:f.presented,events:f.events.length,hash:hash([f.state,f.events]),mount:f.film.mount,eye:f.eye}
    proof.push(data)
    console.log(tier,id,data.tick,data.mount,data.events,data.hash.slice(0,10))
    return f
  }
  await page.goto(url)
  await ready(1200)
  await click('#keyPose')
  const initial=await read()
  await openScenes()
  await shot('menu')
  await scene('orbit')
  await page.locator('#filmBuildCancel').waitFor()
  await click('#filmBuildCancel')
  await page.locator('#filmBuildCancel').waitFor({state:'hidden'})
  assert.deepEqual((await read()).film,initial.film)
  reference??=expected()
  for(const id of Object.keys(scenes)){
    await jump(id)
    await assertSource(id)
    await shot(id)
  }
  await jump('splash')
  await click('#keyPose')
  await click('#filmSave')
  const saved=await assertSource('splash')
  assert.equal(saved.film.keys.some(k=>k.tick===scenes.splash),true)
  await openScenes()
  await click('#filmDrafts button')
  await ready(1200)
  assert.deepEqual((await read()).film,initial.film)
  await page.reload()
  await ready(1200)
  await click('#filmLibrary')
  await click('#filmProjects button')
  await ready(scenes.splash)
  assert.deepEqual((await assertSource('splash')).film,saved.film)
  await jump('orbit')
  await assertSource('orbit')
  await jump('splash')
  assert.deepEqual((await assertSource('splash')).film,saved.film)
  const later=saved.film.cuts.filter(c=>c.tick>1520)
  await click('#filmShots')
  await click('#filmLaunchEdit')
  await ready(1200)
  assert.deepEqual((await read()).film.cuts.slice(3),later)
  await click('#filmUndo')
  await ready(scenes.splash)
  assert.deepEqual((await assertSource('splash')).film,saved.film)
  await openScenes()
  const broken=initial.film.source.record.replace(/#\d+$/,'#0')
  await page.setInputFiles('#filmFlightFile',{name:'broken.sitara',mimeType:'text/plain',buffer:Buffer.from(broken)})
  await page.waitForSelector('#filmStatus[data-error=true]')
  assert.deepEqual((await read()).film,saved.film)
  await openScenes()
  await page.setInputFiles('#filmFlightFile',{name:'launch.sitara',mimeType:'text/plain',buffer:Buffer.from(initial.film.source.record)})
  await ready(1200)
  assert.equal((await read()).film.source.record,initial.film.source.record)
  assert.deepEqual(errors,[])
  await writeFile(out+'/'+tier+'.json',JSON.stringify(proof,null,2))
  await page.close()
 }
}finally{await browser.close()}
