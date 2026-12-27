// Wall-clock playback through the worker. Start at control and return to the
// same paused poll, including the camera that was parked when switching roles.
import {chromium} from 'playwright'
import {mkdir} from 'node:fs/promises'
import assert from 'node:assert/strict'

const out=process.env.ART??'../artifacts/replay/live'
const base=process.env.BASE??'http://127.0.0.1:4173'
const browser=await chromium.launch({channel:'chrome'})
try{
  await mkdir(out,{recursive:true})
  const page=await browser.newPage({viewport:{width:1280,height:800}})
  const errors=[]
  page.on('pageerror',e=>errors.push(e.message))
  page.on('console',e=>{if(e.type()==='error')errors.push(e.text())})
  page.setDefaultTimeout(12000)
  const click=id=>page.locator('#'+id).click()
  const key=k=>page.keyboard.press(k)
  const read=()=>page.evaluate(()=>JSON.parse(window.render_game_to_text()))
  const at=(key,expected)=>page.waitForFunction(([key,expected])=>
    JSON.parse(window.render_game_to_text()).state[key]===expected,[key,expected])
  const snap=name=>page.screenshot({path:out+'/'+name+'.png'})
  await page.goto(base+'/flight.html?probe&quality=low')
  await click('begin')
  await click('primary');await at('boarded',true)
  await click('primary');await at('checked',true)
  await page.selectOption('#camera','seat')
  await click('missionControl');await at('role',2)
  await click('poll')
  await page.waitForFunction(()=>JSON.parse(window.render_game_to_text()).state.range.cleared)
  await click('authorize');await at('phase','countdown')
  await page.selectOption('#deskRate','10')
  await page.waitForFunction(()=>JSON.parse(window.render_game_to_text()).state.met>-50)
  await click('deskHold');await at('hold',true)
  await click('deskPause');await at('paused',true)
  const original=await read()
  await key('F8')
  await page.locator('#timeline').waitFor()
  const rail=await page.locator('#playhead').boundingBox()
  await page.mouse.move(rail.x+rail.width-9,rail.y+rail.height/2)
  await page.mouse.down()
  await page.mouse.move(rail.x+rail.width*.45,rail.y+rail.height/2,{steps:12})
  await page.mouse.up()
  await page.waitForFunction(end=>{
    const t=Number(JSON.parse(window.render_game_to_text()).state.tick)/end
    return t>.40 && t<.50
  },Number(original.state.tick))
  await snap('dragged')
  await page.fill('#playhead','40')
  await at('tick','40')
  await page.selectOption('#replayRate','1')
  await click('pause')
  await page.waitForFunction(()=>Number(JSON.parse(window.render_game_to_text()).state.tick)>=52)
  await click('pause')
  await page.waitForFunction(()=>JSON.parse(window.render_game_to_text()).replay?.playing===false)
  await snap('paused')
  const during=await read()
  assert.ok(+during.state.tick>=52&&+during.state.tick<+original.state.tick)
  await page.focus('body > canvas')
  await key('k');await key('h');await key('q');await key('c')
  await snap('camera')
  assert.deepEqual((await read()).state,during.state)
  await key('F8')
  await page.locator('#desk').waitFor()
  const restored=await read()
  assert.deepEqual(restored.state,original.state)
  assert.deepEqual(restored.events,original.events)
  assert.equal(restored.replay,null)
  await snap('held')
  await click('deskPause');await at('paused',false)
  await click('toCrew');await at('role',1)
  await page.locator('#hud').waitFor()
  assert.equal((await read()).mode,'seat')
  await snap('seat')
  // The live flight also stays still during review when it wasn't paused.
  await key('F8')
  await page.locator('#timeline').waitFor()
  const end=(await read()).replay.end
  await key('Home');await at('tick','0')
  await key('End');await at('tick',String(end))
  await key('F8')
  await page.waitForFunction(t=>Number(JSON.parse(window.render_game_to_text()).state.tick)>t,end)
  assert.equal((await read()).state.met,original.state.met)
  assert.deepEqual(errors,[])
  console.log('Real-time play and pause at tick',during.state.tick,'held original restored at',original.state.tick,'seat restored, running hold continued.')
}finally{await browser.close()}
