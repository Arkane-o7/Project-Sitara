// Boundary checks around flight, map, replay, touch and unavailable media.
import assert from 'node:assert/strict'
import {openBrowser} from './browser.mjs'
import {mkdir} from 'node:fs/promises'
const out=process.env.ART??'../artifacts/verify/capture-controls'
const base=process.env.BASE??'http://127.0.0.1:4185'
const url=base+'/flight.html?probe&mute&manual&fly=1&quality=low&backend=gl'
await mkdir(out,{recursive:true})
const browser=await openBrowser()
try{
  const page=await browser.newPage({viewport:{width:1024,height:640},hasTouch:true})
  page.setDefaultTimeout(8000)
  const errors=[]
  page.on('pageerror',e=>errors.push(e.message))
  page.on('console',m=>{if(m.type()==='error')errors.push(m.text())})
  const render=async(ms=0)=>page.evaluate(async ms=>{
    await window.advanceTime(ms)
    return JSON.parse(window.render_game_to_text())
  },ms)
  const key=async k=>{await page.keyboard.press(k);return render()}
  const shot=label=>page.screenshot({path:out+'/'+label+'.png'})
  const load=async()=>{
    await page.goto(url)
    await page.waitForFunction(()=>window.render_game_to_text&&document.querySelector('#loading').hidden)
    await render(7600)
  }
  const show=async()=>{
    await key('F2')
    await page.locator('#photoMode').waitFor()
    assert(await page.locator('#hud').isHidden())
  }
  const fit=async(label)=>{
    const nodes=await page.evaluate(()=>[...document.querySelectorAll('#hud header :is(button,select,.clock)')]
      .filter(n=>n.offsetWidth>0).map(n=>[n.id||n.className,n.getBoundingClientRect().toJSON()]))
    const {width,height}=page.viewportSize()
    if(width<=393){
      const cue=await page.locator('#cue').boundingBox()
      const caption=await page.locator('#caption').boundingBox()
      if(cue&&caption)assert.ok(cue.x+cue.width+4<=caption.x,'Two readable messages at '+width)
    }
    for(const [id,r] of nodes){
      assert.ok(r.left>=0&&r.right<=width+.1&&r.top>=0&&r.bottom<=height+.1,label+' '+id+' '+JSON.stringify(r))
      if(id!=='clock')assert.ok(r.width>=44&&r.height>=44,label+' '+id+' touch area '+[r.width,r.height])
      for(const [other,b] of nodes)if(id!==other)
        assert.ok(r.left>=b.right-.1||r.right<=b.left+.1||r.top>=b.bottom-.1||r.bottom<=b.top+.1,
          label+' '+id+' overlaps '+other)
    }
  }
  await load()
  await key('F5')
  await page.locator('#notice[data-saved=true]').waitFor()
  const live=await render()
  await show()
  assert.equal(await page.locator('#shotCamera option[value=siteHall]').count(),0)
  const start=await page.locator('#shotAngle').innerText()
  await page.locator('#shotZoomIn').tap()
  const zoomed=await render()
  assert.notEqual(start,await page.locator('#shotAngle').innerText())
  assert.notDeepEqual(zoomed.eye,live.eye)
  await page.locator('#shotCamera').focus()
  assert.deepEqual((await key('Escape')).eye,live.eye)
  assert.equal((await render()).capture.photo,false)
  const globe=await key('4')
  assert.equal(globe.mode,'map')
  await show()
  await page.locator('#shotZoomIn').tap()
  assert.notEqual((await render()).map.zoom,globe.map.zoom)
  const back=await key('Escape')
  assert.equal(back.map.zoom,globe.map.zoom)
  assert.equal(back.state.tick,live.state.tick)
  await key('4')
  await key('F8')
  await page.locator('#timeline').waitFor()
  await page.fill('#playhead','1207')
  const replay=await render()
  assert.equal(replay.state.tick,'1207')
  await show()
  assert.deepEqual((await render(2100)).state,replay.state)
  await page.locator('#shotCamera').selectOption('seat')
  assert.equal((await render()).mode,'seat')
  await shot('crew')
  const restored=await key('Escape')
  assert.deepEqual(restored.state,replay.state)
  assert.deepEqual(restored.eye,replay.eye)
  await key('F8')
  assert.deepEqual((await render()).state,live.state)
  console.log('Flight save, camera selector, map, replay cockpit and live restore')
  for(const [width,height] of [[320,568],[360,740],[393,852],[568,320],[667,375],[800,640],[1280,720]]){
    await page.setViewportSize({width,height})
    await render()
    await shot('flight-'+width)
    await fit('Flight '+width)
    if(width>393)continue
    await key('F3')
    await page.locator('#recordStop').waitFor()
    await render(250)
    await fit('Recording '+width)
    await shot('record-'+width)
    const wait=page.waitForEvent('download')
    if(width===320)await page.locator('#recordStop').tap()
    else {await page.setViewportSize({width:width+40,height});await render(100)}
    const clip=await wait
    await clip.saveAs(out+'/muted-'+width+'.webm')
    await clip.delete()
    assert.equal((await render()).capture.video,false)
  }
  console.log('Seven headers, three silent clips, touch stop and automatic finish on resize')
  await page.addInitScript(()=>Object.defineProperty(window,'MediaRecorder',{value:undefined}))
  await load()
  await show()
  assert(await page.locator('#recordFlight').isDisabled())
  assert(await page.locator('#takePhoto').isEnabled())
  await key('Escape')
  const noVideo=await key('F3')
  assert.equal(noVideo.capture.video,false)
  assert.ok((await page.locator('#notice').textContent()).includes('unavailable'))
  assert.deepEqual(errors,[])
  console.log('Video unavailable, stills remain enabled')
}finally{await browser.close()}
