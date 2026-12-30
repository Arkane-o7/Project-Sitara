// Record real time flight with a hold performed on the cockpit instrument.
import assert from 'node:assert/strict'
import {execFileSync} from 'node:child_process'
import {mkdir,writeFile} from 'node:fs/promises'
import {openBrowser} from './browser.mjs'
import {checkQuiet} from './motion-capture.mjs'
const base=process.env.BASE??'http://127.0.0.1:4185'
const dir=process.env.ART??'../artifacts/bezel-live'
await mkdir(dir,{recursive:true})
const browser=await openBrowser()
try{
  for(const [tag,width,height,query] of [['gl',1280,720,'&quality=low&backend=gl'],['gpu',1280,720,''],['touch',360,740,'&quality=low']]){
    if(process.env.ONLY&&!process.env.ONLY.split(',').includes(tag))continue
    checkQuiet()
    const touch=tag==='touch'
    const page=await browser.newPage({viewport:{width,height},hasTouch:touch,acceptDownloads:true})
    const errors=[]
    page.on('pageerror',e=>errors.push(e.message))
    page.on('console',m=>{if(m.type()==='error')errors.push(m.text())})
    const read=()=>page.evaluate(()=>JSON.parse(window.render_game_to_text()))
    const key=k=>page.keyboard.press(k)
    const until=predicate=>page.waitForFunction(predicate,null,{timeout:15000})
    const use=async order=>{
      const b=page.locator('#bezel button[data-order="'+order+'"]')
      assert.ok(await b.isVisible(),order+' key hidden')
      if(touch)await b.tap()
      else await b.click()
    }
    await page.goto(base+'/flight.html?probe&meter&isolated'+query)
    await page.locator('#fly').click()
    await until(()=>document.querySelector('#loading').hidden&&JSON.parse(window.render_game_to_text()).audio?.ready)
    await key('x')
    await until(()=>document.querySelector('#bezel button[data-order="hold"]')?.offsetWidth)
    await use('hold')
    await until(()=>JSON.parse(window.render_game_to_text()).state.hold)
    const held=await read()
    await key('F3')
    await until(()=>JSON.parse(window.render_game_to_text()).capture.video)
    await until(()=>document.querySelector('#recordStop').offsetWidth)
    const recording=await read()
    assert.deepEqual(recording.optics,held.optics)
    assert.equal(recording.state.met,held.state.met)
    await page.screenshot({path:dir+'/'+tag+'-held.jpg',quality:86})
    await use('release')
    await until(()=>JSON.parse(window.render_game_to_text()).state.phase==='ascent')
    await use('authority')
    await until(()=>JSON.parse(window.render_game_to_text()).state.authority===2)
    await page.keyboard.down('w')
    await until(()=>JSON.parse(window.render_game_to_text()).state.pilot.stick[0]>0)
    await page.keyboard.up('w')
    await until(()=>JSON.parse(window.render_game_to_text()).state.met>1.5)
    const flown=await read()
    assert.ok(flown.capture.video&&flown.mode==='seat')
    assert.deepEqual(flown.state.pilot.stick,[0,0,0])
    await page.screenshot({path:dir+'/'+tag+'-pilot.jpg',quality:86})
    const [download]=await Promise.all([page.waitForEvent('download'),key('F3')])
    checkQuiet()
    const path=dir+'/'+tag+'-seat.webm'
    assert.match(download.suggestedFilename(),/\.webm$/)
    await download.saveAs(path)
    await download.delete()
    const info=JSON.parse(execFileSync('ffprobe',['-v','error','-of','json','-show_streams','-show_format',path]))
    const stream=info.streams.find(s=>s.codec_type==='video')
    assert.ok(stream&&info.streams.some(s=>s.codec_type==='audio'))
    assert.deepEqual([stream.width,stream.height],recording.resolution)
    assert.ok(Number(info.format.duration)>2)
    assert.deepEqual(errors,[])
    await writeFile(dir+'/'+tag+'.json',JSON.stringify({held:held.state,recording:recording.optics,flown:flown.state,info}))
    console.log(tag,'hold',held.state.met,'released on video, direct stick, neutral at',flown.state.met,info.format.duration,'s')
    await page.close()
  }
}finally{await browser.close()}
