// Build a three-camera sequence entirely with the public director controls.
import assert from 'node:assert/strict'
import {createHash} from 'node:crypto'
import {mkdir,writeFile} from 'node:fs/promises'
import {openBrowser} from './browser.mjs'

const out=process.env.ART??'../artifacts/film-cuts'
const base=process.env.BASE??'http://127.0.0.1:4185'
await mkdir(out,{recursive:true})
const browser=await openBrowser(),matches=new Map()
try{
 for(const tier of ['gpu','gl']){
  if(process.env.ONLY&&process.env.ONLY!==tier)continue
  const page=await browser.newPage({viewport:{width:1440,height:900},acceptDownloads:true,reducedMotion:'reduce'})
  const errors=[],proof=[]
  page.on('pageerror',e=>{errors.push(e.message);console.error(e.message)})
  page.on('console',e=>{if(e.type()==='error'||/shader error|validation error/i.test(e.text()))errors.push(e.text())})
  const url=base+'/flight.html?film=launch&mute&probe&'+(tier==='gl'?'backend=gl&quality=low':'quality=high')
  const click=id=>page.locator('#'+id).click({timeout:5500})
  const read=()=>page.evaluate(()=>JSON.parse(window.render_game_to_text()))
  const shot=name=>page.screenshot({path:out+'/'+tier+'-'+name+'.png'})
  const choose=(id,k)=>page.selectOption('#'+id,String(k))
  const input=async(id,n)=>{
   const el=page.locator('#'+id)
   await el.fill(String(n))
   await el.press('Enter')
  }
  const ready=t=>page.waitForFunction(t=>window.render_game_to_text&&JSON.parse(window.render_game_to_text()).presented===String(t),t,{timeout:23000})
  const seek=async t=>{await input('filmTick',t);await ready(t)}
  const verify=async(t,id,name)=>{
   await seek(t)
   const f=await read()
   assert.equal(f.film.camera,id,'camera at '+t)
   const h=createHash('sha256').update(JSON.stringify([f.state,f.events,f.film.source])).digest('hex')
   if(matches.has(t))assert.equal(h,matches.get(t))
   else matches.set(t,h)
   proof.push({t,id,h,events:f.events.length,lens:f.film.focal,axis:f.optics,eye:f.eye})
   if(name)await shot(name)
   return f
  }
  await page.goto(url)
  await ready(1200)
  const origin=await read()
  await click('keyPose')
  await seek(1300)
  await input('filmFocal',24)
  await click('keyPose')
  await verify(1250,1,'wide')
  await verify(1300,1,'continuous')
  await click('filmNew')
  await choose('filmMount','range')
  await input('filmFocal',460)
  await click('keyPose')
  assert.equal((await read()).film.cuts.length,1)
  await click('filmCut')
  await verify(1300,2,'first-cut')
  await seek(1350)
  await input('filmFocal',410)
  await click('keyPose')
  await seek(1300)
  await choose('filmCurve','ease')
  await seek(1310)
  assert(Math.abs((await read()).film.focal-454.8)<.001)
  await seek(1520)
  await click('filmNew')
  await choose('filmMount','onboard')
  await click('keyPose')
  await click('filmCut')
  const cuts=[{tick:0,camera:1},{tick:1300,camera:2},{tick:1520,camera:3}]
  assert.deepEqual((await read()).film.cuts,cuts)
  await click('filmUndo')
  assert.deepEqual((await read()).film.cuts,cuts.slice(0,2))
  await click('filmRedo')
  assert.deepEqual((await read()).film.cuts,cuts)
  await click('filmEditTab')
  await input('filmCutTime',1531)
  await click('filmMoveCut')
  assert.equal((await read()).film.cuts[2].tick,1531)
  await click('filmUndo')
  await ready(1520)
  assert.deepEqual((await read()).film.cuts,cuts)
  await choose('filmSpeed','0.5')
  await click('filmSetSpeed')
  assert.equal((await read()).film.speeds.at(-1).rate,.5)
  await shot('edit')
  await click('filmCameraTab')
  for(const [t,id] of [[1299,1],[1300,2],[1301,2],[1519,2],[1520,3],[1521,3]])await verify(t,id,'cut-'+t)
  await click('filmSave')
  await page.waitForSelector('#filmEditor[data-saved=true]')
  const saved=await read()
  assert.deepEqual(saved.film.source,origin.film.source)
  await page.reload()
  await ready(1200)
  await click('filmLibrary')
  await page.locator('#filmProjects [data-open]').first().click()
  await ready(1521)
  const loaded=await read()
  for(const k of ['cuts','cameras','speeds','source'])assert.deepEqual(loaded.film[k],saved.film[k])
  for(let i=0;i<2;i++){
   for(const [t,id] of [[1299,1],[1300,2],[1521,3],[3919,3],[3920,3]]){
    const r=await verify(t,id)
    if(t>=3919)assert.equal(r.events.filter(e=>e.kind==='booster-release').length,Number(t===3920))
   }
  }
  await writeFile(out+'/'+tier+'.json',JSON.stringify({proof,errors}))
  assert.deepEqual(errors,[])
  console.log(tier,proof.length,'verified moments, two cuts, easing, move, undo, half speed, reopen and staging')
  await page.close()
 }
}finally{await browser.close()}
