// Drive the physical desk through contact loss, crew storage and a second station.
import {checkRoomPixels} from './room-pixels.mjs'
import {openBrowser} from './browser.mjs'
import assert from 'node:assert/strict'
import {mkdir,writeFile} from 'node:fs/promises'

const base=process.env.BASE??'http://127.0.0.1:4185'
const out=process.env.ART??'../artifacts/verify/comms-desk'
await mkdir(out,{recursive:true})
const browser=await openBrowser()
try{
 for(const [tag,w,h,touch] of [['gpu',1280,720,false],['gl',1024,576,false],['phone',393,852,true],
     ['compact',320,568,true],['side',844,390,true],['short',568,320,true]]){
  if(process.env.ONLY&&!process.env.ONLY.split(',').includes(tag))continue
  const page=await browser.newPage({viewport:{width:w,height:h},isMobile:touch,hasTouch:touch})
  page.setDefaultTimeout(10000)
  const errors=[],trace=[]
  page.on('pageerror',e=>errors.push(e.message))
  page.on('console',m=>{if(m.type()==='error')errors.push(m.text())})
  const frame=async(ticks=0)=>page.evaluate(async ms=>{
    await window.advanceTime(ms)
    return JSON.parse(window.render_game_to_text())
  },ticks*50)
  const to=async tick=>frame(tick-Number((await frame()).state.tick))
  const use=async(k,id)=>{
    if(touch&&id)await page.locator('#'+id).tap()
    else await page.keyboard.press(k)
    return frame()
  }
  const chair=async()=>{
    assert.equal(await page.locator('#radioRoom').count(),1,'missing radio room control')
    await use('b','radioRoom')
    await page.locator('#controlHall').waitFor()
    return frame()
  }
  const check=async(name,stage)=>{
    const {room,state}=await frame(),n=state.network
    assert.equal(state.role,6)
    assert.equal(room.view,'comms')
    assert.equal(await page.locator('#job').getAttribute('aria-keyshortcuts'),state.recovery.available?'D E C W G T Y':'D E C W G T')
    assert.equal(room.agents,41)
    assert.equal(n.stage,stage)
    assert.equal(room.netStage,stage)
    assert.equal(room.receiver,n.station)
    assert.equal(room.netTick,n.latest?.tick??null)
    assert.equal(room.replyTick,n.report?.tick??null)
    assert.equal(room.replyPa,n.report?.airPa??null)
    if(name==='new')assert.equal(room.netAge,'0.25 S')
    if(name==='received')assert.equal(room.replyAge,'1687.25 S')
    assert.equal(await page.locator('#radio').isVisible(),false)
    const colors=await checkRoomPixels(page,out+'/'+tag+'-'+name+'.png')
    const clipped=await page.evaluate(()=>Array.from(document.querySelectorAll('#desk button,#desk select,#instruction')).filter(e=>{
      if(!e.offsetWidth)return false
      const r=e.getBoundingClientRect()
      return e.scrollWidth>e.clientWidth+2||e.scrollHeight>e.clientHeight+3||r.x<-.5||r.right>innerWidth+.5||
        (['callRoute','callSend'].includes(e.id)&&(r.y<-.5||r.bottom>innerHeight+.5||r.height<44))
    }).map(e=>e.id))
    assert.deepEqual(clipped,[],tag+' '+name+JSON.stringify(clipped))
    trace.push({name,state,room,colors})
    return n
  }
  await page.goto(base+'/flight.html?manual&probe&mute'+(tag==='gpu'?'':'&quality=low&backend=gl'))
  await page.locator('#begin').click()
  await frame()
  await use('k','missionControl')
  assert.equal(await page.locator('#job option[value="6"]:disabled').count(),1,'lock until radio available')
  assert.equal(await page.locator('#job').getAttribute('aria-keyshortcuts'),'D E C W G')
  await use('k','toCrew')
  for(let i=0;i<3;i++)await page.locator('#primary').click()
  if(touch)await page.selectOption('#rate','1000')
  else{
    assert.equal((await use('2')).state.requested,10)
    assert.equal((await use('1')).state.requested,1)
    assert.equal((await use('3')).state.requested,1000)
  }
  await to(178000)
  assert.equal((await frame()).state.network.stations[1].edge,'195522')
  await use('t','showRadio')
  assert.equal((await frame()).state.role,6)
  await use('ArrowLeft','radioRoute button:last-child')
  await chair()
  const route=page.locator('#callRoute')
  assert.equal(await route.inputValue(),'2')
  await check('start','idle')
  const primary=()=>use('Enter','callSend')
  assert.equal((await primary()).state.network.route,2)
  assert.equal((await primary()).state.network.stage,'idle')
  if(touch)await route.selectOption('0')
  else await use('q')
  assert.equal(await route.inputValue(),'0')
  if(touch)await route.selectOption('2')
  else {await use('q');await use('q')}
  await primary()
  await check('queued','queued')
  assert.ok(await route.isDisabled())
  await use('Space','deskPause')
  assert.equal((await frame()).state.paused,true)
  assert.ok(await page.locator('#callSend').isDisabled())
  await use('Space','deskPause')
  await use('b','openRoom')
  assert.equal(await page.locator('#radio').isVisible(),true)
  await chair()
  await to(195522)
  assert.equal((await check('rise','uplink')).station,2)
  await to(195534)
  assert.equal((await check('old','readback')).fresh,false)
  await to(195535)
  assert.equal((await check('new','readback')).fresh,true)
  await use('k','toCrew')
  assert.equal((await frame()).state.role,1)
  assert.equal(await page.locator('#radio').isVisible(),true)
  await to(205880)
  const sent=(await use('Enter','radioSend')).state
  assert.equal(sent.network.stage,'downlink')
  await to(205882)
  await chair()
  assert.equal((await check('stored','stored')).report,null)
  await use('d','toOther')
  assert.equal((await frame()).room.view,'director')
  await use('t','deskRadio')
  await check('return','stored')
  await to(239624)
  assert.equal((await check('retry','downlink')).report,null)
  await to(239625)
  const report=(await check('received','received')).report
  assert.equal(report.station,1)
  assert.equal(report.tick,'205880')
  assert.equal(report.airPa,sent.habitat.airPa)
  await use('b','openRoom')
  assert.match(await page.locator('#radioReply').innerText(),/00:28:07\.25/)
  await use('ArrowRight','radioRoute button:first-child')
  await chair()
  assert.equal(await route.inputValue(),'0','keep an unsent choice after reply')
  await to(239630)
  await check('fresh','received')
  await use('b','openRoom')
  assert.match(await page.locator('#radioReply').innerText(),/00:28:07\.50/)
  assert.equal(await page.locator('#radioRoute button:first-child').getAttribute('aria-pressed'),'true')
  await use('Escape','radioFlight')
  assert.equal((await frame()).state.role,1)
  assert.deepEqual(errors,[])
  await writeFile(out+'/'+tag+'.json',JSON.stringify(trace))
  console.log(tag,'Kourou loss, stored reply hidden, Sriharikota release, both room transitions passed')
  await page.close()
 }
}finally{await browser.close()}
