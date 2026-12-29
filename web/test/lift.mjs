// Match the doorway view in G120 using genuine foot travel and lens controls.
import {openBrowser} from './browser.mjs'
import assert from 'node:assert/strict'
import {mkdir,writeFile} from 'node:fs/promises'
const dir=process.env.ART||'../artifacts/access/glazing'
const base=process.env.BASE||'http://127.0.0.1:4173'
await mkdir(dir,{recursive:true})
const browser=await openBrowser()
try{
  for(const [tag,query] of [['gpu',''],['gl','&quality=low&backend=gl']]){
    const page=await browser.newPage({viewport:{width:1236,height:960}})
    const errors=[]
    page.on('pageerror',e=>errors.push(e.message))
    page.on('console',e=>{if(e.type()==='error')errors.push(e.text())})
    const step=ms=>page.evaluate(async ms=>{
      await window.advanceTime(ms)
      return JSON.parse(window.render_game_to_text())
    },ms)
    const snap=async name=>{
      const r=await step(0)
      assert.equal(r.mode,'walk')
      assert.equal(r.backend,tag==='gpu'?'WebGPU':'WebGL 2')
      assert(Math.abs(r.eye[1]-r.lift[1]-1.64)<1e-5)
      await page.screenshot({path:dir+'/'+tag+'-'+name+'.png'})
      await writeFile(dir+'/'+tag+'-'+name+'.json',JSON.stringify({
        feet:r.state.access.feet,eye:r.eye,lift:r.lift,optics:r.optics,resolution:r.resolution
      }))
      return r
    }
    const hold=async (keys,ms)=>{
      for(const k of keys)await page.keyboard.down(k)
      await step(ms)
      for(const k of keys)await page.keyboard.up(k)
      await step(0)
    }
    const drag=async(dx,dy)=>{
      await page.mouse.move(600,380)
      await page.mouse.down()
      await page.mouse.move(600+dx,380+dy)
      await page.mouse.up()
    }
    await page.goto(base+'/flight.html?manual=1&probe&mute'+query)
    await page.click('#begin',{timeout:15000})
    await page.locator('#walk').waitFor()
    await page.keyboard.press('v')
    await page.keyboard.press('u')
    await step(0)
    await hold('d',200)
    await hold('wa',100)
    await hold('w',3900)
    await drag(-14,49)
    for(let i=0;i<2;i++){
      await page.mouse.wheel(0,-100)
      await page.waitForFunction(()=>new Promise(ok=>requestAnimationFrame(()=>ok(true))))
    }
    const start=await snap('doorway')
    console.log(tag,'threshold',start.state.access.feet,'vertical FOV',start.optics.vertical)
    assert(Math.abs(start.state.access.feet[0]-.181005)<1e-4)
    assert(Math.abs(start.state.access.feet[1]-9.809)<1e-4)
    assert(Math.abs(start.optics.vertical-63*Math.exp(-.24))<1e-5)
    await page.keyboard.press('Home')
    await step(0)
    await hold('w',1900)
    const car=await snap('car')
    assert.equal(car.state.access.zone,'lift')
    // Inspect the station and opposite wall without moving the player.
    await drag(-394,52)
    const station=await snap('station')
    await drag(394,0)
    await drag(394,0)
    const returnWall=await snap('return')
    assert.deepEqual(station.state.access.feet,returnWall.state.access.feet)
    assert(station.optics.forward.reduce((d,c,i)=>d+c*returnWall.optics.forward[i],0)<-.30)
    await page.keyboard.press('Home')
    await step(0)
    await page.keyboard.press('f')
    await step(12000)
    const ride=await snap('ride')
    assert(Math.abs(ride.state.access.feet[2]-18.765)<1e-6)
    await step(12000)
    const high=await snap('high')
    assert(Math.abs(high.state.access.feet[2]-37.53)<1e-6)
    assert.deepEqual(errors,[])
    await page.close()
  }
}finally{await browser.close()}
