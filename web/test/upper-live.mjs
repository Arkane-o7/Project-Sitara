// Use the normal clock. Observe the same speed display a pilot reads and
// respond through a browser key or a simulated standard controller port.
import assert from 'node:assert/strict'
import {mkdir,writeFile} from 'node:fs/promises'
import {keyboardDefaults,assign} from '../src/keyboard.ts'
import {openBrowser} from './browser.mjs'
const base=process.env.BASE??'http://127.0.0.1:4185'
const out=process.env.ART??'../artifacts/verify/upper-live'
const cases=process.env.ONLY?.split(',')??['gl','gpu']
assert.ok(cases.length&&cases.every(t=>['gl','gpu'].includes(t)))
await mkdir(out,{recursive:true})
const browser=await openBrowser()
try{
  for(const tag of cases){
    const pad=tag==='gl'
    const page=await browser.newPage({viewport:{width:pad?1280:1920,height:pad?720:1080}})
    page.setDefaultTimeout(35000)
    const errors=[]
    page.on('pageerror',e=>errors.push(e.message))
    page.on('console',m=>{if(m.type()==='error')errors.push(m.text())})
    await page.addInitScript(profile=>{
      if(profile)localStorage.setItem('sitara.keyboard.1',JSON.stringify(profile))
      let port=null
      Object.defineProperty(navigator,'getGamepads',{value:()=>[port]})
      window.plug=i=>{
        port={connected:true,mapping:'standard',index:0,id:'Test pad',axes:[0,0,0,0],
          buttons:Array.from({length:17},(_,k)=>({pressed:i===k,value:+(i===k)}))}
      }
    },pad?null:assign(keyboardDefaults(),'walk','b'))
    const key=k=>page.keyboard.press(k)
    const button=i=>page.evaluate(i=>window.plug(i),i)
    const read=()=>page.evaluate(()=>JSON.parse(window.render_game_to_text()).state)
    const shot=name=>page.screenshot({path:out+'/'+tag+'-'+name+'.png'})
    const waitMode=manual=>page.waitForFunction(v=>
      document.querySelector('#burnMode').getAttribute('aria-pressed')===String(v),manual)
    try{
      await page.goto(base+'/flight.html?practice=upper&mute&probe'+(pad?'&quality=low&backend=gl':''))
      await page.locator('#phasePicker').waitFor()
      await key('Enter')
      await page.locator('#burnFire').waitFor()
      const start=await read()
      assert.ok(start.upper.manual&&start.upper.cutIn>16&&start.rate===1)
      if(pad){
        // The connection press is consumed. A controller cannot actuate
        // any engine until the pilot releases every held control.
        await button(0)
        await page.waitForFunction(()=>document.querySelector('#notice').innerText.includes('Release the buttons'))
        await button(-1)
        await page.waitForFunction(()=>document.querySelector('#notice').innerText.includes('Controller ready'))
        assert.equal((await read()).thrust,215746.3)
        await button(2)
        await waitMode(false)
        await button(-1)
      }else{
        assert.match(await page.locator('#burnMode').innerText(),/B/)
        await key('b')
        await waitMode(false)
      }
      assert.equal((await read()).authority,1)
      assert.equal(await page.locator('#burnFire').isVisible(),false)
      await key('Enter')
      await shot('auto')
      assert.equal((await read()).thrust,215746.3)
      if(pad)await button(2)
      else await key('b')
      await waitMode(true)
      if(pad)await button(-1)
      await key('Space')
      await page.waitForFunction(()=>document.querySelector('#burnFire').disabled)
      const paused=await read()
      assert.ok(paused.paused&&paused.upper.manual)
      await key('Enter')
      assert.deepEqual(await read(),paused)
      await key('Space')
      await page.waitForFunction(()=>!document.querySelector('#burnFire').disabled)
      await key('3')
      if(!pad)await key('4')
      await page.waitForFunction(()=>document.querySelector('#phase').innerText.includes('¼'))
      const before=await read()
      const then=await page.evaluate(()=>performance.now())
      assert.ok(before.rate===.25&&before.requested===1000&&before.upper.deltaV>13)
      await shot('approach')
      await page.waitForFunction(()=>document.querySelector('#serviceBurn').classList.contains('onCue')&&
        Number(document.querySelector('#burnSpeed').innerText.replace('−','-'))<=.50)
      if(pad)await button(0)
      else await key('Enter')
      await page.waitForFunction(()=>!JSON.parse(window.render_game_to_text()).state.upper)
      const elapsed=await page.evaluate(()=>performance.now())-then
      if(pad)await button(-1)
      const stopped=await read()
      const event=await page.evaluate(()=>JSON.parse(window.render_game_to_text()).events.find(e=>e.kind==='pilot-cutoff'))
      assert.ok(event&&stopped.thrust===0&&Math.abs(Number(event.tick)-17509)<=2)
      const seconds=(Number(event.tick)-Number(before.tick))*.05
      assert.ok(Math.abs(elapsed*.001-4*seconds)<.55,'Clock failed to protect manual cutoff')
      await shot('cut')
      await page.waitForFunction(()=>JSON.parse(window.render_game_to_text()).state.phase==='orbit',
        undefined,{timeout:90000})
      const orbit=await read()
      assert.ok(orbit.turns>=1&&orbit.inBand)
      await shot('orbit')
      assert.deepEqual(errors,[])
      await writeFile(out+'/'+tag+'.json',JSON.stringify({tick:event.tick,seconds,elapsed,
        before:before.upper,peri:orbit.perigee,apo:orbit.apogee,turns:orbit.turns},null,2))
      console.log(tag,pad?'controller':'remap + map','cut tick',event.tick,seconds,'s over',
        (elapsed*.001).toFixed(3),'wall s. Reached orbit',orbit.tick)
    }catch(e){await shot('failure');console.error(tag,errors,await read().then(s=>[s.tick,s.phase,s.upper,s.cause]));throw e}
    finally{await page.close()}
  }
}finally{await browser.close()}
