// Matched training crossing in both render paths, with the physical clocks held apart.
import {openBrowser} from './browser.mjs'
import assert from 'node:assert/strict'
import {mkdir,writeFile} from 'node:fs/promises'
const base=process.env.BASE??'http://127.0.0.1:4185'
const out=process.env.ART??'../artifacts/verify/storm'
const browser=await openBrowser()
await mkdir(out,{recursive:true})
try{
  for(const [tag,params,driver] of [['gpu','&quality=high','WebGPU'],['gl','&quality=low&backend=gl','WebGL 2']]){
    if(process.env.ONLY&&!process.env.ONLY.split(',').includes(tag))continue
    const page=await browser.newPage({viewport:{width:1280,height:720}})
    const errors=[]
    page.on('pageerror',e=>errors.push(e.message))
    page.on('console',m=>{if(m.type()==='error')errors.push(m.text().slice(0,600))})
    const frame=(ticks=0)=>page.evaluate(async t=>{
      await window.advanceTime(t*50)
      return JSON.parse(window.render_game_to_text())
    },ticks)
    await page.goto(base+'/flight.html?manual&probe'+params)
    await page.locator('#begin').click({timeout:12000})
    await frame(40)
    const key=async k=>{await page.keyboard.press(k);return frame()}
    for(const k of ['Enter','Enter','Enter'])await key(k)
    await frame(60)
    await page.locator('#camera').selectOption('chase')
    const ref=await frame()
    assert.equal(ref.backend,driver)
    const capture=async name=>{
      assert.deepEqual(errors,[])
      await page.screenshot({path:out+'/'+tag+'-'+name+'.png'})
    }
    // Optional timed pass at fixed state. Includes world drawing, shadow
    // passes and compositing only. Physics and worker scheduling are separate.
    const pace=async name=>{
      if(!process.env.PACE)return
      const run=await page.evaluate(async()=>{
        const frame=()=>new Promise(resolve=>requestAnimationFrame(()=>resolve(performance.now())))
        const intervals=[],draw=[]
        let last=await frame()
        for(let i=-30;i<180;i++){
          const begin=performance.now()
          await window.advanceTime(0)
          const delta=performance.now()-begin
          const now=await frame()
          if(i>=0){draw.push(delta);intervals.push(now-last)}
          last=now
        }
        const info=JSON.parse(window.render_game_to_text())
        return {intervals,draw,tick:info.state.tick,memory:info.memory,resolution:info.resolution}
      })
      await writeFile(out+'/'+tag+'-'+name+'.json',JSON.stringify(run))
      const p95=a=>a.slice().sort((a,b)=>a-b)[Math.ceil(a.length*.95)-1].toFixed(1)
      console.log(tag,name,run.resolution,'Hz',(180000/run.intervals.reduce((a,b)=>a+b)).toFixed(1),
        'p95 frame / draw ms',p95(run.intervals),p95(run.draw))
    }
    await capture('fair')
    await pace('fair')
    for(const k of ['k','w','i','k'])await key(k)
    let previous=0
    for(const [name,tick] of [['edge',200],['front',3000],['core',6000],['wake',9000],['trailing',12400],['clear',18000]]){
      const f=await frame(tick-previous)
      assert.equal(f.state.met,ref.state.met)
      assert.equal(f.state.storm.east,4500-15*tick/20)
      assert.equal(f.mode,'chase')
      await capture(name)
      if(['edge','front','core','wake','clear'].includes(name)){
        await page.locator('#camera').selectOption('director')
        await frame()
        await capture(name+'-pad')
        await page.locator('#camera').selectOption('tower')
        for(let i=0;i<7;i++)await page.keyboard.press('ArrowUp')
        await frame()
        await capture(name+'-sky')
        await page.locator('#camera').selectOption('chase')
        await frame()
      }
      if(name==='core'){
        await pace(name)
        assert.ok(f.state.storm.overcast>.8)
      }
      if(name==='core'||name==='clear'||name==='front'){
        await page.locator('#camera').selectOption('remote')
        await frame()
        await capture('remote-'+name)
        await page.locator('#camera').selectOption('chase')
        await frame()
      }
      previous=tick
    }
    await page.close()
    console.log(tag,'crossing rendered at fixed MET, westbound 15 m/s over 900 s, no browser errors')
  }
}finally{await browser.close()}
