import assert from 'node:assert/strict'
import {play} from './workshop-pilot.mjs'
import {accepts} from '../src/workshop/fleet.ts'
import {assemble,starter,valid} from '../src/workshop/vehicle.ts'

const legacy='build 0 2 2 1 2 100 2 1 100'
assert.equal(assemble(starter()),legacy)
for(const n of [0,1,37,135,-1])assert.equal(assemble({...starter(),coreDelay:n}),legacy+(n?' light '+n:''))
for(const n of [-2,1.2,136,null,NaN,'1'])assert.ok(!valid({...starter(),coreDelay:n}))
assert.ok(!valid({...starter(),coreDelay:1,boosters:0}))
assert.ok(accepts('ignite')&&!accepts('ignite 1')&&!accepts('trial 1 1'))

await play(async({page,frame,tap,press,shot,wait,tag,start})=>{
  const built=()=>wait(()=>!document.querySelector('#launch').disabled)
  const leave=async()=>{if(await page.isVisible('#closePart'))await tap('#closePart')}
  const goBack=async()=>{
    await tap('#blueprints')
    await page.getByRole('button',{name:'Back to hangar',exact:true}).click()
    await wait(()=>!JSON.parse(window.render_game_to_text()).playing)
    await built()
  }
  await tap('#part-0')
  await page.selectOption('#coreDelay','111')
  await built()
  assert.equal(await page.locator('#coreSeconds').count(),1,'Editable timer')
  const custom=async n=>{
    await page.fill('#coreSeconds',String(n))
    await page.locator('#coreSeconds').blur()
    await built()
  }
  for(const n of [0,99.5,136]){
    await custom(n)
    assert.equal((await frame()).state.ignition.delay,111)
  }
  await custom(37)
  const modified=await shot('timer')
  assert.equal(modified.state.ignition.trigger,740)
  const room=await page.evaluate(()=>{
    const r=id=>document.querySelector(id).getBoundingClientRect()
    const top=r('#nav').bottom
    const bottom=Math.min(r('#bar').top,...['#configure','#editView'].map(id=>{
      const box=r(id)
      return box.left<innerWidth/2&&box.right>innerWidth/2?box.top:innerHeight
    }))
    const input=r('#coreSeconds')
    return {top,bottom,clear:input.top>=r('#configure').top&&input.bottom<=r('#bar').top}
  })
  const {tip,base}=modified.scene.assembly
  assert.ok(tip>=room.top&&base<=room.bottom&&base>tip,JSON.stringify({tip,base,...room}))
  assert.ok(room.clear,'Timer in view')
  await tap('#compareStarts')
  await wait(()=>document.querySelectorAll('#startTrials [data-delay]').length===6)
  const trial=page.locator('[data-delay="37"]')
  assert.equal(await trial.getAttribute('aria-current'),'true')
  await page.locator('#lookTime').focus()
  await press('ArrowRight')
  assert.match(await page.locator('#lookTime').getAttribute('aria-valuetext'),/T\+112 s/)
  await press('End')
  await press('ArrowLeft')
  assert.match(await page.locator('#lookTime').getAttribute('aria-valuetext'),/T\+770 s/)
  await shot('custom')
  await tap('#closePanel')
  await tap('#compareStarts')
  await press('Escape')
  await wait(()=>!document.querySelector('#panel').open)
  await leave()
  await tap('#part--1')
  await tap('#boosters-0')
  await built()
  assert.ok(!await page.locator('#coreDelay').count())
  const unstrapped=await frame()
  assert.equal(unstrapped.state.solids,0)
  assert.equal(unstrapped.state.ignition,undefined)
  await leave()
  await tap('#undo')
  await built()
  assert.deepEqual((await frame()).state,modified.state)
  await start()
  await frame(6000)
  await tap('#pause')
  const throttle=async v=>page.locator('#throttle').press(v)
  await throttle('Home')
  await frame()
  const off=await press('i')
  assert.equal(off.state.lever,0)
  assert.equal(off.state.ignition.trigger,740)
  assert.match(await page.innerText('#notice'),/throttle/i)
  await throttle('End')
  await frame()
  const armed=await press('i')
  assert.equal(armed.state.ignition.trigger,120)
  await tap('#pause')
  const fired=await frame(50)
  assert.ok(fired.state.thrust>0&&fired.state.ignition.first===120)
  await shot('early')
  await goBack()
  await tap('#part--1')
  await page.selectOption('#coreDelay','-1')
  await built()
  await leave()
  await tap('#handLaunch')
  await wait(()=>JSON.parse(window.render_game_to_text()).playing)
  let s=(await frame()).state
  for(let i=0;i<25&&s.tick<2220;i++){
    await press('r')
    s=(await press('c')).state
  }
  assert.equal(s.tick,2220)
  assert.equal(s.ignition.first,-1)
  await shot('decision')
  // Fly on to booster burnout. The touch control must allow separation first.
  await tap('#pause')
  await frame(24000)
  await tap('#pause')
  assert.match(await page.innerText('#stage'),/Drop boosters/)
  await tap('#stage')
  const empty=await frame()
  assert.ok(!empty.state.solids&&!empty.state.thrust&&!empty.state.assisted)
  assert.match(await page.innerText('#stage'),/Ignite/)
  assert.ok(!await page.locator('#nextCue').isVisible())
  await tap('#stage')
  await frame()
  await tap('#pause')
  const late=await frame(50)
  assert.equal(late.state.ignition.first,2700)
  assert.ok(late.state.thrust>0)
  console.log(tag,'custom timer, cancel, undo, power interlock, override, pilot pause and late start',late.state.tick)
})
