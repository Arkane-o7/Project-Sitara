// Tap only the game's output in an isolated, muted browser. No microphone.
import {openBrowser} from './browser.mjs'
import assert from 'node:assert/strict'
const base=process.env.BASE??'http://127.0.0.1:4598'
const browser=await openBrowser()
try{
  const page=await browser.newPage({viewport:{width:1280,height:720},reducedMotion:'reduce'})
  const errors=[]
  page.on('pageerror',e=>errors.push(e.message))
  page.setDefaultTimeout(75000)
  await page.addInitScript(()=>{
    const connect=AudioNode.prototype.connect,start=AudioBufferSourceNode.prototype.start
    window.pulses=[]
    AudioBufferSourceNode.prototype.start=function(...args){
      window.pulses.push(Math.round(this.buffer.duration*1000))
      return start.apply(this,args)
    }
    AudioNode.prototype.connect=function(target,...args){
      if(target===this.context.destination){
        const meter=this.context.createAnalyser()
        meter.fftSize=4096
        connect.call(this,meter)
        const a=new Float32Array(meter.fftSize)
        window.gameAudio=this.context
        window.energy=()=>{
          meter.getFloatTimeDomainData(a)
          return Math.sqrt(a.reduce((t,x)=>t+x*x,0)/a.length)
        }
      }
      return connect.call(this,target,...args)
    }
  })
  const toggle=page.locator('[data-game-sound]:visible')
  const tap=async state=>{
    assert.equal(await toggle.getAttribute('aria-pressed'),String(!state))
    await toggle.click()
    // AudioContext.resume resolves asynchronously after an interruption.
    await page.locator('[data-game-sound][aria-pressed="'+state+'"]:visible').waitFor({timeout:3000})
    assert.equal(await toggle.getAttribute('aria-pressed'),String(state))
  }
  const pulses=()=>page.evaluate(()=>window.pulses)
  const url=path=>base+path+'?probe&meter&quality=low&backend=gl'
  await page.goto(url('/flight.html'))
  const sustained=async name=>{
    await page.waitForTimeout(600) // past button and confirmation transients
    const rms=await page.evaluate(()=>window.energy?.()??0)
    console.log(name,'RMS',rms)
    assert.ok(rms>.003&&rms<.12,name+' must be audible without clipping')
  }
  await tap(true) // first speaker click on a fresh profile must start playback
  await sustained('Menu')
  await tap(false)
  await page.waitForFunction(()=>window.energy()===0)
  await page.reload()
  await page.click('#motion')
  assert.equal(await page.evaluate(()=>window.energy?.()??0),0,'saved mute survives ordinary input')
  await tap(true)
  await page.waitForFunction(()=>window.energy?.()>.01)
  await page.click('#firstFlight')
  await page.locator('#lessonGo').waitFor()
  await sustained('Waiting for countdown')
  await page.keyboard.press('F7')
  const air=page.getByLabel('Ambience',{exact:true})
  await air.press('Home')
  await page.waitForFunction(()=>window.energy()<.00001,null,{timeout:5000})
  await air.press('End')
  await sustained('Restored ambience')
  await page.click('#close')
  await page.evaluate(()=>window.pulses.length=0)
  await page.click('#lessonGo')
  await page.waitForFunction(()=>JSON.parse(window.render_game_to_text()).state.met>=-4.55)
  const vent=await page.evaluate(()=>JSON.parse(window.render_game_to_text()).audio.stats.rms)
  console.log('Pad RMS',vent)
  assert.ok(vent>0)
  await page.waitForFunction(()=>JSON.parse(window.render_game_to_text()).state.met>=1)
  const heard=await pulses()
  console.log('Launch cues in ms',heard)
  assert.equal(heard.filter(t=>t===90).length,4)
  assert.equal(heard.filter(t=>t===180).length,1)
  await page.waitForFunction(()=>window.energy()>.01)
  console.log('Engine RMS',await page.evaluate(()=>window.energy()))
  await tap(false)
  await page.waitForFunction(()=>window.energy()===0)
  await page.keyboard.press('m')
  await page.waitForFunction(()=>window.energy()>.01)
  await page.keyboard.press('F7')
  await page.getByLabel('Interface',{exact:true}).waitFor()
  await page.getByRole('button',{name:'Test sound'}).click()
  assert.ok((await pulses()).includes(250))
  await page.click('#close')
  await page.goto(url('/hangar.html')+'&parts')
  await page.locator('#kit-payload-0').click()
  await sustained('Hangar')
  await page.waitForFunction(()=>window.pulses.includes(230))
  console.log('Assembly cues in ms',await pulses())
  await tap(false)
  await page.waitForFunction(()=>window.energy()===0)
  if(['localhost','127.0.0.1'].includes(new URL(base).hostname)){
    // Block only this local test page's mixer. The first ordinary interaction
    // should start the independent ambience and the settings panel can retry.
    await tap(true)
    await page.route('**/mixer.wasm',r=>r.fulfill({status:503,body:'blocked'}))
    await page.goto(url('/flight.html'))
    await page.click('#firstFlight')
    await page.locator('#lessonGo').waitFor()
    await page.waitForFunction(()=>JSON.parse(window.render_game_to_text()).audio.problem)
    await sustained('Standby without flight mixer')
    await page.keyboard.press('F7')
    await page.unroute('**/mixer.wasm')
    await page.getByRole('button',{name:'Retry audio'}).click()
    await page.waitForFunction(()=>JSON.parse(window.render_game_to_text()).audio.ready)
    await page.click('#close')
    await page.evaluate(()=>window.gameAudio.suspend())
    await page.waitForFunction(()=>document.querySelector('#hud [data-game-sound]').getAttribute('aria-pressed')==='false')
    await tap(true)
    await sustained('Resumed after interruption')
  }
  assert.deepEqual(errors,[])
}finally{await browser.close()}
