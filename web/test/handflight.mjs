// Only visible controls and the normal worker. The clock advances via the game.
import assert from 'node:assert/strict'
import {play} from './workshop-pilot.mjs'

await play(async({tag,page,touch,press,tap,wait,shot,frame,resume})=>{
  const step=async (key,id)=>{if(!touch)return press(key);await tap('#'+id);return frame()}
  const inspect=async name=>{
    const snap=await shot(name)
    const bounds=await page.evaluate(()=>{
      const errors=[]
      // Pause and rate share the portrait clock row. Check the clock, data and
      // mission text against both controls, including their full touch areas.
      const portrait=matchMedia('(max-width:730px) and (min-height:501px)').matches
      const ids=['#handLaunch','#launch','#numbers','#status','#timeControls','#ball','#lesson',
        ...portrait?['#time','#telemetry','#orbitData','#progressBox']:['#instruments'],'#controls','#cameras']
      const boxes=[]
      for(const key of ids){
        let el=document.querySelector(key)
        if(!el||!el.offsetWidth)continue
        const r=el.getBoundingClientRect()
        if(r.top<-.5||r.left<-.5||r.right>innerWidth+.5||r.bottom>innerHeight+.5)
          errors.push(key+' offscreen '+JSON.stringify(r))
        for(const [other,b] of boxes)
          if(Math.min(b.right,r.right)-Math.max(b.left,r.left)>1&&Math.min(b.bottom,r.bottom)-Math.max(b.top,r.top)>1)
            errors.push(key+' covers '+other)
        boxes.push([key,r])
      }
      return errors
    })
    assert.deepEqual(bounds,[],tag+' '+name+' '+bounds.join(', '))
    return snap
  }
  assert.equal(await page.locator('#handLaunch').count(),1,'Choice to pilot at liftoff')
  await inspect('choose')
  await tap('#handLaunch')
  await wait(()=>JSON.parse(window.render_game_to_text()).playing)
  let snap=await inspect('ignition')
  assert.ok(!snap.state.assisted&&!snap.state.automatic&&snap.paused&&!snap.state.tick)
  assert.match(await page.locator('#angles').innerText(),/90°/)
  assert.doesNotMatch(await page.locator('#angles').innerText(),/270°/)
  let steps=0,turns=0,drops=0
  while(steps<65){
    const s=snap.state
    assert.equal(s.phase,'flying')
    assert.ok(!s.assisted&&!s.automatic&&snap.paused&&!s.inserted)
    if(s.period>0&&s.periapsis>=150000)break
    if(s.solids&&!s.solidFuel||!s.solids&&!s.fuel[s.active]){
      if(s.solids)assert.equal(s.boosterThrust,0)
      else assert.equal(s.thrust,0)
      await inspect('release'+drops++)
      snap=await step('Enter','stage')
      assert.ok(snap.state.mass<s.mass)
      continue
    }
    if(Math.abs(s.cue-s.target)>=.5){
      if(!turns++){
        await inspect('turn')
        const lower=await step('w','handForward')
        assert.equal(lower.state.target,87)
        assert.equal(lower.state.pitch,s.pitch)
      }
      snap=await step('r','setCue')
      // JavaScript rounds small negative angles to −0. The command is an integer.
      assert.equal(snap.state.target,Math.round(s.cue)||0)
      assert.equal(snap.state.tick,s.tick)
    }
    snap=await step('c','nextCue')
    assert.ok(snap.state.tick>s.tick)
    steps++
    if(steps===4){
      await inspect('climb')
      const cam=await press('F2')
      assert.ok(cam.photo&&!await page.locator('#ball').isVisible())
      assert.deepEqual((await press('F2')).state,snap.state)
    }
    if(steps===13){
      await inspect('upper')
      const restored=await resume()
      assert.deepEqual(restored.state,snap.state)
      assert.ok(restored.paused)
    }
  }
  assert.equal(drops,2)
  assert.ok(steps<65&&turns>10)
  const orbit=await inspect('cutoff')
  assert.ok(orbit.state.thrust>0&&orbit.won)
  const coast=await step('x','cutEngine')
  assert.equal(coast.state.lever,0)
  assert.equal(coast.state.thrust,0)
  await page.locator('#view').focus()
  await press('Space')
  const later=await frame(4000)
  assert.deepEqual(later.state.fuel,coast.state.fuel)
  assert.ok(later.state.tick>coast.state.tick&&later.state.periapsis>149000)
  await press('4')
  await inspect('map')
  assert.ok(await page.locator('#planOrbit').isVisible())
  console.log(tag,turns,'manual pitch changes,',steps,'cue stops, orbit',orbit.state.tick,orbit.state.periapsis,orbit.state.apoapsis)
})
