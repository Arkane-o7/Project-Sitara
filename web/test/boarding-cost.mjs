// Measure the player walking from the arm across the open hatch.
// Match the same key presses, clock and camera on both backends.
import {openBrowser} from './browser.mjs'
import {tracePipelines} from './pipeline-cost.mjs'
import assert from 'node:assert/strict'
import {mkdir,writeFile} from 'node:fs/promises'

const base=process.env.BASE??'http://127.0.0.1:4185'
const out=process.env.ART??'../artifacts/verify/boarding-cost'
await mkdir(out,{recursive:true})
const browser=await openBrowser()
try{
 for(const [tag,tier] of [['gl','low&backend=gl'],['gpu','high']]){
  if(process.env.ONLY&&!process.env.ONLY.split(',').includes(tag))continue
  const page=await browser.newPage({viewport:{width:1280,height:720},reducedMotion:'reduce'})
  const rows=[],errors=[]
  page.on('pageerror',e=>errors.push(e.message))
  page.on('console',m=>{if(m.type()==='error'||/validation error|shader error/i.test(m.text()))errors.push(m.text())})
  await tracePipelines(page)
  const step=async(label,tick,photo=false)=>{
    const {row,state}=await page.evaluate(async({label,tick})=>{
      const read=()=>JSON.parse(window.render_game_to_text())
      const now=Number(read().state.tick)
      if(now>tick)throw Error('Passed requested tick '+tick)
      const start=performance.now()
      await window.advanceTime(50*(tick-now),true)
      const total=performance.now()-start
      const {state,memory,backend,mode}=read(),a=state.access
      const calls=window.takeCosts()
      const row={label,tick,backend,mode,travel:a.travel,sealed:a.sealed,zone:a.zone,
        ...calls,total,stepAndSubmit:total-calls.wait,bytes:memory.total}
      return {row,state}
    },{label,tick})
    assert.equal(state.tick,String(tick))
    assert.equal(row.backend,tag==='gpu'?'WebGPU':'WebGL 2')
    rows.push(row)
    if(photo){
      const start=performance.now()
      await page.screenshot({path:out+'/'+tag+'-'+label+'.png',timeout:6000})
      row.readback=performance.now()-start
    }
    console.log(tag,label,tick,row.mode,row.zone,row.pipelines,row.shaders,row.longest,
      Math.round(row.stepAndSubmit),Math.round(row.wait),Math.round(row.readback??0))
    assert.deepEqual(errors,[])
    return state
  }
  try{
    await page.goto(base+'/flight.html?arm=1&manual&probe&mute&quality='+tier)
    await page.locator('#begin').click()
    await page.locator('#forward').waitFor({state:'attached'})
    await page.waitForFunction(()=>JSON.parse(window.render_game_to_text()).mode==='walk'&&document.querySelector('#loading').hidden)
    assert.equal((await step('arm',709,true)).access.zone,'arm')
    await page.keyboard.down('w')
    assert.equal((await step('hatch',769,true)).access.zone,'hatch')
    await page.keyboard.up('w')
    await step('still',769)
    const key=k=>page.keyboard.press(k)
    await key('o')
    await step('release',769,true)
    for(const n of [770,781,801,809,827])await step('opening-'+n,n,n===801)
    assert.equal((await step('open',849,true)).access.travel,1)
    await key('f')
    assert((await step('board',849,true)).access.manual)
    assert((await step('seat',889,true)).boarded)
    await key('b')
    await step('buckle',889)
    await key('o')
    await step('shut',889)
    await step('closing',947,true)
    assert((await step('sealed',973,true)).access.sealed)
    assert(rows[0].pipelines>0&&rows[0].shaders>0,'Missing graphics probes')
    assert(rows.find(r=>r.label==='release').pipelines<=2,'First order rebuilt the access arm')
    assert(rows.find(r=>r.label==='sealed').pipelines<=2,'Sealing rebuilt the entire cabin')
  }finally{
    await writeFile(out+'/'+tag+'.json',JSON.stringify(rows,null,2))
    await page.close()
  }
 }
}finally{await browser.close()}
