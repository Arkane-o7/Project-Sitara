// Use the same input ticks and event stream as the Unreal game probe.
import assert from 'node:assert/strict'
import {chromium} from 'playwright'
import {mkdir,writeFile} from 'node:fs/promises'

const dir=process.env.ART||'../artifacts/parity'
const base=process.env.BASE||'http://127.0.0.1:4173'
await mkdir(dir,{recursive:true})
const browser=await chromium.launch({channel:'chrome',headless:true})
try {
  for(const [name,query] of [['high',''],['low','&quality=low&backend=gl']]){
    const page=await browser.newPage({viewport:{width:1280,height:720}})
    const errors=[]
    page.on('pageerror',e=>errors.push(e.message))
    page.on('console',m=>{if(m.type()==='error')errors.push(m.text())})
    await page.goto(base+'/flight.html?manual=1&probe=1'+query)
    await page.locator('#begin').click({timeout:15000})
    await page.locator('#primary').waitFor()
    for(let i=0;i<3;i++){
      await page.keyboard.press('Enter')
      await page.evaluate(()=>window.advanceTime(0))
    }
    let from=0
    const frames=[]
    for(const tick of [0,90,400,550,700,930,1060,1200,1208,1300,3900,4030,7000,18000,70000,177000]){
      await page.evaluate(ms=>window.advanceTime(ms),50*(tick-from))
      const frame=await page.evaluate(()=>JSON.parse(window.render_game_to_text()))
      assert.equal(frame.driver,base.endsWith(':4174')?'Native core · Development':'WebAssembly')
      assert.equal(frame.events.length,frame.state.events)
      assert.equal(frame.arm.length,3)
      frames.push(frame)
      from=tick
    }
    await writeFile(dir+'/'+name+'.json',JSON.stringify(frames))
    assert.deepEqual(errors,[])
    console.log(frames.at(-1).driver,frames[0].backend,frames.length,'frames',frames.at(-1).events.length,'events')
    await page.close()
  }
} finally {await browser.close()}
