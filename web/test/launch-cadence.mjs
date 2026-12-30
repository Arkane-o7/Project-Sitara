// Measure the ordinary pilot path. The browser clock runs unmodified.
// Report callback cadence separately from actual flight time and GPU cost.
import {mkdir,writeFile} from 'node:fs/promises'
import assert from 'node:assert/strict'
import {openBrowser} from './browser.mjs'

const base=process.env.BASE??'http://127.0.0.1:4185'
const out=process.env.ART??'../artifacts/verify/launch-cadence'
const cases={gl:[1280,720],gpu:[1920,1080]}
const only=process.env.ONLY?.split(',')??Object.keys(cases)
const repeats=Number(process.env.RUNS??2)
assert.ok(only.every(tag=>Object.hasOwn(cases,tag)))
assert.ok(Number.isInteger(repeats)&&repeats>0)
await mkdir(out,{recursive:true})
function stats(t){
  const intervals=t.slice(1).map((v,i)=>v-t[i]).sort((a,b)=>a-b)
  assert.ok(intervals.length>1,'need two measured frames')
  const q=p=>intervals[Math.ceil(intervals.length*p)-1]
  const fps=(t.length-1)*1000/(t.at(-1)-t[0])
  return {frames:t.length,fps:+fps.toFixed(2),p50:q(.5),p95:q(.95),p99:q(.99),
    worst:q(1),stalls:intervals.filter(x=>x>100).length}
}
const browser=await openBrowser()
try{
  for(const tag of only){
    const [width,height]=cases[tag]
    const context=await browser.newContext({viewport:{width,height},deviceScaleFactor:1,reducedMotion:'reduce'})
    for(let i=1;i<=repeats;i++){
      const page=await context.newPage()
      const errors=[]
      page.on('pageerror',e=>errors.push(e.message))
      page.on('console',m=>{if(m.type()==='error')errors.push(m.text())})
      const route=tag==='gl'?'quality=low&backend=gl':'quality=high'
      await page.goto(base+'/flight.html?mute&'+route)
      await page.locator('#fly').waitFor()
      await page.evaluate(()=>{
        const loading=document.getElementById('loading'),home=document.getElementById('home')
        const phase=document.getElementById('phase'),canvas=document.querySelector('body>canvas')
        const tasks=[]
        if(PerformanceObserver.supportedEntryTypes.includes('longtask')){
          new PerformanceObserver(list=>{
            for(const x of list.getEntries())tasks.push([x.startTime,x.duration])
          }).observe({type:'longtask'})
        }
        const sample=()=>{
          const {state:s,backend,mode}=JSON.parse(window.render_game_to_text())
          return {backend,mode,phase:s.phase,tick:s.tick,model:s.model,seed:s.seed,rate:s.rate,
            r:s.r,v:s.v,mass:s.mass,met:s.met,thrust:s.thrust,altitude:s.altitude,
            buffer:[canvas.width,canvas.height],heap:performance.memory?.usedJSHeapSize}
        }
        window.flightTiming=new Promise((resolve,reject)=>{
          addEventListener('keydown',e=>{
            if(e.key!=='f'){reject(Error('unexpected start key'));return}
            const pressed=performance.now()
            const stamps=[],wall=[],phases=[],loadingTimes=[pressed]
            let first,prior
            const observe=t=>{
              const now=performance.now()
              if(now-pressed>60000){reject(Error('launch did not open in one minute'));return}
              if(!first)loadingTimes.push(now)
              if(home.hidden&&loading.hidden){
                if(!first)first=sample()
                if(phase.textContent!==prior){
                  prior=phase.textContent
                  phases.push({name:prior,frame:stamps.length,at:now})
                }
                stamps.push(t)
                wall.push(now)
                if(now-wall[0]>=12500){
                  resolve({pressed,loadingTimes,stamps,wall,phases,tasks,first,last:sample()})
                  return
                }
              }
              requestAnimationFrame(observe)
            }
            requestAnimationFrame(observe)
          },{capture:true,once:true})
        })
      })
      await page.keyboard.press('f')
      const data=await page.evaluate(()=>window.flightTiming)
      const {first,last,wall,stamps,phases}=data
      const file=out+'/'+tag+'-'+i
      const ignition=phases.find(p=>/ascent/i.test(p.name))
      const result={tag,run:i,browser:browser.version(),width,height,internal:first.buffer,
        opening:wall[0]-data.pressed,openingFrames:stats(data.loadingTimes),all:stats(stamps),callbacks:stats(wall),
        countdown:ignition&&stats(stamps.slice(0,ignition.frame)),
        ascent:ignition&&stats(stamps.slice(ignition.frame)),
        advanced:(Number(last.tick)-Number(first.tick))*.05,elapsed:(wall.at(-1)-wall[0])*.001}
      await writeFile(file+'.json',JSON.stringify({...result,...data},null,1))
      await page.screenshot({path:file+'.png'})
      console.log(JSON.stringify(result))
      assert.deepEqual(errors,[])
      assert.equal(first.backend,tag==='gl'?'WebGL 2':'WebGPU')
      assert.equal(first.phase,'countdown')
      assert.equal(last.phase,'ascent')
      assert.ok(ignition&&first.met<=-4.8&&last.altitude>40&&last.thrust>0&&last.mass<first.mass)
      assert.equal(first.rate,1)
      assert.equal(last.rate,1)
      await page.close()
    }
    await context.close()
  }
}finally{await browser.close()}
