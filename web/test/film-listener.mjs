// Headless Chrome is always muted at its output. Inspect the real worklet
// before the system sink, with ambience and vent isolated for the arrival.
import assert from 'node:assert/strict'
import {mkdir,writeFile} from 'node:fs/promises'
import {openBrowser} from './browser.mjs'
const out=process.env.ART??'../artifacts/film-listener'
const base=process.env.BASE??'http://127.0.0.1:4185'
const browser=await openBrowser()
await mkdir(out,{recursive:true})
try{
 for(const tier of ['gl','gpu']){
  if(process.env.ONLY&&process.env.ONLY!==tier)continue
  const page=await browser.newPage({viewport:{width:1280,height:800}})
  const errors=[]
  page.on('pageerror',e=>{errors.push(e.message);console.error(e.message)})
  page.on('console',e=>{if(e.type()==='error')errors.push(e.text())})
  const read=()=>page.evaluate(()=>JSON.parse(window.render_game_to_text()))
  const ready=t=>page.waitForFunction(t=>window.render_game_to_text&&JSON.parse(window.render_game_to_text()).presented===String(t),t,{timeout:24000})
  const click=id=>page.locator('#film'+id).click({timeout:5000})
  const select=(id,v)=>page.selectOption('#film'+id,v)
  const seek=async tick=>{
   await page.locator('#filmTick').fill(String(tick))
   await page.locator('#filmTick').press('Enter')
   await ready(tick)
  }
  const listen=async v=>{await click('Sound');await select('Listener',v);await click('SoundClose')}
  await page.goto(base+'/flight.html?film=launch&probe&meter&isolated&'+(tier==='gl'?'backend=gl&quality=low':'quality=high'))
  await ready(1200)
  const original=await read()
  await listen('range')
  const r=await read()
  assert.deepEqual(original.state,r.state)
  const f=r.state,[x,y,z]=f.range.optical.pier
  const rotation=f.railYaw,c=Math.cos(rotation),s=Math.sin(rotation)
  const p=[c*x-s*y,x*s+c*y,z]
  let t=Math.hypot(...p)/f.padSound
  for(let i=0;i<8;i++)t=Math.hypot(...p.map((v,j)=>v-t*f.padWind[j]))/f.padSound
  const lag=r.audio.pose[14]
  assert(Math.abs(t-lag)<.001,[t,lag])
  await select('Mount','tower')
  assert.equal((await read()).audio.pose[14],lag)
  await listen('camera')
  assert(Math.abs((await read()).audio.pose[14]-.125)<.01)
  await listen('cabin')
  assert.equal((await read()).audio.pose[4],2)
  await listen('range')
  await click('Shots')
  await click('LaunchEdit')
  await click('Save')
  await page.reload()
  await ready(1200)
  await click('Library')
  await page.locator('#filmProjects [data-open]').first().click()
  await page.waitForSelector('#filmEditor[data-saved=true]')
  assert.equal((await read()).audio.pose[14],lag)
  await seek(1180)
  await click('Play')
  await page.waitForFunction(()=>{
    const r=JSON.parse(window.render_game_to_text())
    return r.audio.ready&&r.state.met>.4&&r.state.met<3
  },undefined,{timeout:8000})
  const light=await read()
  assert.equal(light.audio.stats.first,-1)
  await page.screenshot({path:out+'/'+tier+'-waiting.png'})
  await page.waitForFunction(()=>JSON.parse(window.render_game_to_text()).audio.stats.first>=0,undefined,{timeout:9500})
  const arrival=await read(),{stats,rate}=arrival.audio
  const heard=(stats.first-stats.start)/rate
  console.log('meter',JSON.stringify(stats),'observed MET',arrival.state.met)
  assert.equal(stats.firstPose,0)
  assert(Math.abs(heard-lag)<.055,[heard,lag])
  assert.equal(arrival.film.camera,3)
  assert(stats.peak>0)
  await click('Play')
  await seek(1201)
  await page.waitForFunction(()=>JSON.parse(window.render_game_to_text()).audio.stats.peak===0)
  await click('Sound')
  await page.screenshot({path:out+'/'+tier+'-listener.png'})
  await writeFile(out+'/'+tier+'.json',JSON.stringify({lag,heard,light,arrival,errors}))
  assert.deepEqual(errors,[])
  console.log(tier,'fixed pier through cut, solver',lag,'device interval',heard,'error',heard-lag)
  await page.close()
 }
}finally{await browser.close()}
