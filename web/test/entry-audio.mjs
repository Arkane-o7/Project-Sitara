// Swap real listeners at one tick, then follow the pilot to the water.
import assert from 'node:assert/strict'
import {mkdir,writeFile} from 'node:fs/promises'
import {openBrowser} from './browser.mjs'
const base=process.env.BASE??'http://127.0.0.1:4185'
const out=process.env.ART??'../artifacts/verify/entry-audio'
await mkdir(out,{recursive:true})
const browser=await openBrowser()
try{
  for(const tag of ['gl','gpu','phone']){
    if(process.env.ONLY&&!process.env.ONLY.split(',').includes(tag))continue
    const small=tag==='phone',errors=[],rows=[]
    const page=await browser.newPage({viewport:small?{width:390,height:844}:{width:1280,height:720},hasTouch:small,isMobile:small})
    page.setDefaultTimeout(60000)
    page.on('pageerror',e=>errors.push(e.message))
    page.on('console',m=>{if(m.type()==='error')errors.push(m.text())})
    const read=async(ms=0)=>{
      const r=await page.evaluate(async t=>{
        await window.advanceTime(t)
        const {state:s,mode,audio,backend}=JSON.parse(window.render_game_to_text())
        const [time,rate,met,seed,cabin,structure,buffet]=audio.pose
        const caption=document.querySelector('#caption')
        return {backend,mode,tick:s.tick,phase:s.phase,q:s.dynamic,altitude:s.altitude,rate,cabin,buffet,
          label:caption.hidden?'':caption.textContent,flow:audio.pose[32],colour:audio.pose[33],link:audio.pose[29]}
      },ms)
      rows.push(r)
      console.log(tag,r.mode,r.phase,r.tick,r.altitude.toFixed(),r.q.toFixed(),r.flow.toFixed(4),r.label)
      await writeFile(out+'/'+tag+'.json',JSON.stringify(rows,null,2))
      return r
    }
    const view=async m=>{await page.selectOption('#camera',m);const r=await read();assert.equal(r.mode,m);return r}
    await page.goto(base+'/flight.html?practice=entry&manual&probe&meter&isolated'+(tag==='gpu'?'':'&backend=gl&quality=low'))
    await page.locator('#phaseFly').click()
    await page.locator('#bankLeft').waitFor()
    await page.waitForFunction(()=>JSON.parse(window.render_game_to_text()).audio?.ready)
    const high=await read()
    assert.equal(high.mode,'chase')
    assert.equal(high.flow,0)
    await page.keyboard.press('2')
    assert.equal((await read(110000)).flow,0)
    const accelerated=await read(40000)
    assert.equal(accelerated.rate,10)
    assert.match(accelerated.label,/Sound suspended/)
    await page.keyboard.press('1')
    const first=await read()
    assert.equal(first.rate,1)
    assert.equal(first.tick,accelerated.tick)
    assert.ok(first.flow>.02&&first.colour>.95&&first.q<1000)
    assert.match(first.label,/chase microphone/)
    const hot=await read(100000)
    assert.ok(hot.flow>first.flow&&hot.q>first.q)
    await page.screenshot({path:out+'/'+tag+'-hot.png'})
    for(const mode of ['remote','tower','seat','right','map']){
      const r=await view(mode)
      assert.equal(r.tick,hot.tick)
      assert.equal(r.flow,0)
      assert.equal(r.colour,0)
      assert.equal(r.link,0)
      if(mode==='right'||mode==='seat')assert.ok(r.cabin===2&&r.buffet>0)
      assert.doesNotMatch(r.label,/chase microphone/)
    }
    const again=await view('chase')
    assert.deepEqual(again,hot)
    const later=await read(150000)
    assert.ok(later.flow>0&&later.altitude<hot.altitude)
    const water=await read(600000)
    assert.equal(water.phase,'afloat')
    assert.equal(water.flow,0)
    assert.deepEqual(errors,[])
    await page.close()
  }
}finally{await browser.close()}
