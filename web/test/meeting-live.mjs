// Real browser clocks and visible controls only. Both launches share one programme.
import assert from 'node:assert/strict'
import {mkdir,stat} from 'node:fs/promises'
import {openBrowser} from './browser.mjs'

const base=process.env.BASE??'http://127.0.0.1:4185'
const dir=process.env.ART??'../artifacts/meeting-live'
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
    const tick=t=>page.waitForFunction(n=>JSON.parse(window.render_game_to_text()).state.tick>=n,t)
    const ascent=async id=>{
      await page.click('#launch')
      await rate(100)
      await page.waitForSelector('#meetStart',{state:'visible',timeout:60000})
      const orbit=await read()
      assert.ok(orbit.paused&&orbit.state.inserted&&orbit.fleet.active===id)
      assert.equal(await page.inputValue('#rate'),'1')
      return orbit
    }
    try{
      await page.goto(base+'/hangar.html?probe&mute&backend='+(tag==='gl'?'gl&quality=low':'gpu&quality=high'))
      await page.waitForFunction(()=>typeof window.render_game_to_text==='function')
      await page.selectOption('#goal','11')
      const one=await ascent(1)
      await page.click('#meetStart')
      await page.locator('#name').fill('Rahi 02')
      await page.locator('#name').blur()
      const two=await ascent(2)
      assert.equal(two.fleet.ships[0].tick,one.state.tick+two.state.tick)
      await key('l')
      await page.click('#meet1')
      await page.waitForSelector('#flyMeet:enabled')
      const prediction=await read()
      assert.equal(prediction.meeting.gap,500)
      assert.deepEqual(prediction.fleet,two.fleet)
      await shot('plan')
      await page.click('#flyMeet')
      await page.waitForSelector('#meetNext')
      const course=(await read()).state.meeting
      await key('n')
      await tick(course.departure)
      await key('4')
      await rate(20)
      await key('Space')
      await tick(course.departure+200)
      const burning=await read()
      assert.ok(burning.state.thrust>0&&burning.state.burn.status==='firing')
      await shot('fire')
      await rate(100)
      await tick(course.coast+40)
      await key('Space')
      const coast=await read()
      assert.ok(coast.paused&&coast.state.meeting.mode==='drift')
      await key('4')
      await shot('coast')
      await key('n')
      await tick(course.coast+Math.floor((course.brake-course.coast)/2))
      await key('n')
      await tick(course.brake-2400)
      await rate(100)
      await key('Space')
      await tick(course.arrival)
      const done=await read()
      assert.equal(done.state.tick,course.arrival)
      assert.deepEqual(done.state.r,prediction.meeting.arc.at(-1))
      assert.deepEqual(done.fleet.ships[0].r,prediction.meeting.reference.at(-1))
      assert.ok(done.paused&&done.won&&done.mode==='formation')
      assert.ok(Math.abs(done.scene.formation.centreDistance-500)<1)
      await shot('arrival')
      await key('F2')
      const [image]=await Promise.all([page.waitForEvent('download'),page.click('#still')])
      const file=dir+'/'+tag+'-together.png'
      await image.saveAs(file)
      assert.ok((await stat(file)).size>12000)
      assert.deepEqual((await read()).state,done.state)
      await key('Escape')
      await key('Space')
      await key('F3')
      assert.ok((await read()).recording)
      await tick(done.state.tick+53)
      await key('5')
      const flipped=await read()
      assert.equal(flipped.mode,'reverse')
      assert.equal(flipped.fleet.active,2)
      await tick(flipped.state.tick+50)
      const [video]=await Promise.all([page.waitForEvent('download'),key('F3')])
      await video.saveAs(dir+'/'+tag+'-formation.webm')
      await key('Space')
      const after=await read()
      assert.ok(after.paused&&!after.recording)
      assert.notDeepEqual(after.fleet.ships[0].r,done.fleet.ships[0].r)
      assert.ok(after.state.meeting.matched)
      await shot('reverse')
      console.log(tag,'live launch ticks',one.state.tick,two.state.tick,'met',course.arrival,
        'distance',done.scene.formation.centreDistance,'recorded both directions')
      assert.deepEqual(errors,[])
    }catch(e){
      console.error(errors)
      await shot('failed')
      throw e
    }finally{await page.close()}
  }
}finally{await browser.close()}
