// Build the Sagar return vehicle and fly it using only player controls.
import assert from 'node:assert/strict'
import {play} from './workshop-pilot.mjs'

const fleet=process.env.WITH_FLEET==='1',manual=process.env.MANUAL==='1'
const delay=process.env.DELAY==='1',fail=process.env.EARLY==='1'
let reference
await play(async({tag,page,start,resume,ready,wait,tap,press,frame,shot,width,height})=>{
  const active=async id=>{
    await page.locator(id+':enabled:visible').waitFor()
    const b=await page.locator(id).boundingBox()
    assert.ok(b&&b.x>=-.5&&b.y>=-.5&&b.x+b.width<=width+.5&&b.y+b.height<=height+.5,id+' '+JSON.stringify(b))
  }
  assert.equal(await page.locator('#goal option[value="10"]').count(),1,'Recover capsule missing')
  if(fleet){
    await tap('#fleet')
    await tap('#enableFleet')
    await wait(()=>!document.querySelector('#panel').open&&!document.querySelector('#launch').disabled)
  }
  if(manual||fleet){
    await tap('#blueprints')
    await page.getByRole('button',{name:/Sagar 01/}).click()
    await wait(()=>JSON.parse(window.render_game_to_text()).design.payload===1)
  }else await page.selectOption('#goal','10')
  await active('#launch')
  assert.equal((await frame()).goal,10)
  assert.equal((await frame()).design.payload,1)
  await start()
  await frame(700000)
  await active('#homeOpen')
  const parking=await shot('orbit')
  assert.ok(parking.state.inserted&&!parking.won)
  await tap('#homeOpen')
  await active('#fireHome')
  const proposed=await shot('plan')
  assert.equal(proposed.forecast.phase,'recovered')
  assert.deepEqual(proposed.state,parking.state)
  await page.fill('#homeDelay','1')
  assert.ok(await page.locator('#fireHome').isDisabled())
  await page.fill('#homeDelay','1800')
  await active('#fireHome')
  const miss=await shot('landfall')
  assert.equal(miss.forecast.capsule.mode,'landfall')
  assert.match(miss.report,/land/i)
  await tap(delay?'#latePass':'#earlyPass')
  await active('#fireHome')
  const fixed=await shot('confirmed')
  assert.equal(fixed.forecast.phase,'recovered')
  if(delay)assert.ok(fixed.forecast.capsule.longitude>55&&fixed.forecast.capsule.longitude<75)
  else assert.deepEqual(fixed.forecast,proposed.forecast)
  await tap('#fireHome')
  await wait(()=>!document.querySelector('#panel').open)
  await active('#separateCM')
  const retro=await shot('retro')
  assert.ok(retro.paused&&retro.state.burn.status==='complete')
  assert.equal(retro.state.tick,fixed.forecast.capsule.release)
  await tap('#separateCM')
  await frame()
  await active('#homeNext')
  const release=await shot('release')
  assert.ok(release.paused&&release.state.capsule.mode==='coast')
  assert.equal(release.state.mass,4900)
  assert.ok(!release.scene.units.includes(99))
  const gate=async name=>{
    await active('#homeNext')
    await tap('#homeNext')
    await page.waitForFunction(n=>JSON.parse(window.render_game_to_text()).state.capsule.mode===n,name)
    const s=await shot(name)
    assert.ok(s.paused)
    const overlap=await page.evaluate(()=>{
      const rect=id=>document.querySelector(id).getBoundingClientRect()
      const keys=rect('#entryKeys'),lens=rect('#cameras')
      return keys.top<lens.bottom&&keys.right>lens.left&&keys.left<lens.right
    })
    assert.ok(!overlap)
    return s
  }
  const entry=await gate('entry')
  if(manual){
    await press('d')
    assert.equal((await frame()).state.capsule.target,15)
    await press('a')
    assert.equal((await frame()).state.capsule.target,0)
    await tap('#chuteAuto')
    assert.equal((await frame()).state.capsule.automatic,false)
  }
  const hot=await gate('hot')
  assert.ok(hot.state.capsule.heat>=180000)
  assert.ok(hot.scene.capsule.glow)
  await press('v')
  await shot('horizon')
  await press('v')
  await shot('mounted')
  await page.selectOption('#camera','chase')
  await page.locator('#view').focus()
  await press('F2')
  assert.ok((await shot('photo')).photo)
  await press('F2')
  if(!fleet&&!manual)assert.deepEqual((await resume()).state,hot.state)
  await gate('braking')
  if(manual){
    const step=async tick=>{
      const before=await frame()
      assert.ok(before.paused)
      await tap('#pause')
      await frame((tick-before.state.tick)*50)
      await tap('#pause')
      assert.equal((await frame()).state.tick,tick)
    }
    await step(fixed.forecast.capsule.drogues)
    await active('#openCanopy')
    await tap('#openCanopy')
    assert.ok((await frame()).state.capsule.drogues>0)
    if(!fail)await step(fixed.forecast.capsule.mains)
    await tap('#openCanopy')
    assert.equal((await frame()).state.capsule.failure,fail)
    if(fail){
      await tap('#homeNext')
      await wait(()=>document.querySelector('#panel').open)
      const crash=await shot('failure')
      assert.equal(crash.state.phase,'impact')
      assert.ok(!crash.won)
      await tap('#returnRetry')
      await wait(()=>!document.querySelector('#panel').open)
      assert.deepEqual((await frame()).state,parking.state)
      return
    }
  }else{
    assert.equal((await gate('drogues')).scene.capsule.sails,2)
    assert.equal((await gate('mains')).scene.capsule.sails,3)
  }
  const near=await gate('final')
  assert.ok(near.state.height<=150&&near.state.height>145)
  const wet=await gate('water')
  assert.ok(wet.scene.capsule.spray>0&&wet.scene.capsule.sails===0)
  assert.ok(wet.state.capsule.contactVertical< -6&&wet.state.capsule.hang>20)
  const splash=await gate('splash')
  assert.ok(splash.won&&splash.scene.capsule.water)
  assert.ok(splash.state.capsule.steady>=100&&splash.state.capsule.heel<=20)
  assert.ok(splash.scene.capsule.bags>=3)
  const same=structuredClone(splash.state)
  if(manual)same.capsule.automatic=true
  assert.deepEqual(same,fixed.forecast)
  if(!reference)reference=same
  else assert.deepEqual(same,reference)
  if(!fleet){
    await press('Escape')
    await wait(()=>document.querySelector('#panel').open)
    await shot('log')
    await page.reload()
    await ready()
    await tap('#blueprints')
    await page.getByRole('button',{name:'View splash',exact:true}).click()
    await wait(()=>JSON.parse(window.render_game_to_text()).playing)
    assert.deepEqual((await frame()).state,splash.state)
    await tap('#blueprints')
    await tap('#returnRetry')
    await wait(()=>!document.querySelector('#panel').open)
    assert.deepEqual((await frame()).state,parking.state)
  }
  console.log(tag,entry.state.tick,splash.state.tick,splash.state.capsule.longitude,splash.state.capsule.contactVertical,'m/s')
})
