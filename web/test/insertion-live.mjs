// Fly and record a burn on the ordinary player clock from the phase picker.
// No console input, clock overrides or calls into the simulation.
import assert from 'node:assert/strict'
import {execFileSync} from 'node:child_process'
import {mkdir,writeFile} from 'node:fs/promises'
import {openBrowser} from './browser.mjs'
import {checkQuiet} from './motion-capture.mjs'
import {checkLayout} from './pilot-layout.mjs'
import {checkCaps} from './station.mjs'

const base=process.env.BASE??'http://127.0.0.1:4185'
const dir=process.env.ART??'../artifacts/verify/insertion-live'
await mkdir(dir,{recursive:true})
const browser=await openBrowser()
try{
  for(const tag of process.env.ONLY?.split(',')??['gl','gpu']){
    checkQuiet()
    const page=await browser.newPage({viewport:{width:1280,height:720},acceptDownloads:true})
    page.setDefaultTimeout(20000)
    const errors=[],samples=[],media={}
    page.on('pageerror',e=>errors.push(e.message))
    page.on('console',m=>{if(m.type()==='error')errors.push(m.text())})
    const key=k=>page.keyboard.press(k)
    const read=()=>page.evaluate(()=>JSON.parse(window.render_game_to_text()))
    const during=seconds=>page.waitForFunction(t=>{
      const {state:f}=JSON.parse(window.render_game_to_text())
      return f.insertion?.elapsed>=t
    },seconds)
    const phase=name=>page.waitForFunction(name=>{
      const {state:f}=JSON.parse(window.render_game_to_text())
      if(f.phase==='failed')throw Error(f.cause)
      return f.phase===name
    },name,{timeout:90000})
    const save=()=>writeFile(dir+'/'+tag+'.json',JSON.stringify({samples,media},null,2))
    const sample=async name=>{
      const {state:f,backend,mode,capture,driver}=await read()
      assert.equal(driver,'WebAssembly')
      assert.equal(backend,tag==='gl'?'WebGL 2':'WebGPU')
      const {tick,met,phase,authority,pilot,insertion,serviceDv,steering,thrust,mass,rate,apogee,perigee}=f
      const wall=await page.evaluate(()=>performance.now())
      samples.push({name,tick,met,phase,backend,mode,wall,authority,pilot,insertion,serviceDv,
        jets:steering.jets,kg:steering.spentKg,thrust,mass,rate,apogee,perigee,capture})
      console.log(tag,name,tick,mode,rate,insertion?.igniteIn??insertion?.deltaV??phase)
      await save()
      return f
    }
    const download=async(action,name)=>{
      checkQuiet()
      const [file]=await Promise.all([page.waitForEvent('download',{timeout:15000}),action()])
      const path=dir+'/'+tag+'-'+name
      await file.saveAs(path)
      await file.delete()
      const probe=(...args)=>JSON.parse(execFileSync('ffprobe',['-v','error','-of','json',...args,path]))
      const info=probe('-show_streams','-show_format')
      media[name]=info
      const v=info.streams.find(s=>s.codec_type==='video')
      assert.equal(v.width,1280)
      assert.equal(v.height,720)
      if(name.endsWith('.webm')){
        const {packets}=probe('-show_packets','-show_entries','packet=codec_type,pts_time,dts_time')
        const clocks=info.clocks={}
        for(const type of ['video','audio']){
          const track=packets.filter(p=>p.codec_type===type)
          const pts=track.map(p=>Number(p.pts_time))
          assert.ok(track.slice(1).every((p,i)=>Number(p.dts_time)>Number(track[i].dts_time)))
          clocks[type]={start:pts[0],end:pts.at(-1),count:pts.length,
            gap:Math.max(...pts.slice(1).map((t,i)=>t-pts[i]))}
          await save()
          assert.ok(pts.at(-1)-pts[0]>8)
          assert.ok(pts.slice(1).every((t,i)=>t>pts[i]))
          assert.ok(clocks[type].gap<=(type==='video'?.30:.15))
        }
        for(const edge of ['start','end'])assert.ok(Math.abs(clocks.audio[edge]-clocks.video[edge])<.15)
      }else assert.equal(v.codec_name,'png')
      checkQuiet()
      execFileSync('ffmpeg',['-v','error','-xerror','-threads','1','-i',path,'-fps_mode','passthrough',
        '-enc_time_base:v','1:1000','-f','null','-'])
      await save()
    }
    try{
      await page.goto(base+'/flight.html?practice=burn&isolated&probe'+(tag==='gl'?'&backend=gl&quality=low':''))
      await page.locator('#phaseFly').click()
      await page.locator('#authority').waitFor()
      await key('r')
      await page.locator('#guidance').waitFor()
      const initial=await sample('assist')
      assert.ok(initial.authority===1&&initial.insertion.manual&&initial.insertion.jetControl)
      await page.mouse.move(600,320)
      await page.mouse.wheel(0,-320)
      await key('3')
      await page.waitForFunction(()=>{
        const clock=document.querySelector('#burnClock').innerText
        return /^00:0[12]\.\d$/.test(clock)||clock==='00:03.0'
      },null,{polling:'raf',timeout:45000})
      await key('F3')
      await page.locator('#recordStop').waitFor()
      await page.waitForFunction(()=>document.querySelector('#serviceBurn.onCue')&&
        document.querySelector('#burnClock').innerText==='00:00.0',null,{polling:'raf'})
      await key('Enter')
      await phase('circularizing')
      await key('1')
      await page.waitForFunction(()=>JSON.parse(window.render_game_to_text()).state.requested===1)
      const ignited=await sample('lit')
      assert.ok(ignited.thrust>0&&ignited.insertion.manual)
      await page.keyboard.down('w')
      await page.keyboard.down('d')
      await during(3.5)
      const turn=await sample('turn')
      assert.ok(turn.rate===1&&turn.pilot.actualPitch<-.4&&turn.pilot.actualYaw>.4)
      assert.ok((await read()).capture.video)
      await key('x')
      await page.locator('#bezel button[data-order=serviceCut]').waitFor()
      await key('8')
      await key('8')
      await during(5.5)
      await page.keyboard.up('w')
      await page.keyboard.up('d')
      await during(8.5)
      const steady=await sample('release')
      assert.deepEqual(steady.pilot.stick,[0,0,0])
      assert.ok(steady.pilot.pitch===0&&steady.pilot.yaw===0&&steady.steering.spentKg>ignited.steering.spentKg)
      assert.equal((await read()).mode,'seat')
      await download(()=>key('F3'),'orbit.webm')
      await key('F2')
      await page.locator('#photoMode').waitFor()
      const photo=await sample('frozen')
      await download(()=>page.locator('#takePhoto').click(),'guide.png')
      assert.deepEqual((await read()).state,photo)
      await page.locator('#photoBack').click()
      await page.locator('#photoMode').waitFor({state:'hidden'})
      await checkLayout(page,'return to play')
      await checkCaps(page,'return to play')
      await key('8')
      await key('3')
      await page.waitForFunction(()=>JSON.parse(window.render_game_to_text()).state.requested===1000)
      await sample('fast')
      await page.waitForFunction(()=>document.querySelector('#serviceBurn.onCue')&&
        Number(document.querySelector('#burnSpeed').innerText.replace('−','-'))<=.03,null,{timeout:75000,polling:'raf'})
      await page.locator('#bezel button[data-order=serviceCut]').click()
      await phase('qualifying')
      const stop=await sample('cut')
      assert.equal(stop.thrust,0)
      assert.ok(stop.perigee>ignited.perigee&&stop.mass<ignited.mass&&stop.authority===0)
      await phase('orbit')
      const end=await sample('orbit')
      assert.ok(end.inBand&&end.turns>=1)
      assert.deepEqual(errors,[])
    }catch(e){
      await page.screenshot({path:dir+'/'+tag+'-error.jpg',quality:91})
      if(await page.evaluate(()=>!!window.render_game_to_text))await sample('error')
      console.error(errors)
      throw e
    }finally{await page.close()}
  }
}finally{await browser.close()}
