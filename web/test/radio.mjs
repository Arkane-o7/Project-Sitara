// Exercise the actual controls and pilot at both ends of a broken transmission.
import {chromium} from 'playwright'
import check from 'node:assert/strict'
import {mkdir,writeFile} from 'node:fs/promises'

const base=process.env.BASE??'http://127.0.0.1:4173'
const out=process.env.ART??'../artifacts/radio/web'
await mkdir(out,{recursive:true})
const browser=await chromium.launch({channel:'chrome',headless:true,args:['--mute-audio']})
try{
 for(const [tag,query,width,height] of [['gpu','',1280,720],['gl','&backend=gl&quality=low',1024,576],
      ['touch','&quality=low',393,852],['small','&backend=gl&quality=low',320,568]]){
  if(process.env.ONLY&&!process.env.ONLY.split(',').includes(tag))continue
  const touch=width<500
  const page=await browser.newPage({viewport:{width,height},hasTouch:touch,isMobile:touch})
  const errors=[],data=[]
  page.on('pageerror',e=>errors.push(e.message))
  page.on('console',m=>{if(m.type()==='error')errors.push(m.text())})
  const read=()=>page.evaluate(()=>JSON.parse(window.render_game_to_text()))
  const frame=async(ms=0)=>{await page.evaluate(t=>window.advanceTime(t),ms);return read()}
  const to=async tick=>frame((tick-Number((await read()).state.tick))*50)
  const press=async k=>{await page.keyboard.press(k);return frame()}
  const click=async q=>{await page.locator(q)[touch?'tap':'click']({timeout:5000});return frame()}
  const use=(k,q)=>touch?click(q):press(k)
  const primary=()=>use('Enter','#radioSend')
  const seat=()=>use('k','#radioRole')
  const pause=()=>use('Space','#radioPause')
  const blocked=async(k,q)=>{
    const b=page.locator(q)
    check.equal(await b.getAttribute('aria-disabled'),'true')
    if(!touch)return press(k)
    await b.scrollIntoViewIfNeeded()
    const {x,y,width,height}=await b.boundingBox()
    const px=x+width/2,py=y+height/2
    check.ok(await b.evaluate((el,p)=>el.contains(document.elementFromPoint(...p)),[px,py]),q)
    await page.touchscreen.tap(px,py)
    return frame()
  }
  const shot=async(label,section)=>{
    if(section)await page.locator(section).evaluate(el=>el.scrollIntoView({block:'center'}))
    const s=await frame()
    const bad=await page.evaluate(()=>{
      const d=document.querySelector('#radio'),bad=[]
      const qs=d.open?['#radioName','#radioJob','#radioFlight','#radioClock','#radioSpeed']:
        ['#menu','#showSystems','#showRadio','#hud .clock','#hud .controls']
      const rect=q=>document.querySelector(q).getBoundingClientRect()
      if(document.documentElement.scrollWidth>document.documentElement.clientWidth+1||scrollX||
        Math.abs(visualViewport.offsetLeft)>.5)bad.push('page shifted')
      if(d.open&&d.scrollWidth>d.clientWidth+1)bad.push(['overflow',d.scrollWidth,d.clientWidth])
      for(const [i,q] of qs.entries()){
        const r=rect(q)
        if(!r.width||r.x<-.5||r.right>innerWidth+.5)bad.push([q,r.x,r.right])
        for(const other of qs.slice(i+1)){
          const t=rect(other)
          if(Math.min(r.right,t.right)-Math.max(r.x,t.x)>.5&&
             Math.min(r.bottom,t.bottom)-Math.max(r.y,t.y)>.5)bad.push([q,other])
        }
      }
      for(const b of document.querySelectorAll(d.open?'#radio button,#radio select':'#showRadio')){
        const r=b.getBoundingClientRect()
        if(r.width<44||r.height<44)bad.push([b.id,r.width,r.height])
      }
      if(d.open&&!d.contains(document.activeElement))bad.push('missing focus')
      return bad
    })
    await page.screenshot({path:out+'/'+tag+'-'+label+'.png'})
    check.deepEqual(bad,[],label+JSON.stringify(bad))
    data.push({label,state:s.state,events:s.events})
    return s.state
  }
  const source=()=>page.locator('#radioSource').innerText()
  const reply=()=>page.locator('#radioReply').innerText()
  const ready=()=>page.waitForFunction(()=>window.render_game_to_text&&document.querySelector('#loading').hidden)
  await page.goto(base+'/flight.html?manual&probe&mute'+query)
  await ready()
  await click('#begin')
  for(let i=0;i<3;i++)await click('#primary')
  check.ok(!await page.locator('#showRadio').isVisible())
  await page.selectOption('#rate','1000')
  await frame()
  await to(178000)
  await shot('orbital')
  await use('k','#missionControl')
  check.equal((await read()).state.role,2)
  await use('t','#deskRadio')
  const links=await shot('links')
  check.equal(links.role,6)
  check.ok((await read()).audio.pose.every(v=>v===0))
  check.match(await source(),/held/i)
  check.equal(links.network.stations[1].edge,'195528')
  await use('ArrowLeft','#radioRoute button:last-child')
  check.equal((await primary()).state.network.route,2)
  check.equal((await primary()).state.network.stage,'idle')
  const booked=(await primary()).state
  check.equal(booked.network.stage,'queued')
  const paused=(await pause()).state
  check.ok(paused.paused)
  for(const [key,id] of [['k','Role'],['Escape','Flight'],['Enter','Send']])
    check.deepEqual((await blocked(key,'#radio'+id)).state,paused)
  await pause()
  const queued=(await use('F5','#radioSave')).state
  await page.waitForFunction(()=>document.querySelector('#radioConfirm').textContent.includes('saved'))
  await page.reload()
  await ready()
  await click('#resume')
  check.deepEqual(await shot('restored'),queued)
  const review=await use('F8','#radioReview')
  check.ok(review.replay)
  check.ok(!await page.locator('#radio').isVisible())
  await use('F8','#endReview')
  check.deepEqual((await frame()).state,queued)
  await to(195528)
  const carrier=await shot('carrier')
  check.equal(carrier.network.station,2)
  check.equal(carrier.rate,1)
  check.match(await source(),/held/i)
  const asked=(await to(195533)).state
  check.equal(asked.network.stage,'readback')
  check.deepEqual((await blocked('Enter','#radioSend')).state,asked)
  await to(195535)
  const connected=await shot('linked','#linkSites')
  check.equal(connected.network.fresh,true)
  check.equal(connected.range.contact,false)
  check.match(await source(),/Kourou/)
  await seat()
  check.equal((await read()).audio.pose[4],2)
  await to(205883)
  const sent=(await primary()).state
  check.equal(sent.network.stage,'downlink')
  await to(205885)
  check.equal((await shot('stored','#radioReply')).network.stage,'stored')
  check.match(await reply(),/stored on board/i)
  await seat()
  check.ok((await read()).audio.pose.every(v=>v===0))
  check.doesNotMatch(await reply(),/Pa|on board/i)
  check.match(await source(),/held/i)
  await to(239625)
  check.equal((await shot('retry','#exchange')).network.stage,'downlink')
  await to(239629)
  check.equal((await read()).state.network.report,null)
  await to(239630)
  const received=await shot('received','#radioReply')
  const packet=received.network.report
  check.equal(packet.tick,'205883')
  check.equal(packet.station,1)
  check.equal(packet.charge,sent.habitat.charge)
  check.match(await reply(),/Sriharikota/)
  check.match(await reply(),/00:28:07.35/)
  await to(239635)
  check.match(await source(),/Sriharikota/)
  await use('Escape','#radioFlight')
  check.equal((await read()).state.role,1)
  check.ok(await page.locator('#drawer').isHidden())
  await use('t','#showRadio')
  await seat()
  await use('t','#radioFlight')
  check.ok(await page.locator('#radio').isHidden())
  check.deepEqual(errors,[])
  await writeFile(out+'/'+tag+'.json',JSON.stringify(data))
  console.log(tag,received.driver??(await read()).driver,data.length,'radio views, saved call and interrupted delivery passed')
  await page.close()
 }
}finally{await browser.close()}
