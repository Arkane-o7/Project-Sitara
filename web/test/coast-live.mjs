// Check the worker under wall time. No offline clock or state injection.
import assert from 'node:assert/strict'
import {mkdir,writeFile} from 'node:fs/promises'
import {openBrowser} from './browser.mjs'
import {checkLayout} from './pilot-layout.mjs'

const base=process.env.BASE??'http://127.0.0.1:4185'
const out=process.env.ART??'../artifacts/verify/coast-live'
const browser=await openBrowser()
try{
  await mkdir(out,{recursive:true})
  for(const tag of process.env.ONLY?.split(',')??['gl','gpu']){
    const page=await browser.newPage({viewport:tag==='gl'?{width:1280,height:720}:{width:1440,height:900}})
    const errors=[]
    page.on('pageerror',e=>errors.push(e.message))
    page.on('console',e=>{if(e.type()==='error')errors.push(e.text())})
    const id=n=>page.locator('#'+n)
    const key=k=>page.keyboard.press(k)
    const read=()=>page.evaluate(()=>JSON.parse(window.render_game_to_text()))
    const ready=()=>page.waitForFunction(()=>window.render_game_to_text&&document.querySelector('#loading').hidden)
    const shot=async name=>{
      await page.screenshot({path:out+'/'+tag+'-'+name+'.png'})
      await checkLayout(page,tag+' '+name)
    }
    const atMap=async()=>{
      await key('4')
      await id('mapCoast').waitFor()
      await key('j')
      await id('coastPane').waitFor()
    }
    try{
      await page.goto(base+'/flight.html?probe&mute'+(tag==='gl'?'&backend=gl&quality=low':''))
      await ready()
      await key('p')
      await id('phaseFly').click()
      await id('planOrbit').waitFor()
      await key('1')
      await page.waitForFunction(()=>JSON.parse(window.render_game_to_text()).state.rate===1)
      await atMap()
      await id('coastHigh').click()
      await id('coastAt').click()
      await key('Enter')
      await page.waitForFunction(()=>!!JSON.parse(window.render_game_to_text()).state.coastEnd)
      const running=await read(),target=running.state.coastEnd
      assert.equal(running.state.rate,1000)
      await key('Space')
      await page.waitForFunction(()=>JSON.parse(window.render_game_to_text()).state.paused)
      const paused=await read()
      assert.equal(paused.state.coastEnd,target)
      await shot('pause')
      await key('F5')
      await page.locator('#notice[data-saved="true"]').waitFor()
      const saved=await read()
      assert.equal(paused.state.tick,saved.state.tick)
      await page.reload()
      await ready()
      await id('resume').click()
      await page.waitForFunction(()=>!!JSON.parse(window.render_game_to_text()).state.coastEnd)
      await ready()
      const loaded=await read()
      assert.deepEqual(loaded.state,saved.state)
      if(loaded.mode!=='map')await key('4')
      await id('mapCoast').click()
      await id('coastPane').waitFor()
      await id('coastExecute').click()
      await page.waitForFunction(()=>!JSON.parse(window.render_game_to_text()).state.coastEnd)
      const cancel=await read()
      assert.equal(cancel.state.requested,1)
      assert.equal(cancel.state.tick,paused.state.tick)
      await key('Space')
      await page.waitForFunction(()=>JSON.parse(window.render_game_to_text()).state.rate===1)
      await id('coastSouth').click()
      await id('coastEarly').click()
      const preview=await read(),from=Number(preview.state.tick)
      const mark=preview.map.plan.marks.find(m=>m.kind==='south')
      assert.ok(mark.offset>245)
      const expected=from+Math.floor(mark.offset*20)-4800
      const start=performance.now()
      await id('coastExecute').click()
      await page.waitForFunction(()=>!!JSON.parse(window.render_game_to_text()).state.coastEnd)
      const armed=await read()
      assert.ok(Math.abs(Number(armed.state.coastEnd)-expected)<=1)
      await id('coastBurn').waitFor({timeout:30000})
      const duration=(performance.now()-start)/1000
      const arrival=await read()
      const event=arrival.events.find(e=>e.kind==='coast-arrived')
      assert.equal(event.tick,armed.state.coastEnd)
      assert.equal(arrival.state.rate,1)
      assert.ok(Math.abs(Number(arrival.state.tick)-expected)<40)
      assert.ok(duration>(mark.offset-240)/1000-.1)
      await shot('arrival')
      await id('coastBurn').click()
      await id('arcTilt').click()
      const gate=mode=>page.waitForFunction(m=>{
        const {map}=JSON.parse(window.render_game_to_text())
        return map?.manoeuvre?.plane&&map.manoeuvre.gate===m
      },mode)
      await gate('point')
      await id('arcExecute').click()
      await key('2')
      await gate('ready')
      await key('1')
      await gate('ready')
      const locked=await read()
      assert.ok(locked.map.manoeuvre.plane.inclination<locked.map.manoeuvre.plane.coast)
      // Back to the map with the target held. Use the other timing
      // mode for a second approach after the pointing interlock clears.
      await key('v')
      await id('mapCoast').click()
      await id('coastSouth').click()
      await id('coastAt').click()
      await page.waitForFunction(()=>!document.querySelector('#coastExecute').disabled)
      const near=await read()
      assert.ok(near.map.plan.marks[0].kind==='south')
      const crossing=Number(near.state.tick)+Math.floor(near.map.plan.marks[0].offset*20)
      await key('Enter')
      await page.waitForFunction(n=>JSON.parse(window.render_game_to_text()).events.filter(e=>e.kind==='coast-arrived').length===n,2)
      const exact=await read()
      assert.equal(exact.state.rate,1)
      assert.ok(Math.abs(Number(exact.events.findLast(e=>e.kind==='coast-arrived').tick)-crossing)<=1)
      await id('coastBurn').click()
      await gate('ready')
      const armedPole=await read()
      assert.ok(armedPole.map.manoeuvre.plane.inclination<armedPole.map.manoeuvre.plane.coast)
      await key('Enter')
      await page.waitForFunction(()=>{
        const a=JSON.parse(window.render_game_to_text()).state.manoeuvre
        return a?.running&&a.dv>.8&&a.plane.currentTilt>0
      })
      const lit=await read()
      assert.equal(lit.state.rate,1)
      await key('4')
      await id('cutOrbit').waitFor()
      await key('F2')
      await page.waitForFunction(()=>JSON.parse(window.render_game_to_text()).capture.photo)
      const photo=await read()
      assert.ok(photo.state.manoeuvre.running)
      await key('Escape')
      await id('cutOrbit').waitFor()
      await key('Enter')
      await page.waitForFunction(()=>JSON.parse(window.render_game_to_text()).state.manoeuvre?.reason==='pilot')
      const cut=await read(),outcome=cut.state.manoeuvre.plane
      assert.ok(outcome.actualInclination<outcome.actualCoast)
      assert.equal(cut.events.filter(e=>e.kind==='coast-arrived').length,2)
      assert.equal(cut.events.filter(e=>e.kind==='coast-cancelled').length,1)
      assert.deepEqual(errors,[])
      const trace={target,paused:paused.state.tick,loaded:loaded.state.tick,from,expected,stop:event.tick,duration,
        met:arrival.state.met,locked:locked.state.tick,crossing,ready:armedPole.state.tick,lit:lit.state.manoeuvre.start,cut:cut.state.tick,outcome}
      await writeFile(out+'/'+tag+'.json',JSON.stringify(trace,null,2))
      console.log(tag,JSON.stringify(trace))
    }catch(e){
      await page.screenshot({path:out+'/'+tag+'-failure.png'})
      const r=await read().catch(()=>null)
      console.log(tag,errors,r?.mode,r?.state.tick,r?.state.paused,r?.state.rate,r?.state.coastEnd,r?.map?.manoeuvre?.gate)
      throw e
    }finally{await page.close()}
  }
}finally{await browser.close()}
