import assert from 'node:assert/strict'
import {openBrowser} from './browser.mjs'
import {mkdir} from 'node:fs/promises'
const dir=process.env.ART
await mkdir(dir)
const browser=await openBrowser()
try{
  for(const file of ['pilot.wasm','pad-low.glb']){
    const page=await browser.newPage({viewport:{width:1280,height:720},reducedMotion:'reduce'})
    const errors=[]
    page.on('pageerror',e=>errors.push(e.message))
    let fail=true,rejected=0
    await page.route('**/'+file,async r=>{
      if(fail){
        rejected++
        await r.fulfill({status:503,body:'Fixture interruption'})
      }else await r.continue()
    })
    const shot=id=>page.screenshot({path:dir+'/'+file+'-'+id+'.jpg',quality:92})
    const title=()=>page.waitForFunction(()=>window.render_game_to_text&&!document.querySelector('#home').hidden&&document.querySelector('#loading').hidden,null,{timeout:11000})
    try{
      await page.goto(process.env.BASE+'/flight.html?mute&quality=low&backend=gl')
      if(file.startsWith('pad')){await title();await page.locator('#fly').click()}
      const dialog=page.getByRole('dialog',{name:/Couldn.t open/})
      await dialog.waitFor({timeout:5200})
      await shot('held')
      assert.ok(rejected)
      assert.ok(await dialog.getByRole('link',{name:'Build a rocket'}).isVisible())
      if(file.startsWith('pad')){
        await page.keyboard.press('Escape')
        await title()
        assert.equal(await page.evaluate(()=>JSON.parse(window.render_game_to_text()).state.tick),'0')
        await page.locator('#fly').click()
        await dialog.waitFor({timeout:2100})
      }
      fail=false
      await Promise.all([page.waitForEvent('domcontentloaded'),dialog.getByRole('button',{name:'Reload'}).click()])
      await title()
      await page.locator('#fly').click()
      await page.waitForFunction(()=>document.querySelector('#home').hidden&&document.querySelector('#loading').hidden,null,{timeout:35000})
      const state=await page.evaluate(()=>JSON.parse(window.render_game_to_text()).state)
      assert.equal(state.phase,'countdown')
      assert.ok(state.countdown>4)
      await shot('recovered')
      assert.deepEqual(errors,[])
      console.log(file,rejected,'interrupted requests, retry starts countdown',state.countdown)
    }catch(e){await shot('failure');throw e}
    finally{await page.close()}
  }
}finally{await browser.close()}
