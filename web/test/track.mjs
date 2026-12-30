// Both flight camera paths live on real controllers. Check pose against native after capture.
import {openBrowser} from './browser.mjs'
import {checkLayout} from './pilot-layout.mjs'
import assert from 'node:assert/strict'
import {mkdir,writeFile} from 'node:fs/promises'
import {execFileSync} from 'node:child_process'

const out=process.env.ART??'../artifacts/track/web'
const base=process.env.BASE??'http://127.0.0.1:4173'
const cases=process.env.ONLY?.split(',')??['gpu','gl','touch']
assert.ok(cases.length&&cases.every(t=>['gpu','gl','touch'].includes(t)))
const browser=await openBrowser()
const ticks=[0,1200,2800,3500,3800,3900,3919,3919,3920,3921,3925,3930,3940,3960,3960,3960,3980,3980,3980,4020,4020,4020,4100,4700,8000,11000,11000,15500,18000,18000,18000]
const keys='y--yyyyy------yy-ycyyy----y--yy'
const views={chase:0,west:7,east:8,booster:9,eastBooster:10}
const enu=([x,y,z])=>[x,-z,y]
await mkdir(out,{recursive:true})
try {
 for(const [tag,query,width,height] of [['gpu','',1280,720],['gl','&backend=gl&quality=low',1366,768],['touch','&quality=low',393,852]]){
  if(!cases.includes(tag))continue
  const touch=tag==='touch'
  const page=await browser.newPage({viewport:{width,height},hasTouch:touch,isMobile:touch})
  const failures=[],data=[]
  page.on('pageerror',e=>failures.push(e.message))
  page.on('console',m=>{if(m.type()==='error')failures.push(m.text())})
  const read=()=>page.evaluate(()=>JSON.parse(window.render_game_to_text()))
  const step=async(dt=0)=>{await page.evaluate(ms=>window.advanceTime(ms),dt*50);return read()}
  await page.goto(base+'/flight.html?manual&probe&mute'+query)
  for(const sel of ['#begin','#primary','#primary','#primary']){
    await page.locator(sel)[touch?'tap':'click']()
    await step()
  }
  assert.equal((await read()).state.phase,'countdown')
  for(const [index,t] of ticks.entries()){
    await step(t-Number((await read()).state.tick))
    if(keys[index]!=='-'){
      if(touch){
        const available=await page.locator('#camera #flightMounts option:enabled').evaluateAll(opts=>opts.map(o=>o.value))
        const mode=(await read()).mode
        const name=keys[index]==='c'?'chase':available[available.indexOf(mode)+1]??'chase'
        await page.selectOption('#camera',name)
      }else await page.keyboard.press(keys[index])
    }
    const g=await step()
    const {state,events,mode,eye,optics}=g
    assert.equal(Number(state.tick),t)
    const ended=await page.locator('#notice:visible').filter({hasText:/surface/}).count()>0 && g.mode==='chase' && index===25
    if(index===25)assert(ended)
    if(index===26)assert(await page.locator('option[value=booster]').isDisabled())
    if(touch&&views[mode]>=7&&state.phase==='ascent'){
      const rect=await page.locator('#instruments').boundingBox()
      // The full cutoff panel owns the lower rail from upper ignition.
      // Preserve the pre-separation placement check and cover both rails.
      const placed=rect&&(state.upper?
        rect.y>=60&&rect.y+rect.height<height*.38:
        rect.y>height*.56&&rect.y+rect.height<height-64)
      if(!placed)await page.screenshot({path:out+'/'+tag+'-failed-'+index+'.png'})
      assert(placed,mode+' at '+t+' instruments obscured '+JSON.stringify(rect))
      await checkLayout(page,mode+' '+t)
      const command=await page.locator('#procedure').boundingBox()
      assert(!command||rect.y+rect.height<=command.y,
        mode+' at '+t+' instruments overlap controls by '+(rect.y+rect.height-(command?.y??0))+'px')
    }
    if(index===7){
      await page.keyboard.press('ArrowLeft')
      assert.deepEqual((await step()).optics,optics)
      await page.keyboard.press('=')
      assert((await step()).optics.vertical<optics.vertical)
      await page.keyboard.press('Home')
      assert.deepEqual((await step()).optics,optics)
    }
    if(index===7 && tag==='gpu'){
      for(const [w,h] of [[1024,768],[1680,720],[width,height]]){
        await page.setViewportSize({width:w,height:h})
        // Resizing the Chrome window and reallocating the GPU buffer are asynchronous.
        await page.waitForFunction(([w,h])=>{
          const canvas=document.querySelector('canvas')
          return canvas.width===w&&canvas.height===h
        },[w,h])
        const other=await step()
        assert.deepEqual(other.resolution,[w,h])
        assert.deepEqual(other.optics,optics)
        assert.deepEqual(other.state,state)
        await page.screenshot({path:out+'/'+tag+'-'+w+'x'+h+'.png'})
      }
    }
    if(g.reading){
      assert.match(await page.locator('#channels').textContent(),/Stack range/)
      assert.match(await page.locator('#location').textContent(),/Detached/)
      const displayed=await page.locator('#channels dd').allTextContents()
      const [alt,vel,range,rate]=displayed.map(t=>parseFloat(t.replaceAll(',','')))
      assert(Math.abs(1000*alt-g.reading[0])<.51)
      assert(Math.abs(vel-g.reading[1])<.051)
      assert(Math.abs(range*(displayed[2].includes('km')?1000:1)-g.reading[2])<.51)
      assert(Math.abs(rate-g.reading[3])<.051)
    }
    const plume=g.plume.counts[6]
    assert.equal(plume>0,state.parts[0].jetFlow>0)
    assert.equal(plume>0,t>3920&&t<3952)
    data.push({index,tick:t,plume,reading:g.reading,eye:enu(eye),aim:enu(optics.forward),up:enu(optics.upward),vertical:optics.vertical,
      view:views[mode],events:events.map(e=>e.kind),ended})
    if(!touch && [1,15,16,24,26,30].includes(index))await page.keyboard.press('u')
    if(!touch||[0,4,7,15,24,25,27,30].includes(index)){
      await page.screenshot({path:out+'/'+tag+'-'+String(index).padStart(2,'0')+'.png'})
      if(index===7&&tag==='gpu'){
        // Matched lighting control in addition to the actual registered view.
        await page.evaluate(()=>window.sitaraCrownReference())
        await page.screenshot({path:out+'/gpu-07-reference.png'})
        const current=await step()
        assert.deepEqual(current.state,state)
        assert.deepEqual(current.optics,optics)
        await page.screenshot({path:out+'/gpu-07-restored.png'})
      }
      if(index===15&&tag==='gl'){
        await page.keyboard.press('u')
        assert.deepEqual((await step()).state,state)
        assert(!await page.locator('#instruments').isVisible())
        await page.screenshot({path:out+'/gl-15-clear.png'})
        await page.keyboard.press('u')
        assert.deepEqual((await step()).state,state)
      }
      assert(await page.evaluate(()=>document.body.scrollWidth<=innerWidth))
    }
  }
  const path=out+'/'+tag+'.json'
  await writeFile(path,JSON.stringify(data))
  assert.deepEqual(failures,[])
  console.log(tag,(await read()).backend,(await read()).driver)
  execFileSync('python3',['../tests/tracking.py',path],{stdio:'inherit'})
  await page.close()
 }
} finally {
 await browser.close()
}
