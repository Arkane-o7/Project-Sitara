// Normal worker clock and real browser input. No scripted physics or injected state.
import {openBrowser} from './browser.mjs'
import assert from 'node:assert/strict'
import {mkdir} from 'node:fs/promises'
const base=process.env.BASE??'http://127.0.0.1:4185'
const out=process.env.ART??'../artifacts/verify/manoeuvre-live'
await mkdir(out,{recursive:true})
const tilt=process.env.PLANE_BURN==='1'
const browser=await openBrowser()
try{
  for(const tag of ['gl','gpu']){
    if(process.env.ONLY&&!process.env.ONLY.split(',').includes(tag))continue
    const page=await browser.newPage({viewport:{width:1280,height:800},reducedMotion:'reduce'})
    const errors=[]
    page.on('pageerror',e=>errors.push(e.message))
    page.on('console',m=>{if(m.type()==='error')errors.push(m.text())})
    page.setDefaultTimeout(18000)
    const node=id=>page.locator('#'+id)
    const key=k=>page.keyboard.press(k)
    const read=()=>page.evaluate(()=>JSON.parse(window.render_game_to_text()))
    const ready=()=>page.waitForFunction(()=>window.render_game_to_text&&document.querySelector('#loading').hidden)
    const gate=expected=>page.waitForFunction(g=>{
      const {state:s,map}=JSON.parse(window.render_game_to_text())
      return map?.manoeuvre?.gate===g&&map.manoeuvre.tick===s.tick&&!document.querySelector('#arcExecute').disabled
    },expected)
    const firing=()=>page.waitForFunction(()=>{
      const {state:s}=JSON.parse(window.render_game_to_text())
      return s.manoeuvre?.running&&s.thrust>0&&s.manoeuvre.dv>.05
    })
    const snap=name=>page.screenshot({path:out+'/'+tag+'-'+name+'.png'})
    try{
      await page.goto(base+'/flight.html?mute&probe'+(tag==='gl'?'&backend=gl&quality=low':''))
      await ready()
      await key('p')
      await node('phaseFly').click()
      await node('planOrbit').waitFor()
      await key('v')
      await gate('point')
      if(tilt){
        await key('q')
        await page.waitForFunction(()=>JSON.parse(window.render_game_to_text()).map?.manoeuvre?.plane?.tilt>0)
        await gate('point')
      }
      await node('arcTime').focus()
      for(const k of ['Home','End','ArrowLeft','ArrowLeft','ArrowRight'])await key(k)
      await page.waitForFunction(()=>JSON.parse(window.render_game_to_text()).map?.manoeuvre?.seconds===119)
      await node('arcPro').click()
      await key('Enter')
      await page.waitForFunction(mode=>JSON.parse(window.render_game_to_text()).state.steering.mode===mode,tilt?'normal':'track')
      await key('2')
      await gate('ready')
      await key('1')
      await gate('ready')
      const locked=await read()
      assert.equal(locked.map.manoeuvre.seconds,119)
      assert.equal(!!locked.map.manoeuvre.plane,tilt)
      await snap('ready')
      await key('Enter')
      await firing()
      const ignited=await read()
      assert.equal(ignited.state.manoeuvre.seconds,119)
      assert.equal(ignited.state.rate,1)
      if(tilt)assert.ok(ignited.state.manoeuvre.plane.currentTilt>0)
      await key('4')
      await node('cutOrbit').waitFor()
      await key('F2')
      await page.waitForFunction(()=>JSON.parse(window.render_game_to_text()).capture.photo)
      const photo=await read()
      assert.ok(photo.state.manoeuvre.running)
      await snap('photo')
      assert.equal((await read()).state.tick,photo.state.tick)
      await key('Escape')
      await node('cutOrbit').waitFor()
      await key('F5')
      await page.locator('#notice[data-saved="true"]').waitFor()
      const saved=await read()
      // On resume the clock waits for a rendered frame. Sample control
      // visibility for every intervening frame, including the instant
      // the underlying command becomes available on the restored craft.
      await page.addInitScript(()=>{
        window.openingFrames=[]
        let finished=false
        const observe=()=>{
          const loading=document.querySelector('#loading'),cut=document.querySelector('#cutOrbit')
          if(loading&&!loading.hidden&&cut&&!cut.hidden&&cut.getClientRects().length){
            const r=cut.getBoundingClientRect()
            window.openingFrames.push({visible:getComputedStyle(cut).visibility,
              hit:document.elementFromPoint(r.x+r.width/2,r.y+r.height/2)?.id})
          }
          if(!finished)requestAnimationFrame(observe)
        }
        window.endOpeningCheck=()=>{finished=true}
        requestAnimationFrame(observe)
      })
      await page.reload()
      await ready()
      await node('resume').click()
      await firing()
      await node('cutOrbit').waitFor()
      const opening=await page.evaluate(()=>({
        loading:!document.querySelector('#loading').hidden,
        focus:document.activeElement?.id,frames:window.openingFrames
      }))
      await page.evaluate(()=>window.endOpeningCheck())
      console.log(tag,'resume',opening)
      assert.ok(!opening.loading&&opening.frames.every(f=>f.visible!=='visible'&&f.hit!=='cutOrbit'),
        'An active flight button is exposed before the clock and keyboard open')
      const loaded=await read()
      assert.equal(loaded.state.manoeuvre.start,saved.state.manoeuvre.start)
      assert.equal(loaded.state.manoeuvre.apogee,saved.state.manoeuvre.apogee)
      assert.ok(Math.abs(Number(loaded.state.tick)-Number(saved.state.tick))<40)
      await key('Space')
      await page.waitForFunction(()=>JSON.parse(window.render_game_to_text()).state.paused)
      const paused=await read()
      await snap('paused')
      assert.deepEqual((await read()).state,paused.state)
      assert.ok(await node('cutOrbit').isDisabled())
      await key('Space')
      await page.waitForFunction(t=>Number(JSON.parse(window.render_game_to_text()).state.tick)>Number(t)+3,paused.state.tick)
      await key('Enter')
      await page.waitForFunction(()=>JSON.parse(window.render_game_to_text()).state.manoeuvre?.reason==='pilot')
      const off=await read()
      assert.equal(off.state.thrust,0)
      if(tilt){
        const p=off.state.manoeuvre.plane
        assert.ok(p.actualTilt>=loaded.state.manoeuvre.plane.currentTilt&&p.actualTilt<p.tilt)
        assert.equal(off.state.steering.mode,'normal')
      }
      assert.ok(off.state.mass<loaded.state.mass)
      await key('F8')
      await page.waitForFunction(()=>!!JSON.parse(window.render_game_to_text()).replay)
      assert.ok(await node('planOrbit').isHidden())
      await key('F8')
      await page.waitForFunction(()=>!JSON.parse(window.render_game_to_text()).replay)
      assert.deepEqual((await read()).state.manoeuvre,off.state.manoeuvre)
      assert.deepEqual(errors,[])
      console.log(tag,'locked',locked.state.tick,'lit',ignited.state.manoeuvre.start,'saved',saved.state.tick,
        'loaded',loaded.state.tick,'cut',off.state.manoeuvre.stop,off.state.manoeuvre.dv.toFixed(4),'m/s')
    }finally{await page.close()}
  }
}finally{await browser.close()}
