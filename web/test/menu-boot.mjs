// A cold desktop menu must allow interaction before the rehearsal binary,
// never start the clock behind a cancelled transition or hide the builder.
import assert from 'node:assert/strict'
import {openBrowser} from './browser.mjs'
import {mkdir} from 'node:fs/promises'
const dir=process.env.ART
await mkdir(dir)
const browser=await openBrowser()
try{
  for(const kind of (process.env.ONLY??'gl,gpu').split(',')){
    const high=kind==='gpu'
    const page=await browser.newPage({viewport:high?{width:1600,height:900}:{width:1024,height:640},reducedMotion:high?'no-preference':'reduce'})
    const errors=[],site=[]
    page.on('pageerror',e=>errors.push(e.message))
    let resume,fly
    const pilot=new Promise(r=>{resume=r}),world=new Promise(r=>{fly=r})
    let mark
    const blocked=new Promise(resolve=>{mark=resolve})
    await page.route(/\/pilot\.wasm(\?.*)?$/,async r=>{
      mark(true)
      await pilot
      await r.continue()
    })
    await page.route(/\/(shar\.jpg|T_Weather\.png|(pad|vehicle)(-low)?\.glb)$/,async r=>{
      site.push(new URL(r.request().url()).pathname)
      await world
      await r.continue()
    })
    const shot=id=>page.screenshot({path:dir+'/'+kind+'-'+id+'.jpg',quality:93})
    const click=id=>page.locator('#'+id).click({timeout:3300})
    const title=()=>page.waitForFunction(()=>!document.querySelector('#home').hidden&&document.querySelector('#loading').hidden,null,{timeout:4500})
    const start=performance.now()
    try{
      await page.goto(process.env.BASE+'/flight.html?mute&'+(high?'quality=high&backend=gpu':'quality=low&backend=gl'),{waitUntil:'domcontentloaded'})
      await title()
      const time=Math.round(performance.now()-start)
      assert.ok(await Promise.race([blocked,page.waitForTimeout(3200).then(()=>false)]),'binary must be held')
      assert.equal(site.length,0,'terrain competed with the worker')
      assert.ok(!await page.evaluate(()=>!!window.render_game_to_text),'no simulated state before core')
      await shot('before')
      await click('nextCard')
      await page.waitForFunction(()=>document.querySelector('#nextCard').innerText.includes('02'))
      await click('motion')
      const motion=await page.innerText('#motion')
      assert.equal(motion,high?'Play animation':'Pause animation')
      await click('fly')
      await page.locator('#cancelStart').waitFor({timeout:1600})
      await shot('core')
      await page.keyboard.press('Escape')
      await title()
      assert.ok(await page.locator('#hangarOpen').isVisible())
      await click('firstFlight')
      await page.locator('#cancelStart').waitFor({timeout:1600})
      resume()
      await page.waitForFunction(()=>window.render_game_to_text&&document.querySelector('#cancelStart')?.offsetWidth&&document.querySelector('#loadingMessage').textContent.includes('Sriharikota'))
      const tick=await page.evaluate(()=>JSON.parse(window.render_game_to_text()).state.tick)
      await page.waitForFunction(()=>{
        const progress=document.querySelector('#siteProgress')
        return progress&&!progress.hidden&&progress.value>=1&&progress.value<progress.max
      },null,{timeout:3500})
      const progress=await page.locator('#siteProgress').evaluate(el=>[el.value,el.max])
      assert.ok(progress[0]<progress[1]&&progress[1]>3)
      await shot('pad')
      assert.ok(site.length)
      await click('cancelStart')
      await title()
      assert.equal(await page.innerText('#motion'),motion)
      assert.ok(!await page.locator('#siteProgress').isVisible())
      assert.equal(await page.evaluate(()=>JSON.parse(window.render_game_to_text()).opening.art.variant),2)
      assert.equal(await page.evaluate(()=>JSON.parse(window.render_game_to_text()).state.tick),tick)
      await shot('restored')
      await page.keyboard.press('f')
      await page.locator('#cancelStart').waitFor({timeout:1700})
      fly()
      await page.waitForFunction(()=>document.querySelector('#home').hidden&&document.querySelector('#loading').hidden,null,{timeout:35000})
      const state=await page.evaluate(()=>JSON.parse(window.render_game_to_text()).state)
      assert.ok(state.countdown>4.2&&state.phase==='countdown')
      await shot('launch')
      assert.ok(!await page.locator('#siteProgress').isVisible())
      assert.deepEqual(errors,[])
      console.log(kind,time,'ms, pilot held then scenery held, both cancelled, restored scene 2 before launch',tick,state.tick,progress)
    }catch(e){await shot('failed');throw e}
    finally{resume();fly();await page.close()}
  }
}finally{await browser.close()}
