// A real-time practice attempt using the visible clock and speed error.
// No clock override, console commands or reference tick for any switch.
import assert from 'node:assert/strict'
import {execFileSync} from 'node:child_process'
import {mkdir,writeFile} from 'node:fs/promises'
import {openBrowser} from './browser.mjs'
import {checkQuiet} from './motion-capture.mjs'
import {checkCaps} from './station.mjs'
import {checkLayout} from './pilot-layout.mjs'

const base=process.env.BASE??'http://127.0.0.1:4185'
const dir=process.env.ART??'../artifacts/bezel-burn-live'
await mkdir(dir,{recursive:true})
const browser=await openBrowser()
try{
  for(const tag of process.env.ONLY?.split(',')??['gl','gpu']){
    checkQuiet()
    const low=tag==='gl'
    const page=await browser.newPage({viewport:{width:1280,height:720},acceptDownloads:true})
    page.setDefaultTimeout(30000)
    const notes=[],errors=[],media={}
    page.on('pageerror',e=>errors.push(e.message))
    page.on('console',e=>{if(e.type()==='error')errors.push(e.text())})
    const key=letter=>page.keyboard.press(letter)
    const call=id=>page.locator('#'+id).click()
    const tap=order=>page.locator('#bezel button[data-order="'+order+'"]:visible').click({timeout:3000})
    const read=()=>page.evaluate(()=>JSON.parse(window.render_game_to_text()))
    const wait=async(key,want,timeout=180000)=>page.waitForFunction(([key,want])=>{
      const {state:s,capture}=JSON.parse(window.render_game_to_text())
      if(key==='video')return capture.video===want
      if(key==='phase'&&s.phase==='failed')throw Error('Flight failed: '+s.cause)
      return s[key]===want
    },[key,want],{timeout,polling:40})
    const shot=name=>page.screenshot({path:dir+'/'+tag+'-'+name+'.jpg',quality:90})
    const sample=async name=>{
      const {state:f,mode,events,backend,driver,capture}=await read()
      assert.equal(driver,'WebAssembly')
      assert.equal(backend,low?'WebGL 2':'WebGPU')
      const item={name,backend,wall:await page.evaluate(()=>performance.now()),
        mode,tick:f.tick,met:f.met,rate:f.rate,thrust:f.thrust,upper:f.upper,insertion:f.insertion,
        high:f.apogee,low:f.perigee,phase:f.phase,turns:f.turns,authority:f.authority,capture,
        events:events.filter(e=>['pilot-cutoff','service-start','service-cutoff','coast-test'].includes(e.kind))}
      notes.push(item)
      console.log(tag,name,f.tick,f.phase,f.rate,f.upper?.deltaV??f.insertion?.igniteIn??f.insertion?.deltaV??f.turns)
      await writeFile(dir+'/'+tag+'.json',JSON.stringify({notes,media},null,2))
      return f
    }
    const download=async(action,name)=>{
      const [file]=await Promise.all([page.waitForEvent('download',{timeout:15000}),action()])
      const path=dir+'/'+tag+'-'+name
      await file.saveAs(path)
      await file.delete()
      checkQuiet()
      const result=JSON.parse(execFileSync('ffprobe',['-v','error','-of','json','-show_streams','-show_format',path]))
      media[name]=result
      return result
    }
    const crossing=async threshold=>page.waitForFunction(t=>{
      const d=document.querySelector('#burnSpeed')
      return document.querySelector('#serviceBurn.onCue')&&Number(d.innerText.replace('−','-'))<=t
    },threshold,{timeout:75000,polling:'raf'})
    try{
      await page.goto(base+'/flight.html?practice=upper&probe&isolated'+(low?'&quality=low&backend=gl':''))
      await call('phaseFly')
      await page.locator('#burnFire').waitFor()
      await key('x')
      await page.locator('#bezel button[data-order=upperCut]').waitFor()
      const first=await sample('seated')
      assert.ok(first.upper.manual&&first.upper.deltaV>125)
      await key('F2')
      await page.locator('#photoMode').waitFor()
      const stopped=await read()
      assert.ok(stopped.capture.photo&&stopped.mode==='seat')
      const still=await download(()=>call('takePhoto'),'timing.png')
      assert.equal(still.streams[0].codec_name,'png')
      assert.deepEqual((await read()).state,stopped.state)
      await call('photoBack')
      await page.locator('#photoMode').waitFor({state:'hidden'})
      const back=await read()
      assert.equal(back.mode,'seat')
      assert.ok(back.state.upper.manual&&back.state.authority===first.authority)
      await key('3')
      await page.waitForFunction(()=>document.querySelector('#phase').innerText.includes('¼'))
      await key('F3')
      await wait('video',true,5000)
      const before=await sample('slow')
      assert.ok(before.rate===.25&&before.upper.manual&&before.upper.deltaV>10)
      await shot('approach')
      await checkCaps(page,'approach')
      await checkLayout(page,'approach')
      await crossing(.55)
      await tap('upperCut')
      await wait('thrust',0,4000)
      const cut=await sample('upper-stop')
      assert.ok(!cut.upper&&cut.thrust===0&&(await read()).capture.video)
      await wait('phase','transfer')
      await tap('burnMode')
      await page.waitForFunction(()=>document.querySelector('#burnMode').getAttribute('aria-pressed')==='true')
      const clip=await download(()=>key('F3'),'cut.webm')
      assert.ok(Number(clip.format.duration)>2)
      assert.ok(['video','audio'].every(t=>clip.streams.some(s=>s.codec_type===t)))
      const coast=await sample('transfer')
      assert.ok(coast.insertion.manual&&coast.insertion.igniteIn>0)
      await shot('coast')
      await page.waitForFunction(()=>document.querySelector('#serviceBurn.onCue')&&
        document.querySelector('#burnClock').innerText==='00:00.0',null,{timeout:200000,polling:'raf'})
      await tap('serviceStart')
      await wait('phase','circularizing',5000)
      const lit=await sample('ignition')
      assert.ok(lit.insertion.manual&&lit.thrust>0)
      await shot('burn')
      await crossing(.03)
      await tap('serviceCut')
      await wait('phase','qualifying',5000)
      const end=await sample('service-stop')
      assert.ok(end.thrust===0&&end.perigee>lit.perigee&&end.mass<lit.mass)
      await wait('phase','orbit',90000)
      const done=await sample('orbit')
      assert.ok(done.turns>=1&&done.inBand)
      await shot('orbit')
      assert.equal(notes.at(-1).events.length,4)
      assert.deepEqual(errors,[])
    }catch(e){
      await shot('failure')
      if(await page.evaluate(()=>!!window.render_game_to_text))await sample('failure')
      console.error(errors)
      throw e
    }finally{await page.close()}
  }
}finally{await browser.close()}
