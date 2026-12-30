// Normal animation and input, no step helper or imposed order times.
// Use a different seat order from the standard and career test recordings.
import {openBrowser} from './browser.mjs'
import {mkdir,writeFile} from 'node:fs/promises'
import assert from 'node:assert/strict'

const base=process.env.BASE??'http://127.0.0.1:4185'
const out=process.env.ART??'../artifacts/verify/well-live'
await mkdir(out,{recursive:true})
const browser=await openBrowser()
try{
 for(const [tag,quality] of [['gl','low&backend=gl'],['gpu','high']]){
  if(process.env.ONLY&&!process.env.ONLY.split(',').includes(tag))continue
  const p=await browser.newPage({viewport:{width:1280,height:720}})
  const errors=[],steps=[]
  p.on('pageerror',e=>errors.push(e.message))
  p.on('console',e=>{if(e.type()==='error'||/validation error|shader error/i.test(e.text()))errors.push(e.text())})
  const view=()=>p.evaluate(()=>JSON.parse(window.render_game_to_text()))
  try{
    await p.goto(base+'/flight.html?mute&probe&quality='+quality)
    await p.waitForFunction(()=>window.render_game_to_text&&document.querySelector('#loading').hidden)
    await p.keyboard.press('p')
    await p.locator('#phasePicker').waitFor()
    await p.keyboard.press('4')
    await p.keyboard.press('Enter')
    await p.locator('#returnPanel').waitFor()
    const opening=await view()
    assert.equal(opening.backend,tag==='gpu'?'WebGPU':'WebGL 2')
    assert.equal(opening.state.role,7)
    assert.equal(opening.state.habitat.occupants,7)
    const panel=p.locator('#returnChoices')
    for(const label of ['Transfer to ship','Haul in','Latch fixture','Close stern gate','Drain well',
      'Equalize pressure','Open hatch','Assist right seat','Assist left seat','Assist centre seat']){
      const choice=panel.locator('button:visible[aria-disabled=false]').filter({hasText:label})
      await choice.waitFor({timeout:65000})
      const before=await view()
      const order=before.state.returnDesk.options.find(o=>o.label===label)
      assert(order?.enabled)
      const seq=before.state.sequence
      if(label==='Assist right seat'){
        await p.locator('#returnPause').click()
        await p.waitForFunction(()=>JSON.parse(window.render_game_to_text()).state.paused)
        const stopped=await view()
        await p.screenshot({path:out+'/'+tag+'-ready.png'})
        assert.deepEqual((await view()).state,stopped.state)
        await p.locator('#returnPause').click()
        await p.waitForFunction(()=>!JSON.parse(window.render_game_to_text()).state.paused)
        await choice.waitFor()
      }
      const pending=(await view()).state.sequence
      await choice.click({timeout:6000})
      await p.waitForFunction(seq=>JSON.parse(window.render_game_to_text()).state.sequence>seq,pending)
      const {state}=await view()
      assert.equal(state.sequence,pending+1)
      assert(Number(state.tick)>=Number(before.state.tick))
      steps.push([label,before.state.tick,state.tick,seq,order.action,order.value])
      console.log(tag,label,state.tick,state.rate)
    }
    await p.waitForFunction(()=>JSON.parse(window.render_game_to_text()).state.phase==='recovered',null,{timeout:65000})
    const {state,events}=await view()
    assert.equal(state.habitat.occupants,0)
    assert.equal(state.recovery.egress.received,7)
    assert.deepEqual(events.filter(e=>e.kind==='crew-received').map(e=>e.value),[3,1,2])
    assert(!events.some(e=>e.kind==='command-rejected'))
    await p.screenshot({path:out+'/'+tag+'-received.png'})
    await p.keyboard.press('F8')
    await p.locator('#timeline').waitFor()
    await p.keyboard.press('F8')
    await p.locator('#timeline').waitFor({state:'hidden'})
    await p.waitForFunction(()=>JSON.parse(window.render_game_to_text()).state.phase==='recovered')
    assert.deepEqual((await view()).state,state)
    assert.deepEqual(errors,[])
    console.log(tag,'Live recovered and restored',state.tick)
  }finally{
    await writeFile(out+'/'+tag+'.json',JSON.stringify({steps,errors},null,2))
    await p.close()
  }
 }
}finally{await browser.close()}
