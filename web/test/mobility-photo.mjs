// Sunlit surface, pad input, clean still, save/reload, rewind and role-safe recall.
// Only the input device is emulated. Every tick and pose comes from the normal pilot.
import assert from 'node:assert/strict'
import {mkdir,writeFile} from 'node:fs/promises'
import {openBrowser} from './browser.mjs'
const base=process.env.BASE??'http://127.0.0.1:4185'
const out=process.env.ART??'../artifacts/verify/mobility-photo'
await mkdir(out,{recursive:true})
const browser=await openBrowser()
const compare=[]
try{
 for(const tag of ['gl','gpu']){
  if(process.env.ONLY&&!process.env.ONLY.split(',').includes(tag))continue
  const errors=[],notes=[]
  const page=await browser.newPage({viewport:{width:1280,height:720}})
  page.on('pageerror',e=>errors.push(e.message))
  page.on('console',e=>{if(e.type()==='error'||/validation error/i.test(e.text()))errors.push(e.text())})
  page.setDefaultTimeout(22000)
  await page.addInitScript(()=>{
    let pad=null
    Object.defineProperty(navigator,'getGamepads',{value:()=>[pad]})
    window.testPad=(keys=[])=>{
      pad={index:0,id:'Test gamepad',mapping:'standard',connected:true,axes:[0,0,0,0],
        buttons:Array.from({length:17},(_,k)=>({pressed:keys.includes(k),value:+keys.includes(k)}))}
    }
  })
  const frame=(ticks=0,buttons=[])=>page.evaluate(async({n,b})=>{
    window.testPad(b)
    await window.advanceTime(n*50,true)
    const {state,mode,eye,optics,rescue,replay,backend,driver}=JSON.parse(window.render_game_to_text())
    return {state,mode,eye,optics,rescue,replay,backend,driver}
  },{n:ticks,b:buttons})
  const key=async k=>{await page.keyboard.press(k);return frame()}
  const pad=async k=>{await frame(0,[k]);return frame()}
  const record=async (name,a)=>{
    const {state:s,mode,eye,optics,rescue}=a
    console.log(tag,name,s.tick,s.mobility?.activity??'secured',s.crew,mode,s.access.restraints)
    const snap={name,tick:s.tick,m:s.mobility,mode,eye,optics,actors:rescue.filter(p=>p.id.endsWith('1'))}
    if(tag==='gpu'&&compare.length)assert.deepEqual(snap,compare[notes.length])
    if(tag==='gl')compare.push(snap)
    notes.push(snap)
    await page.screenshot({path:out+'/'+tag+'-'+name+'.jpg',quality:91})
    assert.deepEqual(errors,[])
  }
  const home=base+'/flight.html?manual&probe&mute'+(tag==='gl'?'&quality=low&backend=gl':'&quality=high')
  try{
    await page.goto(home)
    await page.waitForFunction(()=>window.render_game_to_text&&window.advanceTime&&document.querySelector('#loading').hidden)
    await page.locator('#begin').waitFor()
    await key('p')
    await page.locator('#phasePicker').waitFor()
    await key('Enter')
    await page.waitForFunction(()=>!document.querySelector('#phasePicker').open&&document.querySelector('#loading').hidden)
    await frame()
    const orbit=await frame(66000)
    assert.equal(orbit.driver,'WebAssembly')
    assert.equal(orbit.backend,tag==='gl'?'WebGL 2':'WebGPU')
    assert.ok(orbit.state.canUnbuckle&&orbit.state.sunlit)
    // Let a newly attached controller go neutral before using its face buttons.
    assert.deepEqual((await pad(0)).state,orbit.state,'Activation must not release a restraint')
    assert.equal((await pad(0)).state.mobility.seat,1)
    assert.equal((await pad(3)).state.mobility.goal,'right')
    const drift=await frame(178)
    assert.equal(drift.state.mobility.activity,'drift')
    await record('drift',drift)
    await key('F5')
    await page.locator('#notice[data-saved=true]').waitFor()
    const prior=await frame(222)
    assert.equal(prior.state.mobility.hip[0],.62)
    await page.reload()
    await page.waitForFunction(()=>window.render_game_to_text&&window.advanceTime&&document.querySelector('#loading').hidden)
    await page.locator('#resume').click()
    await page.waitForFunction(()=>document.querySelector('#loading').hidden&&!document.querySelector('#floatCard').hidden)
    const loaded=await frame()
    assert.deepEqual(loaded.state,drift.state)
    assert.deepEqual(loaded.eye,drift.eye)
    assert.deepEqual(loaded.rescue,drift.rescue)
    assert.deepEqual((await frame(222)).state,prior.state)
    const look=await key('z')
    await record('look',look)
    await key('F2')
    await page.locator('#photoMode').waitFor()
    assert.deepEqual((await frame(200)).state,look.state)
    const save=async name=>{
      const wait=page.waitForEvent('download')
      await page.locator('#takePhoto').click()
      const item=await wait
      assert.ok(item.suggestedFilename().endsWith(look.state.tick+'.png'),item.suggestedFilename())
      await item.saveAs(out+'/'+tag+'-'+name+'.png')
      await item.delete()
    }
    await save('window')
    await page.locator('#shotCamera').selectOption('cabin')
    const crew=await frame()
    assert.equal(crew.mode,'cabin')
    assert.deepEqual(crew.state,look.state)
    assert.deepEqual(crew.optics.shift,[0,0])
    await save('crew')
    await page.locator('#photoBack').click()
    const restored=await frame()
    assert.deepEqual(restored.state,look.state)
    assert.deepEqual(restored.optics,look.optics)
    assert.deepEqual(restored.eye,look.eye)
    await key('x')
    const order=await key('q')
    assert.equal(order.state.crew,1)
    assert.equal(order.state.mobility.nextCrew,2)
    const recalled=await frame(400)
    assert.equal(recalled.state.crew,2)
    assert.equal(recalled.state.access.restraints,7)
    assert.equal(recalled.state.mobility,undefined)
    await record('recalled',recalled)
    const timeline=await key('F8')
    assert.equal(timeline.replay.end,Number(recalled.state.tick))
    await page.fill('#playhead',drift.state.tick)
    const past=await frame()
    assert.deepEqual(past.state.mobility,drift.state.mobility)
    assert.equal(await page.locator('#floatCard').isVisible(),false)
    await record('review',past)
    await page.locator('#endReview').click()
    assert.deepEqual((await frame()).state,recalled.state)
    const again=await key('b')
    assert.equal(again.state.mobility.activity,'grip')
    // Reload created a fresh controller reader. The first button
    // claims it and must leave the occupant at rest.
    assert.deepEqual((await pad(0)).state,again.state)
    assert.equal((await pad(0)).state.mobility.activity,'push')
    await frame(32)
    assert.equal((await pad(0)).state.mobility.activity,'catch')
    await frame(15)
    assert.equal((await pad(1)).state.mobility.goal,'seat')
    assert.equal((await frame(170)).state.access.restraints,7)
    assert.deepEqual(errors,[])
    await writeFile(out+'/'+tag+'.json',JSON.stringify(notes))
  }finally{await page.close()}
 }
}finally{await browser.close()}
