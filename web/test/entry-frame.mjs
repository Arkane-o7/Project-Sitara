// Project the measured capsule envelope independently of the camera strategy.
import {openBrowser} from './browser.mjs'
import {mkdir,writeFile} from 'node:fs/promises'
import {envelope} from './capsule-envelope.mjs'
import check from 'node:assert/strict'

const base=process.env.BASE??'http://127.0.0.1:4185'
const out=process.env.ART??'../artifacts/verify/entry-frame'
const samples=[
  [2,[5088110,5090047,5093139,5094850,5099270,5100336]],
  [5,[239938,240001,240038,240046,240078,241401,241497,242000,245960,246017,246100,246600]]]
await mkdir(out,{recursive:true})
const browser=await openBrowser(),issues=[]
try{
  for(const [id,width,height,query] of [
    ['small',320,568,'&quality=low&backend=gl'],['touch',393,852,'&quality=low']]){
    for(const [phase,ticks] of samples){
      const page=await browser.newPage({viewport:{width,height},hasTouch:true,isMobile:true})
      const errors=[],rows=[]
      page.on('pageerror',e=>errors.push(e.message))
      page.on('console',m=>{if(m.type()==='error')errors.push(m.text())})
      page.setDefaultTimeout(60000)
      await page.goto(base+'/flight.html?manual&probe&mute'+query)
      for(const q of ['#chooseStart','#phaseList button:nth-child('+phase+')','#phaseFly'])await page.locator(q).tap()
      const frame=ms=>page.evaluate(async dt=>{
        await window.advanceTime(dt)
        const {state,eye,optics,mode}=JSON.parse(window.render_game_to_text())
        const edge=q=>document.querySelector(q).getBoundingClientRect()
        return {state,eye,optics,mode,top:edge('#instruments').bottom,bottom:edge('#procedure').top}
      },ms)
      let last=Number((await frame(0)).state.tick)
      check.equal(last,ticks[0])
      if(await page.locator('#returnPanel').isVisible())await page.keyboard.press('n')
      for(const tick of ticks){
        const data=await frame((tick-last)*50)
        check.equal(data.mode,'chase')
        check.equal(Number(data.state.tick),tick)
        check.ok(await page.locator('#procedure #caption').isVisible())
        const [left,right,top,bottom]=envelope(data,width,height)
        const clearance=[left,width-right,top-data.top,data.bottom-bottom].map(Math.floor)
        rows.push({tick,clearance,top:data.top,bottom:data.bottom,envelope:[left,right,top,bottom]})
        if(Math.min(...clearance)<4)issues.push([id,tick,...clearance])
        await page.screenshot({path:out+'/'+id+'-'+tick+'.png'})
        last=tick
      }
      await writeFile(out+'/'+id+'-'+phase+'.json',JSON.stringify(rows))
      check.deepEqual(errors,[])
      await page.close()
      console.log(id,phase,rows.length,'frames, minimum clearance',Math.min(...rows.flatMap(r=>r.clearance)))
    }
  }
}finally{await browser.close()}
check.deepEqual(issues,[])
