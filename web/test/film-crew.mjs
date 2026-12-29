// A continuous delegated exercise, with every action repeated by the native pilot.
import {spawnSync} from 'node:child_process'
import assert from 'node:assert/strict'
import {mkdir,writeFile} from 'node:fs/promises'
import {createHash} from 'node:crypto'
import {openBrowser} from './browser.mjs'
import {departureCommands} from './crew-route.mjs'
import {yardCommands,yardMilestones} from './yard-route.mjs'
const ground=process.env.GROUND==='1'
const commands=ground?yardCommands:departureCommands

const out=process.env.ART??'../artifacts/film-crew'
const base=process.env.BASE??'http://127.0.0.1:4185'
const crew=[
  ['suits',1,'fitting'],['gloves',402,'chair'],['pressure',503,'dial'],['ready',2110,'fitting'],
  ['van',2200,'van'],['park',2678,'van'],['steps',2820,'walk'],['deck',4085,'walk'],
  ['lift',4545,'walk'],['arm',5025,'walk'],['covers',5181,'walk'],['seat',5261,'seat'],
  ['count',5350,'seat'],['launch',6550,'free'],['stage',9270,'chase']
]
const scenes=ground?[...yardMilestones.map(([id,t])=>[id,t,'yardWide']),
  ...crew.map(([id,t,m])=>[id,t+620242,m])]:crew
const between=ground?[1200,4699,9520,15820,17699,19299,19859,22320,42000,114949,115649,184372,306709,307612,315550,430000,583201,620241,620242]:[220,530,1714,1715,2199,2314,2510,2819,2821,3230,4084,4420,4831,5136,5220,5260,5262,6050]
const times=[...scenes.map(r=>r[1]),...between]
const native=spawnSync(process.env.PILOT??'../build/native/pilot',[],{
  input:[...commands,...times.map(t=>'seek '+t)].join('\n')+'\n',
  encoding:'utf8',maxBuffer:32*1024*1024
})
assert.equal(native.status,0,native.stderr)
const rows=native.stdout.trim().split('\n').map(s=>JSON.parse(s))
assert.equal(rows.length,commands.length+times.length)
assert.ok(rows.every(r=>!r.result),rows.find(x=>x.result)?.message)
const save=rows[commands.length-1].save
const digest=s=>createHash('sha256').update(JSON.stringify(s)).digest('hex')

await mkdir(out,{recursive:true})
const browser=await openBrowser()
try{
 for(const tier of ['gl','gpu']){
  if(process.env.ONLY&&process.env.ONLY!==tier)continue
  const page=await browser.newPage({viewport:{width:1366,height:768},reducedMotion:'reduce',acceptDownloads:true})
  const errors=[],proof=[]
  page.on('pageerror',e=>{errors.push(e.message);console.error(e.message)})
  page.on('console',e=>{if(e.type()==='error'||/shader error|validation error/i.test(e.text())){errors.push(e.text());console.error(e.text())}})
  const click=id=>page.locator(id).click({timeout:4500})
  const read=()=>page.evaluate(()=>JSON.parse(window.render_game_to_text()))
  const shot=name=>page.screenshot({path:out+'/'+tier+'-'+name+'.jpg',quality:90})
  const ready=t=>page.waitForFunction(t=>window.render_game_to_text&&JSON.parse(window.render_game_to_text()).presented===String(t),t,{timeout:25000})
  const field=async(id,value)=>{
    const el=page.locator('#film'+id)
    await el.fill(String(value))
    await el.press('Enter')
  }
  const check=async tick=>{
    try{await ready(tick)}catch(e){
      console.error('Expected tick',tick,'presented',(await read())?.presented,errors.slice(0,2),await page.locator('#filmStatus').textContent())
      await shot('incomplete-'+tick)
      throw e
    }
    const f=await read(),row=rows[commands.length+times.indexOf(tick)]
    assert.deepEqual(f.state,row.state)
    assert.deepEqual(f.events,row.events)
    assert.equal(f.film.source.record,save)
    assert.doesNotMatch(await page.locator('#filmStatus').textContent(),/unavailable/i)
    if(f.film.mount==='van')assert.ok(Math.abs(f.film.focusPlane-10.4)<1e-5,'van subject distance')
    if(f.film.mount==='riders')assert.ok(f.film.focusPlane>1&&f.film.focusPlane<2.1,'passenger distance')
    if(f.film.mount==='dial')assert.ok(f.film.focusPlane>.7&&f.film.focusPlane<1,'gauge distance')
    const tag={tick,mount:f.film.mount,events:f.events.length,pose:digest([f.state,f.events]),eye:f.eye,axis:f.optics}
    assert.ok(Math.abs(tag.axis.vertical-360/Math.PI*Math.atan(18*9/16/f.film.focal))<1e-5)
    proof.push(tag)
    console.log(tier,tick,tag.mount,tag.pose.slice(0,10))
    return f
  }
  const jump=async id=>{
    const [,tick,mount]=scenes.find(s=>s[0]===id)
    await click('#filmScenes')
    await click('[data-scene="'+id+'"]')
    const f=await check(tick)
    assert.equal(f.film.mount,mount)
    return f
  }
  await page.goto(base+'/flight.html?film=launch&mute&probe&'+(tier==='gl'?'backend=gl&quality=low':'quality=high'))
  await ready(1200)
  if(ground){
    const before=await read()
    await click('#filmScenes')
    await click('[data-scene="approach"]')
    await click('#filmBuildCancel')
    await page.locator('#filmBuild').waitFor({state:'hidden'})
    assert.deepEqual((await read()).film,before.film)
    assert.match(await page.locator('#filmStatus').textContent(),/cancelled/i)
    console.log('Cancelled ground exercise kept the launch take')
  }
  for(const [id] of scenes){
    const f=await jump(id)
    await shot(id)
    if(ground&&f.state.yard?.live){
      const mount=page.locator('#filmMount')
      for(const [slot,m] of ['yardWide','yardDetail','yardAlternate'].entries()){
        const v=f.state.yard.views[slot]
        const track=f.film.cameras.find(c=>c.pose.mount===m)
        await page.locator('#filmCamera').selectOption(String(track.id))
        const next=await check(+f.state.tick)
        assert.ok((await page.locator('#filmGlass').textContent()).includes(v.label))
        if(slot)await shot(id+'-'+slot)
        // The editorial reverse angle must include the nearest corner
        // of the pedestal. Reset must still restore the raw pilot lens.
        if(v.label==='Approach'){
          assert.ok(next.optics.vertical>v.vertical&&next.optics.vertical<v.vertical+13)
          await click('#filmReset')
        }
        const original=v.label==='Approach'?await check(+f.state.tick):next
        assert.ok(Math.abs(original.optics.vertical-v.vertical)<1e-5)
      }
      await click('#filmSequence')
      if(id==='rollout'){
        await mount.selectOption('free')
        const detached=await check(+f.state.tick)
        assert.equal(detached.film.mount,'free')
        assert.equal(detached.film.target,'fixed')
        assert.ok(Math.hypot(...detached.eye.map((x,i)=>x-f.eye[i]))<1e-5)
        await field('East',detached.film.pos[0]+3)
        const moved=await check(+f.state.tick)
        assert.ok(Math.abs(Math.hypot(...moved.eye.map((x,i)=>x-detached.eye[i]))-3)<1e-5)
        await mount.selectOption('yardWide')
      }
    }
  }
  for(const tick of between){
    await field('Tick',tick)
    await check(tick)
    if(ground||[220,1714,2314,2510,3230,4831,5136,5220,5260].includes(tick))await shot(tick)
  }
  const editScene=ground?'approach':'gloves',edited=ground?115650:402
  const a=await jump(editScene)
  await field('Focal',32)
  await field('Pan',-4)
  await click('#keyPose')
  const b=await check(edited)
  assert.notDeepEqual(a.optics,b.optics)
  await click('#filmSave')
  await page.reload()
  await ready(1200)
  await click('#filmLibrary')
  await click('#filmProjects button')
  const c=await check(edited)
  assert.deepEqual(b.optics,c.optics)
  assert.deepEqual(b.eye,c.eye)
  assert.deepEqual(b.film,c.film)
  await jump('seat')
  const d=await jump(editScene)
  assert.deepEqual(c.optics,d.optics)
  assert.deepEqual(c.eye,d.eye)
  assert.deepEqual(errors,[])
  await writeFile(out+'/'+tier+'.json',JSON.stringify(proof,null,2))
  await page.close()
 }
}finally{await browser.close()}
