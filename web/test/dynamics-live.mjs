// Real animation loop in the same Chrome build as the other player checks.
import {openBrowser} from './browser.mjs'
import {mkdir,writeFile} from 'node:fs/promises'
import assert from 'node:assert/strict'
const out=process.env.ART??'../artifacts/verify/dynamics-live'
const browser=await openBrowser()
await mkdir(out,{recursive:true})
try{
  for(const [tag,width,height] of [['gpu',1920,1080],['gl',1280,720]]){
    const page=await browser.newPage({viewport:{width,height}})
    const errors=[]
    page.on('pageerror',e=>errors.push(e.message))
    page.on('console',m=>{if(m.type()==='error')errors.push(m.text())})
    const url=(process.env.BASE??'http://127.0.0.1:4185')+'/flight.html?probe'+(tag==='gl'?'&quality=low&backend=gl':'')
    const get=()=>page.evaluate(()=>JSON.parse(window.render_game_to_text()))
    page.setDefaultTimeout(12000)
    await page.goto(url)
    for(const id of ['begin','primary','primary','missionControl'])await page.locator('#'+id).click()
    await page.locator('#job').selectOption('10')
    await page.locator('#bias').click()
    await page.locator('#toOther').click()
    await page.locator('#poll').click()
    await page.locator('#authorize').click()
    await page.locator('#job').selectOption('10')
    await page.locator('#deskRate').selectOption('10')
    await page.waitForFunction(()=>JSON.parse(window.render_game_to_text()).state.met>=23,null,{timeout:62000})
    const result=await page.evaluate(async()=>{
      const elapsed=[],start=performance.now()
      const read=()=>JSON.parse(window.render_game_to_text()).state
      const first=read()
      await new Promise(resolve=>{
        let last=0
        requestAnimationFrame(function measure(t){
          if(last)elapsed.push(t-last)
          last=t
          if(elapsed.length>=240||t-start>6800)resolve()
          else requestAnimationFrame(measure)
        })
      })
      const end=read(),t=end.range.tracking
      return {elapsed,met:[first.met,end.met],first:first.tick,last:end.tick,
        firstReceive:first.range.tracking.sample.tick,lastReceive:t.sample.tick,
        output:[innerWidth,innerHeight],body:t.body,fresh:t.fresh,distance:t.sample.offset.distance}
    })
    await writeFile(out+'/'+tag+'-timing.json',JSON.stringify(result)+'\n')
    const dt=result.elapsed.slice().sort((a,b)=>a-b)
    const live=await get()
    assert.equal(live.backend,tag==='gpu'?'WebGPU':'WebGL 2')
    assert.equal(live.state.role,10)
    assert.ok(result.fresh&&result.body===0&&BigInt(result.lastReceive)>BigInt(result.firstReceive))
    assert.ok(BigInt(result.lastReceive)<BigInt(result.last))
    const button=page.locator('#flagPath')
    await button.click({timeout:24000})
    await page.keyboard.press('1')
    await page.waitForFunction(()=>JSON.parse(window.render_game_to_text()).state.range.tracking.flag?.at)
    const q=(await get()).state.range.tracking
    assert.ok(q.flag.distance>q.limit||q.flag.deltaV>q.speedLimit)
    await page.screenshot({path:out+'/'+tag+'-live.png'})
    await page.locator('#toOther').click()
    await page.locator('#readPath').click()
    await page.waitForFunction(()=>JSON.parse(window.render_game_to_text()).state.range.tracking.flag?.ack)
    assert.deepEqual(errors,[])
    console.log(tag,result.output,dt.length,'intervals, mean fps, median, p95 (ms)',
      (1000*dt.length/dt.reduce((a,b)=>a+b,0)).toFixed(1),
      dt[Math.floor(.5*dt.length)].toFixed(2),dt[Math.floor(.95*dt.length)].toFixed(2),
      'MET',result.met,'s, sample/report',q.flag.tick,q.flag.at)
    await page.close()
  }
}finally{await browser.close()}
