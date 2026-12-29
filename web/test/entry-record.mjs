// A real-clock turn and a clean recording while the player steers through blackout.
import assert from 'node:assert/strict'
import {mkdir,writeFile} from 'node:fs/promises'
import {execFileSync} from 'node:child_process'
import {entrySamples,checkEntrySamples} from './entry-samples.mjs'
import {openBrowser} from './browser.mjs'
import {checkQuiet} from './motion-capture.mjs'
const base=process.env.BASE??'http://127.0.0.1:4185'
const out=process.env.ART??'../artifacts/verify/entry-record'
const low=process.env.ONLY!=='gpu'
await mkdir(out,{recursive:true})
const browser=await openBrowser()
try{
  const page=await browser.newPage({viewport:{width:1280,height:720},reducedMotion:'reduce'})
  const errors=[],shots=[]
  page.on('pageerror',e=>errors.push(e.message))
  page.on('console',m=>{if(m.type()==='error')errors.push(m.text())})
  const key=k=>page.keyboard.press(k)
  const start=performance.now()
  const read=()=>page.evaluate(()=>JSON.parse(window.render_game_to_text()))
  async function at(offset){
    const tick=5088110+20*offset
    for(;;){
      checkQuiet()
      const {state:s,capture,landing,mode,backend,audio}=await read()
      assert.equal(s.phase,'entry')
      if(Number(s.tick)>=tick&&landing?.goalDeg===s.entry.bankDemandDeg&&
        Number(landing.tick)<=Number(s.tick)&&Number(s.tick)-Number(landing.tick)<40){
        const sample={tick:s.tick,capture,mode,backend,altitude:s.altitude,goal:s.entry.bankDemandDeg,
          bank:s.entry.bankDeg,blackout:s.entry.blackout,heat:s.entry.heatWm2,rate:s.rate,dynamic:s.dynamic,flow:audio.pose[32],landing}
        console.log(offset,s.tick,sample.mode,sample.rate,sample.bank,sample.goal,Math.round(landing.hold.miss))
        shots.push(sample)
        return sample
      }
      assert.ok(performance.now()-start<115000,'Flight clock stalled')
      await page.waitForFunction(t=>Number(JSON.parse(window.render_game_to_text()).state.tick)>=t,
        tick,{timeout:950}).catch(e=>{if(e.name!=='TimeoutError')throw e})
    }
  }
  await page.goto(base+'/flight.html?practice=entry&probe&meter&isolated'+(low?'&backend=gl&quality=low':''))
  await page.locator('#phaseFly').click()
  await page.locator('#bankLeft').waitFor({timeout:60000})
  await page.waitForFunction(()=>JSON.parse(window.render_game_to_text()).audio?.ready)
  for(let i=0;i<3;i++)await key('q')
  await page.waitForFunction(()=>JSON.parse(window.render_game_to_text()).landing?.goalDeg===45)
  await key('2')
  const turning=await at(15)
  assert.ok(turning.bank>5&&turning.bank<40)
  await at(50)
  await at(110)
  await at(144)
  await key('1')
  await page.waitForFunction(()=>JSON.parse(window.render_game_to_text()).state.requested===1)
  const hot=await at(145)
  assert.ok(hot.blackout&&Math.abs(hot.bank-45)<.8&&hot.landing.hold.miss>150000&&hot.landing.level.miss<150000)
  await page.screenshot({path:out+'/choices.png'})
  checkQuiet()
  await key('F3')
  await page.locator('#recordStop').waitFor()
  const began=Number((await read()).state.tick)
  const record=async seconds=>at((began-5088110)/20+seconds)
  assert.ok((await record(1.5)).capture.video)
  const command=performance.now()
  await key('r')
  await page.waitForFunction(()=>{
    const r=JSON.parse(window.render_game_to_text())
    return r.state.entry.bankDemandDeg===0&&r.landing?.goalDeg===0
  },null,{timeout:1800})
  const acknowledgement=performance.now()-command
  const accepted=await record(2.5)
  assert.ok(accepted.capture.video&&accepted.bank>37&&accepted.goal===0&&accepted.landing.hold.miss<150000)
  await record(3.5)
  await key('2')
  await record(32)
  const level=await record(60)
  assert.ok(level.capture.video&&Math.abs(level.bank)<.6&&level.heat>hot.heat)
  await record(108)
  await key('1')
  const wait=page.waitForEvent('download',{timeout:15000})
  await key('F3')
  const movie=await wait
  assert.match(movie.suggestedFilename(),/^Sitara-.*\.webm$/)
  const path=out+'/Entry.webm'
  await movie.saveAs(path)
  await movie.delete()
  assert.equal((await read()).capture.video,false)
  await page.screenshot({path:out+'/after.png'})
  assert.deepEqual(errors,[])
  checkQuiet()
  const probe=JSON.parse(execFileSync('ffprobe',['-v','error','-show_packets','-show_entries','packet=codec_type,pts_time','-of','json',path]))
  const stats={}
  for(const type of ['video','audio']){
    const t=probe.packets.filter(p=>p.codec_type===type).map(p=>+p.pts_time)
    const gaps=t.slice(1).map((x,i)=>x-t[i])
    stats[type]={count:t.length,start:t[0],end:t.at(-1),gap:Math.max(...gaps)}
    assert.ok(t.at(-1)-t[0]>=10&&gaps.every(n=>n>0))
  }
  console.log('ms to level acknowledgement',acknowledgement,JSON.stringify(stats))
  const samples=entrySamples(path)
  console.log('Decoded levels',JSON.stringify(samples))
  await writeFile(out+'/checks.json',JSON.stringify({acknowledgement,stats,shots,samples},null,2))
  checkEntrySamples(samples)
  assert.equal(turning.flow,0)
  assert.ok(hot.flow>0&&hot.flow<level.flow)
  assert.ok(stats.video.gap<=.30&&stats.audio.gap<=.15)
  for(const k of ['start','end'])assert.ok(Math.abs(stats.video[k]-stats.audio[k])<.25)
  checkQuiet()
  execFileSync('ffmpeg',['-v','error','-xerror','-threads','2','-i',path,'-map','0:v','-map','0:a',
    '-fps_mode:v','passthrough','-enc_time_base:v','demux','-f','null','-'])
}finally{await browser.close()}
