import assert from 'node:assert/strict'
import {play} from './workshop-pilot.mjs'

await play(async({tag,page,tap,wait,frame,press,shot,width,height})=>{
  await tap('#bayOpen')
  await wait(()=>JSON.parse(window.render_game_to_text()).bay?.valid)
  await tap('#handLaunch')
  await wait(()=>JSON.parse(window.render_game_to_text()).playing)
  const ready=await shot('deck')
  const compact=width<750||height<510,desk=width>=1000&&height>=600
  const check=async (label)=>{
    const issues=await page.evaluate(()=>{
      const targets=['#telemetry','#time','#orbitData','#energyLine','#progressBox','#stageRack','#release','#steering','#power',
        '#stability','#velocityFrame','#ball','#phaseHint','#timeControls','#cameras','#mapSwitch','#compactRow','#leverDock','#stabilityDock','#moreData','#nav button','#home','#deckSecondary']
      const hull=JSON.parse(window.render_game_to_text()).scene.fuselage
      const boxes=hull?[['vehicle',hull]]:[]
      const errors=[]
      for(const node of document.querySelectorAll(targets.join(','))){
        const r=node.getBoundingClientRect()
        if(!r.width||!r.height)continue
        if(r.left<-.5||r.top<-.5||r.right>innerWidth+.5||r.bottom>innerHeight+.5)
          errors.push([node.id,'overflow',Math.round(r.x),Math.round(r.y),Math.round(r.bottom)])
        for(const [prior,b] of boxes){
          const overlap=(x,y,a,b)=>Math.min(y,b)-Math.max(x,a)
          const w=overlap(r.left,r.right,b.left,b.right),h=overlap(r.top,r.bottom,b.top,b.bottom)
          if(w>4&&h>4)errors.push([node.id,prior,Math.round(w),Math.round(h)])
        }
        boxes.push([node.id,r])
      }
      for(const b of document.querySelectorAll('#flight button,#flight b')){
        const r=b.getBoundingClientRect()
        if(r.width<1||r.height<1)continue
        if(b.scrollWidth>b.clientWidth+2)errors.push([b.id||b.innerText,'clipped',b.scrollWidth-b.clientWidth])
      }
      return errors
    })
    assert.deepEqual(issues,[],tag+' '+label+' '+JSON.stringify(issues))
  }
  assert.equal(ready.state.stick.mode,1)
  assert.ok(ready.scene.fuselage)
  assert.equal(await page.innerText('#pause'),'Launch')
  await check('pad')
  await tap('#velocityFrame')
  assert.equal(await page.innerText('#velocityName'),'Orbit')
  assert.equal(Number(await page.innerText('#velocityValue')),Math.round(ready.state.inertial))
  await tap('#velocityFrame')
  if(compact)await tap('#compactStages')
  await tap('#resourceToggle')
  await shot('supplies')
  assert.equal(await page.locator('.motorLine.supply').count(),2)
  await tap('#resourceToggle')
  if(compact||desk)await tap('#compactAttitude')
  await tap('#jets')
  assert.equal((await frame()).state.stick.jets,false)
  await tap('#jets')
  await tap('#lockPose')
  assert.equal((await frame()).state.stick.mode,0)
  await tap('#fine')
  await page.selectOption('#reference','2')
  assert.equal((await frame()).state.stick.mode,2)
  await page.selectOption('#reference','1')
  await tap('#pause')
  await frame(6000)
  if(compact||desk)await tap('#compactSteer')
  const toggle=page.locator('#steering .padToggle')
  if(await toggle.isVisible()){
    assert.ok(!await page.isVisible('#handForward'))
    await toggle.click()
  }
  await tap('#handForward')
  const bank=await frame(200)
  assert.ok(bank.state.pitch<90&&bank.state.stick.pitch===0)
  await shot('steer')
  await check('steering')
  if(compact||desk)await tap('#compactPower')
  await tap('#cut')
  const cut=await frame(200)
  assert.ok(cut.state.thrust===0&&cut.state.boosterThrust>0)
  await tap('#full')
  await frame(300)
  if(compact||desk)await tap('#compactSteer')
  await tap('#assist')
  assert.equal((await frame()).state.assisted,true)
  await tap('#mapSwitch')
  assert.equal((await shot('atlas')).mode,'map')
  await check('chart')
  await tap('#mapSwitch')
  await press('p')
  await press('?')
  assert.match(await page.innerText('#contents'),/Space launches/)
  await press('Escape')
  await press('F2')
  const clean=await shot('photo')
  assert.ok(clean.photo&&!await page.isVisible('#stageRack'))
  await press('Escape')
  console.log(tag,width,height,'plate, speed frame, pitch, jets, liquid cutoff, staging display, chart, help and photo')
})
