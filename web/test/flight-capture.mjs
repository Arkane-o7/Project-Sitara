// Only the game surface is captured. Headless Chrome output stays muted.
import {openBrowser} from './browser.mjs'
import assert from 'node:assert/strict'
import {mkdir,writeFile} from 'node:fs/promises'

const base=process.env.BASE??'http://127.0.0.1:4185'
const out=process.env.ART??'../artifacts/verify/flight-photo'
await mkdir(out,{recursive:true})
const browser=await openBrowser()
try{
  for(const [tag,w,h] of [['gl',1024,640],['gpu',1280,720],['touch',393,852],['small',320,568],['side',667,375]]){
    if(process.env.ONLY&&!process.env.ONLY.split(',').includes(tag))continue
    const narrow=w<800,quality=tag==='gpu'?'':'&quality=low&backend=gl'
    const page=await browser.newPage({viewport:{width:w,height:h},hasTouch:narrow})
    const errors=[],notes={}
    page.on('pageerror',e=>errors.push(e.message))
    page.on('console',e=>{if(e.type()==='error')errors.push(e.text())})
    const frame=ms=>page.evaluate(async ms=>{
      if(ms!==undefined)await window.advanceTime(ms)
      return JSON.parse(window.render_game_to_text())
    },ms)
    const shot=name=>page.screenshot({path:out+'/'+tag+'-'+name+'.png'})
    const click=id=>page.locator('#'+id)[narrow?'tap':'click']({timeout:4500})
    const ready=()=>page.waitForFunction(()=>!!window.render_game_to_text&&document.querySelector('#loading').hidden)
    const download=async(action,name)=>{
      const wait=page.waitForEvent('download',{timeout:12000})
      await action()
      const item=await wait
      const filename=item.suggestedFilename()
      assert(filename.startsWith('Sitara-'))
      await item.saveAs(out+'/'+tag+'-'+name+'.'+filename.split('.').pop())
      await item.delete()
      return filename
    }
    const fit=async()=>{
      const rects=await page.evaluate(()=>[...document.querySelectorAll('#photoMode :is(button,select)')]
        .filter(node=>node.offsetWidth>0).map(node=>[node.id,node.getBoundingClientRect().toJSON()]))
      for(const [id,r] of rects){
        assert.ok(r.x>=0&&r.y>=0&&r.right<=w+.5&&r.bottom<=h+.5&&r.height>=44,id+' '+JSON.stringify(r))
        for(const [other,b] of rects)if(other!==id)
          assert.ok(r.left>=b.right-.2||b.left>=r.right-.2||r.top>=b.bottom-.2||b.top>=r.bottom-.2,id+' overlaps '+other)
      }
    }
    await page.goto(base+'/flight.html?probe&manual&fly=1&mute'+quality)
    await ready()
    const initial=await frame(7000)
    assert.equal(initial.state.met,2)
    assert.equal(await page.locator('#captureOpen').count(),1,'Camera in live flight')
    await page.keyboard.down('w')
    await frame(1200)
    await page.keyboard.up('w')
    const flown=await frame(200)
    assert(flown.state.pilot.actualPitch<90)
    await shot('before')
    await click('captureOpen')
    await page.locator('#photoMode').waitFor()
    await fit()
    await click('shotGrid')
    const frozen=await frame(3000)
    assert.deepEqual(frozen.state,flown.state)
    await shot('photo')
    notes.png=await download(()=>click('takePhoto'),'photo-clean')
    assert(notes.png.includes(flown.state.tick))
    await click('shotZoomIn')
    const moved=await frame(2000)
    assert.notDeepEqual(moved.eye,frozen.eye)
    await page.locator('#shotCamera').selectOption('remote')
    assert.equal((await frame(0)).mode,'remote')
    notes.remote=await download(()=>click('takePhoto'),'remote')
    await shot('tripod')
    await click('photoBack')
    const after=await frame(0)
    assert.deepEqual(after.state,flown.state)
    assert.equal(after.mode,flown.mode)
    assert.deepEqual(after.eye,flown.eye)
    await page.keyboard.press('Space')
    const paused=await frame(0)
    await page.keyboard.press('F2')
    await page.keyboard.press('Escape')
    const returned=await frame(1000)
    assert.deepEqual(returned.state,paused.state)
    assert(!returned.capture.photo)
    await page.keyboard.press('F2')
    await page.locator('#photoMode').waitFor()
    await page.keyboard.press('Escape')
    assert.deepEqual((await frame(0)).state,paused.state)
    await page.keyboard.press('Space')
    assert((await frame(200)).state.met>flown.state.met)
    console.log(tag,flown.backend,'photo, changed lens, remote switch, clean PNG, paused and flying return',notes.png)
    if(!narrow&&!process.env.STILLS){
      await page.goto(base+'/flight.html?probe&meter&isolated'+quality)
      await ready()
      await click('fly')
      await page.waitForFunction(()=>{
        const current=JSON.parse(window.render_game_to_text())
        return current.mode==='chase'&&current.state.authority===1&&current.audio?.ready&&
          document.querySelector('#loading').hidden
      })
      await page.keyboard.press('F2')
      await page.locator('#photoMode').waitFor()
      const entry=await frame()
      assert(entry.state.met<0)
      console.log(tag,'ready at',entry.state.met)
      const time=performance.now()
      await click('recordFlight')
      await page.waitForFunction(()=>!document.querySelector('#recordStop').hidden)
      const launch=await frame()
      notes.met=launch.state.met
      notes.audio=launch.audio
      notes.startTime=(performance.now()-time)*.001
      await page.waitForFunction(()=>JSON.parse(window.render_game_to_text()).state.met>=.6)
      await page.keyboard.down('d')
      await page.waitForFunction(()=>JSON.parse(window.render_game_to_text()).state.met>=1.55)
      const during=await frame()
      assert.equal(during.state.pilot.stick[1],1)
      await shot('recording')
      await page.keyboard.up('d')
      await page.waitForFunction(()=>JSON.parse(window.render_game_to_text()).state.met>=2.75)
      notes.path=during.audio.pose
      notes.meter=during.audio.stats
      notes.resolution=during.resolution
      notes.end=(await frame()).state.met
      notes.stop=(performance.now()-time)*.001
      notes.movie=await download(()=>page.keyboard.press('F3'),'clip')
      assert.equal((await frame()).state.authority,1)
      assert.equal(await page.locator('#recordStop').isVisible(),false)
      await writeFile(out+'/'+tag+'-movie.json',JSON.stringify(notes))
      console.log(tag,'live movie',notes.movie,notes.met,notes.end)
    }
    assert.deepEqual(errors,[])
    await page.close()
  }
}finally{await browser.close()}
