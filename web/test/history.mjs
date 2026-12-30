// Headless controls and replay of the same trial commands a player sends.
import {strict as assert} from 'node:assert'
import {mkdir} from 'node:fs/promises'
import {openBrowser} from './browser.mjs'

const base=process.env.BASE??'http://127.0.0.1:4185'
const out=process.env.ART??'../artifacts/history'
await mkdir(out,{recursive:true})
const browser=await openBrowser()
const sizes={gl:[1280,720],gpu:[1440,900],small:[320,568],short:[568,320],phone:[393,852]}
let completed
try {
  for(const tag of process.env.ONLY?.split(',')??['gl','gpu','small','short']) {
    const [width,height]=sizes[tag],touch=width<900,low=tag!=='gpu'
    const page=await browser.newPage({viewport:{width,height},isMobile:touch,hasTouch:touch,reducedMotion:'reduce'})
    const errors=[]
    page.setDefaultTimeout(15000)
    page.on('pageerror',e=>{errors.push(e.stack);console.error(e.stack)})
    page.on('console',m=>{
      if(m.type()==='error'||/shader error|validation error/i.test(m.text())){
        errors.push(m.text());console.error(m.text().slice(0,400))
      }
    })
    const shot=name=>page.screenshot({path:out+'/'+tag+'-'+name+'.png'})
    const snap=(ms=0)=>page.evaluate(async ms=>{
      await window.advanceTime(ms)
      return JSON.parse(window.render_game_to_text())
    },ms)
    const visible=async selector=>{
      const b=await page.locator(selector).boundingBox()
      assert.ok(b&&b.x>=-.5&&b.y>=-.5&&b.x+b.width<=width+.5&&b.y+b.height<=height+.5,
        selector+' '+JSON.stringify(b))
    }
    const tap=async selector=>{
      await visible(selector)
      await page.locator(selector)[touch?'tap':'click']()
      return snap()
    }
    const key=async k=>{await page.keyboard.press(k);return snap()}
    const launch=async()=>{
      const x=await tap('#startTrial')
      assert.ok(x.flying&&x.state.tick===0&&x.state.phase!=='ready')
      return x
    }
    const ready=()=>page.waitForFunction(()=>typeof window.render_game_to_text==='function',null,{timeout:55000})
    try {
      const opts='?mute&manual&probe&backend='+(low?'gl&quality=low':'gpu&quality=high')
      await page.goto(base+'/flight.html'+opts)
      assert.equal(await page.locator('#historyOpen').count(),1,'Missing historical flights from title')
      await ready()
      await page.locator('#historyOpen').waitFor({state:'visible'})
      await visible('#historyOpen')
      await shot('title')
      const link=new URL(await page.locator('#historyOpen').evaluate(e=>e.href))
      assert.equal(link.pathname,'/history.html')
      assert.ok(link.searchParams.has('mute'))
      await page.goto(base+link.pathname+opts)
      await ready()
      const menu=await snap()
      assert.equal(menu.scene.backend,low?'WebGL 2':'WebGPU')
      assert.deepEqual(menu.passed,[])
      assert.equal(menu.state.year,2018)
      await shot('pad')
      const open=await tap('#select23')
      assert.equal(open.state.year,2023)
      assert.equal(open.chapter,false)
      await shot('first')
      await tap('#select18')
      await launch()
      const rising=await snap(1250)
      assert.ok(rising.state.thrust>0&&rising.state.height>42)
      await shot('motor')
      assert.ok(await page.locator('#command').isDisabled())
      const cue=await tap('#nextCue')
      assert.ok(cue.paused&&cue.state.cue&&cue.state.phase==='escape')
      await shot('apex')
      await tap('#command')
      assert.equal((await snap(1600)).state.phase,'free')
      await shot('split')
      await snap(10400)
      await tap('#command')
      const torn=await snap(900)
      assert.equal(torn.state.phase,'torn')
      const crash=await tap('#nextCue')
      assert.equal(crash.state.phase,'impact')
      assert.ok(!crash.state.won)
      await shot('impact')
      await tap('#retry')
      assert.equal((await snap()).state.phase,'ready')
      await launch()
      assert.deepEqual((await tap('#nextCue')).state,cue.state)
      await key('Enter')
      const drag=await snap(16700)
      assert.equal(drag.state.sails,2)
      await shot('drogues')
      await page.reload()
      await ready()
      const replay=await tap('#resumeTrial')
      assert.deepEqual(replay.state,drag.state)
      assert.equal(replay.paused,true)
      await key('n')
      const mains=await tap('#command')
      assert.ok(mains.state.mainOK)
      await snap(24000)
      await shot('mains')
      await key('v')
      await shot('ground')
      await key('v')
      await shot('onboard')
      await key('v')
      const landed=await tap('#nextCue')
      assert.ok(landed.state.won&&landed.state.inWater)
      assert.deepEqual(landed.passed,[2018])
      await shot('result')
      const next=await tap('#continue')
      assert.ok(next.chapter&&next.state.year===2023)
      await launch()
      const turned=await tap('#pitchDown')
      assert.ok(turned.state.trim>0)
      await tap('#centre')
      await snap(3400)
      await shot('climb')
      await key('v')
      await shot('long')
      await key('v')
      await shot('down')
      await key('v')
      const box=await tap('#nextCue')
      assert.equal(box.state.phase,'boost')
      assert.ok(box.paused&&box.state.cue)
      await shot('mach')
      const release=await tap('#command')
      assert.ok(release.state.abortOK)
      await snap(1100)
      await shot('escape')
      await tap('#nextCue')
      await tap('#command')
      await snap(16600)
      await shot('upper')
      await tap('#nextCue')
      await tap('#command')
      const deployed=await snap(19200)
      assert.equal(deployed.state.sails,3)
      await shot('trio')
      const done=await tap('#nextCue')
      assert.ok(done.state.won)
      assert.deepEqual(done.passed,[2018,2023])
      await shot('complete')
      await page.reload()
      await ready()
      assert.deepEqual((await snap()).passed,[2018,2023])
      if(completed)assert.deepEqual(done.state,completed)
      else completed=done.state
      assert.deepEqual(errors,[])
      console.log(tag,'completed',landed.state.tick,done.state.tick,'impact',crash.state.tick,
        '3 mains',deployed.state.diameter,'m, layout',width,height)
    } catch(e) {
      await shot('failed')
      throw e
    } finally {await page.close()}
  }
} finally {await browser.close()}
