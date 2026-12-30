// Compare fixed lenses at the same simulation times in the playable build.
// The two browser profiles fly the same pilot orders before the second pass.
import {openBrowser} from './browser.mjs'
import {mkdir,writeFile} from 'node:fs/promises'
import assert from 'node:assert/strict'

const base=process.env.BASE??'http://127.0.0.1:4185'
const out=process.env.ART??'../artifacts/verify/canopy-light'
const browser=await openBrowser()
let reference
try{
  for(const tag of process.env.ONLY?.split(',')??['gl','gpu']){
    const folder=out+'/'+tag,history=[],errors=[]
    await mkdir(folder,{recursive:true})
    const page=await browser.newPage({viewport:{width:1280,height:720}})
    page.setDefaultTimeout(18000)
    const url=base+'/flight.html?manual&mute&probe'+(tag==='gpu'?'&quality=high':'&backend=gl&quality=low')
    page.on('pageerror',e=>errors.push(e.message))
    page.on('console',e=>{if(e.type()==='error'||/shader error|validation error/i.test(e.text()))errors.push(e.text())})
    const step=async(ms=0)=>page.evaluate(async dt=>{
      await window.advanceTime(dt)
      return JSON.parse(window.render_game_to_text())
    },ms)
    async function shot(name){
      const f=await page.evaluate(()=>JSON.parse(window.render_game_to_text()))
      assert.equal(f.backend,tag==='gl'?'WebGL 2':'WebGPU')
      assert.deepEqual(f.resolution,[1280,720])
      assert.equal(await page.locator('#hud').isVisible(),false)
      await page.screenshot({path:folder+'/'+name+'.png'})
      const {tick,met,r,v,wind,sun,phase}=f.state
      history.push({name,tick,met,phase,r,v,wind,sun,mode:f.mode})
      assert.deepEqual(errors,[])
    }
    const started=Date.now()
    try{
      await page.goto(url+'&fly=1')
      await page.waitForFunction(()=>!!window.sitaraSurvey&&document.querySelector('#loading').hidden)
      console.log(tag,'flight ready',Date.now()-started,'ms')
      await page.keyboard.press('u')
      const initial=await step(7000)
      assert.equal(initial.state.met,2)
      await page.keyboard.down('w')
      await step(1200)
      await page.keyboard.up('w')
      const flown=await step(200)
      assert(flown.state.pilot.actualPitch<90)
      await shot('piloted')
      await step(2000)
      await shot('departing')
      await page.goto(url)
      await page.waitForFunction(()=>!!window.sitaraSurvey)
      for(const sel of ['#begin','#primary','#primary','#primary']){
        await page.click(sel)
        await step()
      }
      await page.keyboard.press('u')
      await page.locator('canvas').evaluate(el=>el.blur())
      for(const i of [9,10,11,12,13,14]){
        if(i===12)await step(177000*50)
        await page.evaluate(n=>window.sitaraSurvey(n),16+(i-9)%3)
        await shot('survey-'+String(i).padStart(2,'0'))
        assert.equal(Number(history.at(-1).tick),i<12?0:177000)
      }
      await writeFile(folder+'/light.json',JSON.stringify(history,null,2))
      if(reference)assert.deepEqual(history,reference)
      else reference=history
      console.log(tag,history.map(h=>h.name+'@'+h.tick).join(' '))
    }catch(error){
      console.log(tag,Date.now()-started,'ms',errors.map(x=>x.slice(0,450)),
        await page.evaluate(()=>[typeof window.sitaraSurvey,document.querySelector('#loading')?.hidden]))
      await page.screenshot({path:folder+'/failure.png'})
      throw error
    }finally{await page.close()}
  }
}finally{await browser.close()}
