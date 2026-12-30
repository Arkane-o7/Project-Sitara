import assert from 'node:assert/strict'
import {mkdir} from 'node:fs/promises'
import {openBrowser} from './browser.mjs'
const base=process.env.BASE??'http://127.0.0.1:4185'
const dir=process.env.ART??'../artifacts/workshop-control'
await mkdir(dir,{recursive:true})
const browser=await openBrowser()
try{
  for(const env of ['gl','gpu']){
    const page=await browser.newPage({viewport:{width:1366,height:768}})
    const errors=[]
    page.on('pageerror',e=>errors.push(String(e.stack)))
    page.on('console',m=>{if(m.type()==='error')errors.push(m.text())})
    const frame=ms=>page.evaluate(async ms=>{
      await window.advanceTime(ms??0)
      return JSON.parse(window.render_game_to_text())
    },ms)
    const shot=name=>page.screenshot({path:dir+'/'+env+'-'+name+'.png'})
    const launch=async()=>{
      await page.click('#launch')
      await page.waitForFunction(()=>JSON.parse(window.render_game_to_text()).playing)
    }
    try{
      await page.goto(base+'/hangar.html?manual&mute&backend='+env+'&quality='+(env==='gl'?'low':'high'))
      await page.waitForFunction(()=>typeof window.render_game_to_text==='function')
      await page.click('#blueprints')
      await page.getByRole('button',{name:/Udaan 01/}).click()
      await page.waitForFunction(()=>JSON.parse(window.render_game_to_text()).state.stages.length===1)
      await page.fill('#name','Test vehicle')
      await page.press('#name','Enter')
      await page.click('#blueprints')
      await page.getByRole('button',{name:/Save .*Test vehicle/}).click()
      await page.click('#closePanel')
      await launch()
      const reached=await frame(180000)
      assert.ok(reached.won&&reached.state.maxHeight>100000)
      const crash=await frame(422000)
      assert.equal(crash.state.phase,'breakup')
      assert.match(crash.report,/12 g/)
      await shot('loss')
      await page.getByRole('button',{name:'Retry'}).click()
      await page.waitForFunction(()=>JSON.parse(window.render_game_to_text()).state.tick===0&&JSON.parse(window.render_game_to_text()).playing)
      await page.click('#blueprints')
      await page.getByRole('button',{name:'Back to hangar'}).click()
      await page.click('#blueprints')
      await page.getByRole('button',{name:/Aaroh 01.*Survey/}).click()
      await page.waitForFunction(()=>JSON.parse(window.render_game_to_text()).state.solids===2)
      await page.click('#part-1')
      await page.getByRole('button',{name:'Move toward base'}).click()
      await page.waitForFunction(()=>JSON.parse(window.render_game_to_text()).state.stages[0].capacity===32000)
      await page.click('#undo')
      await page.waitForFunction(()=>JSON.parse(window.render_game_to_text()).state.stages[0].capacity===110000)
      await launch()
      await page.click('#automatic')
      const wait=await frame(135100)
      assert.equal(wait.state.solids,2)
      assert.equal(wait.state.solidFuel,0)
      await page.click('#stage')
      const drop=await frame(1200)
      assert.equal(drop.state.debris.length,2)
      assert.ok(drop.state.mass<wait.state.mass-52720)
      await shot('manual-release')
      await page.focus('#view')
      await page.keyboard.press('Enter')
      const upper=await frame(200)
      assert.equal(upper.state.active,1)
      assert.ok(upper.state.fuel[1]<32000)
      await page.focus('#throttle')
      await page.keyboard.press('Home')
      const idle=await frame(300)
      assert.equal(idle.state.lever,0)
      const coast=await frame(10000)
      assert.equal(coast.state.fuel[1],idle.state.fuel[1])
      await page.keyboard.press('End')
      const relit=await frame(1000)
      assert.ok(relit.state.fuel[1]<coast.state.fuel[1])
      await shot('relit')
      console.log(env,'goal, breakup, retry, order, booster release, core drop, cutoff and restart',relit.state.time)
      assert.deepEqual(errors,[])
    }catch(e){
      console.log(errors)
      await shot('failed')
      throw e
    }finally{await page.close()}
  }
}finally{await browser.close()}
