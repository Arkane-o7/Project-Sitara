// Record a real-time bank correction. Only the approach to blackout is accelerated.
import assert from 'node:assert/strict'
import {execFileSync} from 'node:child_process'
import {mkdir,writeFile} from 'node:fs/promises'
import {openBrowser} from './browser.mjs'
import {checkSeatSamples} from './entry-samples.mjs'
import {checkQuiet} from './motion-capture.mjs'
import {checkCaps,observeStation} from './station.mjs'

const base=process.env.BASE??'http://127.0.0.1:4185'
const dir=process.env.ART??'../artifacts/bezel-entry-live'
await mkdir(dir,{recursive:true})
const browser=await openBrowser()
try{
  for(const [tag,width,height] of [['gl',1280,720],['gpu',1440,900],['small',320,568]]){
    if(process.env.ONLY&&!process.env.ONLY.split(',').includes(tag))continue
    const touch=tag==='small'
    const page=await browser.newPage({viewport:{width,height},hasTouch:touch,isMobile:touch})
    await observeStation(page)
    page.setDefaultTimeout(60000)
    const errors=[]
    page.on('pageerror',e=>errors.push(e.message))
    page.on('console',m=>{if(m.type()==='error')errors.push(m.text())})
    const key=k=>page.keyboard.press(k)
    const until=(predicate,arg)=>page.waitForFunction(predicate,arg)
    const press=async order=>{
      const b=page.locator('#bezel button[data-order="'+order+'"]:visible')
      await b[touch?'tap':'click']({timeout:7500})
    }
    const sample=()=>page.evaluate(()=>{
      const {state:f,mode,landing,backend,capture,optics,resolution}=JSON.parse(window.render_game_to_text())
      return {f,mode,landing,backend,capture,optics,resolution,labels:window.bank.text}
    })
    try{
      await page.goto(base+'/flight.html?practice=entry&probe&isolated&meter'+(tag==='gpu'?'':'&backend=gl&quality=low'))
      await page.locator('#phaseFly').click()
      await until(()=>!document.querySelector('#phasePicker').open&&document.querySelector('#loading').hidden&&
        JSON.parse(window.render_game_to_text()).state.phase==='entry')
      await key('x')
      for(const goal of [15,30,45]){
        await press('bankLeft')
        await until(goal=>Math.abs(JSON.parse(window.render_game_to_text()).state.entry.bankDemandDeg-goal)<1e-6,goal)
      }
      const command=await sample()
      assert.equal(command.f.requested,1)
      assert.equal(command.backend,tag==='gpu'?'WebGPU':'WebGL 2')
      await page.evaluate(async()=>{
        const {state:f}=JSON.parse(window.render_game_to_text())
        await window.advanceTime((5091110-Number(f.tick))*50)
      })
      await until(()=>window.bank?.text[0].includes('BLACKOUT'))
      const before=await sample()
      assert.ok(before.landing.hold.miss>before.f.home.window.radius&&before.landing.level.miss<before.f.home.window.radius)
      await checkCaps(page,'bank')
      await key('F3')
      await until(()=>JSON.parse(window.render_game_to_text()).capture.video&&document.querySelector('#recordStop').offsetWidth)
      const recording=await sample()
      assert.equal(recording.mode,'seat')
      assert.ok(recording.f.entry.blackout&&Math.abs(recording.f.entry.bankDeg-45)<1)
      await checkCaps(page,'record')
      await page.screenshot({path:dir+'/'+tag+'-bank.png'})
      await until(start=>Number(JSON.parse(window.render_game_to_text()).state.tick)>=start+22,Number(recording.f.tick))
      await press('bankLevel')
      await until(()=>JSON.parse(window.render_game_to_text()).state.entry.bankDemandDeg===0)
      const correcting=await sample()
      assert.ok(correcting.capture.video&&correcting.mode==='seat')
      assert.ok(correcting.f.entry.bankDeg>40)
      assert.ok(correcting.landing.hold.miss<correcting.f.home.window.radius)
      const cadence=await page.evaluate(()=>new Promise(resolve=>{
        const frames=[]
        requestAnimationFrame(start=>{
          let last=start
          requestAnimationFrame(function measure(t){
            frames.push(t-last)
            last=t
            if(t-start>=3300)resolve(frames)
            else requestAnimationFrame(measure)
          })
        })
      }))
      const sorted=[...cadence].sort((a,b)=>a-b)
      console.log(tag,'recording frames',sorted.length,'median / p95 ms',
        sorted[Math.floor(sorted.length*.5)],sorted[Math.floor(sorted.length*.95)])
      const moving=await sample()
      assert.ok(moving.f.entry.bankDeg<correcting.f.entry.bankDeg)
      assert.ok(moving.f.entry.blackout&&moving.capture.video)
      assert.equal(moving.f.entry.bankDemandDeg,0)
      assert.ok(moving.labels.includes('0°')&&!moving.labels.includes('LEVEL'))
      await page.screenshot({path:dir+'/'+tag+'-correct.png'})
      const [download]=await Promise.all([page.waitForEvent('download'),key('F3')])
      checkQuiet()
      const path=dir+'/'+tag+'-bank.webm'
      assert.match(download.suggestedFilename(),/\.webm$/)
      await download.saveAs(path)
      await download.delete()
      const info=JSON.parse(execFileSync('ffprobe',['-v','error','-of','json','-show_streams','-show_format',path]))
      const v=info.streams.find(s=>s.codec_type==='video')
      assert.ok(v&&info.streams.some(s=>s.codec_type==='audio'))
      assert.deepEqual([v.width,v.height],recording.resolution)
      assert.ok(Number(info.format.duration)>3.5)
      const levels=checkSeatSamples(path)
      assert.deepEqual(errors,[])
      await writeFile(dir+'/'+tag+'.json',JSON.stringify({command,before,recording,correcting,moving,info,cadence,levels}))
      console.log(tag,recording.f.tick,'to',moving.f.tick,'bank',correcting.f.entry.bankDeg,'to',moving.f.entry.bankDeg,info.format.duration,'s')
    }finally{await page.close()}
  }
}finally{await browser.close()}
