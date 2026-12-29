// One real-time player take through dawn and a manual booster release.
// The normal recording path supplies all video and game audio.
import {checkTake} from './ascent-packets.mjs'
import {rayBound} from './ascent-rays.mjs'
import {openBrowser} from './browser.mjs'
import {checkQuiet} from './motion-capture.mjs'
import {mkdir,writeFile} from 'node:fs/promises'
import {execFileSync} from 'node:child_process'
import assert from 'node:assert/strict'
const base=process.env.BASE??'http://127.0.0.1:4185'
const out=process.env.ART??'../artifacts/verify/record-ascent'
await mkdir(out,{recursive:true})
const browser=await openBrowser()
try{
  const page=await browser.newPage({viewport:{width:1280,height:720}})
  const errors=[],shots=[]
  const low=process.env.ONLY==='gl'
  const reverse=process.env.CREW==='1'
  const onboard=reverse||process.env.SEAT==='1'
  page.on('pageerror',e=>errors.push(e.message))
  page.on('console',m=>{if(m.type()==='error')errors.push(m.text())})
  const key=k=>page.keyboard.press(k)
  async function at(met){
    for(;;){
      checkQuiet()
      const r=await page.evaluate(()=>JSON.parse(window.render_game_to_text()))
      const {state:f,backend,mode,lighting,capture}=r
      if(f.met>=met){
        shots.push({tick:f.tick,met:f.met,backend,mode,firing:f.firing,attached:f.attached,
          pilot:f.pilot,ray:rayBound(r),capture,beam:lighting.beam,exposure:lighting.exposure})
        console.log(f.met,mode,f.firing,f.attached,f.pilot?.ready,capture.video)
        return f
      }
      assert.notEqual(f.phase,'failed')
      assert.ok(performance.now()-start<120000,'Flight clock stalled')
      await page.waitForFunction(t=>JSON.parse(window.render_game_to_text()).state.met>=t,
        met,{timeout:1400}).catch(e=>{if(e.name!=='TimeoutError')throw e})
    }
  }
  await page.goto(base+'/flight.html?probe&meter&isolated'+(low?'&backend=gl&quality=low':''))
  await page.waitForFunction(()=>!!window.render_game_to_text&&document.querySelector('#loading').hidden)
  await page.locator('#fly').click()
  await page.waitForFunction(()=>{
    const r=JSON.parse(window.render_game_to_text())
    return r.audio?.ready&&r.mode==='chase'&&r.state.phase==='countdown'&&document.querySelector('#loading').hidden
  })
  const start=performance.now()
  await key('v')
  await page.waitForFunction(()=>JSON.parse(window.render_game_to_text()).state.pilot.manualStages)
  await key('2')
  await page.waitForFunction(()=>JSON.parse(window.render_game_to_text()).state.requested===10,null,{timeout:3000})
  await at(101)
  await key('1')
  await at(107)
  await key('F3')
  await page.locator('#recordStop').waitFor()
  const begin=await at(108)
  assert.equal(begin.authority,1)
  assert.ok(begin.pilot.manualStages)
  for(const mark of [110,116,120,124.4,130,135])await at(mark)
  assert.equal((await at(136.3)).pilot.ready,'boosters')
  await key('Enter')
  assert.equal((await at(137)).attached&3,0)
  await at(138.4)
  const exterior=shots.slice(2)
  if(onboard)await key('x')
  if(reverse){
    for(const [met,mode] of [[140.3,'seat'],[142.9,'cabin'],[145.7,'centreCrew']]){
      await at(met)
      const shot=shots.at(-1)
      assert.equal(shot.mode,mode)
      assert.ok(shot.capture.video&&shot.ray.cabin&&shot.ray.structure>0)
      await key(mode==='centreCrew'?'x':'Shift+x')
    }
  }
  const last=await at(onboard?146:141)
  assert.equal(last.authority,1)
  const chase=onboard?exterior:shots.slice(2)
  if(reverse)assert.equal(shots.at(-1).mode,'seat')
  assert.ok(chase.every(x=>x.capture.video&&x.mode==='chase'))
  assert.ok(chase.every(x=>x.ray.minimum>0&&x.ray.primary===0&&x.ray.secondary===0))
  if(onboard)assert.ok(shots.at(-1).ray.cabin&&shots.at(-1).ray.structure>0)
  const wait=page.waitForEvent('download',{timeout:12000})
  await key('F3')
  const movie=await wait
  const name=movie.suggestedFilename()
  assert.match(name,/^Sitara-.*\.webm$/)
  const result=out+'/Dawn.webm'
  await movie.saveAs(result)
  await movie.delete()
  checkQuiet()
  const info=JSON.parse(execFileSync('ffprobe',['-v','error','-of','json','-show_streams','-show_format',result]))
  assert.ok(info.streams.some(s=>s.codec_type==='audio'))
  const video=info.streams.find(s=>s.codec_type==='video')
  assert.equal(video.width,1280)
  assert.equal(video.height,720)
  assert.ok(Number(info.format.duration)>=32)
  assert.deepEqual(errors,[])
  await writeFile(out+'/take.json',JSON.stringify({shots,info,name},null,2))
  checkTake(result,onboard)
  console.log(name,info.format.duration,'seconds of manual flight and staging')
}finally{await browser.close()}
