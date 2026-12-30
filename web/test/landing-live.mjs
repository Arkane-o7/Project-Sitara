// Use only the same clock, time controls and camera actions as a player.
import assert from 'node:assert/strict'
import {mkdir} from 'node:fs/promises'
import {openBrowser} from './browser.mjs'
const base=process.env.BASE??'http://127.0.0.1:4185'
const dir=process.env.ART??'../artifacts/landing-live'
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
    const rate=n=>page.selectOption('#rate',String(n))
    const phase=async mode=>page.waitForFunction(name=>JSON.parse(window.render_game_to_text()).state.landing?.mode===name,mode)
    const photo=async name=>{
      await key('F2')
      const [file]=await Promise.all([page.waitForEvent('download'),page.click('#still')])
      await file.saveAs(dir+'/'+tag+'-'+name+'.png')
      await key('Escape')
    }
    try{
      await page.goto(base+'/hangar.html?probe&mute&backend='+(tag==='gl'?'gl&quality=low':'gpu&quality=high'))
      await page.waitForFunction(()=>typeof window.render_game_to_text==='function')
      await page.click('#blueprints')
      await page.getByRole('button',{name:/Indu 01/}).click()
      await page.click('#launch')
      await rate(100)
      await page.waitForSelector('#moonOpen',{state:'visible'})
      assert.equal(await page.inputValue('#rate'),'1')
      await key('n')
      await page.click('#flyMoon')
      await page.click('#coastMoon')
      await page.waitForFunction(()=>JSON.parse(window.render_game_to_text()).paused&&!JSON.parse(window.render_game_to_text()).coasting)
      await key('n')
      await page.click('#flyMoon')
      await page.waitForSelector('#landOpen',{state:'visible'})
      await key('n')
      await page.waitForSelector('#releaseLander:enabled')
      const plan=await read()
      await shot('plan')
      console.log(tag,'release tick',plan.state.tick,'forecast',plan.forecast.phase,'slope',plan.forecast.landing.slope)
      assert.equal(plan.forecast.phase,'landed')
      await page.click('#releaseLander')
      await phase('lowering')
      const opened=await read()
      assert.equal(opened.scene.lander.open,0)
      assert.equal(opened.paused,true)
      assert.equal(opened.state.debris.length,3)
      await key(' ')
      await rate(5)
      await page.waitForFunction(()=>JSON.parse(window.render_game_to_text()).scene.lander.open===1)
      await shot('legs')
      for(const label of ['coasting','braking','approach','survey']){
        await key('n')
        await phase(label)
        assert.equal((await read()).paused,true)
        await shot(label)
      }
      const low=await read()
      assert.ok(low.state.landing.clearance<=150)
      await photo('low')
      await key(' ')
      await rate(5)
      await page.waitForFunction(()=>JSON.parse(window.render_game_to_text()).state.landing.clearance<30)
      await rate(1)
      await key('F3')
      assert.ok((await read()).recording)
      await page.waitForFunction(()=>JSON.parse(window.render_game_to_text()).state.landing.clearance<11)
      await shot('dust')
      const [clip]=await Promise.all([page.waitForEvent('download'),key('F3')])
      await clip.saveAs(dir+'/'+tag+'-descent.webm')
      await phase('landed')
      const after=await read()
      assert.deepEqual(after.state,plan.forecast)
      assert.ok(after.won)
      await photo('surface')
      await key('v')
      await shot('site')
      await page.reload()
      await page.waitForFunction(()=>typeof window.render_game_to_text==='function')
      await page.click('#blueprints')
      await page.getByRole('button',{name:'View site'}).click()
      await phase('landed')
      assert.deepEqual((await read()).state,after.state)
      console.log(tag,'real time from launch to landing',after.state.tick,'site restored, PNG and WebM')
      assert.deepEqual(errors,[])
    }catch(e){
      console.error(errors)
      await shot('failed')
      throw e
    }finally{await page.close()}
  }
}finally{await browser.close()}
