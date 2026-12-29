// Exercise the normal player clock with an artificially slow first
// WebGL draw. The countdown belongs to the player once the view is ready.
import assert from 'node:assert/strict'
import {openBrowser} from './browser.mjs'
const base=process.env.BASE??'http://127.0.0.1:4185'
const browser=await openBrowser()
try{
  const page=await browser.newPage({viewport:{width:1280,height:720}})
  const errors=[]
  page.on('pageerror',e=>errors.push(e.message))
  page.on('console',e=>{if(e.type()==='error')errors.push(e.text())})
  await page.addInitScript(()=>{
    const proto=WebGL2RenderingContext.prototype
    const draw=proto.drawElements
    proto.drawElements=function(...args){
      if(window.slow&&document.querySelector('#loading')?.hidden===false&&document.querySelector('#fly')?.offsetParent===null){
        window.slow=false
        const now=performance.now()
        while(performance.now()-now<1250){}
        proto.drawElements=draw
      }
      return draw.apply(this,args)
    }
  })
  await page.goto(base+'/flight.html?backend=gl&quality=low&probe&mute')
  await page.waitForFunction(()=>window.render_game_to_text&&document.querySelector('#loading').hidden)
  await page.evaluate(()=>{window.slow=true})
  await page.locator('#fly').click()
  await page.waitForFunction(()=>JSON.parse(window.render_game_to_text()).mode==='chase'&&document.querySelector('#loading').hidden)
  const measure=()=>page.evaluate(()=>{
    const s=JSON.parse(window.render_game_to_text()).state
    return {met:s.met,countdown:s.countdown,phase:s.phase,rate:s.rate,slow:window.slow,time:performance.now()}
  })
  const begin=await measure()
  await page.waitForFunction(()=>JSON.parse(window.render_game_to_text()).state.releaseTick!==null)
  const end=await measure()
  console.log({begin,end,playable:end.time-begin.time})
  assert.equal(begin.slow,false,'The synthetic delay must run')
  assert.ok(end.time-begin.time>=4700,'Player lost countdown time to the first draw')
  assert.ok(end.time-begin.time<5800)
  assert.equal(begin.phase,'countdown')
  assert.equal(begin.rate,1)
  assert.deepEqual(errors,[])
}finally{await browser.close()}
