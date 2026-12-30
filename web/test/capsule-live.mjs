// No clock hooks. Make a real-time return with the player-visible controls.
import assert from 'node:assert/strict'
import {mkdir} from 'node:fs/promises'
import {openBrowser} from './browser.mjs'
const base=process.env.BASE??'http://127.0.0.1:4185'
const dir=process.env.ART??'../artifacts/capsule-live'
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
    const phase=async mode=>page.waitForFunction(name=>JSON.parse(window.render_game_to_text()).state.capsule?.mode===name,mode)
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
      await page.getByRole('button',{name:/Sagar 01/}).click()
      await page.click('#launch')
      await rate(100)
      await page.waitForSelector('#homeOpen',{state:'visible'})
      assert.equal(await page.inputValue('#rate'),'1')
      await key('n')
      await page.waitForSelector('#fireHome:enabled')
      const plan=await read()
      await shot('plan')
      assert.equal(plan.forecast.phase,'recovered')
      await page.click('#fireHome')
      await page.waitForSelector('#separateCM:visible')
      await key('Enter')
      await phase('coast')
      const release=await read()
      assert.ok(release.paused&&!release.won)
      await key(' ')
      await rate(5)
      await page.waitForFunction(()=>JSON.parse(window.render_game_to_text()).state.tick>
        JSON.parse(window.render_game_to_text()).state.capsule.release+280)
      await shot('free')
      for(const label of ['entry','hot','braking','drogues','mains','final']){
        await key('n')
        await phase(label)
        assert.equal((await read()).paused,true)
        if(label==='hot')await photo('shield')
        else await shot(label)
      }
      await key(' ')
      await rate(5)
      await page.waitForFunction(()=>JSON.parse(window.render_game_to_text()).state.height<60)
      await rate(1)
      await key('F3')
      assert.ok((await read()).recording)
      await page.waitForFunction(()=>JSON.parse(window.render_game_to_text()).state.height<15)
      await shot('descent')
      await phase('water')
      await page.waitForFunction(()=>JSON.parse(window.render_game_to_text()).scene.capsule.spray>0)
      await shot('contact')
      await page.waitForFunction(()=>JSON.parse(window.render_game_to_text()).scene.capsule.bags>=3)
      await shot('inflating')
      const [clip]=await Promise.all([page.waitForEvent('download'),key('F3')])
      await clip.saveAs(dir+'/'+tag+'-return.webm')
      await phase('splash')
      const after=await read()
      assert.deepEqual(after.state,plan.forecast)
      assert.ok(after.won&&after.scene.capsule.bags>=3)
      await photo('afloat')
      await page.reload()
      await page.waitForFunction(()=>typeof window.render_game_to_text==='function')
      await page.click('#blueprints')
      await page.getByRole('button',{name:'View splash'}).click()
      await phase('splash')
      assert.deepEqual((await read()).state,after.state)
      console.log(tag,'launch through stable recovery, release',release.state.tick,'end',after.state.tick,
        'tilt',after.state.capsule.heel,'PNG and WebM, restored')
      assert.deepEqual(errors,[])
    }catch(e){
      console.error(errors)
      await shot('failed')
      throw e
    }finally{await page.close()}
  }
}finally{await browser.close()}
