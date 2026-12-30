// Real pointer operations and live challenge frames for the ends of the reel.
// Run only against a checked local, unmarked challenge package.
import {openBrowser} from './browser.mjs'
import {mkdir,writeFile} from 'node:fs/promises'
import {spawn} from 'node:child_process'
import {publicReel,checkCapture} from './public-reel.mjs'
import {once} from 'node:events'
import {resolve} from 'node:path'
import assert from 'node:assert/strict'
const base=await publicReel(process.env.BASE)
const dir=resolve(process.env.ART),full=process.env.MOVIE==='1'
const opts='manual&probe&mute&quality=high&backend=gpu'
await mkdir(dir)
const browser=await openBrowser()
const page=await browser.newPage({viewport:{width:1920,height:1080},deviceScaleFactor:1})
page.setDefaultTimeout(9000)
const errors=[],events=[]
page.on('pageerror',e=>errors.push(e.message))
page.on('console',m=>{if(m.type()==='error'||/validation error|shader error/i.test(m.text()))errors.push(m.text().slice(0,160))})
const quiet=()=>{
  checkCapture()
}
const draw=async(ms=0)=>page.evaluate(async dt=>{
  await window.advanceTime(dt)
  const t=JSON.parse(window.render_game_to_text())
  if(t.bay)return {bay:t.bay,mass:t.state.mass,backend:t.scene.backend}
  return t
},ms)
async function load(url){
  await page.goto(base+url+opts)
  await page.waitForFunction(()=>window.render_game_to_text&&document.querySelector('#loading').hidden,null,{timeout:90000})
  // Chromium omits the hardware cursor from a screenshot. This visualises
  // only the pointer events actually sent to the canvas or the UI.
  await page.evaluate(()=>{
    const cursor=document.createElement('div')
    cursor.style.cssText='position:fixed;top:0;left:0;pointer-events:none;z-index:10000;display:none;filter:drop-shadow(0 2px 3px #000b)'
    cursor.innerHTML='<svg width="74" height="74" viewBox="-37 -37 74 74"><circle r="25" fill="#ffba5922" stroke="#ffb356" stroke-width="3" visibility="hidden"/><path d="M0 0 L1 30 L9 23 L15 35 L22 32 L16 20 L27 19 Z" fill="white" stroke="#101820" stroke-linejoin="round" stroke-width="2.5"/></svg>'
    document.body.append(cursor)
    document.addEventListener('pointermove',e=>{
      cursor.style.display='block'
      cursor.style.transform='translate('+(e.clientX-37)+'px,'+(e.clientY-37)+'px)'
    },true)
    for(const type of ['pointerdown','pointerup'])document.addEventListener(type,e=>cursor.querySelector('circle').setAttribute('visibility',e.type==='pointerdown'?'visible':'hidden'),true)
  })
  assert.equal((await draw()).backend,'WebGPU')
}
let ff,counter=0,name,where={x:320,y:405}
function start(label){
  quiet()
  name=label
  counter=0
  if(full)ff=spawn('ffmpeg',['-nostdin','-loglevel','error','-f','image2pipe','-framerate','20','-vcodec','mjpeg','-i','pipe:0','-c:v','libx264','-threads','3','-preset','veryfast','-crf','14','-pix_fmt','yuv420p','-movflags','+faststart',dir+'/'+name+'.mp4'],{stdio:['pipe','ignore','inherit']})
}
async function end(){
  if(!ff)return
  const done=once(ff,'exit')
  ff.stdin.end()
  assert.equal((await done)[0],0)
  ff=undefined
}
async function frame(note){
  if(counter%20===0)quiet()
  assert.deepEqual(errors,[])
  if(full||note){
    const bytes=await page.screenshot({type:'jpeg',quality:97})
    if(note)await writeFile(dir+'/'+name+'-'+String(counter).padStart(3,'0')+'-'+note+'.jpg',bytes)
    if(ff&&!ff.stdin.write(bytes))await once(ff.stdin,'drain')
  }
  counter++
}
async function hold(count,note){
  for(let i=0;i<count;i++)await frame(i?undefined:note)
}
async function locate(id){
  const el=page.locator('#'+id)
  await el.scrollIntoViewIfNeeded()
  const b=await el.boundingBox()
  return {x:b.x+b.width*.5,y:b.y+b.height*.5}
}
async function glide(to,count,held=false){
  const from=where
  for(let i=1;i<=count;i++){
    const f=.5-.5*Math.cos(i/count*Math.PI)
    const x=from.x+(to.x-from.x)*f
    const y=from.y+(to.y-from.y)*f-(held?54:18)*Math.sin(f*Math.PI)
    await page.mouse.move(x,y)
    if(held)await draw()
    await frame()
  }
  where=to
}
const settle=async()=>{
  await page.waitForFunction(()=>JSON.parse(window.render_game_to_text()).bay.pending===false)
  return await draw()
}
async function tap(id){
  await glide(await locate(id),3)
  await page.mouse.down()
  await frame()
  await page.mouse.up()
  await settle()
}
async function attach(key,dest,point='base'){
  const before=await settle()
  const port=before.bay.ports.find(p=>p.id===dest)
  const goal=dest?port[point]:await locate('bayViewport')
  await glide(await locate('kit-'+key),4)
  await page.mouse.down()
  await frame()
  await glide(goal,8,true)
  const s=await draw()
  assert.ok(s.bay.carry?.snap,'missing attachment '+key)
  await frame()
  assert.deepEqual(s.bay.draft,before.bay.draft)
  await page.mouse.up()
  const after=await settle()
  assert.notDeepEqual(after.bay.draft,before.bay.draft,'no fit '+key)
  events.push({frame:counter,part:key,draft:after.bay.draft})
  await hold(2,key)
}
async function build(){
  await load('/hangar.html?parts&')
  start('build')
  assert.equal((await settle()).bay.draft.payload,-1)
  await hold(8,'start')
  await attach('payload-2')
  await attach('tank-4','payload')
  await attach('engine-4','tank-0-0')
  await tap('category-joint')
  await attach('joint-1','engine-0')
  await attach('tank-1','joint-0')
  await attach('engine-1','tank-0-0')
  await tap('cluster-engine-2')
  await tap('category-booster')
  await attach('booster-1','tank-0-0','edge')
  const {bay,mass}=await settle()
  assert.ok(bay.valid)
  assert.equal(bay.draft.stages.length,2)
  assert.equal(bay.draft.stages[0].engines,2)
  assert.equal(bay.draft.stages[1].motor,4)
  assert.equal(bay.draft.boosters,2)
  await glide(await locate('handLaunch'),6)
  assert.ok(counter<149)
  await hold(149-counter,'complete')
  assert.equal(counter,149)
  console.log('Builder',counter,'frames',mass,'kg')
  await end()
}
async function photoRound(){
  await load('/signal.html?')
  start('challenge')
  const travel=async(ms,count,note)=>{
    let s
    for(let i=0;i<count;i++){
      s=await draw(ms/count)
      await frame(i===count-1?note:undefined)
    }
    return s
  }
  const use=async(id,expected)=>{
    const center=await locate(id)
    await page.mouse.move(center.x,center.y)
    await page.mouse.down()
    await frame()
    await page.mouse.up()
    const s=await draw()
    assert.equal(s.mode,expected)
    events.push({challenge:counter,action:id,tick:s.tick,height:s.height,wing:s.wing,low:s.low,score:s.score})
    return s
  }
  await travel(1200,24,'cover')
  await use('lift','flight')
  await travel(11700,31,'liftoff')
  const first=await travel(300,6,'frame1')
  assert.ok(first.height>390&&first.height<410)
  assert.equal((await use('snap','flight')).frames.length,1)
  await travel(139900,22,'edge')
  const edge=await travel(500,10,'frame2')
  assert.ok(Math.abs(edge.height-100000)<1000)
  await use('snap','flight')
  const orbit=await travel(552000,21,'orbit')
  assert.ok(orbit.low>150000)
  assert.equal(orbit.mode,'release')
  await hold(9,'deploy')
  await use('snap','unfold')
  await travel(6000,26,'wings')
  const album=await use('snap','result')
  await page.mouse.move(1890,1040)
  await page.evaluate(async()=>{await Promise.all([...document.querySelectorAll('#album img')].map(image=>image.decode()))})
  await page.waitForTimeout(260)
  assert.ok(album.win&&album.score>250)
  assert.ok(album.frames.every(f=>f.size>8000))
  assert.ok(counter<=160)
  await hold(200-counter,'album')
  assert.equal(counter,200)
  console.log('Challenge',counter,'frames',album.score,'points',orbit.low,'m perigee')
  await end()
}
try{
  await build()
  await photoRound()
  assert.deepEqual(errors,[])
  await writeFile(dir+'/actions.json',JSON.stringify(events,null,2))
}catch(e){
  console.error(errors.slice(0,2))
  await page.screenshot({path:dir+'/failed.jpg',quality:92})
  throw e
}finally{
  if(ff)ff.stdin.end()
  await browser.close()
}
