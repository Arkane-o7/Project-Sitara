// Two launches on a shared clock. Live worker, visible controls and muted capture.
import assert from 'node:assert/strict'
import {mkdir,stat} from 'node:fs/promises'
import {openBrowser} from './browser.mjs'

const base=process.env.BASE??'http://127.0.0.1:4185'
const dir=process.env.ART??'../artifacts/aarambh-live'
await mkdir(dir,{recursive:true})
const browser=await openBrowser()
try{
  for(const tag of process.env.ONLY?.split(',')??['gl','gpu']){
    const page=await browser.newPage({viewport:{width:1280,height:720},reducedMotion:'reduce'})
    const errors=[]
    page.on('pageerror',e=>errors.push(e.stack))
    page.on('console',m=>{if(m.type()==='error'||/validation error|shader error/i.test(m.text()))errors.push(m.text())})
    const read=()=>page.evaluate(()=>JSON.parse(window.render_game_to_text()))
    const key=k=>page.keyboard.press(k)
    const shot=name=>page.screenshot({path:dir+'/'+tag+'-'+name+'.png'})
    const rate=n=>page.selectOption('#rate',String(n))
    const ready=()=>page.waitForFunction(()=>typeof window.render_game_to_text==='function')
    const tick=t=>page.waitForFunction(n=>JSON.parse(window.render_game_to_text()).state.tick>=n,t)
    const compare=async choice=>{
      await page.click('#part--1')
      const before=await read()
      await page.click('#compareStarts')
      await page.waitForSelector('#startTrials[aria-busy=false]')
      const after=await read()
      assert.deepEqual(after.state,before.state)
      assert.deepEqual(after.fleet,before.fleet)
      await page.click('#plotSpeed')
      await shot('compare'+choice)
      await page.click('[data-delay="'+choice+'"]')
      await page.waitForSelector('#launch:enabled')
    }
    try{
      await page.goto(base+'/hangar.html?probe&mute&backend='+(tag==='gl'?'gl&quality=low':'gpu&quality=high'))
      await ready()
      await page.click('#blueprints')
      await page.getByRole('button',{name:/Aarambh 01/}).click()
      await page.waitForFunction(()=>JSON.parse(window.render_game_to_text()).design.coreDelay===111)
      await page.selectOption('#goal','11')
      await compare(-1)
      await page.click('#launch')
      await rate(100)
      await page.waitForFunction(()=>JSON.parse(window.render_game_to_text()).paused)
      const gate=await read()
      assert.equal(gate.state.tick,2220)
      assert.equal(gate.state.thrust,0)
      assert.equal(await page.inputValue('#rate'),'1')
      await shot('stopped')
      await key('F2')
      const [still]=await Promise.all([page.waitForEvent('download'),page.click('#still')])
      const file=dir+'/'+tag+'-boosters.png'
      await still.saveAs(file)
      assert.ok((await stat(file)).size>12000)
      await key('Escape')
      assert.deepEqual((await read()).state,gate.state)
      await key('i')
      await page.waitForFunction(()=>JSON.parse(window.render_game_to_text()).state.ignition.trigger>=0)
      const lit=await read()
      assert.ok(lit.paused&&!lit.state.thrust&&lit.state.ignition.first===-1)
      await key('Space')
      await key('F3')
      await tick(2250)
      await shot('parallel')
      await tick(2370)
      const [movie]=await Promise.all([page.waitForEvent('download'),key('F3')])
      await movie.saveAs(dir+'/'+tag+'-core.webm')
      await rate(100)
      await page.waitForSelector('#meetStart',{state:'visible',timeout:60000})
      const one=await read()
      assert.ok(one.state.inserted&&one.paused)
      assert.equal(one.state.ignition.first,2220)
      assert.equal(Math.round(one.state.reserve),4364)
      await page.click('#meetStart')
      await compare(60)
      await page.click('#launch')
      await rate(100)
      await page.waitForSelector('#meetStart',{state:'visible',timeout:60000})
      const two=await read()
      assert.ok(two.state.inserted&&two.paused&&two.fleet.active===2)
      assert.equal(two.state.ignition.first,1200)
      assert.equal(two.fleet.ships[0].tick,one.state.tick+two.state.tick)
      await page.reload()
      await ready()
      await page.click('#blueprints')
      await page.getByRole('button',{name:'Resume',exact:true}).first().click()
      await page.waitForFunction(()=>JSON.parse(window.render_game_to_text()).playing)
      const restored=await read()
      assert.equal(restored.fleet.clock,two.fleet.clock)
      assert.deepEqual(restored.fleet.ships,two.fleet.ships)
      assert.ok(restored.paused)
      await shot('restored')
      console.log(tag,'started in flight',one.state.ignition.first,two.state.ignition.first,'orbital reserve',
        one.state.reserve,two.state.reserve,'restored both flights at',restored.fleet.clock)
      assert.deepEqual(errors,[])
    }catch(e){
      await shot('failed').catch(()=>{})
      throw e
    }finally{await page.close()}
  }
}finally{await browser.close()}
