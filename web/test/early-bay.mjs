// Hold real scenery responses. A complete rocket must be editable without them.
// Restore the original requests only after cancellation, inspect the pilot clock.
import {openBrowser} from './browser.mjs'
import assert from 'node:assert/strict'
import {mkdir} from 'node:fs/promises'

const out=process.env.ART
await mkdir(out)
const browser=await openBrowser()
try{
  for(const tag of (process.env.ONLY??'gl,gpu').split(',')){
    const high=tag==='gpu'
    const page=await browser.newPage({viewport:high?{width:1600,height:900}:{width:1280,height:720}})
    const errors=[],held=new Set()
    page.on('pageerror',e=>errors.push(e.message))
    let release
    const gate=new Promise(resolve=>{release=resolve})
    let attempt=0
    await page.route(/\/(pad(-low)?\.glb|T_Weather\.png)$/,async route=>{
      const name=new URL(route.request().url()).pathname
      held.add(name)
      await gate
      if(name==='/T_Weather.png'&&high&&!attempt++)return route.fulfill({status:503,body:'Test interruption'})
      await route.continue()
    })
    const start=performance.now()
    const shot=name=>page.screenshot({path:out+'/'+tag+'-'+name+'.jpg',quality:92})
    const inspect=()=>page.evaluate(()=>JSON.parse(window.render_game_to_text()))
    const settle=()=>page.waitForFunction(()=>window.render_game_to_text&&JSON.parse(window.render_game_to_text()).bay?.pending===false&&document.querySelector('#loading').hidden,null,{timeout:12000})
    const tap=async id=>{await page.locator('#'+id).click({timeout:5000});await settle()}
    try{
      await page.goto(process.env.BASE+'/hangar.html?manual&probe&mute&parts&'+(high?'backend=gpu&quality=high':'backend=gl&quality=low'),{waitUntil:'domcontentloaded'})
      await settle()
      const opened=Math.round(performance.now()-start)
      await shot('open')
      for(const id of ['kit-payload-2','kit-tank-4','kit-engine-4','category-joint','kit-joint-1','kit-tank-1','kit-engine-1','cluster-engine-2','category-booster','kit-booster-1'])await tap(id)
      const before=await inspect()
      assert.ok(before.bay.valid)
      assert.equal(before.bay.draft.stages.length,2)
      assert.equal(held.size,2)
      await shot('ready')
      await tap('handLaunch')
      const dialog=page.getByRole('dialog',{name:/Preparing for flight/})
      await dialog.waitFor({timeout:2400})
      await shot('hold')
      await page.keyboard.press('Space')
      await page.keyboard.press('Escape')
      await dialog.waitFor({state:'hidden',timeout:2000})
      assert.deepEqual((await inspect()).bay.draft,before.bay.draft)
      assert.equal((await inspect()).playing,false)
      await tap('handLaunch')
      await dialog.waitFor({timeout:2000})
      release()
      if(high){
        await page.getByRole('button',{name:'Try again',exact:true}).waitFor({timeout:23000})
        await shot('interrupted')
        assert.equal((await inspect()).playing,false)
        await page.getByRole('button',{name:'Try again',exact:true}).click()
      }
      await page.waitForFunction(()=>JSON.parse(window.render_game_to_text()).playing,null,{timeout:32000})
      const actual=await inspect()
      assert.equal(actual.state.tick,0)
      assert.equal(actual.paused,true)
      assert.equal(actual.state.mass,before.state.mass)
      await shot('launch')
      await page.keyboard.press('Space')
      await page.evaluate(()=>window.advanceTime(2500))
      assert.equal((await inspect()).state.tick,50)
      await shot('ascent')
      assert.deepEqual(errors,[])
      console.log(tag,opened,'ms to edit with weather and pad held, cancelled,',high?'retried,':'','paused tick 0, launched to 50')
    }catch(e){await shot('failed');throw e}
    finally{release();await page.close()}
  }
}finally{await browser.close()}
