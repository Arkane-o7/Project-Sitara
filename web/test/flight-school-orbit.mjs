// A continuous, steered first flight through orbit verification.
// Use the normal worker clock commands. Manual stepping only advances time.
import assert from 'node:assert/strict'
import {mkdir,writeFile} from 'node:fs/promises'
import {openBrowser} from './browser.mjs'
const base=process.env.BASE??'http://127.0.0.1:4185'
const out=process.env.ART??'../artifacts/verify/flight-school-orbit'
await mkdir(out,{recursive:true})
const b=await openBrowser()
try{
  for(const [tag,width,height] of [['gl',1280,720],['small',320,568],['side',667,375],['gpu',1440,900]]){
    if(process.env.ONLY&&!process.env.ONLY.split(',').includes(tag))continue
    const p=await b.newPage({viewport:{width,height},reducedMotion:'reduce',hasTouch:width<800})
    const errors=[],results=[]
    p.on('pageerror',e=>errors.push(e.message))
    await p.goto(base+'/flight.html?manual&probe&mute'+(tag==='gpu'?'':'&quality=low&backend=gl'))
    await p.waitForFunction(()=>window.render_game_to_text&&document.querySelector('#loading').hidden)
    const frame=(ms=0)=>p.evaluate(async t=>{
      // A seek can replace the whole scene. Finish presenting its frame
      // before attempting a gesture on the next state.
      await window.advanceTime(t,t>0)
      return JSON.parse(window.render_game_to_text()).state
    },ms)
    const click=async id=>{await p.locator('#'+id)[width<800?'tap':'click']({timeout:4000});return frame()}
    const key=async k=>{await p.keyboard.press(k);return frame()}
    const shot=async name=>p.screenshot({path:out+'/'+tag+'-'+name+'.jpg',quality:90})
    const reach=async (tick,phase)=>{
      const start=await frame()
      const state=await frame((tick-Number(start.tick))*50)
      assert.equal(+state.tick,tick)
      assert.equal(state.phase,phase)
      const {apogee,perigee,turns,requested,rate}=state
      results.push({tick,phase,apogee,perigee,turns,requested,rate})
      await shot(phase)
      return state
    }
    await click('firstFlight')
    await click('lessonGo')
    await frame(17000)
    await p.keyboard.down('w')
    await frame(500)
    await p.keyboard.up('w')
    await frame()
    await click('lessonMap')
    await click('lessonMap')
    await click('lessonGo')
    const upper=await reach(10200,'ascent')
    assert(upper.upper&&!upper.upper.manual)
    await click('howTo')
    assert(await p.locator('#schoolGoal').isVisible())
    assert.match(await p.locator('#schoolGoal').innerText(),/horizontal speed/)
    await click('schoolReadings')
    assert.equal(await p.locator('#launchReadings').getAttribute('data-view'),'orbit')
    assert.equal((await frame()).tick,upper.tick)
    const transfer=await reach(18400,'transfer')
    assert.equal(transfer.insertion.manual,false)
    assert.match(await p.locator('#cruise').innerText(),/Fast/)
    assert.equal((await click('cruise')).requested,1000)
    const check=await reach(66000,'qualifying')
    assert(check.inBand)
    assert.match(await p.locator('#hint').innerText(),/lap/)
    assert.equal((await click('cruise')).requested,1)
    assert.equal((await click('cruise')).requested,1000)
    const orbit=await reach(185000,'orbit')
    assert(orbit.inBand&&orbit.turns>=1)
    if(tag==='small')assert((await p.locator('#procedure').boundingBox()).y>=height*.48,
      'leave the centre of the phone camera clear at orbit')
    assert.equal((await click('cruise')).requested,1)
    assert.equal(await p.locator('#cruise').isVisible(),false)
    await key('?')
    assert.match(await p.locator('#schoolGoal').innerText(),/verified/)
    await shot('help')
    await click('schoolResume')
    await click('returnOpen')
    assert(await p.locator('#returnPanel').isVisible())
    if(tag==='gl'||process.env.RECOVERY==='1'){
      const choices=p.locator('#returnChoices button')
      const choose=async label=>{
        const index=(await frame()).returnDesk.options.findIndex(o=>o.label===label&&o.enabled)
        assert(index>=0,label)
        await choices.nth(index)[width<800?'tap':'click']({timeout:4500})
        return frame()
      }
      const estimate=await choose('Find earlier pass')
      assert.equal(estimate.home.window.plan.nominalLanding.surface,'ocean')
      const approved='Approve timed return'
      // Showing a suggested step must never accept a consequential choice.
      assert.equal((await choose(approved)).home.window.consent,null)
      const signed=await choose(approved)
      assert(signed.home.window.consent&&signed.recovery.ship.assigned)
      await p.selectOption('#returnSpeed','1000')
      const plan=signed.home.window.plan
      const burn=Number(plan.at)
      await reach(burn+10,'deboost')
      await reach(burn+Math.ceil(20*plan.burn)+1,'return')
      await reach(burn+Math.round(20*plan.flight),'entry')
      let f=await frame((Math.round(20*plan.nominalLanding.afterBurn)-Math.round(20*plan.flight))*50)
      for(let i=0;i<20&&f.phase!=='afloat';i++)f=await frame(5000)
      assert.equal(f.phase,'afloat')
      assert.equal(f.sea.strike.surface,'ocean')
      await shot('afloat')
      if(width<800){
        const next=p.locator('#returnChoices button[data-next]').first()
        const r=await next.boundingBox()
        assert(r&&r.y+r.height<=height,'Recovery team must be visible without scrolling')
        await click('returnReadings')
        assert(await p.locator('#returnMeters').isVisible())
        await click('returnReadings')
        assert.equal(await p.locator('#returnMeters').isVisible(),false)
      }
      // Wait only for a live enabled step. Never inject a state or call the
      // action API in place of selecting the actual on-screen control.
      const next=async (expected,delay,stride=100)=>{
        let f=await frame(delay*50)
        for(let i=0;i<60&&!f.returnDesk.options.some(o=>o.enabled&&o.label===expected);i++)f=await frame(stride*50)
        const i=f.returnDesk.options.findIndex(o=>o.enabled&&o.label===expected)
        assert(i>=0,expected+' unavailable at '+f.tick)
        assert.equal(await choices.nth(i).getAttribute('data-next'),'true',expected)
        const count=expected.startsWith('Assist ')?f.returnDesk.options.filter(o=>o.enabled&&o.label.startsWith('Assist ')).length:1
        assert.equal(await p.locator('#returnChoices [data-next]').count(),count)
        assert.equal(await p.locator('#returnChoices [data-next][aria-disabled=true]').count(),0)
        assert((await p.locator('#returnFeedback').innerText()).includes(count>1?'occupied seat':expected))
        results.push({tick:f.tick,order:expected})
        const after=await choose(expected)
        assert.equal(after.sequence,f.sequence+1)
        return after
      }
      assert.equal((await next('Recovery team',50)).role,7)
      await next('Launch and follow',500)
      await next('Send swimmer',3000,200)
      await next('Begin tow',650)
      await shot('tow')
      await next('Transfer to ship',20000,1000)
      await next('Haul in',200,60)
      await next('Latch fixture',2500,300)
      await next('Close stern gate',0)
      await next('Drain well',360,50)
      await next('Equalize pressure',4600)
      await next('Open hatch',90,20)
      await next('Assist centre seat',40,20)
      await next('Assist left seat',500,20)
      await next('Assist right seat',500,20)
      const recovered=await frame(25000)
      assert.equal(recovered.phase,'recovered')
      assert.equal(recovered.recovery.egress.received,7)
      assert.equal(await p.locator('#returnChoices [data-next]').count(),0)
      await shot('recovered')
      results.push({tick:recovered.tick,phase:recovered.phase,received:recovered.recovery.egress.received})
      console.log(tag,'crew recovered',recovered.tick)
    }
    assert.deepEqual(errors,[])
    await writeFile(out+'/'+tag+'.json',JSON.stringify(results,null,2))
    console.log(tag,orbit.phase,orbit.turns,orbit.coastMin,orbit.coastMax)
    await p.close()
  }
}finally{await b.close()}
