import {openBrowser} from './browser.mjs'
import {checkRoomPixels} from './room-pixels.mjs'
import {mkdir,writeFile} from 'node:fs/promises'
import assert from 'node:assert/strict'

const out=process.env.ART??'../artifacts/verify/recovery-live'
const base=process.env.BASE??'http://127.0.0.1:4185'
const browser=await openBrowser()
await mkdir(out,{recursive:true})
try{
  for(const [tag,width,height] of [['gpu',1920,1080],['gl',1280,720]]){
    const page=await browser.newPage({viewport:{width,height}})
    const errors=[]
    page.on('pageerror',e=>errors.push(e.message))
    page.on('console',m=>{if(m.type()==='error')errors.push(m.text())})
    page.setDefaultTimeout(38000)
    const read=()=>page.evaluate(()=>JSON.parse(window.render_game_to_text()))
    const click=id=>page.locator('#'+id).click()
    await page.goto(base+'/flight.html?probe&mute'+(tag==='gl'?'&quality=low&backend=gl':''))
    await click('chooseStart')
    await page.locator('#phaseList button:nth-child(3)').click()
    await click('phaseFly')
    await click('returnOpen')
    await page.locator('#returnChoices button').last().click()
    await click('returnRoom')
    await page.locator('#controlHall').waitFor()
    await page.selectOption('#roomPlace','search')
    await page.waitForFunction(()=>JSON.parse(window.render_game_to_text()).room?.fixSource==='radio')
    const located=await read()
    assert.equal(located.backend,tag==='gpu'?'WebGPU':'WebGL 2')
    assert.equal(located.room.view,'search')
    assert.equal(BigInt(located.state.recovery.best.received)-BigInt(located.room.fixEpoch),9n)
    await checkRoomPixels(page,out+'/'+tag+'-report.png')
    assert.equal(await page.locator('#watchOrder option:checked').textContent(),'Launch and follow')
    // Remain on the live clock until the launch interlock clears.
    await click('watchApply')
    await page.waitForFunction(()=>JSON.parse(window.render_game_to_text()).room?.chart?.boat)
    const first=await read()
    assert.equal(first.state.recovery.boat.order,'follow')
    const elapsed=await page.evaluate(()=>new Promise(resolve=>{
      const samples=[],start=performance.now()
      let last=0
      requestAnimationFrame(function count(t){
        if(last)samples.push(t-last)
        last=t
        if(samples.length>=240||t-start>6800)resolve(samples)
        else requestAnimationFrame(count)
      })
    }))
    // The approach gauge and chart repaint at least every five simulation
    // ticks. Compare exact values at a shared tick, bounding the interim age.
    const probe=await read()
    // A reply can arrive after the RAF and before an external observer.
    // Inspect both sides of that boundary without disturbing frame timing.
    const pairs=await page.evaluate(async()=>{
      const rows=[]
      const now=()=>{
        const v=JSON.parse(window.render_game_to_text())
        return {tick:Number(v.state.tick),plot:Number(v.room.approachTick),
          current:Number(v.state.recovery.approach.tick),worker:Number(v.workerTick),
          rendered:Number(v.room.renderedTick),events:v.events.length,expected:v.state.events}
      }
      for(let i=0;i<24;i++){
        const frame=await new Promise(resolve=>requestAnimationFrame(()=>resolve(now())))
        await new Promise(resolve=>setTimeout(resolve,8))
        rows.push([frame,now()])
      }
      return rows
    })
    await writeFile(out+'/'+tag+'-age.json',JSON.stringify(pairs)+'\n')
    const age=BigInt(probe.state.tick)-BigInt(probe.room.approachTick)
    assert.ok(age>=0n&&age<=4n,'plot sample age '+age)
    for(const row of pairs.flat()){
      assert.ok(Number.isSafeInteger(row.worker))
      assert.equal(row.current,row.tick)
      assert.equal(row.rendered,row.tick)
      assert.ok(row.worker>=row.tick)
      assert.equal(row.events,row.expected)
      assert.ok(row.tick>=row.plot&&row.tick-row.plot<=4,'live plot '+JSON.stringify(row))
    }
    const same=await page.waitForFunction(()=>{
      const v=JSON.parse(window.render_game_to_text())
      return v.state.tick===v.room.approachTick?v:false
    })
    const last=await same.jsonValue()
    assert.equal(last.room.view,'search')
    assert.deepEqual(last.room.chart,last.state.recovery.plot)
    assert.equal(last.room.seaLevel,last.state.recovery.approach.level)
    assert.notEqual(last.room.seaLevel,first.room.seaLevel)
    assert.ok(BigInt(last.room.approachTick)>BigInt(first.room.approachTick))
    assert.ok(last.room.chart.boatToFix<first.room.chart.boatToFix)
    await checkRoomPixels(page,out+'/'+tag+'-boat.png')
    await writeFile(out+'/'+tag+'-timing.json',JSON.stringify({located,first,probe,last,elapsed}))
    const dt=elapsed.slice().sort((a,b)=>a-b)
    console.log(tag,[width,height],dt.length,'intervals, mean fps, median, p95 (ms)',
      (1000*dt.length/dt.reduce((a,b)=>a+b,0)).toFixed(1),dt[Math.floor(.5*dt.length)].toFixed(2),
      dt[Math.floor(.95*dt.length)].toFixed(2),'boat to fix (m)',first.room.chart.boatToFix,last.room.chart.boatToFix)
    assert.deepEqual(errors,[])
    await page.close()
  }
}finally{await browser.close()}
