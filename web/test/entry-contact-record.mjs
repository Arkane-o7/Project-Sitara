// In real time, film first contact, then enter replay while still recording.
import assert from 'node:assert/strict'
import {mkdir} from 'node:fs/promises'
import {execFileSync} from 'node:child_process'
import {openBrowser} from './browser.mjs'
import {checkQuiet} from './motion-capture.mjs'

const out=process.env.ART??'../artifacts/verify/entry-contact-record'
const base=process.env.BASE??'http://127.0.0.1:4185'
const save=execFileSync(process.platform==='win32'?'python':'python3',
  ['../tests/entry_outcomes.py','--approach'],{encoding:'utf8'}).trim()
await mkdir(out,{recursive:true})
const browser=await openBrowser()
try{
  const page=await browser.newPage({viewport:{width:1280,height:720},reducedMotion:'reduce'})
  const errors=[]
  page.on('pageerror',e=>errors.push(e.message))
  page.on('console',m=>{if(m.type()==='error')errors.push(m.text())})
  const read=()=>page.evaluate(()=>JSON.parse(window.render_game_to_text()))
  const at=tick=>page.waitForFunction(t=>Number(JSON.parse(window.render_game_to_text()).state.tick)>=t,tick,{timeout:20000})
  await page.addInitScript(s=>localStorage.setItem('sitara.rehearsal.1',s),save)
  if(process.env.TRACE)await page.addInitScript(()=>{
    // Keep the encoder output for comparison with the indexed download.
    const start=MediaRecorder.prototype.start
    MediaRecorder.prototype.start=function(...args){
      const chunks=[]
      const first=performance.now()
      window.take={events:[],paint:[],chunks}
      this.addEventListener('dataavailable',e=>{
        chunks.push(e.data)
        window.take.events.push([Math.round(performance.now()-first),e.data.size])
      })
      const paint=()=>{
        window.take.paint.push(Math.round(performance.now()-first))
        if(this.state==='recording')requestAnimationFrame(paint)
      }
      requestAnimationFrame(paint)
      return start.apply(this,args)
    }
  })
  await page.goto(base+'/flight.html?probe'+(process.env.ONLY==='gpu'?'':'&backend=gl&quality=low'))
  await page.locator('#resume').click()
  await page.locator('#home').waitFor({state:'hidden'})
  await page.keyboard.press('F3')
  const start=await read()
  assert.equal(start.state.phase,'descent')
  assert.ok(start.capture.video)
  await at(5105022)
  await page.locator('#touchdown').waitFor()
  const hit=await read()
  assert.equal(hit.state.sea.touch,'5105022')
  assert.equal(hit.state.phase,'afloat')
  assert.ok(hit.capture.video)
  await at(5105122)
  await page.screenshot({path:out+'/before.png'})
  const download=page.waitForEvent('download',{timeout:15000})
  await page.locator('#rewindEntry').click()
  const movie=await download
  assert.match(movie.suggestedFilename(),/^Sitara-.*\.webm$/)
  const file=out+'/Water.webm'
  await movie.saveAs(file)
  await movie.delete()
  await page.locator('#fork').waitFor()
  const replay=await read()
  assert.equal(replay.capture.video,false)
  assert.equal(replay.state.tick,start.state.home.entry)
  assert.equal(replay.state.phase,'entry')
  await page.screenshot({path:out+'/after.png'})
  assert.deepEqual(errors,[])
  checkQuiet()
  if(process.env.TRACE){
    const event=page.waitForEvent('download')
    const info=await page.evaluate(()=>{
      const {chunks,paint,events}=window.take
      const a=document.createElement('a')
      a.download='Source.webm'
      a.href=URL.createObjectURL(new Blob(chunks,{type:'video/webm'}))
      a.click()
      return {events,count:paint.length,first:paint[0],pauses:paint.slice(1).map((n,i)=>[n,n-paint[i]]).filter(([,d])=>d>100)}
    })
    const raw=await event
    await raw.saveAs(out+'/Source.webm')
    await raw.delete()
    console.log('Encoded stream',info)
  }
  const packets=path=>JSON.parse(execFileSync('ffprobe',['-v','error','-show_data_hash','sha256',
    '-show_entries','packet=codec_type,pts_time,data_hash','-of','json',path]))
  const probe=packets(file)
  if(process.env.TRACE)assert.deepEqual(probe,packets(out+'/Source.webm'))
  for(const kind of ['video','audio']){
    const times=probe.packets.filter(p=>p.codec_type===kind).map(p=>Number(p.pts_time))
    const seconds=times.at(-1)-times[0]
    console.log(start.backend,kind,times.length,seconds.toFixed(3),'s',times[0],times.at(-1),start.state.tick,hit.state.sea.touch,replay.state.tick)
    assert.ok(seconds>5&&times.slice(1).every((t,i)=>t>times[i]))
    assert.ok(times[0]<.25,kind+' did not cover the start of the take')
  }
  checkQuiet()
  execFileSync('ffmpeg',['-v','error','-xerror','-threads','2','-i',file,
    '-map','0:v','-map','0:a','-fps_mode:v','passthrough','-enc_time_base:v','demux','-f','null','-'])
}finally{await browser.close()}
