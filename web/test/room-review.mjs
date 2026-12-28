// Real animation loop in the same Chrome build as the other player checks.
import {openBrowser} from './browser.mjs'
import {mkdir,writeFile} from 'node:fs/promises'
import assert from 'node:assert/strict'
const out=process.env.ART??'../artifacts/verify/room-review'
const browser=await openBrowser()
await mkdir(out,{recursive:true})
try{
  for(const [tag,width,height] of [['gpu',1920,1080],['gl',1280,720]]){
    const page=await browser.newPage({viewport:{width,height}})
    const errors=[]
    page.on('pageerror',e=>errors.push(e.message))
    page.on('console',m=>{if(m.type()==='error')errors.push(m.text())})
    const url=(process.env.BASE??'http://127.0.0.1:4185')+'/flight.html?probe'+(tag==='gl'?'&quality=low&backend=gl':'')
    const get=()=>page.evaluate(()=>JSON.parse(window.render_game_to_text()).room)
    await page.goto(url)
    await page.locator('#begin').click()
    await page.locator('#missionControl').click()
    await page.locator('#openRoom').click()
    await page.locator('#controlHall:not([hidden])').waitFor({timeout:12000})
    await page.keyboard.press('u')
    const select=async v=>{
      await page.keyboard.press('u')
      await page.locator('#roomPlace').selectOption(v)
      await page.keyboard.press('u')
      await page.waitForFunction(v=>JSON.parse(window.render_game_to_text()).room?.view===v,v)
    }
    const capture=async v=>{
      await page.screenshot({path:out+'/'+tag+'-'+v+'.png'})
      await writeFile(out+'/'+tag+'-'+v+'.json',JSON.stringify(await get())+'\n')
    }
    for(const name of ['gallery','aisle']){
      await select(name)
      await page.waitForTimeout(740)
      await capture(name)
      if(process.env.IMAGES)continue
      const result=await page.evaluate(async()=>{
        const elapsed=[],start=performance.now()
        const state=()=>JSON.parse(window.render_game_to_text()).state.tick
        const tick=state()
        const canvas=document.querySelector('canvas')
        await new Promise(resolve=>{
          let last=0
          requestAnimationFrame(function measure(t){
            if(last)elapsed.push(t-last)
            last=t
            if(elapsed.length>=240||t-start>6800)resolve()
            else requestAnimationFrame(measure)
          })
        })
        return {tick,end:state(),elapsed,output:[innerWidth,innerHeight],internal:[canvas.width,canvas.height]}
      })
      assert(Number(result.end)>Number(result.tick))
      const data=[...result.elapsed].sort((a,b)=>a-b)
      await writeFile(out+'/'+tag+'-'+name+'-timing.json',JSON.stringify(result)+'\n')
      console.log(tag,name,result.output,result.internal,data.length,'intervals, mean fps, median, p95 (ms)',
        (1000*data.length/data.reduce((a,b)=>a+b,0)).toFixed(1),
        data[Math.floor(.5*data.length)].toFixed(2),data[Math.floor(.95*data.length)].toFixed(2))
    }
    await page.setViewportSize({width:1262,height:840})
    await select('reference')
    await page.waitForTimeout(320)
    await capture('reference')
    await page.setViewportSize({width:1280,height:720})
    await select('front')
    await page.waitForTimeout(240)
    await capture('front')
    await page.close()
    assert.deepEqual(errors,[])
  }
}finally{await browser.close()}
