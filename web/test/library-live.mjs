// Signed out and on the normal clock. Do not rely on a dev server.
import assert from 'node:assert/strict'
import {mkdir} from 'node:fs/promises'
import {openBrowser} from './browser.mjs'

const base=process.env.BASE,art=process.env.ART
await mkdir(art)
const browser=await openBrowser()
const page=await browser.newPage({viewport:{width:1440,height:900}})
const limit=Number(process.env.TRANSFERS)
if(limit){
  const outbound=new Set(),queue=[]
  const proceed=()=>{
    while(outbound.size<limit&&queue.length){
      const route=queue.shift()
      outbound.add(route.request())
      void route.continue()
    }
  }
  const release=req=>{if(outbound.delete(req))proceed()}
  page.on('requestfinished',release)
  page.on('requestfailed',release)
  await page.route(/\/(?:pad|vehicle|recovery|shar|night-world|night|peninsula-night|region|peninsula|T_Weather|world\.200412\.3x5400x2700)(-low)?\.(?:glb|bin|png|jpg)$/,route=>{queue.push(route);proceed()})
}
const errors=[]
const started=new Map()
page.on('request',req=>started.set(req.url(),performance.now()))
page.on('requestfinished',req=>{
  if(started.has(req.url())&&elapsed(started.get(req.url()))>800)
    console.log('Complete',new URL(req.url()).pathname,elapsed(started.get(req.url())))
  started.delete(req.url())
})
page.on('requestfailed',req=>console.warn('Request failed',new URL(req.url()).pathname,req.failure()?.errorText))
const network=async()=>{
  const stats=await page.evaluate(()=>performance.getEntriesByType('resource')
    .filter(e=>e.duration>1800||e.encodedBodySize>1000000)
    .map(e=>[new URL(e.name).pathname,Math.round(e.startTime),Math.round(e.duration),e.encodedBodySize,e.decodedBodySize]))
  for(const row of stats)console.log('Transfer',...row)
  for(const [url,time] of started)console.log('Pending',new URL(url).pathname,Math.round(performance.now()-time))
}
page.on('pageerror',e=>errors.push(e.message))
page.on('response',r=>{if(r.status()>=400)errors.push(r.status()+' '+new URL(r.url()).pathname)})
const shot=name=>page.screenshot({path:art+'/'+name+'.jpg',quality:93})
const inspect=()=>page.evaluate(()=>JSON.parse(window.render_game_to_text()))
const visible=id=>page.locator('#'+id).waitFor({timeout:70000})
const click=id=>page.locator('#'+id).click({timeout:8000})
const elapsed=t=>Math.round(performance.now()-t)
try{
  const t0=performance.now()
  await page.goto(base+'/flight.html?mute',{waitUntil:'domcontentloaded',timeout:65000})
  await visible('firstFlight')
  console.log('Title',elapsed(t0),'ms')
  await click('firstFlight')
  await visible('lessonGo')
  const state=(await inspect()).state
  assert.ok(state.paused&&state.met===-5)
  console.log('Ready to fly',elapsed(t0),'ms')
  await network()
  await shot('count')
  await click('lessonGo')
  await page.waitForFunction(()=>JSON.parse(window.render_game_to_text()).state.met>8,null,{timeout:40000})
  await page.keyboard.down('w')
  await page.waitForTimeout(560)
  await page.keyboard.up('w')
  await page.waitForFunction(()=>document.querySelector('#lesson').dataset.step==='map')
  const f=(await inspect()).state
  assert.ok(f.thrust>0&&f.vertical>0)
  await shot('fly')
  await page.keyboard.press('6')
  assert.ok(await page.locator('#navBall').isVisible())
  await shot('fuel')
  await page.keyboard.press('Space')
  await page.waitForFunction(()=>JSON.parse(window.render_game_to_text()).state.paused)
  const t=performance.now()
  await page.goto(base+'/hangar.html?parts&mute',{waitUntil:'domcontentloaded',timeout:60000})
  await page.waitForFunction(()=>!!window.render_game_to_text&&JSON.parse(window.render_game_to_text()).bay?.pending===false,null,{timeout:60000})
  console.log('Hangar',elapsed(t),'ms')
  const pick=performance.now()
  await click('blueprints')
  await page.locator('#findRocket').fill('cargo')
  await page.waitForFunction(()=>document.querySelector('#rocketPreview')?.dataset.design==='Cargo',null,{timeout:40000})
  console.log('Cargo ready in',elapsed(pick),'ms')
  const mass=Number(await page.locator('#rocketPreview').getAttribute('data-mass'))
  await shot('catalogue')
  await click('previewTurn')
  await page.waitForFunction(()=>document.querySelector('#rocketPreview')?.dataset.angle==='1')
  await click('previewLoad')
  await page.waitForFunction(()=>JSON.parse(window.render_game_to_text()).bay?.draft.name==='Cargo'&&!JSON.parse(window.render_game_to_text()).bay.pending)
  assert.equal((await inspect()).state.mass,mass)
  await shot('assembly')
  const h=performance.now()
  await click('handLaunch')
  await page.waitForFunction(()=>JSON.parse(window.render_game_to_text()).playing,null,{timeout:75000})
  console.log('Launch controls',elapsed(h),'ms')
  await page.keyboard.press('Space')
  await page.waitForFunction(()=>JSON.parse(window.render_game_to_text()).state.tick>=120,null,{timeout:25000})
  await page.keyboard.press('p')
  await page.waitForFunction(()=>JSON.parse(window.render_game_to_text()).paused)
  const built=await inspect()
  assert.ok(built.state.height>60&&built.state.mass<mass)
  assert.deepEqual(errors,[])
  await shot('ascent')
  console.log('Guided turn',f.tick,f.pilot.actualPitch,'Cargo',mass,built.state.tick,built.state.height,'m')
}catch(e){await network();await shot('failure');console.error(errors);throw e}
finally{await browser.close()}
