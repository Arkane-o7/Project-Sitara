import assert from 'node:assert/strict'
import {mkdir} from 'node:fs/promises'
import {openBrowser} from './browser.mjs'
const dir=process.env.ART
await mkdir(dir,{recursive:true})
const browser=await openBrowser()
try{
  for(const tier of ['gl','gpu']){
    const page=await browser.newPage({viewport:{width:1280,height:720}})
    const errors=[]
    page.on('pageerror',e=>errors.push(e.message))
    page.on('console',m=>{if(m.type()==='error')errors.push(m.text())})
    const read=()=>page.evaluate(()=>JSON.parse(window.render_game_to_text()))
    await page.goto(process.env.BASE+'/hangar.html?parts&mute&backend='+tier+'&quality='+(tier==='gl'?'low':'high'))
    await page.waitForFunction(()=>typeof window.render_game_to_text==='function'&&JSON.parse(window.render_game_to_text()).bay?.pending===false)
    const empty=await read()
    assert.equal(empty.bay.draft.payload,-1)
    assert.deepEqual(empty.bay.ports,[])
    assert.ok(!empty.bay.valid&&await page.isDisabled('#handLaunch'))
    assert.ok(empty.scene.hall?.open&&empty.scene.hall.galleries>=2)
    await page.screenshot({path:dir+'/'+tier+'-empty.png'})
    await page.click('#bayExample')
    await page.waitForFunction(()=>JSON.parse(window.render_game_to_text()).bay?.valid)
    const s=await read()
    assert.ok(s.state.parts&&s.state.twr>1&&s.bay.ports.length>=7)
    await page.screenshot({path:dir+'/'+tier+'-bay.png'})
    await page.click('#handLaunch')
    await page.waitForFunction(()=>JSON.parse(window.render_game_to_text()).paused)
    await page.keyboard.press('Space')
    await page.waitForFunction(()=>JSON.parse(window.render_game_to_text()).state.tick>=28)
    await page.keyboard.press('w')
    await page.keyboard.press('p')
    await page.waitForFunction(()=>JSON.parse(window.render_game_to_text()).paused)
    const flight=await read()
    assert.ok(!flight.state.assisted&&!flight.state.automatic)
    assert.ok(flight.state.height>s.state.height&&flight.state.mass<s.state.mass)
    await page.screenshot({path:dir+'/'+tier+'-pad.png'})
    console.log(tier,flight.scene.backend,s.bay.ports.length,'parts, climbed',flight.state.height-s.state.height,'m, tick',flight.state.tick)
    assert.deepEqual(errors,[])
    await page.close()
  }
}finally{await browser.close()}
