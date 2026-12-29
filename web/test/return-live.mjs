// Exercise the orbit rehearsal on its regular clock including the asynchronous
// shoreline. Never call advanceTime or inject a mission.
import assert from 'node:assert/strict'
import {mkdir,writeFile} from 'node:fs/promises'
import {openBrowser} from './browser.mjs'
const base=process.env.BASE??'http://127.0.0.1:4185'
const out=process.env.ART??'../artifacts/verify/return-live'
const cases=process.env.ONLY?.split(',')??['gl','gpu']
assert.ok(cases.length&&cases.every(t=>['gl','gpu'].includes(t)))
await mkdir(out,{recursive:true})
const browser=await openBrowser()
try{
  for(const tag of cases){
    const gl=tag==='gl'
    const page=await browser.newPage({viewport:{width:gl?1280:1920,height:gl?720:1080}})
    page.setDefaultTimeout(45000)
    const errors=[],files=[]
    page.on('request',request=>{if(request.url().endsWith('/shore.bin'))files.push(request.url())})
    page.on('pageerror',e=>errors.push(e.message))
    page.on('console',m=>{if(m.type()==='error')errors.push(m.text())})
    const key=k=>page.keyboard.press(k)
    const read=()=>page.evaluate(()=>JSON.parse(window.render_game_to_text()))
    const shot=name=>page.screenshot({path:out+'/'+tag+'-'+name+'.png'})
    try{
      await page.goto(base+'/flight.html?practice=orbit&mute&probe'+(gl?'&quality=low&backend=gl':''))
      await page.locator('#phasePicker').waitFor()
      await key('Enter')
      await page.locator('#returnOpen').waitFor()
      await key('1')
      await page.waitForFunction(()=>JSON.parse(window.render_game_to_text()).state.rate===1)
      await key('n')
      await page.locator('#returnChoices button').first().click()
      await page.locator('#returnMap').waitFor()
      await key('4')
      await page.waitForFunction(()=>JSON.parse(window.render_game_to_text()).map?.chart?.source==='window')
      const before=await read()
      assert.equal(files.length,0)
      await page.locator('#chartSite').click()
      await page.waitForFunction(()=>JSON.parse(window.render_game_to_text()).map?.chart?.shore.segments>10)
      await shot('site')
      const moments=await page.evaluate(async()=>{
        const frames=[]
        for(let i=0;i<40;i++)frames.push(await new Promise(requestAnimationFrame))
        return frames.slice(1).map((t,i)=>t-frames[i]).sort((a,b)=>a-b)
      })
      const after=await read()
      assert.ok(+after.state.tick>+before.state.tick)
      assert.equal(after.state.home.window.consent,null)
      assert.equal(after.map.chart.miss,before.map.chart.miss)
      assert.deepEqual(after.map.plan.returnPath,before.map.plan.returnPath)
      assert.equal(files.length,1)
      await page.locator('body>canvas').focus()
      await key('Space')
      await page.waitForFunction(()=>JSON.parse(window.render_game_to_text()).state.paused)
      const parked=await read()
      await page.mouse.move(400,320)
      await page.mouse.down()
      await page.mouse.move(470,345,{steps:6})
      await page.mouse.up()
      await page.waitForFunction(()=>!JSON.parse(window.render_game_to_text()).map.follow)
      await shot('pan')
      const look=await read()
      assert.notDeepEqual(look.map.axis,parked.map.axis)
      assert.deepEqual(look.state,parked.state)
      await key('Home')
      await page.waitForFunction(()=>JSON.parse(window.render_game_to_text()).map?.chart?.view==='route')
      await key('s')
      await page.locator('#chartSite').click()
      await page.waitForFunction(()=>JSON.parse(window.render_game_to_text()).map?.chart?.shore.segments>10)
      const back=await read()
      assert.equal(files.length,1)
      assert.deepEqual(back.state,parked.state)
      assert.deepEqual(back.map.axis,parked.map.axis)
      await key('n')
      await page.locator('#returnPause').click()
      await page.waitForFunction(()=>!JSON.parse(window.render_game_to_text()).state.paused)
      await page.locator('#returnChoices button').nth(1).click()
      await page.waitForFunction(()=>!JSON.parse(window.render_game_to_text()).state.home.window.pending)
      assert.equal((await read()).map.chart,null)
      await key('n')
      await key('4')
      await page.waitForFunction(()=>JSON.parse(window.render_game_to_text()).mode==='chase')
      assert.deepEqual(errors,[])
      const metrics={backend:before.backend,start:before.state.tick,end:after.state.tick,
        msMedian:moments[19],msP95:moments[37],frames:moments.length,segments:after.map.chart.shore.segments}
      console.log(tag,'live, pan, rest, cancel, back',JSON.stringify(metrics))
      await writeFile(out+'/'+tag+'.json',JSON.stringify({metrics,moments}))
    }catch(error){
      console.log(tag,errors)
      await shot('failure').catch(()=>{})
      throw error
    }finally{await page.close()}
  }
}finally{await browser.close()}
