// Verify cinematic changes, reversible manual override and state isolation.
import {openBrowser} from './browser.mjs'
import assert from 'node:assert/strict'
import {mkdir} from 'node:fs/promises'
const base=process.env.BASE??'http://127.0.0.1:4173'
const out=process.env.ART??'../artifacts/optical'
const browser=await openBrowser()
await mkdir(out,{recursive:true})
try{
  for(const [tag,query] of [['gpu','&quality=high'],['gl','&quality=low&backend=gl']]){
    if(process.env.ONLY&&process.env.ONLY!==tag)continue
    const page=await browser.newPage({viewport:{width:1280,height:720}})
    const errors=[]
    page.on('pageerror',e=>errors.push(e.message))
    page.on('console',e=>{if(e.type()==='error'||/shader error|validation error/i.test(e.text()))errors.push(e.text())})
    await page.goto(base+'/flight.html?manual&mute&probe'+query)
    const step=(ticks=0)=>page.evaluate(async t=>{
      await window.advanceTime(t*50)
      return JSON.parse(window.render_game_to_text())
    },ticks)
    const key=async k=>{await page.keyboard.press(k);return step()}
    for(const id of ['begin','primary','primary','primary']){
      await page.locator('#'+id).click()
      await step()
    }
    await key('p');await key('u')
    for(const [tick,name] of [[500,'tower'],[1204,'ignition'],[1275,'rise'],[1520,'booster'],[4600,'separation'],[19000,'coast']]){
      const state=await step(tick-Number((await step()).state.tick))
      assert.equal(state.state.tick,String(tick))
      assert.equal(state.backend,tag==='gpu'?'WebGPU':'WebGL 2')
      assert.ok(state.directed)
      await page.evaluate(()=>document.activeElement.blur())
      await step()
      await page.screenshot({path:out+'/'+tag+'-'+name+'.png'})
      const manual=await key('p')
      assert.ok(!manual.directed)
      assert.equal(manual.lighting.bloom,false)
      if(name==='coast'){
        // The transfer chase meters earthshine after deployment. Check the
        // exact grade instead of assuming the ground lens still owns it.
        const smooth=(v,a,b)=>{
          const t=Math.max(0,Math.min(1,(v-a)/(b-a)))
          return t*t*(3-2*t)
        }
        assert.equal(manual.mode,'chase')
        assert.equal(manual.state.attached,48)
        const meter=smooth(manual.state.habitat.deployed,0,1)*(1-smooth(manual.state.turns,.94,1))*
          (1-smooth(manual.lighting.reflected.power,.05,.75))
        assert.ok(meter>0)
        assert.equal(manual.lighting.exposure,2**(1.12*meter))
      }else assert.equal(manual.lighting.exposure,1)
      assert.equal(state.lighting.exposure,1.055)
      assert.deepEqual(manual.state,state.state)
      const restored=await key('p')
      assert.equal(restored.mode,state.mode)
      assert.deepEqual(restored.lighting,state.lighting)
      assert.deepEqual(restored.state,state.state)
      assert.deepEqual(errors,[])
      console.log(tag,name,tick,state.mode,state.state.phase)
    }
    // Warm advancing flight frames with UI hidden, including the real
    // worker. This is display cadence under a fixed step, not GPU time.
    const sample=await page.evaluate(async()=>{
      const frames=[]
      for(let i=0;i<100;i++){
        const t=await new Promise(resolve=>requestAnimationFrame(resolve))
        await window.advanceTime(50)
        if(i>=9)frames.push(t)
      }
      const dt=frames.slice(1).map((v,i)=>v-frames[i]).sort((a,b)=>a-b)
      const last=JSON.parse(window.render_game_to_text())
      return {tick:last.state.tick,median:dt[45],p95:dt[85],max:dt[89],bytes:last.memory.total}
    })
    assert.equal(sample.tick,'19100')
    assert.deepEqual(errors,[])
    console.log(tag,JSON.stringify(sample))
    // Cross the cinematic cut points on the independent Continuous lens.
    // It must never switch to the tower, range tracker or cabin window.
    await page.reload()
    for(const id of ['begin','primary','primary','primary']){
      await page.click('#'+id)
      await step()
    }
    await page.selectOption('#camera','director')
    let frame=await step()
    for(const tick of [1189,1200,1288,1359,1360,1361,2185,4600,19000,124000,128000]){
      frame=await step(tick-Number(frame.state.tick))
      assert.equal(+frame.state.tick,tick)
      assert.equal(frame.mode,'director')
      assert.ok(!frame.directed&&!frame.lighting.bloom)
      assert.equal(frame.lighting.exposure,1)
      assert.deepEqual(errors,[])
    }
    console.log(tag,'Continuous retained through the coastal pass')
    await page.close()
  }
}finally{await browser.close()}
