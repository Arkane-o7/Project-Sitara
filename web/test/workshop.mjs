import assert from 'node:assert/strict'
import {mkdir,writeFile} from 'node:fs/promises'
import {openBrowser} from './browser.mjs'

const base=process.env.BASE??'http://127.0.0.1:4185'
const dir=process.env.ART??'../artifacts/workshop'
const sizes={gl:[1280,720],gpu:[1440,900],phone:[393,852],small:[320,568],tablet:[768,1024],
  short:[568,320],mid:[820,580],wide:[844,390],wideHD:[1920,1080]}
await mkdir(dir,{recursive:true})
const browser=await openBrowser()
try{
  for(const tag of process.env.ONLY?.split(',')??['gl','gpu']){
    const [width,height]=sizes[tag],touch=width<900,low=tag!=='gpu'&&tag!=='wideHD'
    const page=await browser.newPage({viewport:{width,height},hasTouch:touch,isMobile:touch,reducedMotion:'reduce'})
    const errors=[],logs=[]
    page.setDefaultTimeout(15000)
    page.on('pageerror',e=>{errors.push(String(e.stack));console.error(e.stack)})
    page.on('console',m=>{
      if(m.type()==='error'){errors.push(m.text());console.error(m.text().slice(0,420))}
      if(['warning','error'].includes(m.type()))logs.push(m.text().slice(0,640))
    })
    const frame=async(ms=0)=>page.evaluate(async ms=>{
      await window.advanceTime(ms)
      return JSON.parse(window.render_game_to_text())
    },ms)
    const press=async key=>{await page.keyboard.press(key);return frame()}
    const shot=async name=>{
      const snap=await frame()
      await page.screenshot({path:dir+'/'+tag+'-'+name+'.png'})
      console.log(tag,name,snap.mode,snap.state.phase,snap.state.time,snap.state.height.toFixed(2),snap.scene.units)
      return snap
    }
    const ready=async()=>page.waitForFunction(()=>typeof window.render_game_to_text==='function',null,{timeout:60000})
    const tap=async sel=>page.locator(sel)[touch?'tap':'click']()
    const wait=fn=>page.waitForFunction(fn)
    try{
      await page.goto(base+'/hangar.html?manual&meter&probe&backend='+(low?'gl&quality=low':'gpu&quality=high'))
      await ready()
      const start=await shot('design')
      assert.equal(start.scene.backend,low?'WebGL 2':'WebGPU')
      assert.equal(start.state.twr>1,true)
      assert.equal(start.design.stages.length,2)
      assert.equal(start.scene.units.length,5)
      const narrow=width<=730&&height>500
      const factor=Math.min(1,width/height*Math.min(.65,Math.max(.45,width/height*.46))*2.36)
      const pickY=Math.round(height*(narrow?.151:.5-.296*factor))
      if(touch)await page.touchscreen.tap(width/2,pickY)
      else await page.mouse.click(width/2,pickY)
      assert.equal(await page.locator('#part-99').getAttribute('aria-pressed'),'true','Tap the visible payload in the viewport')
      if(await page.locator('#closePart').isVisible())await tap('#closePart')
      await tap('#part-0')
      await tap('#engines-4')
      await wait(()=>JSON.parse(window.render_game_to_text()).state.twr>1.6)
      const cluster=await shot('cluster')
      assert.ok(cluster.state.mass>start.state.mass)
      async function closePart(){if(await page.locator('#closePart').isVisible())await tap('#closePart')}
      await closePart()
      await tap('#undo')
      await tap('#part-0')
      await tap('#engines-1')
      await closePart()
      await tap('#part--1')
      await tap('#boosters-0')
      await wait(()=>JSON.parse(window.render_game_to_text()).state.solids===0)
      await closePart()
      await shot('heavy')
      assert.ok(await page.isDisabled('#launch'))
      await tap('#part-0')
      await tap('#engines-3')
      await wait(()=>!document.querySelector('#launch').disabled)
      await closePart()
      await tap('#add')
      await wait(()=>JSON.parse(window.render_game_to_text()).state.stages.length===3)
      await shot('tall')
      await closePart()
      await tap('#blueprints')
      await page.getByRole('button',{name:/Aaroh 01.*Survey/}).click()
      await wait(()=>JSON.parse(window.render_game_to_text()).state.solids===2)
      await tap('#launch')
      await wait(()=>JSON.parse(window.render_game_to_text()).playing)
      await shot('pad')
      const lift=await frame(6100)
      assert.ok(lift.state.height>100)
      await shot('lift')
      await press('w')
      const stick=await frame(3300)
      assert.equal(stick.state.assisted,false)
      assert.ok(stick.state.pitch<89)
      await tap('#assist')
      await frame(300)
      assert.ok((await frame()).state.assisted)
      await press('F2')
      const still=await shot('photo')
      assert.ok(still.photo)
      const [file]=await Promise.all([page.waitForEvent('download'),tap('#still')])
      await file.saveAs(dir+'/'+tag+'-clean.png')
      assert.equal((await frame(4500)).state.tick,still.state.tick)
      await press('F2')
      await frame(39000)
      await shot('ascent')
      await frame(87700)
      const split=await shot('split')
      assert.equal(split.state.solids,0)
      assert.equal(split.state.debris.length,2)
      await frame(95000)
      const top=await shot('upper')
      assert.equal(top.state.active,1)
      await press('4')
      await shot('map')
      await frame(465000)
      const orbit=await shot('orbit')
      assert.ok(orbit.state.inserted&&orbit.won)
      await press('4')
      await shot('coast')
      await tap('#blueprints')
      await page.getByRole('button',{name:'Back to hangar'}).click()
      await wait(()=>!JSON.parse(window.render_game_to_text()).playing&&!document.querySelector('#launch').disabled)
      await page.reload()
      await ready()
      await tap('#blueprints')
      await shot('library')
      await page.getByRole('button',{name:'Resume'}).click()
      await wait(()=>JSON.parse(window.render_game_to_text()).playing&&!document.querySelector('#panel').open)
      const reopened=await shot('restored')
      assert.ok(reopened.paused)
      assert.deepEqual(reopened.state,orbit.state)
      assert.deepEqual(errors,[])
    }catch(e){
      await page.screenshot({path:dir+'/'+tag+'-failed.png'}).catch(()=>{})
      throw e
    }finally{
      await writeFile(dir+'/'+tag+'-console.json',JSON.stringify({errors,logs},null,2))
      await page.close()
    }
  }
}finally{await browser.close()}
