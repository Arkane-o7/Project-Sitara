// Unaccelerated wall clock. Only the same time controls available to a player.
import assert from 'node:assert/strict'
import {mkdir} from 'node:fs/promises'
import {openBrowser} from './browser.mjs'
const base=process.env.BASE??'http://127.0.0.1:4185'
const dir=process.env.ART??'../artifacts/lunar-live'
await mkdir(dir,{recursive:true})
const browser=await openBrowser()
try{
  for(const tag of process.env.ONLY?.split(',')??['gl','gpu']){
    const page=await browser.newPage({viewport:{width:1280,height:720}})
    const errors=[]
    page.on('pageerror',e=>errors.push(e.stack))
    page.on('console',m=>{if(m.type()==='error')errors.push(m.text())})
    const read=()=>page.evaluate(()=>JSON.parse(window.render_game_to_text()))
    const key=k=>page.keyboard.press(k)
    const shot=name=>page.screenshot({path:dir+'/'+tag+'-'+name+'.png'})
    const speed=()=>page.inputValue('#rate')
    const rate=n=>page.selectOption('#rate',String(n))
    try{
      await page.goto(base+'/hangar.html?probe&meter&mute&backend='+(tag==='gl'?'gl&quality=low':'gpu&quality=high'))
      await page.waitForFunction(()=>typeof window.render_game_to_text==='function')
      await page.click('#blueprints')
      await page.getByRole('button',{name:/Chandra 01/}).click()
      await page.click('#launch')
      await rate(100)
      await page.waitForSelector('#moonOpen',{state:'visible'})
      assert.equal(await speed(),'1')
      await page.click('#moonOpen')
      await page.click('#watchMoon')
      await page.waitForFunction(()=>!document.querySelector('#panel').open)
      const turning=await read()
      assert.ok(turning.state.burn.status==='turning')
      const path=turning.route
      await rate(20)
      await page.waitForFunction(()=>JSON.parse(window.render_game_to_text()).state.journey)
      assert.equal(await speed(),'1')
      await page.click('#approachMoon')
      await page.waitForFunction(()=>JSON.parse(window.render_game_to_text()).paused&&!JSON.parse(window.render_game_to_text()).coasting)
      const near=await read()
      assert.equal(near.state.tick+12000,path.arrival)
      assert.equal(near.state.burn.status,'complete')
      await key('F2')
      const [photo]=await Promise.all([page.waitForEvent('download'),page.click('#still')])
      await photo.saveAs(dir+'/'+tag+'-coast.png')
      await key('Escape')
      await key('v')
      await shot('survey')
      await page.click('#pause')
      await rate(20)
      await key('F3')
      assert.ok((await read()).recording)
      await page.waitForFunction(tick=>JSON.parse(window.render_game_to_text()).state.tick>tick+1850,near.state.tick)
      const [file]=await Promise.all([page.waitForEvent('download'),key('F3')])
      await file.saveAs(dir+'/'+tag+'-survey.webm')
      await page.click('#coastMoon')
      await page.waitForFunction(()=>!JSON.parse(window.render_game_to_text()).coasting&&JSON.parse(window.render_game_to_text()).paused)
      const actual=await read()
      assert.equal(actual.state.tick,path.arrival)
      assert.ok(Math.abs(actual.state.journey.moonHeight-path.height)<1)
      await page.click('#lunarBrake')
      await page.click('#watchMoon')
      await page.waitForFunction(()=>!document.querySelector('#panel').open)
      await rate(5)
      await page.waitForFunction(()=>JSON.parse(window.render_game_to_text()).state.burn.status==='firing')
      await shot('brake')
      await page.waitForFunction(()=>JSON.parse(window.render_game_to_text()).state.burn.status==='complete')
      const station=await read()
      assert.ok(station.won&&station.state.journey.captured)
      await page.click('#halfMoon')
      await page.waitForFunction(()=>!JSON.parse(window.render_game_to_text()).coasting&&JSON.parse(window.render_game_to_text()).paused)
      await page.click('#halfMoon')
      await page.waitForFunction(()=>!JSON.parse(window.render_game_to_text()).coasting)
      const lit=await read()
      assert.ok(lit.scene.moon.sunElevation>15)
      await shot('return-light')
      console.log(tag,'live departure',turning.state.tick,'altitude',actual.state.journey.moonHeight,
        'orbit at',station.state.tick,'sun elevation',lit.scene.moon.sunElevation.toFixed(2),'PNG and WebM')
      assert.deepEqual(errors,[])
    }catch(e){
      console.error(errors)
      await shot('failed')
      throw e
    }finally{await page.close()}
  }
}finally{await browser.close()}
