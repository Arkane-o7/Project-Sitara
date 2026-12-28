import {chromium} from 'playwright'
import assert from 'node:assert/strict'
import {mkdir} from 'node:fs/promises'

const dir=process.env.ART||'../artifacts/access/browser'
const base=process.env.BASE||'http://127.0.0.1:4173'
await mkdir(dir,{recursive:true})
const browser=await chromium.launch({channel:'chrome',headless:true,args:['--mute-audio']})
try{
  for(const [tag,query,width,height] of [['gpu','',1440,900],['gl','&quality=low&backend=gl',1280,720],
                                          ['touch','&quality=low',393,852]]){
    const touch=tag==='touch'
    const page=await browser.newPage({hasTouch:touch,viewport:{width,height}})
    const errors=[]
    page.on('pageerror',e=>errors.push(e.message))
    page.on('console',e=>{if(e.type()==='error')errors.push(e.text())})
    const step=async(ms=0)=>page.evaluate(async ms=>{
      await window.advanceTime(ms)
      return JSON.parse(window.render_game_to_text())
    },ms)
    const snap=async (zone,suffix=zone)=>{
      const f=await step()
      assert.equal(f.state.access.zone,zone)
      if(!f.state.boarded){
        assert.equal(f.mode,'walk')
        assert(Math.abs(f.eye[1]-f.lift[1]-1.64)<1e-5)
      }
      assert(!await page.evaluate(()=>document.body.scrollWidth>innerWidth))
      await page.screenshot({path:dir+'/'+tag+'-'+suffix+'.png'})
      return f
    }
    const key=k=>page.keyboard.press(k)
    const move=async seconds=>{
      if(touch){
        const box=await page.locator('#forward').boundingBox()
        await page.mouse.move(box.x+20,box.y+20)
        await page.mouse.down()
      }else await page.keyboard.down('w')
      await step(seconds*1000)
      if(touch)await page.mouse.up()
      else await page.keyboard.up('w')
      await step()
    }
    await page.goto(base+'/flight.html?manual=1&mute'+query)
    await page.click('#begin',{timeout:15000})
    await page.locator('#walk').waitFor()
    if(touch)await page.tap('#walk')
    else await key('v')
    await snap('mount')
    await move(6.05)
    if(touch)await page.tap('#turnaround')
    else await key('t')
    await snap('lift','facing')
    if(touch)await page.tap('#primary')
    else await key('f')
    await step(12000)
    let mid=await snap('lift','ride')
    assert(Math.abs(mid.state.access.feet[2]-18.765)<1e-6)
    await key('Space')
    const paused=await step()
    assert(paused.state.paused)
    assert.deepEqual((await step(4000)).state,paused.state)
    await key('Space')
    await step(12000)
    await snap('lift','top')
    await move(4.7)
    await snap('arm')
    await move(3.5)
    await snap('hatch')
    if(touch)await page.tap('#primary')
    else await key('f')
    const seat=await snap('seated')
    assert(seat.state.boarded && seat.mode==='director')
    assert.deepEqual(errors,[])
    console.log(tag,seat.driver,seat.backend,'route and pause passed, height',seat.state.access.feet[2])
    await page.close()
  }
} finally {await browser.close()}
