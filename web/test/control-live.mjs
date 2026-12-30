// Real time and pointer test, including a reload in the middle of a poll.
import {openBrowser} from './browser.mjs'
import assert from 'node:assert/strict'
import {mkdir} from 'node:fs/promises'
const out=process.env.ART??'../artifacts/control/live'
const base=process.env.BASE??'http://127.0.0.1:4173'
const browser=await openBrowser()
await mkdir(out,{recursive:true})
try{
  const p=await browser.newPage({viewport:{width:1280,height:800}})
  const errors=[]
  p.on('pageerror',e=>errors.push(e.message))
  p.setDefaultTimeout(10500)
  const click=id=>p.locator('#'+id).click()
  const state=()=>p.evaluate(()=>JSON.parse(window.render_game_to_text()).state)
  const wait=(name,value)=>p.waitForFunction(([name,value])=>{
    const {state:f}=JSON.parse(window.render_game_to_text())
    return (name in f?f:f.range)[name]===value
  },[name,value])
  const snap=name=>p.screenshot({path:out+'/'+name+'.png'})
  await p.goto(base+'/flight.html?quality=low&backend=gl&probe')
  await click('begin')
  await click('primary');await wait('boarded',true)
  await click('primary');await wait('checked',true)
  await click('missionControl');await wait('role',2)
  await click('poll');await wait('answered',3)
  await click('deskPause');await wait('paused',true)
  const first=await state()
  assert(first.range.active)
  await click('deskMenu')
  await p.getByRole('button',{name:'Save on this device'}).click()
  await p.locator('#drawer').waitFor({state:'hidden'})
  await p.reload()
  await click('resume');await wait('paused',true)
  // The restored simulation can be paused before the desk textures
  // finish loading. Issue the key only once a player can see the desk.
  await p.locator('#loading').waitFor({state:'hidden'})
  await p.locator('#deskPause').waitFor()
  assert.deepEqual(await state(),first)
  await snap('restored')
  await p.keyboard.press('k')
  await p.getByText('Resume before changing station.',{exact:true}).waitFor()
  assert.deepEqual(await state(),first)
  await click('deskPause');await wait('cleared',true)
  await click('authorize');await wait('phase','countdown')
  await p.selectOption('#deskRate','10')
  await p.waitForFunction(()=>JSON.parse(window.render_game_to_text()).state.arm>.01)
  await click('deskHold');await wait('hold',true)
  const at=await state()
  assert(at.arm>0&&at.arm<1)
  await click('freeze')
  const reading=await p.locator('#graphValue').innerText()
  await p.waitForFunction(t=>JSON.parse(window.render_game_to_text()).state.world>t+4,at.world)
  await snap('held')
  assert.equal(await p.locator('#graphValue').innerText(),reading)
  assert.equal((await state()).met,at.met)
  assert.equal((await state()).arm,at.arm)
  await click('freeze');await click('deskHold');await wait('hold',false)
  await click('toCrew');await wait('role',1)
  await p.locator('#hud').waitFor()
  await snap('returned')
  assert((await state()).met>at.met)
  assert.deepEqual(errors,[])
  console.log('Reloaded active poll at',first.tick,'held at',at.met,'s, arm',at.arm,'and resumed')
}finally{await browser.close()}
