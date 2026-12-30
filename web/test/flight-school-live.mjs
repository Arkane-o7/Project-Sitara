// Compare the two launch interfaces using the ordinary live mission clock.
import assert from 'node:assert/strict'
import {mkdir,writeFile} from 'node:fs/promises'
import {openBrowser} from './browser.mjs'
const base=process.env.BASE??'http://127.0.0.1:4185'
const out=process.env.ART??'../artifacts/verify/flight-school-live'
await mkdir(out,{recursive:true})
const b=await openBrowser()
try{
  for(const tag of ['gl','gpu']){
    const v=tag==='gl'?{width:1280,height:720}:{width:1920,height:1080}
    const ctx=await b.newContext({viewport:v,reducedMotion:'reduce'})
    for(const action of ['fly','firstFlight']){
      const p=await ctx.newPage()
      const errors=[]
      p.on('pageerror',e=>errors.push(e.message))
      await p.goto(base+'/flight.html?mute&'+(tag==='gl'?'backend=gl&quality=low':'quality=high'))
      await p.locator('#'+action).click()
      await p.locator('#loading').waitFor({state:'hidden'})
      if(action==='firstFlight'){
        await p.locator('#lessonGo').waitFor()
        assert.equal(await p.evaluate(()=>JSON.parse(window.render_game_to_text()).state.paused),true)
        await p.keyboard.press('Space')
      }
      await p.waitForFunction(()=>JSON.parse(window.render_game_to_text()).state.met>=1)
      const result=await p.evaluate(async()=>{
        const sample=()=>JSON.parse(window.render_game_to_text())
        const start=sample(),times=[]
        let previous=await new Promise(requestAnimationFrame)
        do{
          const now=await new Promise(requestAnimationFrame)
          times.push(now-previous)
          previous=now
        }while(sample().state.met<5)
        const {state,backend}=sample()
        times.sort((a,b)=>a-b)
        const percentile=f=>Math.round(times[Math.ceil(times.length*f)-1]*10)/10
        return {backend,from:start.state.met,to:state.met,thrust:state.thrust,phase:state.phase,
          callbacks:times.length,medianMs:percentile(.5),p95Ms:percentile(.95),worstMs:percentile(1)}
      })
      assert.equal(result.backend,tag==='gl'?'WebGL 2':'WebGPU')
      assert(result.phase==='ascent'&&result.thrust>0&&result.to>result.from&&result.callbacks>1)
      await p.screenshot({path:out+'/'+tag+'-'+action+'.jpg',quality:90})
      await writeFile(out+'/'+tag+'-'+action+'.json',JSON.stringify(result,null,2))
      console.log(tag,action,JSON.stringify(result))
      assert.deepEqual(errors,[])
      await p.close()
    }
    await ctx.close()
  }
}finally{await b.close()}
