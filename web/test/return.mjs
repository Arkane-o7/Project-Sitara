// A real worker, including long flight loads and the interface above it.
import {openBrowser} from './browser.mjs'
import {checkContact} from './contact-log.mjs'
import check from 'node:assert/strict'
import {mkdir,readFile,writeFile} from 'node:fs/promises'

const base=process.env.BASE??'http://127.0.0.1:4173'
const out=process.env.ART??'../artifacts/return-ui/web'
const flight=process.env.FLIGHT??'../artifacts/bounded-flight/native'
const ref=JSON.parse(await readFile(flight+'/flight.json','utf8'))
const crossing=process.env.CROSSING==='1'
if(crossing)check.ok(ref.frames.drift,'Generate the native fixture with tests/mission.py --crossing')
const eventTick=kind=>Number(ref.events.find(e=>e.kind===kind).tick)
const recoveryOrders=ref.commands.filter(c=>[41,46,47].includes(c.action))

// Run the same manual crossing as tests/mission.py before opening the
// return console. Use ordinary controls, including the time multiplier.
async function crossCabin({page,key,to,frame,tag}){
  const start=176596
  check.ok(await page.locator('#unbuckle').isVisible())
  check.equal((await key('b')).state.access.restraints,6)
  check.equal((await key('w')).state.mobility.activity,'push')
  check.ok((await to(start+120)).state.mobility.aligned)
  await key('a')
  const mid=await to(start+210)
  check.deepEqual(mid.state,ref.frames.drift)
  check.deepEqual(mid.events,ref.events.slice(0,mid.state.events))
  await page.screenshot({path:out+'/'+tag+'-drift.jpg',quality:90})
  await to(start+211)
  check.equal((await key('f')).state.mobility.activity,'catch')
  check.equal((await to(start+226)).state.mobility.activity,'grip')
  await key('a')
  check.equal((await to(start+420)).state.mobility.hip[0],.62)
  await key('w')
  check.ok((await to(start+700)).state.mobility.aligned)
  await key('s')
  await to(start+820)
  const seated=(await key('b')).state
  check.equal(seated.access.restraints,7)
  check.equal(seated.mobility,undefined)
  await page.selectOption('#rate','1000')
  check.equal((await frame()).state.rate,1000)
  console.log(tag,'manual crossing',mid.state.tick,'fastened',seated.tick)
}

await mkdir(out,{recursive:true})
const browser=await openBrowser()
try{
 for(const [tag,query,width,height,bookmark] of [
   ['gpu','',1280,720,''],['gl','&backend=gl&quality=low',1024,576,'entry'],
   ['touch','&quality=low',393,852,'afloat'],['small','&backend=gl&quality=low',320,568,'orbit'],
   ['tiny','&backend=gl&quality=low',320,568,'recovered'],
   ['short','&backend=gl&quality=low',568,320,'recovered'],
   ['wide','&backend=gl&quality=low',667,375,'recovered'],
   ['final','&backend=gl&quality=low',812,375,'recovered']]){
  if(process.env.ONLY&&!process.env.ONLY.split(',').includes(tag))continue
  if(crossing&&tag!=='gpu'&&tag!=='gl')continue
  const restore=crossing?'':bookmark
  const touch=width<=500||height<400
  const page=await browser.newPage({viewport:{width,height},hasTouch:touch,isMobile:touch})
  const errors=[],data=[]
  page.setDefaultTimeout(90000)
  page.on('pageerror',e=>errors.push(e.message))
  page.on('console',m=>{if(m.type()==='error')errors.push(m.text())})
  const read=()=>page.evaluate(()=>JSON.parse(window.render_game_to_text()))
  const frame=async(ms=0)=>{await page.evaluate(t=>window.advanceTime(t),ms);return read()}
  const to=async tick=>{
    const view=await frame((tick-Number((await read()).state.tick))*50)
    check.equal(view.state.tick,String(tick))
    return view
  }
  const key=async k=>{await page.keyboard.press(k);return frame()}
  const click=async q=>{await page.locator(q)[touch?'tap':'click']({timeout:6000});return frame()}
  const use=(k,q)=>touch?click(q):key(k)
  const option=i=>'#returnChoices button:nth-child('+(i+1)+')'
  const title=()=>page.locator('#returnTitle').innerText()
  const select=async i=>{
    if(!touch){
      const active=()=>page.locator('#returnChoices button').evaluateAll(a=>a.findIndex(b=>b.classList.contains('chosen')))
      for(let n=0;n<8&&(await active())!==i;++n)await key('ArrowDown')
      check.equal(await active(),i)
      return key('Enter')
    }
    return click(option(i))
  }
  const shot=async name=>{
    const view=await frame(),s=view.state
    const bad=await page.evaluate(()=>{
      const d=document.querySelector('#returnPanel'),bad=[]
      if(!d.open||!d.contains(document.activeElement))bad.push('missing focus')
      if(d.scrollWidth>d.clientWidth+1||document.documentElement.scrollWidth>innerWidth+1||scrollX)bad.push('overflow')
      for(const b of d.querySelectorAll('button,select,dd,dt,output,h2')){
        const r=b.getBoundingClientRect()
        if(r.width===0)continue
        if(r.left<0||r.right>innerWidth+.5||b.scrollWidth>b.clientWidth+1)bad.push([b.textContent,'clipping'])
        if(b.matches('button,select')&&(r.height<43.9||r.width<43.9))bad.push([b.id,'size',r.height,r.width])
        if(b.matches('button,select')){
          const lum=color=>{
            const [r,g,b]=color.match(/[0-9.]+/g).slice(0,3).map(x=>Number(x)/255)
              .map(x=>x<=.04045?x/12.92:((x+.055)/1.055)**2.4)
            return .2126*r+.7152*g+.0722*b
          }
          const style=getComputedStyle(b),a=lum(style.color),c=lum(style.backgroundColor)
          const ratio=(Math.max(a,c)+.05)/(Math.min(a,c)+.05)
          if(ratio<4.5)bad.push([b.id||b.textContent,'contrast',ratio])
        }
      }
      return bad
    })
    if(!crossing)await page.screenshot({path:out+'/'+tag+'-'+name+'.png'})
    else if(['burn','water','complete'].includes(name))
      await page.screenshot({path:out+'/'+tag+'-'+name+'.jpg',quality:90})
    check.deepEqual(bad,[],tag+' '+name+JSON.stringify(bad))
    check.equal(await title(),s.returnDesk.title)
    check.deepEqual(await page.locator('#returnMeters dt').allInnerTexts(),s.returnDesk.meters.map(m=>m.label))
    check.equal(await page.locator('#returnChoices button:visible').count(),s.returnDesk.options.length)
    data.push({name,role:s.role,phase:s.phase,tick:s.tick,title:s.returnDesk.title,sequence:s.sequence})
    console.log(tag,name,s.tick,s.phase,s.returnDesk.title)
    check.deepEqual(errors,[])
    return s
  }
  try{
    if(restore){
      const save=await readFile(flight+'/'+restore+'.sitara','utf8')
      await page.addInitScript(save=>localStorage.setItem('sitara.rehearsal.1',save),save)
    }
    await page.goto(base+'/flight.html?manual&probe&mute'+query)
    await page.waitForFunction(()=>window.render_game_to_text&&document.querySelector('#loading').hidden)
    const {backend,driver}=await read()
    console.log(tag,width+'x'+height,backend,driver)
    check.equal(backend,query.includes('backend=gl')?'WebGL 2':'WebGPU')
    if(restore){
      const resumed=await click('#resume')
      check.deepEqual(resumed.state,ref.frames[restore])
      check.deepEqual(resumed.events,ref.events.slice(0,resumed.state.events))
      await use('n','#returnOpen')
      await shot('load')
    }else{
      await click('#begin')
      for(let i=0;i<3;i++)await click('#primary')
      check.equal(await page.locator('#returnOpen').isVisible(),false)
      await page.selectOption('#rate','1000')
      await frame()
      const orbit=await to(176595)
      check.deepEqual(orbit.state,ref.frames.orbit)
      if(crossing){
        await to(176596)
        await crossCabin({page,key,to,frame,tag})
      }
      await use('n','#returnOpen')
    }
    if(!restore||restore==='orbit'){
      if(!crossing)await to(176596)
      await shot('plan')
      await select(0)
      await shot('window')
      check.equal(await title(),'Day three estimate')
      const paused=await use('Space','#returnPause')
      check.equal(paused.state.paused,true)
      if(!touch){
        check.deepEqual((await key('Enter')).state,paused.state)
        check.match(await page.locator('#returnFeedback').innerText(),/Resume/)
      }
      await use('Space','#returnPause')
      const consent=await select(0)
      check.equal(consent.state.home.window.consent,null)
      await shot('confirm')
      const approved=await select(0)
      check.equal(approved.state.recovery.ship.assigned,true)
      check.equal(await title(),'Burn scheduled')
      await use('Escape','#returnBack')
      if(restore==='orbit'){
        await use('n','#returnOpen')
        await select(0)
        check.equal(await title(),'Return to Earth')
        await shot('cancel')
        continue
      }
      await key('t')
      await click('#radioSend')
      await click('#radioRole')
      await click('#radioFlight')
      await key('g')
      await click('#guideOptions button:nth-child(5)')
      await click('#guideScience')
      await click('#guideCamera')
      await key('Escape')
      await to(195527)
      await key('t')
      await click('#radioRole')
      await click('#radioSend')
      await to(195532)
      await click('#radioFlight')
      await to(crossing?eventTick('earth-observed'):234439)
      await key('g')
      await click('#guideScience')
      await click('#guideOptions button:first-child')
      await click('#guideCamera')
      await key('Escape')
      check.ok((await read()).state.steering.fix)
      await key('n')
      await to(5053491)
      await shot('burn')
      await to(5084415)
      await shot('free')
      await to(crossing?eventTick('entry-interface'):5088110)
    }
    if(!restore||restore==='entry'){
      await shot('entry')
      await key('ArrowRight')
      check.equal(await page.locator('#returnAdjust output').innerText(),'5°')
      await key('ArrowLeft')
      check.equal(await page.locator('#returnAdjust output').innerText(),'0°')
      await to(crossing?eventTick('plasma-loss'):5090047)
      await shot('blackout')
      await to(crossing?eventTick('drogue-mortars'):5100336)
      await shot('drogue')
      await to(crossing?eventTick('main-descent'):5101979)
      await shot('mains')
      await to(crossing?eventTick('splashdown'):5106282)
      await shot('water')
    }
    if(restore!=='recovered'){
      await to(crossing?eventTick('splashdown')+1:5106283)
      await select(4)
      check.equal((await read()).state.role,7)
      await to(crossing?eventTick('locator-heard'):5106351)
      const search=await shot('ship')
      await use('Escape','#returnBack')
      await use('F6','#log')
      check.equal(await page.locator('#headline').innerText(),'Flight log')
      const fields=await page.locator('#body .readout dt').allInnerTexts()
      check.deepEqual(fields.map(x=>x.toLowerCase()),search.returnDesk.meters.map(m=>m.label.toLowerCase()))
      check.doesNotMatch(await page.locator('#body').innerText(),/First contact ·|from burn forecast|from zone centre/i)
      await click('#close')
      check.deepEqual((await use('n','#returnOpen')).state,search)
      let index=0
      for(const [tick,i,name] of [[5106762,0,'boat'],[5110348,0,'swimmer'],[5111001,0,'tow'],
        [5136220,0,'winches'],[5136435,0,'haul'],[5139417,2,'fixture'],[5139417,0,'gate'],
        [5139777,0,'drain'],[5144522,0,'pressure'],[5144618,0,'hatch'],
        [5144658,1,'first'],[5145158,0,'second'],[5145658,2,'last']]){
        const order=recoveryOrders[index++]
        const before=(await to(crossing?Number(order.tick):tick)).state
        check.ok(before.returnDesk.options[i].enabled,name)
        const after=(await select(i)).state
        check.equal(after.sequence,before.sequence+1,name)
        await shot(name)
        if(name==='fixture'){
          await use('Escape','#returnBack')
          await use('F6','#log')
          check.match(await page.locator('#body p').first().innerText(),/^Capsule secured\./)
          await click('#close')
          await use('n','#returnOpen')
        }
      }
      check.equal(index,recoveryOrders.length)
      await to(crossing?Number(ref.frames.recovered.tick):5146158)
    }
    const result=await shot('complete')
    await page.locator('#returnPanel').evaluate(panel=>{
      const columns=panel.querySelector('#returnColumns')
      const meters=columns.querySelectorAll('dd')
      const controls=[...panel.querySelectorAll('button')].filter(b=>b.offsetWidth)
      const minY=innerHeight*(innerWidth>innerHeight? .49:.57)
      if (columns.getBoundingClientRect().top<minY) throw Error('Log hides the receiving deck')
      if (meters.length!==6 || [...meters].some(m=>m.getBoundingClientRect().bottom>innerHeight+1))
        throw Error('Some readings require scrolling')
      for(const id of ['returnLog','returnReview','returnBack']){
        const control=controls.find(n=>n.id===id)
        if(!control || control.getBoundingClientRect().bottom>innerHeight+1)
          throw Error('Cannot reach '+id)
      }
    })
    const receipt=ref.frames.recovered.returnDesk.meters.map(({value,unit,decimals})=>{
      if(unit!=='clock')return value.toFixed(decimals)+' '+unit
      return [value/3600,value/60%60,value%60].map(n=>String(Math.floor(n)).padStart(2,'0')).join(':')
    })
    check.deepEqual(await page.locator('#returnMeters dd').allInnerTexts(),receipt)
    check.equal(result.recovery.egress.received,7)
    check.equal(result.habitat.occupants,0)
    check.deepEqual(result.r,ref.frames.recovered.r)
    check.deepEqual(result.v,ref.frames.recovered.v)
    const received=(await read()).events.filter(e=>e.kind==='crew-received')
    check.deepEqual(received.map(e=>e.value),[2,1,3])
    await use('F8','#returnReview')
    await page.locator('#timeline').waitFor({state:'visible',timeout:9000})
    await page.screenshot({path:out+'/'+tag+'-replay.png'})
    await use('F8','#endReview')
    await page.locator('#timeline').waitFor({state:'hidden',timeout:9000})
    check.deepEqual((await read()).state,result)
    await use('n','#returnOpen')
    await use('F6','#returnLog')
    check.equal(await page.locator('#headline').innerText(),'Flight log')
    check.match(await page.locator('#body').innerText(),/Crew recovered/)
    await checkContact(page,ref.frames.recovered)
    await page.screenshot({path:out+'/'+tag+'-report.png'})
    check.deepEqual(errors,[])
  }catch(e){
    await page.screenshot({path:out+'/'+tag+'-failure.png'}).catch(()=>{})
    console.log('Failure',tag,errors,(await read().catch(()=>{}))?.state?.tick)
    throw e
  }finally{
    await writeFile(out+'/'+tag+'.json',JSON.stringify(data,null,2))
    await page.close()
  }
 }
}finally{await browser.close()}
