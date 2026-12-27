// Repeat a held-count view on identical hardware in both clients.
// Each pass runs the actual render loop with controlled simulation time.
import {chromium} from 'playwright'
import {mkdir,writeFile} from 'node:fs/promises'
import assert from 'node:assert/strict'
import os from 'node:os'

const base=process.env.BASE??'http://127.0.0.1:4173'
const out=process.env.ART??'../artifacts/forest/pacing'
const passes=Number(process.env.PASSES||3),samples=Number(process.env.SAMPLES||180)
assert(passes>=1&&Number.isInteger(passes)&&samples>=60&&Number.isInteger(samples))
const browser=await chromium.launch({channel:'chrome',headless:true,args:['--mute-audio']})
const report={host:os.cpus()[0].model,ram:os.totalmem(),os:os.release(),browser:browser.version(),
              passes,samples,measurements:[]}
const stats=values=>{
  const sorted=values.slice().sort((a,b)=>a-b)
  const at=q=>Number(sorted[Math.ceil(q*values.length)-1].toFixed(2))
  return {p50:at(.5),p95:at(.95),p99:at(.99),max:at(1),over100:values.filter(v=>v>100).length}
}
try{
  await mkdir(out,{recursive:true})
  for(const [backend,quality,query] of [['WebGPU','high',''],['WebGL 2','low','&backend=gl']]){
    for(let pass=1;pass<=passes;pass++){
      const page=await browser.newPage({viewport:{width:1280,height:720}})
      const errors=[]
      page.on('pageerror',e=>errors.push(e.message))
      page.on('console',m=>{if(m.type()==='error')errors.push(m.text())})
      await page.goto(base+'/flight.html?mute&manual&probe&quality='+quality+query)
      await page.waitForFunction(()=>window.render_game_to_text&&document.querySelector('#loading').hidden)
      for(const selector of ['#begin','#primary','#primary','#primary']){
        await page.click(selector)
        await page.evaluate(()=>window.advanceTime(0))
      }
      await page.evaluate(()=>window.advanceTime(53000))
      await page.keyboard.press('h')
      const run=await page.evaluate(async samples=>{
        const next=()=>new Promise(resolve=>requestAnimationFrame(()=>resolve(performance.now())))
        const read=()=>JSON.parse(window.render_game_to_text())
        async function collect(n){
          const frames=[],cost=[]
          let previous=await next()
          for(let j=0;j<n;j++){
            const start=performance.now()
            await window.advanceTime(j%3===0?50:0)
            cost.push(performance.now()-start)
            const now=await next()
            frames.push(now-previous)
            previous=now
          }
          return {frames,cost}
        }
        await collect(45)
        const before=read()
        const elapsed=await collect(samples)
        const after=read()
        return {backend:before.backend,resolution:before.resolution,mode:before.mode,
                tick:[before.state.tick,after.state.tick],hold:[before.state.hold,after.state.hold],
                met:[before.state.met,after.state.met],memory:[before.memory,after.memory],...elapsed}
      },samples)
      assert.equal(run.backend,backend)
      assert.deepEqual(run.resolution,[1280,720])
      assert.deepEqual(run.hold,[true,true])
      assert.deepEqual(run.met,[-7,-7])
      assert.equal(Number(run.tick[1])-Number(run.tick[0]),Math.ceil(samples/3))
      assert.deepEqual(errors,[])
      const intervals=stats(run.frames),submission=stats(run.cost)
      const fps=Number((1000*samples/run.frames.reduce((a,b)=>a+b,0)).toFixed(1))
      console.log(backend,pass,fps,'fps',intervals,'ms, submission p95',submission.p95,'ms')
      report.measurements.push({backend,quality,pass,fps,intervals,submission,...run})
      await page.close()
    }
  }
  await writeFile(out+'/site-cost.json',JSON.stringify(report))
}finally{await browser.close()}
