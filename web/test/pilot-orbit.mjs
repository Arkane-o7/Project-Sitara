// Fly the same launch two ways through ordinary player input and the real worker.
import assert from 'node:assert/strict'
import {mkdir,writeFile} from 'node:fs/promises'
import {checkLayout} from './pilot-layout.mjs'
import {openBrowser} from './browser.mjs'
const out=process.env.ART??'../artifacts/verify/pilot-orbit'
const base=process.env.BASE??'http://127.0.0.1:4185'
await mkdir(out,{recursive:true})
const browser=await openBrowser()
try{
  for(const [tag,w,h] of [['gl',1280,720],['gpu',1440,900],['phone',393,852],['small',320,568],['side',667,375],['short',568,320]]){
    if(process.env.ONLY&&!process.env.ONLY.split(',').includes(tag))continue
    const touch=w<800,errors=[],samples=[]
    const page=await browser.newPage({viewport:{width:w,height:h},hasTouch:touch,reducedMotion:'reduce'})
    page.setDefaultTimeout(8500)
    page.on('pageerror',e=>errors.push(e.message))
    page.on('console',e=>{if(e.type()==='error')errors.push(e.text())})
    const frame=(ms=0)=>page.evaluate(async ms=>{
      await window.advanceTime(ms)
      return JSON.parse(window.render_game_to_text())
    },ms)
    const act=async button=>{
      await button[touch?'tap':'click']()
      return (await frame()).state
    }
    const click=id=>act(page.locator('#'+id))
    const option=name=>act(page.getByRole('button',{name,exact:true}))
    const key=async k=>{await page.keyboard.press(k);return (await frame()).state}
    const mode=()=>touch?click('authority'):key('r')
    const card=page.locator('#launchReadings')
    const orbit=async()=>{
      for(let i=0;i<3&&await card.getAttribute('data-view')!=='orbit';i++){
        if(touch)await click('readNext')
        else await key('7')
      }
      assert.equal(await card.getAttribute('data-view'),'orbit')
    }
    const shot=async name=>{
      const {mode,backend,state}=await frame()
      const {tick,met,branch,authority,phase,cause,apogee,perigee,turns}=state
      const title=await page.locator('#task').innerText()
      const summary=await card.innerText()
      samples.push({name,mode,backend,tick,met,branch,authority,phase,cause,apogee,perigee,turns,title,summary})
      console.log(tag,name,mode,met,branch,phase,cause,apogee,perigee)
      await writeFile(out+'/'+tag+'.json',JSON.stringify(samples,null,2))
      await page.screenshot({path:out+'/'+tag+'-'+name+'.png'})
      await checkLayout(page,tag+' '+name)
      return state
    }
    await page.goto(base+'/flight.html?probe&manual&fly=1&mute'+(tag==='gpu'?'':'&quality=low&backend=gl'))
    await page.waitForFunction(()=>window.render_game_to_text&&document.querySelector('#loading').hidden)
    assert.equal((await mode()).authority,2)
    const early=(await frame(25000)).state
    assert.equal(early.met,20)
    await frame(9000000)
    await orbit()
    const failed=await shot('empty')
    assert.equal(failed.phase,'failed')
    assert.equal(failed.cause,'upper-depleted')
    assert.ok(await card.isVisible())
    assert.match(await page.locator('#hint').innerText(),/upper stage.*(ran dry|exhausted|empty)/i)
    const review=await click('reviewTurn')
    assert.deepEqual(review,early)
    await page.fill('#playhead',String(Number(early.tick)+10))
    assert.equal((await frame()).state.met,20.5)
    await page.fill('#playhead',early.tick)
    assert.deepEqual((await frame()).state,early)
    await click('fork')
    await option('Fly from here')
    const forked=await shot('fork')
    assert.equal(forked.authority,2)
    assert.equal(forked.branch,2)
    assert.deepEqual(forked.r,early.r)
    assert.equal((await frame()).mode,'chase')
    assert.equal((await mode()).authority,0)
    assert.equal((await mode()).authority,1)
    await orbit()
    for(const [met,phase] of [[900,'transfer'],[3200,'circularizing'],[3420,'qualifying'],[9030,'orbit']]){
      await frame((met-(await frame()).state.met)*1000)
      const f=await shot(phase)
      assert.equal(f.phase,phase)
      assert.ok(await card.isVisible())
      for(const [id,n] of [['readHigh',f.apogee],['readLow',f.perigee]]){
        const reading=Number((await page.locator('#'+id).innerText()).replace('−','-'))
        assert.ok(Math.abs(reading-n/1000)<=.051,id)
      }
    }
    const success=(await frame()).state
    assert.ok(success.turns>=1&&success.inBand)
    assert.equal(await page.locator('#orbitVerdict').innerText(),'Orbit verified')
    assert.equal(await page.locator('#readTurn').innerText(),'100.0')
    await key('F5')
    await click('log')
    assert.deepEqual(await option('Return to original branch'),failed)
    await click('menu')
    assert.deepEqual(await option('Load saved flight'),success)
    assert.deepEqual(errors,[])
    console.log(tag,'failed ascent, rewind, correction, orbit and both branches restored')
    await page.close()
  }
}finally{await browser.close()}
