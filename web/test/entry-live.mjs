// Jump forward once using the real integrator. The measurement uses the
// game's normal clock, with no manual rendering or snapshot polling loop.
import {openBrowser} from './browser.mjs'
import {mkdir,writeFile} from 'node:fs/promises'
import assert from 'node:assert/strict'
const base=process.env.BASE??'http://127.0.0.1:4185'
const out=process.env.ART??'../artifacts/verify/entry-live'
const browser=await openBrowser()
await mkdir(out,{recursive:true})
try{
  for(const [tag,width,height] of [['gpu',1920,1080],['gl',1280,720]]){
    const page=await browser.newPage({viewport:{width,height}})
    const errors=[]
    page.on('pageerror',e=>errors.push(e.message))
    page.on('console',m=>{if(m.type()==='error')errors.push(m.text())})
    await page.goto(base+'/flight.html?probe&mute'+(tag==='gl'?'&quality=low&backend=gl':''))
    for(const target of ['#chooseStart','#phaseList button:nth-child(2)','#phaseFly'])await page.locator(target).click()
    await page.waitForFunction(()=>JSON.parse(window.render_game_to_text()).state.phase==='entry')
    await page.keyboard.press('1')
    await page.evaluate(async()=>{
      const s=JSON.parse(window.render_game_to_text()).state
      await window.advanceTime((5093010-Number(s.tick))*50)
    })
    await page.waitForFunction(()=>JSON.parse(window.render_game_to_text()).entryLight?.gas>.92)
    const sampled=await page.evaluate(async()=>{
      const elapsed=[]
      const read=()=>{
        const {state,entryLight,backend}=JSON.parse(window.render_game_to_text())
        return {tick:state.tick,flux:state.entry.heatWm2,backend,rate:state.rate,...entryLight}
      }
      const first=read(),start=performance.now()
      await new Promise(resolve=>{
        let last=0
        requestAnimationFrame(function measure(t){
          if(last)elapsed.push(t-last)
          last=t
          if(elapsed.length>=240||t-start>10000)resolve()
          else requestAnimationFrame(measure)
        })
      })
      return {elapsed,first,last:read(),output:[document.querySelector('canvas').width,document.querySelector('canvas').height]}
    })
    const {elapsed,first,last}=sampled
    assert.equal(first.backend,tag==='gpu'?'WebGPU':'WebGL 2')
    assert.ok(first.flux>390000&&last.flux>390000&&last.flux!==first.flux)
    assert.equal(first.rate,1)
    const total=elapsed.reduce((a,b)=>a+b,0),advanced=Number(last.tick)-Number(first.tick)
    assert.ok(Math.abs(advanced-total/50)<5,'missed wall time')
    const sorted=elapsed.slice().sort((a,b)=>a-b)
    const q=x=>sorted[Math.floor(x*elapsed.length)].toFixed(2)
    const fps=(1000*elapsed.length/total).toFixed(1)
    await writeFile(out+'/'+tag+'.json',JSON.stringify(sampled))
    await page.screenshot({path:out+'/'+tag+'.png'})
    console.log(tag,sampled.output,elapsed.length,'intervals',fps,'fps, median p95 p99 over 100ms',
      q(.5),q(.95),q(.99),elapsed.filter(x=>x>100).length,'ticks',first.tick,last.tick)
    assert.deepEqual(errors,[])
    await page.close()
  }
}finally{await browser.close()}
