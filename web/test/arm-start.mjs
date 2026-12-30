// A callback queued during a long first draw may carry an older RAF
// timestamp than the end of that draw. It must never wind back the clock.
import {openBrowser} from './browser.mjs'
import assert from 'node:assert/strict'
const base=process.env.BASE??'http://127.0.0.1:4185'
const browser=await openBrowser()
try{
  for(const [tag,quality] of [['gl','low&backend=gl'],['gpu','high']]){
    if(process.env.ONLY&&process.env.ONLY!==tag)continue
    const page=await browser.newPage({viewport:{width:1280,height:720}})
    const errors=[]
    page.on('pageerror',e=>errors.push(e.message))
    page.on('console',m=>{if(m.type()==='error')errors.push(m.text())})
    await page.addInitScript(()=>{
      const frame=window.requestAnimationFrame.bind(window)
      let pending=false
      const samples=[]
      window.requestAnimationFrame=callback=>frame(now=>{
        const playing=document.querySelector('#home')?.hidden&&document.querySelector('#loading')?.hidden
        if(playing&&pending){
          // All callbacks for this frame see the same old timestamp.
          if(!window.stale)window.stale=now
          if(window.stale===now)now-=1250
          else pending=false
        }
        callback(now)
      })
      window.watchStart=()=>{
        pending=true
        const observe=()=>{
          const active=document.querySelector('#home').hidden&&document.querySelector('#loading').hidden
          if(active){
            const {state,mode}=JSON.parse(window.render_game_to_text())
            samples.push({time:performance.now(),tick:Number(state.tick),rate:state.rate,mode})
          }
          if(!samples.length||samples.at(-1).time-samples[0].time<900)frame(observe)
          else window.samples=samples
        }
        frame(observe)
      }
    })
    await page.goto(base+'/flight.html?arm=1&mute&quality='+quality)
    await page.locator('#begin').waitFor()
    await page.evaluate(()=>window.watchStart())
    await page.locator('#begin').click()
    await page.waitForFunction(()=>window.samples)
    const {stale,samples}=await page.evaluate(()=>({stale:window.stale,samples:window.samples}))
    assert(stale)
    const first=samples[0],last=samples.at(-1)
    const delta=last.tick-first.tick
    const expected=(last.time-first.time)/50
    console.log(tag,samples.length,'samples, first',first.tick,'last',last.tick,'ticks',delta,'expected',expected)
    assert.equal(first.tick,709)
    assert(samples.every(s=>s.rate===1&&s.mode==='walk'))
    assert(Math.abs(delta-expected)<3,'Opening time leaked into live play')
    assert.deepEqual(errors,[])
    await page.close()
  }
}finally{await browser.close()}
