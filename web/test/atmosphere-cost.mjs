// Short 720p pacing diagnostic on the production build. This is not release hardware qualification.
import {openBrowser} from './browser.mjs'
import {mkdir,writeFile} from 'node:fs/promises'
import assert from 'node:assert/strict'
import os from 'node:os'

const base=process.env.BASE??'http://127.0.0.1:4173'
const out=process.env.ART??'../artifacts/limb/pacing'
const passes=Number(process.env.PASSES||3),samples=Number(process.env.SAMPLES||180)
assert(Number.isInteger(passes)&&passes>0&&Number.isInteger(samples)&&samples>=60&&samples%3===0)
const profiles=[['WebGPU','high',''],['WebGL 2','low','&backend=gl']]
const browser=await openBrowser()
const map=process.env.MAP==='1'
const ground=process.env.GROUND==='1'
assert.ok(!map||!ground,'Choose one camera profile')
const tracks=ground?[['pad',1140,'c'],['rise',1350,''],['trail',1830,'']]:
  map?[['ascent',2800,'4'],['release',3875,''],['coast',100000,'']]:[['ascent',2800,'y'],['release',3875,''],['coast',18000,'c']]
const data={model:os.cpus()[0].model,ram:os.totalmem(),release:os.release(),
  browser:browser.version(),warmup:45,passes,samples,measurements:[]}
const stats=a=>{
  const b=a.slice().sort((x,y)=>x-y)
  const q=n=>Number(b[Math.ceil(n*b.length)-1].toFixed(2))
  return {p50:q(.50),p95:q(.95),p99:q(.99),max:q(1),over100:b.filter(x=>x>100).length}
}
try{
  await mkdir(out,{recursive:true})
  for(const [backend,quality,query] of profiles)for(let pass=1;pass<=passes;pass++){
    const page=await browser.newPage({viewport:{width:1280,height:720}})
    const errors=[]
    page.on('pageerror',e=>errors.push(e.message))
    page.on('console',m=>{if(m.type()==='error')errors.push(m.text())})
    const step=ms=>page.evaluate(dt=>window.advanceTime(dt),ms)
    await page.goto(base+'/flight.html?manual&probe&quality='+quality+query)
    for(const selector of ['#begin','#primary','#primary','#primary']){
      await page.click(selector)
      await step(0)
    }
    for(const [name,tick,key] of tracks){
      const read=()=>page.evaluate(()=>JSON.parse(window.render_game_to_text()))
      const start=tick-15
      await step((start-Number((await read()).state.tick))*50)
      if(key)await page.keyboard.press(key)
      const check=await read()
      assert.deepEqual(check.resolution,[1280,720])
      assert.equal(check.backend,backend)
      assert.equal(check.mode,map?'map':ground||name==='coast'?'chase':'west')
      assert.equal(Number(check.state.tick),start)
      if(map){
        await step(0)
        const state=await read()
        assert.equal(state.map.plan.tick,state.state.tick)
      }
      const run=await page.evaluate(async ({samples,warmup})=>{
        const frame=()=>new Promise(resolve=>requestAnimationFrame(()=>resolve(performance.now())))
        const collect=async n=>{
          const intervals=[],elapsed=[]
          let last=await frame()
          for(let i=0;i<n;i++){
            const before=performance.now()
            await window.advanceTime(i%3===0?50:0)
            elapsed.push(performance.now()-before)
            const now=await frame()
            intervals.push(now-last)
            last=now
          }
          return {intervals,elapsed}
        }
        const cold=await collect(warmup)
        const begin=JSON.parse(window.render_game_to_text())
        const warm=await collect(samples)
        const end=JSON.parse(window.render_game_to_text())
        return {cold,warm,begin:begin.state.tick,end:end.state.tick,memory:[begin.memory,end.memory],
          seed:end.state.seed,mode:end.mode}
      },{samples,warmup:data.warmup})
      assert.equal(Number(run.begin),tick)
      assert.equal(Number(run.end),tick+samples/3)
      if(map)assert.equal(Number((await read()).map.plan.tick),tick+samples/3)
      assert.deepEqual(errors,[])
      const fps=Number((1000*samples/run.warm.intervals.reduce((sum,v)=>sum+v,0)).toFixed(1))
      const pacing=stats(run.warm.intervals),updateDraw=stats(run.warm.elapsed)
      data.measurements.push({backend,quality,pass,name,fps,pacing,updateDraw,...run})
      console.log(backend,pass,name,run.mode,fps,'fps',JSON.stringify(pacing),'update+draw p95',updateDraw.p95)
    }
    await page.close()
  }
}finally{
  await browser.close()
  await writeFile(out+'/cost.json',JSON.stringify(data,null,2))
}
