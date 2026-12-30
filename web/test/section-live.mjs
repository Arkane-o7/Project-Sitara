// Use real pointer events during the normal animation loop. Keep the
// flight paused to distinguish cut-plane motion from vehicle motion.
import {openBrowser} from './browser.mjs'
import assert from 'node:assert/strict'
import {mkdir} from 'node:fs/promises'

const base=process.env.BASE??'http://127.0.0.1:4185'
const out=process.env.ART??'../artifacts/section/live'
const browser=await openBrowser()
try{
  await mkdir(out,{recursive:true})
  for(const [tag,query] of [['gl','&quality=low&backend=gl'],['gpu','']]){
    const page=await browser.newPage({viewport:{width:1280,height:800}})
    const errors=[]
    page.on('pageerror',e=>errors.push(e.message))
    page.on('console',e=>{if(e.type()==='error')errors.push(e.text())})
    const read=()=>page.evaluate(()=>JSON.parse(window.render_game_to_text()))
    const settle=()=>page.evaluate(()=>new Promise(done=>requestAnimationFrame(()=>requestAnimationFrame(()=>done()))))
    await page.goto(base+'/flight.html?mute&probe'+query)
    await page.waitForFunction(()=>window.render_game_to_text&&document.querySelector('#loading').hidden)
    await page.click('#fly')
    await page.click('#pause')
    await page.waitForFunction(()=>JSON.parse(window.render_game_to_text()).state.paused)
    const first=await read()
    await page.keyboard.press('i')
    await page.click('[data-visual="3"]')
    await settle()
    const slider=page.locator('#adjust')
    const box=await slider.boundingBox()
    assert.ok(box?.width>100)
    const move=(x,steps=1)=>page.mouse.move(box.x+x*box.width,box.y+.5*box.height,{steps})
    const positions=[]
    await move(.5)
    await page.mouse.down()
    for(const x of [.2,.8,.5,.2]){
      await move(x,15)
      await settle()
      const {study,state}=await read()
      assert.deepEqual(state,first.state)
      assert.ok(study.caps>0)
      positions.push([study.offset,study.caps])
    }
    await page.mouse.up()
    assert.ok(positions[0][0]<positions[2][0]&&positions[1][0]>positions[2][0])
    assert.deepEqual(positions[3],positions[0])
    await move(1)
    await settle()
    const image=await page.screenshot({path:out+'/'+tag+'-sweep.png'})
    await settle()
    assert.ok(image.equals(await page.screenshot()),'lighting changed with the cut held still')
    const value=Number(await slider.inputValue())
    await page.keyboard.press('ArrowRight')
    assert.equal(Number(await slider.inputValue()),value+1)
    await page.keyboard.press(tag==='gl'?'i':'Escape')
    await page.waitForFunction(()=>!JSON.parse(window.render_game_to_text()).study,null,{timeout:4000})
    assert.deepEqual((await read()).state,first.state)
    await page.click('#pause')
    await page.waitForFunction(t=>JSON.parse(window.render_game_to_text()).state.tick>t,first.state.tick)
    // The stick is inhibited on the pad. A pre-launch press must
    // stay neutral and a fresh press after release must move it.
    if((await read()).state.met< -1){
      await page.keyboard.down('w')
      await settle()
      assert.ok((await read()).state.pilot.stick.every(v=>v===0))
      await page.keyboard.up('w')
    }
    await page.waitForFunction(()=>JSON.parse(window.render_game_to_text()).state.met>=1)
    await page.keyboard.down('w')
    await page.waitForFunction(()=>JSON.parse(window.render_game_to_text()).state.pilot.stick[0]>0)
    await page.keyboard.up('w')
    await page.waitForFunction(()=>JSON.parse(window.render_game_to_text()).state.pilot.stick.every(v=>v===0))
    assert.deepEqual(errors,[])
    console.log(tag,first.backend,'tick',first.state.tick,'→',(await read()).state.tick,JSON.stringify(positions))
    await page.close()
  }
}finally{await browser.close()}
