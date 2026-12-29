// Load three ordinary native flights through the resume button, then
// review each failure at the exact interface in the WebAssembly core.
import {execFileSync} from 'node:child_process'
import {mkdir} from 'node:fs/promises'
import assert from 'node:assert/strict'
import {openBrowser} from './browser.mjs'

const base=process.env.BASE??'http://127.0.0.1:4185'
const out=process.env.ART??'../artifacts/verify/entry-outcomes'
await mkdir(out,{recursive:true})
const sessions=JSON.parse(execFileSync(process.platform==='win32'?'python':'python3',
  ['../tests/entry_outcomes.py'],{encoding:'utf8'}))
const browser=await openBrowser()
const failed=[]
try{
  for(const [name,width,height,cause,status] of [
    ['land',320,568,'land-impact','Land contact'],
    ['water',568,320,'hard-water-impact','High contact speed'],
    ['shield',1024,576,'shield-breach','']
  ]){
    const ref=sessions[name]
    const page=await browser.newPage({viewport:{width,height},hasTouch:true,isMobile:true})
    const errors=[]
    page.setDefaultTimeout(30000)
    page.on('pageerror',e=>errors.push(e.message))
    page.on('console',m=>{if(m.type()==='error')errors.push(m.text())})
    const el=id=>page.locator('#'+id)
    const use=async id=>{
      await el(id).tap()
      return page.evaluate(async()=>{
        await window.advanceTime(0)
        return JSON.parse(window.render_game_to_text()).state
      })
    }
    try{
      await page.addInitScript(s=>localStorage.setItem('sitara.rehearsal.1',s),ref.save)
      await page.goto(base+'/flight.html?manual&probe&mute&backend=gl&quality=low')
      const f=await use('resume')
      await page.screenshot({path:out+'/'+name+'.png'})
      console.log(name,f.tick,f.cause,await el('procedure').innerText())
      assert.equal(f.tick,ref.tick)
      assert.equal(f.cause,cause)
      assert.equal(f.cause,ref.cause)
      assert.deepEqual(f.sea.strike,ref.strike)
      assert.ok(!await el('reviewTurn').isVisible(),'Incorrect ascent retry')
      assert.ok(await el('rewindEntry').isVisible())
      assert.ok(!await el('touchMiss').isVisible())
      assert.ok(!await el('touchPlot').isVisible())
      assert.equal(await el('touchdown').isVisible(),!!status)
      if(status){
        assert.equal(await el('touchStatus').innerText(),status)
        assert.equal(await el('touchSpeed').innerText(),ref.strike.normal.toFixed(2)+' m/s')
      }
      assert.ok(await el('procedure').evaluate(e=>e.scrollHeight<=e.clientHeight+1&&e.scrollWidth<=e.clientWidth+1))
      const back=await use('rewindEntry')
      assert.equal(back.tick,ref.interface)
      assert.equal(back.phase,'entry')
      assert.ok(!await el('rewindEntry').isVisible())
      assert.equal((await use('endReview')).tick,ref.tick)
      assert.deepEqual(errors,[])
    }catch(e){failed.push(name+' '+e.message.slice(0,140))}
    finally{await page.close()}
  }
}finally{await browser.close()}
assert.deepEqual(failed,[])
