import { chromium } from 'playwright'
import assert from 'node:assert/strict'
import {mkdir} from 'node:fs/promises'

const base=process.env.BASE??'http://127.0.0.1:4174'
const out=process.env.ART??'../artifacts/flight/web'
await mkdir(out,{recursive:true})
const browser=await chromium.launch({channel:'chrome',headless:true})
try {
 for (const [tag,q,w,h] of [['gpu','',1440,900],['gl','&backend=gl&quality=low',1280,720],['touch','&quality=low',393,852]]) {
  if(process.env.ONLY && process.env.ONLY!==tag)continue
  const page=await browser.newPage({viewport:{width:w,height:h},hasTouch:tag==='touch'})
  const errors=[]
  page.on('pageerror',x=>{errors.push(x.message);console.error(x)})
  page.on('console',m=>{if(m.type()==='error'){errors.push(m.text());console.error(m.text())}})
  const load=async()=>{
    await page.goto(base+'/flight.html?manual=1'+q)
    await page.waitForFunction(()=>window.render_game_to_text && document.querySelector('#loading').hidden,undefined,{timeout:20000})
    await page.evaluate(()=>Promise.all(document.getAnimations().map(a=>a.finished)))
  }
  const frame=(ms=0)=>page.evaluate(ms=>window.advanceTime(ms),ms)
  const read=()=>page.evaluate(()=>JSON.parse(window.render_game_to_text()))
  const shot=async id=>{
    await frame()
    await page.screenshot({path:out+'/'+tag+'-'+id+'.png'})
    assert.equal(await page.evaluate(()=>document.body.scrollWidth>innerWidth),false)
  }
  const click=async id=>{await page.locator('#'+id).click({timeout:4000});await frame()}
  await load()
  await shot('title')
  await click('begin')
  await shot('pad')
  const zero=await read()
  assert.equal(zero.state.phase,'pad')
  assert.equal(zero.state.parts.length,7)
  if(tag==='gl')assert.equal(zero.backend,'WebGL 2')
  await click('primary')
  assert((await read()).state.boarded)
  await click('primary')
  assert((await read()).state.checked)
  await click('primary')
  assert.equal((await read()).state.phase,'countdown')
  await frame(24000)
  await click('primary')
  const before=await read()
  await frame(30000)
  assert.equal((await read()).state.met,before.state.met)
  assert.equal((await read()).state.world,before.state.world+30)
  await shot('held')
  await click('pause')
  await frame(7000)
  assert.equal((await read()).state.world,before.state.world+30)
  await click('pause')
  await click('primary')
  await frame(36000)
  assert.equal((await read()).state.phase,'ascent')
  await frame(4200)
  await shot('rise')
  await frame(132900)
  assert(!(await read()).state.parts[0].attached)
  await shot('split')
  await frame(680000)
  await shot('upper')
  await frame(2500000)
  assert.equal((await read()).state.phase,'qualifying')
  await frame(5500000)
  const last=await read()
  assert.equal(last.state.phase,'orbit')
  assert(last.state.inBand && last.state.turns>=1)
  await shot('orbit')
  await page.selectOption('#camera','map')
  await shot('map')
  console.log(tag,last.backend,last.state.tick,last.state.turns)
  assert.deepEqual(errors,[])
  await page.close()
 }
} finally {await browser.close()}
