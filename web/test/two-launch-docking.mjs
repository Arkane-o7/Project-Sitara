// Sangam. Meet on one clock and deploy a real bus from each orbital vehicle.
import assert from 'node:assert/strict'
import {play} from './workshop-pilot.mjs'

let reference
await play(async({page,frame,tag,press,shot,tap,wait,start,ready,width,height,touch})=>{
  function framed(f){
    const t=f.state.twins
    const [a,b]=f.scene.saathi
    assert.ok(Math.abs(Math.hypot(...a.position.map((x,i)=>x-b.position[i]))-t.range)<1e-5)
    for(const node of [a,b]){
      const [x,y,z]=node.screen
      assert.ok(Math.abs(x)<.94&&Math.abs(y)<.94&&Math.abs(z)<1,
        tag+' satellite outside frame at '+t.age+' s '+JSON.stringify([x,y,z]))
    }
    if(t.age<=10){
      assert.ok(f.scene.formation.units.includes(102)&&!f.scene.formation.units.includes(99))
      assert.ok(f.scene.units.includes(102)&&!f.scene.units.includes(99))
      for(const part of [100,101]){
        assert.ok(f.scene.units.includes(part)&&f.scene.formation.units.includes(part))
      }
    }
  }
  const idle=()=>wait(()=>!document.querySelector('#panel').open&&!document.querySelector('#launch').disabled)
  const flying=()=>wait(()=>JSON.parse(window.render_game_to_text()).playing&&!document.querySelector('#panel').open)
  async function act(id,key){
    const btn=page.locator('#'+id+':enabled:visible')
    await btn.waitFor()
    const b=await btn.boundingBox()
    assert.ok(b&&b.x>=-.5&&b.y>=-.5&&b.x+b.width<=width+.5&&b.y+b.height<=height+.5,
      id+' clipped at '+width+'×'+height+' '+JSON.stringify(b))
    if(touch||!key)await tap('#'+id)
    else{
      await page.locator('#view').focus()
      return press(key)
    }
    return frame()
  }
  async function restore(id){
    await page.reload()
    await ready()
    await tap('#fleet')
    await tap('#ship'+id)
    await flying()
    return frame()
  }
  assert.equal(await page.locator('#goal option[value="12"]').count(),1,'Missing two-flight docking mission')
  await page.selectOption('#goal','12')
  await idle()
  await shot('design')
  for(const launch of [1,2]){
    assert.equal((await frame()).design.payload,6)
    await start()
    const orbit=await frame(700000)
    assert.ok(orbit.paused&&!orbit.won)
    assert.equal(orbit.fleet.active,launch)
    await act('meetStart')
    if(launch===1)await idle()
  }
  await tap('#meet1')
  await page.waitForFunction(()=>document.querySelector('#flyMeet')?.disabled===false,null,{timeout:40000})
  const forecast=await shot('plan')
  assert.equal(forecast.meeting.gap,225)
  await tap('#flyMeet')
  await flying()
  let arrived=await frame()
  for(let i=0;i<10&&arrived.state.meeting.mode!=='complete';i++)arrived=await act('meetNext','n')
  assert.ok(arrived.state.meeting.matched&&arrived.paused&&!arrived.won)
  await shot('formation')
  const readyPair=await act('meetStart','Enter')
  assert.equal(readyPair.fleet.clock,arrived.fleet.clock+800)
  assert.ok(readyPair.state.pairReady&&!readyPair.won)
  await shot('aligned')
  const released=await act('meetStart','Enter')
  assert.equal(released.mode,'chase')
  assert.ok(released.state.twins.twoLaunch&&released.paused&&!released.won)
  assert.equal(released.state.twins.age,0)
  assert.equal(released.fleet.ships[0].busLink,2)
  assert.equal(released.fleet.ships[1].busLink,1)
  framed(await shot('released'))
  await page.locator('#view').focus()
  await press('Space')
  const open=await frame(3000)
  assert.equal(open.state.twins.age,3)
  assert.equal(open.state.twins.wing,0)
  await press('Space')
  framed(await shot('opening'))
  if(await page.isVisible('#notice')){
    const box=await page.locator('#notice').boundingBox()
    for(const sel of ['#fleet','#timeControls']){
      const panel=await page.locator(sel).boundingBox()
      if(panel)assert.ok(box.y>=panel.y+panel.height||box.x>=panel.x+panel.width||
        box.y+box.height<=panel.y||box.x+box.width<=panel.x,sel+' under release message on '+tag)
    }
  }
  const next=()=>act('pairNext','n')
  const clear=await next()
  assert.equal(clear.state.twins.age,10)
  assert.equal(clear.state.twins.cue,'fifty')
  assert.ok(clear.state.twins.wing>.7)
  framed(await shot('turn'))
  const fifty=await next()
  assert.ok(fifty.state.twins.gap<=50&&fifty.state.twins.gap>49.98)
  framed(await shot('fifty'))
  const waiting=await next()
  assert.equal(waiting.state.twins.mode,'holding')
  assert.ok(Math.abs(waiting.state.twins.gap-15)<.02&&!waiting.won)
  framed(await shot('station'))
  const instrument=await page.locator('#instruments').boundingBox()
  const [x,y]=waiting.scene.saathi[0].screen
  const left=(x+1)*width*.5-(instrument.x+instrument.width)
  const top=(1-y)*height*.5-(instrument.y+instrument.height)
  assert.ok(Math.max(left,top)>=Math.min(width,height)*.075,
    'Instrument crowds satellite on '+tag+' with '+Math.max(left,top).toFixed(1)+' px')
  if(process.env.RELOAD==='1')assert.deepEqual((await restore(2)).fleet,waiting.fleet)
  assert.equal((await act('dock','Enter')).state.twins.mode,'approach')
  const three=await next()
  assert.ok(Math.abs(three.state.twins.gap-3)<.02)
  framed(await shot('three'))
  await page.locator('#view').focus()
  await press('F2')
  const photo=await shot('photo')
  assert.ok(photo.photo)
  assert.deepEqual(photo.fleet,three.fleet)
  await press('F2')
  await next()
  const final=await next()
  assert.ok(final.state.twins.gap<=.1&&final.state.twins.gap>.099)
  await shot('final')
  if(process.env.LENS==='1'){
    await page.locator('#view').focus()
    assert.equal((await press('v')).mode,'track')
    assert.equal((await press('v')).mode,'mounted')
    const face=await shot('sensor')
    assert.deepEqual(face.fleet,final.fleet)
  }
  const captured=await next()
  assert.equal(captured.state.twins.mode,'latched')
  assert.equal(captured.won,false)
  const locked=await next()
  assert.equal(locked.state.twins.mode,'docked')
  assert.ok(locked.won)
  assert.ok(locked.state.twins.contactSpeed>0&&locked.state.twins.contactSpeed<.03)
  if(process.env.LENS==='1'){
    await shot('sensor-locked')
    await page.locator('#view').focus()
    await press('4')
    await press('4')
  }
  await shot('locked')
  if(reference)assert.deepEqual(locked.fleet,reference)
  else reference=locked.fleet
  await act('sendA')
  await page.locator('#view').focus()
  await press('Space')
  const power=await frame(20000)
  assert.ok(power.state.twins.received>.59)
  await press('Space')
  if(process.env.RELOAD==='1'){
    const first=await restore(1)
    assert.ok(first.won&&first.state.busLink===2&&!first.state.twins)
    await shot('spent')
    const resumed=await restore(2)
    assert.deepEqual(resumed.fleet,power.fleet)
    assert.ok(resumed.won)
  }
  await act('undock')
  const separated=await next()
  assert.ok(separated.won&&Math.abs(separated.state.twins.gap-3)<.02)
  console.log(tag,'two launches',arrived.state.tick,'hold',waiting.state.twins.gap,
    'dock',locked.state.twins.contactSpeed,'delivered',power.state.twins.received,'Wh, backed away, instrument margin',Math.max(left,top).toFixed(1))
})
