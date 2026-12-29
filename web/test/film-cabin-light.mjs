// Hold camera, colour settings and projection fixed across physical events.
import {openBrowser} from './browser.mjs'
import {mkdir,writeFile} from 'node:fs/promises'
import assert from 'node:assert/strict'

const root=process.env.ART??'../artifacts/cabin-light'
const base=process.env.BASE??'http://127.0.0.1:4185'
await mkdir(root,{recursive:true})
const browser=await openBrowser()
try{
 for(const tier of ['gl','gpu']){
  if(process.env.ONLY&&tier!==process.env.ONLY)continue
  const page=await browser.newPage({viewport:{width:1220,height:738},reducedMotion:'reduce'})
  const errors=[]
  page.on('pageerror',e=>errors.push(e.message))
  page.on('console',e=>{if(e.type()==='error'||/shader error|validation error/i.test(e.text()))errors.push(e.text())})
  const ready=t=>page.waitForFunction(t=>window.render_game_to_text&&JSON.parse(window.render_game_to_text()).presented===String(t),t,{timeout:55000})
  const read=()=>page.evaluate(()=>JSON.parse(window.render_game_to_text()))
  const seek=async t=>{
    const el=page.locator('#filmTick')
    await el.fill(String(t))
    await el.press('Enter')
    await ready(t)
  }
  const select=m=>page.selectOption('#filmMount',m)
  await page.goto(base+'/flight.html?film=launch&probe&mute&'+(tier==='gl'?'backend=gl&quality=low':'quality=high'))
  await ready(1200)
  const first=await read()
  const log=[]
  const sample=async(m,t,label=t)=>{
    await page.evaluate(()=>new Promise(ok=>requestAnimationFrame(()=>requestAnimationFrame(()=>ok()))))
    const r=await read()
    assert.equal(r.film.mount,m)
    assert.equal(r.presented,String(t))
    assert.equal(r.state.access.sealed,true)
    assert.equal(r.film.source.record,first.film.source.record)
    assert.deepEqual(errors,[])
    const glass=r.state.parts.find(p=>p.id==='ES')
    const data={t,m,label,eye:r.eye,met:r.state.met,power:r.state.habitat.powered,shroud:glass.attached,
      sunlit:r.state.sunlit,lamp:r.plume.lamp,cabin:r.cabin}
    log.push(data)
    await page.locator('canvas').first().screenshot({path:root+'/'+tier+'-'+m+'-'+label+'.png',timeout:16000})
    console.log(tier,m,label,data.shroud,data.sunlit,Math.round(data.lamp),data.cabin?.transmission)
    return r
  }
  // Save one constant mount as the unkeyed camera's pose.
  await select('cabin')
  await page.click('#keyPose')
  let release
  for(const t of [1199,1200,1220,3000,4625,4626,4630,4635,4640,4700,9000]){
    await seek(t)
    const r=await sample('cabin',t)
    if(t===1220)release=r
  }
  await seek(1220)
  const reverse=await sample('cabin',1220,'reverse')
  assert.deepEqual(reverse.actors,release.actors)
  assert.deepEqual(reverse.state,release.state)
  await select('free')
  const exterior=await sample('free',1220)
  assert.deepEqual(exterior.state,release.state)
  assert.equal(exterior.plume.lamp,release.plume.lamp)
  assert.ok(exterior.plume.lamp>0)
  assert.equal(exterior.actors.length,0)
  await writeFile(root+'/'+tier+'.json',JSON.stringify(log,null,2))
  await page.close()
 }
}finally{await browser.close()}
