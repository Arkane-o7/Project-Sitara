// The survey lenses change only the eye, and use the real transfer poses.
import {openBrowser} from './browser.mjs'
import assert from 'node:assert/strict'
import {mkdir} from 'node:fs/promises'
const base=process.env.BASE??'http://127.0.0.1:4173'
const out=process.env.ART??'../artifacts/crew-finish'
await mkdir(out,{recursive:true})
const browser=await openBrowser()
try{
  for(const [tag,query] of [['gpu','&quality=high'],['gl','&quality=low&backend=gl']]){
    const p=await browser.newPage({viewport:{width:1440,height:810}})
    const errors=[]
    p.on('pageerror',e=>errors.push(e.message))
    p.on('console',e=>{if(e.type()==='error'||/shader error|validation error/i.test(e.text()))errors.push(e.text())})
    await p.goto(base+'/flight.html?manual&mute&probe'+query)
    for(const k of ['#chooseStart','#phaseList button:nth-child(7)','#phaseFly'])await p.locator(k).click()
    const frame=()=>p.evaluate(async()=>{
      await window.advanceTime(0)
      return JSON.parse(window.render_game_to_text())
    })
    const ready=await frame()
    assert.equal(ready.state.recovery.egress.received,7)
    assert.equal(ready.backend,tag==='gpu'?'WebGPU':'WebGL 2')
    if(await p.locator('#returnPanel').isVisible())await p.keyboard.press('n')
    await p.keyboard.press('u')
    for(const [id,label] of [[14,'front'],[15,'side'],[-1,'return']]){
      await p.evaluate(i=>window.sitaraSurvey(i),id)
      const live=await frame()
      assert.deepEqual(live.state,ready.state)
      assert.deepEqual(errors,[])
      await p.screenshot({path:out+'/'+tag+'-'+label+'.png'})
    }
    console.log(tag,ready.state.tick,'three transfers, both lenses and restore passed')
    await p.close()
  }
}finally{await browser.close()}
