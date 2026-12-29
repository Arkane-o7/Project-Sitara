// Inspect view-dependent helmet masking, fixed crew cameras and orbit in the real editor.
import assert from 'node:assert/strict'
import {mkdir,writeFile} from 'node:fs/promises'
import {spawnSync} from 'node:child_process'
import {Quaternion,Vector3} from 'three'
import {openBrowser} from './browser.mjs'

const base=process.env.BASE??'http://127.0.0.1:4185'
const out=process.env.ART??'../artifacts/film-cabin'
await mkdir(out,{recursive:true})
const native=spawnSync(process.env.PILOT??'../build/native/pilot',[],{input:'read\n',encoding:'utf8'})
assert.equal(native.status,0,native.stderr)
const rig=JSON.parse(native.stdout).couches
function verify(r,inside=true){
  // Rotate the inertial pose into site ENU, then permute ENU into the
  // renderer basis only once. Do not reuse the live Frame implementation.
  const q=([w,x,y,z])=>new Quaternion(x,y,z,w)
  const ship=q(r.state.site).invert().multiply(q(r.state.q))
  const members=rig.filter(p=>!inside||!new RegExp('^REC[.](Suit|Head|Fore[LR]|Upper[LR])'+r.state.crew+'$').test(p.id))
  assert.deepEqual(r.actors.map(a=>a.id).sort(),members.map(p=>p.id).sort())
  for(const p of members){
    const a=r.actors.find(a=>a.id===p.id)
    const v=new Vector3(...p.r).sub(new Vector3(...r.state.com)).applyQuaternion(ship)
    const o=ship.clone().multiply(q(p.q))
    assert.ok(new Vector3(v.x,v.z,-v.y).distanceTo(new Vector3(...a.position))<1e-8,p.id+' offset')
    assert.ok(Math.abs(new Quaternion(o.x,o.z,-o.y,o.w).dot(new Quaternion(...a.rotation)))>1-1e-10,p.id+' rotation')
  }
}
const browser=await openBrowser()
try{
 for(const tier of ['gl','gpu']){
  if(process.env.ONLY&&process.env.ONLY!==tier)continue
  const scene=process.env.SCENE??'launch'
  const page=await browser.newPage({viewport:{width:1440,height:860},reducedMotion:'reduce'})
  const errors=[]
  page.on('pageerror',e=>{errors.push(e.message);console.error(e.message)})
  page.on('console',e=>{if(e.type()==='error'||/shader error|validation error/i.test(e.text())){errors.push(e.text());console.error(e.text().slice(-480))}})
  const el=id=>page.locator('#film'+id)
  const read=()=>page.evaluate(()=>JSON.parse(window.render_game_to_text()))
  const ready=t=>page.waitForFunction(t=>window.render_game_to_text&&JSON.parse(window.render_game_to_text()).presented===String(t),t,{timeout:85000})
  const input=async(id,n)=>{await el(id).fill(String(n));await el(id).press('Enter')}
  const mount=m=>el('Mount').selectOption(m)
  const shot=async name=>{
    await page.evaluate(()=>new Promise(ok=>requestAnimationFrame(()=>requestAnimationFrame(()=>ok()))))
    await page.screenshot({path:out+'/'+tier+'-'+name+'.jpg',quality:92})
    const r=await read()
    console.log(tier,name,r.state.tick,r.state.crew,r.film.mount,r.actors?.length,r.film.focusPlane)
    assert.ok(!errors.length,errors.join('\n').slice(0,800))
    return r
  }
  await page.goto(base+'/flight.html?film='+scene+'&mute&probe&'+(tier==='gl'?'backend=gl&quality=low':'quality=high'))
  await ready(scene==='launch'?1200:234439)
  const initial=await read()
  if(scene==='window'&&!process.env.BEFORE){
    assert.equal(initial.film.mount,'right')
    const tick=+initial.presented
    await input('Tick',tick-60)
    await ready(tick-60)
    const portrait=await shot('portrait-insert')
    assert.equal(portrait.film.mount,'starboardProfile')
    verify(portrait,false)
    await input('Tick',tick)
    await ready(tick)
    assert.deepEqual((await read()).state,initial.state)
  }
  await mount('seat')
  const seat=await shot('seat')
  await input('Focal',18)
  await input('Pan',-80)
  await shot('starboard')
  await input('Pan',80)
  await shot('port')
  await mount('right')
  const window=await shot('right')
  if(process.env.BEFORE){await page.close();continue}
  assert.ok(seat.actors,'no actors reported')
  assert.equal(seat.actors.length,30)
  assert.equal(window.actors.length,36)
  verify(seat)
  verify(window,false)
  for(const mode of ['cabin','portCrew','centreCrew','starboardCrew','portProfile','starboardProfile']){
    await mount(mode)
    const r=await shot(mode)
    assert.equal(r.film.mount,mode)
    assert.deepEqual(r.actors,window.actors)
    assert.deepEqual(r.state,initial.state)
    assert.deepEqual(r.film.source,initial.film.source)
  }
  if(scene==='launch'){
    const key=()=>page.click('#keyPose')
    const seek=async t=>{await input('Tick',t);await ready(t)}
    await key()
    await seek(1220)
    await el('New').click()
    await mount('cabin')
    await key()
    await el('Cut').click()
    const cut=await shot('cut')
    verify(cut,false)
    await seek(1219)
    const before=await read()
    assert.equal(before.film.mount,'starboardProfile')
    verify(before,false)
    await seek(1220)
    assert.deepEqual((await read()).actors,cut.actors)
    await el('Save').click()
    await page.waitForSelector('#filmEditor[data-saved=true]')
    await page.reload()
    await ready(1200)
    await el('Library').click()
    await page.locator('#filmProjects [data-open]').first().click()
    await ready(1220)
    const loaded=await shot('reopened')
    for(const k of ['events','state','actors','eye'])assert.deepEqual(loaded[k],cut[k])
    for(const k of ['cuts','cameras','source'])assert.deepEqual(loaded.film[k],cut.film[k])
    assert.equal(loaded.film.mount,'cabin')
    await seek(1219)
    assert.deepEqual((await read()).actors,before.actors)
  }
  await writeFile(out+'/'+tier+'-poses.json',JSON.stringify(window.actors))
  await page.close()
 }
}finally{await browser.close()}
