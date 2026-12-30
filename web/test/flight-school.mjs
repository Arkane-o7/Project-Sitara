// Start a lesson on the real pilot and verify the prompts against actual inputs.
import {openBrowser} from './browser.mjs'
import assert from 'node:assert/strict'
import {mkdir} from 'node:fs/promises'
const base=process.env.BASE??'http://127.0.0.1:4185'
const out=process.env.ART??'../artifacts/verify/flight-school'
await mkdir(out,{recursive:true})
const browser=await openBrowser()
try{
  for(const [tag,width,height] of [['gl',1366,768],['small',320,568],['side',667,375],['gpu',1440,900]]){
    if(process.env.ONLY&&!process.env.ONLY.split(',').includes(tag))continue
    const touch=width<800
    const p=await browser.newPage({viewport:{width,height},hasTouch:touch,reducedMotion:'reduce'})
    const errors=[]
    p.on('pageerror',e=>errors.push(e.message))
    const frame=(ms=0)=>p.evaluate(async t=>{
      await window.advanceTime(t)
      return JSON.parse(window.render_game_to_text())
    },ms)
    const click=async id=>{
      await p.locator('#'+id)[touch?'tap':'click']({timeout:3000})
      return (await frame()).state
    }
    const press=async key=>{await p.keyboard.press(key);return (await frame()).state}
    const shot=id=>p.screenshot({path:out+'/'+tag+'-'+id+'.jpg',quality:92})
    const step=async name=>assert.equal(await p.locator('#lesson').getAttribute('data-step'),name)
    await p.goto(base+'/flight.html?manual&probe&mute'+(tag==='gpu'?'':'&quality=low&backend=gl'))
    await p.waitForFunction(()=>window.advanceTime&&document.querySelector('#loading').hidden)
    const key=tag==='gpu'?'i':'w'
    const letters=tag!=='side'
    if(key!=='w'||!letters){
      await p.locator('#about').click()
      await p.getByRole('button',{name:'Keyboard settings…'}).click()
      if(letters)await p.locator('[data-action=forward]').selectOption(key)
      else await p.locator('#keyLetters').uncheck()
      await p.locator('#close').click()
    }
    await shot('title')
    assert.equal(await p.locator('#firstFlight').count(),1,'First flight is available')
    const start=await click('firstFlight')
    assert(start.paused&&start.authority===1&&start.met===-5)
    await step('start')
    assert(await p.locator('#fullPanel').isVisible())
    assert.equal(await p.locator('#inspect').isVisible(),false)
    assert.equal(await p.locator('#readPressure').isVisible(),false)
    assert.equal(await p.locator('#primary').isVisible(),false)
    assert.equal((await frame(4000)).state.tick,start.tick)
    await shot('count')
    if(touch)await click('lessonGo')
    else await press('Space')
    await step('count')
    const s=(await frame(17000)).state
    assert(s.thrust>0&&s.met===12)
    await step('steer')
    const pitch=await p.locator('#lessonDetail').textContent()
    assert.equal(pitch,'Lower the nose with ↑'+(letters?' · '+key.toUpperCase():''))
    if(!letters){
      await p.keyboard.down('w')
      assert.deepEqual((await frame()).state.pilot.stick,[0,0,0])
      await p.keyboard.up('w')
    }
    await shot('launch')
    if(touch){
      const {x,y,width,height}=await p.locator('[data-axis=w]').boundingBox()
      await p.mouse.move(x+width/2,y+height/2)
      await p.mouse.down()
    }else await p.keyboard.down(key)
    const held=(await frame(1000)).state
    assert.equal(held.pilot.stick[0],1)
    await step('release')
    if(touch)await p.mouse.up()
    else await p.keyboard.up(key)
    assert.deepEqual((await frame()).state.pilot.stick,[0,0,0])
    await step('map')
    await shot('turn')
    if(tag==='gl'){
      const before=(await frame()).state
      await press('F2')
      await p.locator('#photoMode').waitFor()
      assert(await p.locator('#photoMode').isVisible())
      await press('?')
      assert.equal(await p.locator('#drawer').isVisible(),false)
      await press('Escape')
      await p.locator('#photoMode').waitFor({state:'hidden'})
      await step('map')
      const after=(await frame()).state
      assert.equal(after.tick,before.tick)
      assert.equal(after.authority,before.authority)
    }
    await click('lessonGo')
    assert.equal((await frame()).mode,'map')
    await shot('map')
    assert.equal(await p.locator('#lessonMap').textContent(),'Flight')
    await click('lessonMap')
    await step('coast')
    await click('lessonGo')
    assert.equal((await frame()).state.requested,10)
    await step('fast')
    await click('lessonGo')
    assert.equal((await frame()).state.requested,1)
    await press('Control+?')
    assert.equal(await p.locator('#drawer').isVisible(),false)
    if(touch)await click('howTo')
    else await press('?')
    assert(await p.locator('#drawer[data-panel=school]').isVisible())
    await shot('help')
    const names=await p.locator('#drawer dt').allTextContents()
    assert(names.includes(letters?key.toUpperCase()+' S':'↑ ↓'),names.join(' '))
    assert((await frame()).state.paused)
    const before=(await frame()).state
    await click('lessonSwitch')
    assert.equal(await p.locator('#lesson').isVisible(),false)
    assert(await p.locator('#inspect').isVisible())
    assert.equal(await p.locator('#fullPanel').isVisible(),false)
    assert.equal((await frame()).state.tick,before.tick)
    assert((await frame()).state.paused)
    await click('pause')
    if(letters)assert((await press('v')).pilot.manualStages)
    else assert((await click('stageMode')).pilot.manualStages)
    const stage=(await frame(123000)).state
    assert.equal(stage.pilot.ready,'boosters')
    assert.equal((await press('Enter')).attached&3,0)
    assert.deepEqual(errors,[])
    console.log(tag,(await frame()).backend,'OK',start.tick,held.pilot.actualPitch,stage.tick)
    await p.close()
  }
}finally{await browser.close()}
