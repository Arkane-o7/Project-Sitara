// Separate changing the lens and submitting a draw from waiting for the next
// animation callback and reading a screenshot. None is a GPU timestamp.
import {openBrowser} from './browser.mjs'
import {mkdir,writeFile} from 'node:fs/promises'
import assert from 'node:assert/strict'
const base=process.env.BASE??'http://127.0.0.1:4330'
const out=process.env.ART??'../artifacts/cabin-cut'
await mkdir(out,{recursive:true})
const browser=await openBrowser()
try{
 for(const [tag,tier] of [['gpu','high'],['gl','low&backend=gl']]){
  const p=await browser.newPage({viewport:{width:1280,height:720}})
  const errors=[],results=[]
  p.on('pageerror',e=>errors.push(e.message))
  p.on('console',m=>{if(m.type()==='error')errors.push(m.text())})
  await p.goto(base+'/flight.html?manual&probe&mute&quality='+tier)
  for(const id of ['begin','primary','primary','primary']){
    await p.click('#'+id)
    await p.evaluate(()=>window.advanceTime(0))
  }
  await p.selectOption('#camera','remote')
  const state=await p.evaluate(async()=>{
    const read=()=>JSON.parse(window.render_game_to_text()).state
    await window.advanceTime((1306-Number(read().tick))*50)
    return read()
  })
  assert.equal(state.tick,'1306')
  for(const mode of ['remote','seat','remote','seat','remote','seat']){
    const i=results.length
    const start=performance.now()
    await p.selectOption('#camera',mode)
    await p.evaluate(()=>window.advanceTime(0))
    const draw=performance.now()
    await p.evaluate(()=>new Promise(requestAnimationFrame))
    const raf=performance.now()
    await p.screenshot({path:out+'/'+tag+'-'+i+'-'+mode+'.png'})
    const read=performance.now()
    const r=await p.evaluate(()=>JSON.parse(window.render_game_to_text()))
    assert.equal(r.mode,mode)
    assert.deepEqual(r.state,state)
    assert.deepEqual(r.resolution,[1280,720])
    assert.equal(r.backend,tag==='gpu'?'WebGPU':'WebGL 2')
    assert.deepEqual(errors,[])
    const row={mode,selectDraw:Math.round(draw-start),callback:Math.round(raf-draw),
      screenshot:Math.round(read-raf),total:Math.round(read-start),bytes:r.memory.total}
    results.push(row)
    console.log(tag,JSON.stringify(row))
  }
  await writeFile(out+'/'+tag+'.json',JSON.stringify(results))
  await p.close()
 }
}finally{await browser.close()}
