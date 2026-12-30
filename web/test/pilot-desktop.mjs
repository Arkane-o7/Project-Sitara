import assert from 'node:assert/strict'
import {play} from './workshop-pilot.mjs'

await play(async({page,frame,tap,shot,press,wait,tag,width})=>{
  await tap('#bayOpen')
  await wait(()=>JSON.parse(window.render_game_to_text()).bay?.valid)
  await tap('#handLaunch')
  await wait(()=>JSON.parse(window.render_game_to_text()).playing)
  const start=await shot('first')
  const visible=id=>page.isVisible('#'+id)
  assert.ok(await visible('compactRow'),'desktop control rack needed')
  for(const item of ['ball','throttle','lockPose','jets','stageRack','phaseHint','steering','moreData','velocityFrame','pause'])
    assert.ok(await visible(item),item+' needs to stay visible')
  const panel=async name=>{
    assert.ok(await visible(name))
    for(const id of ['steering','stability','power'])if(id!==name)assert.equal(await visible(id),false)
    const bad=await page.evaluate(()=>{
      const fail=[],all=[]
      const hull=JSON.parse(window.render_game_to_text()).scene.fuselage
      if(hull)all.push(['vehicle',hull])
      for(const el of document.querySelectorAll('#telemetry,#clockDock,#time,#timeControls,#mapSwitch,#cameras,#progressBox,#moreData,#orbitData,#energyLine,#stageRack,#release,#ball,#leverDock,#stabilityDock,#phaseHint,#compactRow,#steering,#power,#stability,#velocityFrame,#nav button,#home')){
        const r=el.getBoundingClientRect()
        if(!r.width||!r.height)continue
        if(r.left<-.5||r.top<-.5||r.right>innerWidth+.5||r.bottom>innerHeight+.5)fail.push(el.id+' off-screen')
        for(const [id,b] of all){
          const dx=Math.min(b.right,r.right)-Math.max(b.left,r.left)
          const dy=Math.min(b.bottom,r.bottom)-Math.max(b.top,r.top)
          if(dx>4&&dy>4)fail.push(el.id+' × '+id+' '+Math.ceil(dx)+'×'+Math.ceil(dy))
        }
        all.push([el.id,r])
      }
      for(const b of document.querySelectorAll('#flight button,#flight input,#flight select')){
        if(!b.clientWidth)continue
        const r=b.getBoundingClientRect()
        const p=document.elementFromPoint(r.x+r.width/2,r.y+r.height/2)
        if(!b.contains(p))fail.push((b.id||b.innerText)+' covered by '+p?.id)
      }
      return fail
    })
    assert.deepEqual(bad,[],tag+' '+name+' '+JSON.stringify(bad))
  }
  assert.equal(await visible('energyLine'),false)
  await tap('#moreData')
  assert.equal(await visible('energyLine'),true)
  await panel('steering')
  assert.equal((await frame()).state.tick,start.state.tick)
  await shot('readings')
  await tap('#moreData')
  await tap('#compactAttitude')
  await panel('stability')
  await tap('#fine')
  await tap('#jets')
  assert.equal((await frame()).state.stick.jets,false)
  await tap('#jets')
  await tap('#compactPower')
  await panel('power')
  await shot('power')
  await tap('#cut')
  assert.equal(await page.inputValue('#throttle'),'0')
  await tap('#full')
  assert.equal(await page.inputValue('#throttle'),'100')
  await tap('#compactSteer')
  await tap('#pause')
  await frame(3000)
  await press('w')
  const s=await frame(300)
  assert.ok(s.state.pitch<90)
  await shot('fly')
  await panel('steering')
  await press('p')
  const stop=await frame()
  assert.ok(stop.paused)
  await page.setViewportSize({width:840,height:568})
  await frame()
  await page.locator('#power #throttle').waitFor({state:'visible',timeout:1800})
  assert.ok(await page.isVisible('#power #throttle'))
  await page.setViewportSize({width,height:720})
  await frame()
  await page.locator('#leverDock #throttle').waitFor({state:'visible',timeout:1800})
  assert.ok(await page.isVisible('#leverDock #throttle'))
  assert.equal((await frame()).state.tick,stop.state.tick)
  await panel('steering')
  console.log(tag,'control groups, numeric data, stable resizing and unobstructed vehicle')
})
