// Enter a measured Kourou pass using a save made through the actual client.
// The second page uses the animation clock, including radio and crew inputs.
import {openBrowser} from './browser.mjs'
import {checkRoomPixels} from './room-pixels.mjs'
import {mkdir,writeFile} from 'node:fs/promises'
import assert from 'node:assert/strict'

const out=process.env.ART??'../artifacts/verify/comms-live'
const base=process.env.BASE??'http://127.0.0.1:4185'
const browser=await openBrowser()
await mkdir(out,{recursive:true})
try{
  for(const [tag,width,height] of [['gpu',1920,1080],['gl',1280,720]]){
    const page=await browser.newPage({viewport:{width,height}})
    const errors=[]
    page.on('pageerror',e=>errors.push(e.message))
    page.on('console',m=>{if(m.type()==='error')errors.push(m.text())})
    page.setDefaultTimeout(15000)
    const url=base+'/flight.html?probe&mute'+(tag==='gl'?'&quality=low&backend=gl':'')
    const read=()=>page.evaluate(()=>JSON.parse(window.render_game_to_text()))
    const click=id=>page.locator('#'+id).click()
    await page.goto(url+'&manual')
    for(const id of ['begin','primary','primary','primary'])await click(id)
    await page.evaluate(()=>window.advanceTime(195560*50))
    await click('showRadio')
    await page.locator('#radio').waitFor()
    const before=(await read()).state
    assert.equal(before.network.station,2)
    assert.ok(before.network.fresh)
    assert.equal(before.rate,1)
    await click('radioSave')
    await page.waitForFunction(()=>document.querySelector('#radioConfirm').textContent.includes('saved'))
    await page.goto(url)
    await click('resume')
    await click('radioRoom')
    await page.locator('#controlHall').waitFor()
    await page.locator('#callRoute').selectOption('2')
    await click('callSend')
    await page.waitForFunction(()=>JSON.parse(window.render_game_to_text()).state.network.stage==='readback')
    await click('toCrew')
    await click('radioSend')
    await click('radioRoom')
    await page.waitForFunction(()=>JSON.parse(window.render_game_to_text()).room?.replyTick)
    const first=await read()
    assert.equal(first.backend,tag==='gpu'?'WebGPU':'WebGL 2')
    assert.equal(first.room.replyTick,first.state.network.report.tick)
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
    const last=await read()
    assert.equal(last.room.view,'comms')
    assert.equal(last.room.replyTick,first.room.replyTick)
    assert.equal(last.state.network.report.station,2)
    assert.ok(BigInt(last.room.netTick)>BigInt(first.room.netTick))
    assert.ok(BigInt(last.room.netTick)<BigInt(last.state.tick))
    await checkRoomPixels(page,out+'/'+tag+'-reply.png')
    await writeFile(out+'/'+tag+'-timing.json',JSON.stringify({first,last,elapsed}))
    const dt=elapsed.slice().sort((a,b)=>a-b)
    console.log(tag,[width,height],dt.length,'intervals, mean fps, median, p95 (ms)',
      (1000*dt.length/dt.reduce((a,b)=>a+b,0)).toFixed(1),dt[Math.floor(.5*dt.length)].toFixed(2),
      dt[Math.floor(.95*dt.length)].toFixed(2),'samples',first.room.netTick,last.room.netTick,'reply',last.room.replyTick)
    assert.deepEqual(errors,[])
    await page.close()
  }
}finally{await browser.close()}
