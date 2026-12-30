import {openBrowser} from './browser.mjs'
import {mkdir} from 'node:fs/promises'
import assert from 'node:assert/strict'

const dir=process.env.ART,base=process.env.BASE??'http://127.0.0.1:4526'
const route=process.env.PUBLIC==='1'?'/':'/signal.html'
const sizes={gl:[1280,720],gpu:[1440,900],small:[320,568],phone:[393,852],short:[667,375],tablet:[820,900],wide:[1920,1080]}
await mkdir(dir)
const browser=await openBrowser()
try{
 for(const tag of (process.env.ONLY??'gl,gpu').split(',')){
  const [width,height]=sizes[tag],large=tag==='gpu'||tag==='wide'
  const page=await browser.newPage({viewport:{width,height},hasTouch:width<950,deviceScaleFactor:1})
  const errors=[]
  page.on('pageerror',e=>{console.error(String(e).slice(0,180));errors.push(e.message)})
  page.on('console',e=>{if(e.type()==='error'||/shader error|validation error/i.test(e.text())){
    console.error(e.text().slice(0,180));errors.push(e.text().slice(0,160))
  }})
  try{
   const resp=await page.goto(base+route+'?manual&mute&probe&'+(large?'backend=gpu&quality=high':'backend=gl&quality=low'))
   assert.ok(resp.ok())
   assert.ok(await page.locator('#snap').count(),'Need a playable photo round')
   const read=(ms=0)=>page.evaluate(async ms=>{await window.advanceTime(ms);return JSON.parse(window.render_game_to_text())},ms)
   const shot=async label=>page.screenshot({path:dir+'/'+tag+'-'+label+'.jpg',quality:89})
   const act=async id=>{
     const el=page.locator('#'+id),box=await el.boundingBox()
     assert.ok(box&&box.x>=0&&box.y>=0&&box.x+box.width<=width+1&&box.y+box.height<=height+1,id+JSON.stringify(box))
     await el[width<950?'tap':'click']()
     return read()
   }
   await page.waitForFunction(()=>window.render_game_to_text&&document.querySelector('#loading').hidden,null,{timeout:90000})
   const initial=await read()
   await shot('stand')
   assert.equal(initial.mode,'ready')
   await act('lift')
   const first=await read(12000)
   assert.equal(first.mode,'flight')
   assert.ok(first.height>390&&first.height<410)
   await shot('coast')
   const a=await act('snap')
   assert.equal(a.frames.length,1)
   await act('freeze')
   assert.equal((await read(1500)).tick,a.tick)
   await act('freeze')
   const b=await read(140400)
   await shot('edge')
   assert.ok(Math.abs(b.height-100000)<1000)
   await act('snap')
   const c=await read(552000)
   assert.equal(c.mode,'release')
   assert.ok(c.low>150000)
   await shot('orbit')
   await act('snap')
   await read(6000)
   await shot('unfold')
   const end=await act('snap')
   assert.ok(end.win&&end.score>250)
   assert.ok(end.frames.every(f=>f.size>8000))
   await shot('score')
   await act('retry')
   const ready=await read()
   assert.equal(ready.mode,'ready')
   assert.equal(ready.frames.length,0)
   assert.equal(ready.best,end.score)
   await page.keyboard.press('Space')
   await read()
   await read(705000)
   await act('snap')
   const lose=await read(12000)
   assert.equal(lose.mode,'result')
   assert.equal(lose.score,0)
   await shot('lost')
   await act('retry')
   assert.deepEqual(errors,[])
   console.log(tag,initial.backend,first.height,b.height,c.low,end.score,end.frames.map(f=>f.size),lose.score)
  }catch(e){await page.screenshot({path:dir+'/'+tag+'-failed.jpg'});throw e}
  finally{await page.close()}
 }
}finally{await browser.close()}
