// A direct attitude error, a failed orbit and a corrected flight from
// a new branch. Exercise only the normal phase picker and flight buttons.
import {openBrowser} from './browser.mjs'
import {checkLayout} from './pilot-layout.mjs'
import {mkdir,writeFile} from 'node:fs/promises'
import assert from 'node:assert/strict'

const dir=process.env.ART??'../artifacts/verify/insertion-branch'
const base=process.env.BASE??'http://127.0.0.1:4185'
await mkdir(dir,{recursive:true})
const browser=await openBrowser()
try{
  for(const tag of process.env.ONLY?.split(',')??['gl','gpu']){
    const errors=[],log=[]
    const page=await browser.newPage({viewport:{width:1280,height:720},reducedMotion:'reduce'})
    page.on('pageerror',e=>errors.push(e.message))
    page.on('console',m=>{if(m.type()==='error')errors.push(m.text())})
    page.setDefaultTimeout(10000)
    const ready=()=>page.waitForFunction(()=>window.render_game_to_text&&document.querySelector('#loading').hidden)
    const frame=(ticks=0)=>page.evaluate(async amount=>{
      await window.advanceTime(amount*50,true)
      return JSON.parse(window.render_game_to_text())
    },ticks)
    const key=async k=>{await page.keyboard.press(k);return frame()}
    const action=async id=>{await page.locator('#'+id).click();return frame()}
    const shot=async name=>{
      const {state:f,mode,backend}=await frame()
      const hint=await page.locator('#hint').textContent()
      const {tick,branch,phase,pilot,authority,serviceDv,insertion,mass,perigee,apogee,cause}=f
      const row={tick,branch,phase,pilot,authority,serviceDv,insertion,mass,perigee,apogee,cause,hint,mode,backend}
      log.push(row)
      await page.screenshot({path:dir+'/'+tag+'-'+name+'.jpg',quality:90})
      await writeFile(dir+'/'+tag+'.json',JSON.stringify(log,null,2))
      console.log(tag,name,tick,branch,perigee,apogee,hint)
      await checkLayout(page,tag+' '+name)
      return f
    }
    const saved=suffix=>page.evaluate(s=>localStorage.getItem('sitara.rehearsal.1'+s),suffix)
    try{
      await page.goto(base+'/flight.html?manual&probe&mute&practice=burn'+(tag==='gpu'?'':'&backend=gl&quality=low'))
      await ready()
      await page.locator('#phaseFly').waitFor()
      await action('phaseFly')
      await ready()
      await frame(20)
      await key('r')
      assert.equal((await key('r')).state.authority,2)
      assert.equal((await key('v')).state.insertion.manual,false)
      await page.keyboard.down('w')
      await frame()
      await frame(120)
      await page.keyboard.up('w')
      await frame()
      await key('7')
      await frame(1800)
      const off=await shot('inward')
      assert.ok(off.phase==='circularizing'&&off.pilot.actualPitch< -17)
      assert.ok(!off.insertion.manual&&off.authority===2)
      assert.match(await page.locator('#orbitVerdict').innerText(),/m\/s inward/i)
      assert.match(await page.locator('#pilotHint').innerText(),/Raise the nose/)
      const frozen=await key('F2')
      assert.ok(frozen.capture.photo)
      assert.deepEqual((await frame(500)).state,off)
      await key('Escape')
      assert.deepEqual((await frame()).state,off)
      await frame(120000)
      const miss=await shot('miss')
      assert.equal(miss.cause,'insertion-outside-band')
      const prompt=await page.locator('#hint').innerText()
      assert.match(prompt,/m\/s inward/)
      assert.ok(prompt.includes(Math.abs(miss.serviceDv.radial).toFixed(1)))
      assert.doesNotMatch(prompt,/longer burn/i)
      await key('F5')
      const parent=await saved('')
      assert.ok(parent)
      const review=await action('reviewTurn')
      assert.ok(review.replay&&review.state.phase==='transfer')
      assert.equal(review.state.tick,'60357')
      await action('fork')
      await page.getByRole('button',{name:'Fly from here',exact:true}).click()
      await ready()
      const retry=await shot('retry')
      assert.equal(await saved('.parent'),parent)
      assert.equal(retry.branch,2)
      assert.ok(retry.insertion.manual)
      await key('r')
      await key('v')
      await page.keyboard.down('w')
      await frame()
      await frame(120)
      await page.keyboard.up('w')
      await frame()
      await frame(120000)
      const complete=await shot('orbit')
      assert.ok(complete.inBand&&complete.turns>=1&&complete.phase==='orbit')
      assert.ok(Math.abs(complete.serviceDv.radial)<1)
      assert.equal(complete.branch,2)
      assert.equal(await saved('.parent'),parent)
      assert.deepEqual(errors,[])
    }catch(e){
      await page.screenshot({path:dir+'/'+tag+'-error.jpg',quality:91})
      console.error(errors)
      throw e
    }finally{await page.close()}
  }
}finally{await browser.close()}
