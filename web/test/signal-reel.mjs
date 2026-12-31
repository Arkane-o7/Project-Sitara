import {openBrowser} from './browser.mjs'
import {mkdir,writeFile} from 'node:fs/promises'
import {spawn} from 'node:child_process'
import {publicReel,checkCapture} from './public-reel.mjs'
import {resolve} from 'node:path'
import {once} from 'node:events'
import assert from 'node:assert/strict'

const base=await publicReel(process.env.BASE)
const dir=resolve(process.env.ART)
const height=Number(process.env.H??720),width=height*16/9
const browser=await openBrowser()
const page=await browser.newPage({viewport:{width,height},deviceScaleFactor:1})
const errors=[]
page.on('pageerror',e=>{errors.push(e.message);console.error(e.message.slice(0,230))})
page.on('console',m=>{if(m.type()==='error'||/shader error|validation error/i.test(m.text())){errors.push(m.text().slice(0,180));console.error(errors.at(-1))}})
const check=()=>{
  assert.deepEqual(errors,[])
  checkCapture()
}
const options='mute&probe&manual&quality=high&backend=gpu'
const ready=async()=>page.waitForFunction(()=>typeof window.render_game_to_text==='function',null,{timeout:90000})
const capture=async label=>page.screenshot({path:dir+'/'+label+'.jpg',type:'jpeg',quality:93})
const seek=async t=>page.evaluate(async t=>{
  const input=document.querySelector('#filmTick')
  await window.advanceTime(50*(t-Number(input.value)))
  if(Number(input.value)!==t)throw Error('Failed to seek '+t+' at '+input.value)
  return [Number(input.value),document.querySelector('#filmActive').textContent]
},t)
const gotoFilm=async(scene='assembly')=>{
  await page.goto(base+'/flight.html?film='+scene+'&'+options)
  await ready()
  await page.waitForFunction(key=>key==='assembly'?document.querySelector('#filmTick')?.value==='0'&&document.querySelector('#filmActive')?.textContent.includes('Ground'):key==='stage'?Number(document.querySelector('#filmTick')?.value)>3500:Number(document.querySelector('#filmTick')?.value)>3000,scene,{timeout:110000})
  const details=await page.evaluate(()=>{
    const {state,film,events,backend}=JSON.parse(window.render_game_to_text())
    return {backend,tick:state.tick,events:events.map(e=>[e.kind,+e.tick]),cuts:film.cuts.map(e=>[e.tick,film.cameras.find(c=>c.id===e.camera).name])}
  })
  await writeFile(dir+'/timeline-'+scene+'.json',JSON.stringify(details,null,1))
  await page.addStyleTag({content:'#filmEditor :is(.film-bar,.film-deck,.film-strip,#filmInspector,#filmMarks){visibility:hidden!important}#filmEditor #filmStage{position:fixed!important;inset:0!important;z-index:50!important;background:black}#filmStage canvas{outline:none!important}'})
  await page.waitForFunction(()=>document.querySelector('#filmStage canvas')?.clientWidth>=innerWidth-1)
  await page.evaluate(()=>document.activeElement.blur())
}
const moviePage=async path=>{
  await page.goto(base+path+options)
  await ready()
}
const advance=async(ms=0)=>page.evaluate(async ms=>{
  await window.advanceTime(ms)
  const {mode,state,playing,bay,scene}=JSON.parse(window.render_game_to_text())
  return {mode,playing,bay,scene,tick:state.tick,time:state.time,height:state.height,phase:state.phase,
    thrust:state.thrust,boosterThrust:state.boosterThrust,inserted:state.inserted,twins:state.twins}
},ms)
const quietFrame=()=>page.addStyleTag({content:'#interface,#notice,#loading{visibility:hidden!important}'})
const satellite=async()=>{
  await moviePage('/hangar.html?')
  await page.selectOption('#goal','5')
  await page.waitForFunction(()=>!document.querySelector('#launch').disabled)
  await page.click('#launch')
  await page.waitForFunction(()=>JSON.parse(window.render_game_to_text()).playing)
}
const deploy=async()=>{
  await page.click('#deploy')
  await page.waitForFunction(()=>JSON.parse(window.render_game_to_text()).state.twins)
  await quietFrame()
}
// The physical timeline is always sampled at 20 Hz. A longer source span
// compresses time. All shots are captured from the live WebGPU clients.
const section=process.env.SECTION??'all'
const enabled=t=>section==='all'||section===t
const full=process.env.MOVIE==='1'
const recordSound=full||process.env.MIX==='1'
const poses=[]
let ff,number=0
const cuts=[]
async function record(label,n,sample,inspect=[]){
  console.log(label,number,n)
  const start=number
  for(let i=0;i<n;i++){
    if(!recordSound&&i!==0&&i!==Math.floor(n/2)&&i!==n-1&&!inspect.includes(i))continue
    if(i%20===0)check()
    const f=await sample(i,n)
    if(i===0||i===n-1)cuts.push({label,start,n,i,...f})
    if(recordSound){
      const {pose,mix}=await page.evaluate(()=>{
        const state=JSON.parse(window.render_game_to_text())
        return state.audio??state.sound
      })
      assert.equal(pose.length,44)
      assert.ok(pose.every(Number.isFinite))
      poses.push({label,tick:f.tick,pose,mix})
    }
    if(!recordSound||!i||i===n-1||i===Math.floor(n/2))await capture(label+'-'+String(i).padStart(3,'0'))
    if(full){
      const bytes=await page.screenshot({type:'jpeg',quality:97})
      if(!ff.stdin.write(bytes))await once(ff.stdin,'drain')
    }
    if(recordSound)number++
  }
  if(recordSound)await writeFile(dir+'/poses.json',JSON.stringify(poses))
  await writeFile(dir+'/cuts.json',JSON.stringify(cuts,null,2))
}
async function segment(label,start,end,n){
  await record(label,n,async(i,count)=>{
    const t=Math.round(start+(end-start)*i/(count-1))
    const [tick,view]=await seek(t)
    return {tick,view}
  })
}
// The booster and tower releases are separate events. Run this shot at
// 20 Hz without a cut across the instant the tower leaves the capsule.
async function towerDeparture(){
  await seek(5400)
  const release=await page.evaluate(()=>JSON.parse(window.render_game_to_text()).events
    .find(e=>e.kind==='escape-release')?.tick)
  assert.ok(release,'Missing nominal escape system release')
  const tick=Number(release)
  const samples=[]
  await record('27-escape',80,async i=>{
    const [current,view]=await seek(tick-18+i)
    const sample=await page.evaluate(()=>{
      const {state:s}=JSON.parse(window.render_game_to_text())
      const part=id=>s.parts.find(p=>p.id===id)
      const [x,y,z]=s.r
      return {tick:Number(s.tick),met:s.met,altitude:s.altitude,
        latitude:Math.atan2(z,Math.hypot(x,y))*180/Math.PI,
        longitude:(Math.atan2(y,x)-s.rotation)*180/Math.PI,
        tower:part('ES').attached,capsule:part('CM').attached,service:part('SM').attached,
        boosters:part('HS.1').attached||part('HS.2').attached,thrust:part('ES').jettisonN}
    })
    assert.equal(sample.tick,current)
    assert.ok(sample.capsule&&sample.service&&!sample.boosters)
    assert.equal(sample.tower,current<tick)
    samples.push(sample)
    if(recordSound&&(i===18||i===19))await capture('tower-'+current)
    return {tick:current,view}
  },[17,18,19])
  assert.ok(samples.some(s=>s.tick>tick&&s.thrust>0),'Missing tower motor impulse')
  await writeFile(dir+'/tower.json',JSON.stringify({tick,samples},null,2))
}
try{
  await mkdir(dir)
  if(full)ff=spawn('ffmpeg',['-hide_banner','-loglevel','error','-nostdin','-f','image2pipe','-framerate','20','-vcodec','mjpeg','-i','pipe:0',
    '-c:v','libx264','-threads','3','-preset','veryfast','-crf','15','-pix_fmt','yuv420p','-movflags','+faststart',dir+'/'+section+'.mp4'],{stdio:['pipe','ignore','inherit']})
  if(enabled('yard')){
    await gotoFilm()
    await segment('10-boosters',2685,4330,36)
    await segment('11-lock',4565,4698,16)
    await segment('12-core',4700,6495,26)
    await segment('13-core-lift',7520,9270,30)
    await segment('14-engine',9465,9598,18)
    await segment('15-cryogenic',11440,12645,24)
    await segment('16-orbital',13500,15730,32)
    await segment('17-gold',15765,15899,18)
    await segment('18-escape',16004,17548,28)
    await segment('19-doors',19870,22000,34)
  }
  if(enabled('crew')){
    await gotoFilm('seat')
    await segment('20-lift',4610,4990,27)
    await segment('21-seat',5935,6015,36)
  }
  if(enabled('launch')){
    await gotoFilm('stage')
    await segment('22-ignition',1180,1241,62)
    await segment('23-tower',1242,1319,78)
    await segment('24-away',1320,1490,58)
    await segment('25-turn',2150,2249,50)
    await segment('26-split',3915,4006,65)
    await towerDeparture()
  }
  if(enabled('orbit')){
    await satellite()
    await quietFrame()
    let ms=0
    async function arc(label,start,end,n,move=0){
      await record(label,n,async(i,count)=>{
        const t=start+Math.round((end-start)*i/(count-1))
        if(i&&move)await page.mouse.wheel(0,move*(recordSound?1:count/2))
        const s=await advance((t-ms)*50)
        ms=t
        assert.equal(t,s.tick)
        return {tick:t,mode:s.mode,height:s.height,inserted:s.inserted,range:s.twins?.range,wing:s.twins?.wing}
      })
    }
    await arc('30-upper',9700,10100,46)
    await arc('31-orbit',13940,14000,30)
    const now=await advance()
    assert.ok(now.inserted)
    await page.evaluate(()=>document.querySelector('#interface').style.setProperty('visibility','visible','important'))
    await deploy()
    await page.evaluate(()=>document.querySelector('#interface').style.removeProperty('visibility'))
    await arc('32-fairing',14000,14078,79)
    await arc('33-deploy',14079,14198,120)
    await arc('34-twins',14199,14352,58,-4)
  }
  check()
}finally{
  if(ff){
    const finished=once(ff,'exit')
    ff.stdin.end()
    const [status]=await finished
    assert.equal(status,0)
  }
  await browser.close()
}
