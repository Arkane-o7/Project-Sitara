// Point the live camera using the pilot. Record one interrupted and one complete observation.
import {tryBlocked} from './blocked.mjs'
import {openBrowser} from './browser.mjs'
import check from 'node:assert/strict'
import {mkdir,writeFile} from 'node:fs/promises'

const base=process.env.BASE??'http://127.0.0.1:4173'
const out=process.env.ART??'../artifacts/attitude/web'
await mkdir(out,{recursive:true})
const browser=await openBrowser()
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
  const field=id=>page.locator('#'+id).innerText()
  const tile=i=>'#guideOptions button:nth-child('+(i+1)+')'
  const shot=async label=>{
    const view=await frame()
    const bad=await page.evaluate(()=>{
      const d=document.querySelector('#guide')
      const r=document.querySelector('#sightMark').getBoundingClientRect()
      const bad=[]
      if(!d.open||!d.contains(document.activeElement))bad.push('missing focus')
      const canvas=document.querySelector('canvas').getBoundingClientRect()
      if(document.documentElement.scrollWidth>visualViewport.width+.5||scrollX||Math.abs(visualViewport.offsetLeft)>.5)bad.push('page shifted')
      for(const node of d.querySelectorAll('section,#guideBody,#guideBar,button,select')){
        const b=node.getBoundingClientRect()
        if(node.scrollWidth>node.clientWidth+1)bad.push([node.id,'overflow',node.scrollWidth,node.clientWidth])
        // The jump bar is a narrow-screen aid only. Assert its actual
        // breakpoint and both buttons, including when it must be hidden.
        if(node.matches('button,select')){
          if(node.closest('#guideJump')&&!matchMedia('(max-width:760px)').matches){
            if(b.width||b.height)bad.push([node.id,'unexpected jump bar'])
          }else if(b.width<44||b.height<44)bad.push([node.id,b.width,b.height])
        }
      }
      if(r.width){
        if(Math.abs(r.x+r.width/2-innerWidth/2)>.5||Math.abs(r.y+r.height/2-innerHeight/2)>.5)bad.push(['off centre',r.x,r.y,innerWidth,innerHeight])
        if(Math.abs(r.x+r.width/2-canvas.x-canvas.width/2)>.5||Math.abs(r.y+r.height/2-canvas.y-canvas.height/2)>.5)bad.push('off optical axis')
        // In the single-column layout the whole scrolling panel is
        // opaque and clips its children. Check the entire obstruction.
        const body=matchMedia('(max-width:760px)').matches?'#guideBody':'section'
        for(const el of d.querySelectorAll(body+',#guideBar,#guideNotice,#guideJump,#guideSound')){
          const b=el.getBoundingClientRect()
          if(b.top<r.bottom&&b.bottom>r.top&&b.right>r.left&&b.left<r.right)bad.push([el.id,'sight overlap'])
        }
      }
      return bad
    })
    await page.screenshot({path:out+'/'+tag+'-'+label+'.png'})
    check.deepEqual(bad,[],label+JSON.stringify(bad))
    data.push({label,state:view.state,events:view.events,mode:view.mode,optics:view.optics})
  }
  const power=()=>use('e','#guideScience')
  await page.goto(base+'/flight.html?manual&probe&mute'+query)
  await page.waitForFunction(()=>window.render_game_to_text&&document.querySelector('#loading').hidden)
  await click('#begin')
  for(let i=0;i<3;i++)await click('#primary')
  check.ok(!await page.locator('#guideOpen').isVisible())
  await page.selectOption('#rate','1000')
  await frame()
  await to(176900)
  const start=await use('g','#guideOpen')
  check.equal(start.state.steering.mode,'drift')
  check.equal(start.mode,'right')
  check.ok(!start.directed)
  await shot('guide')
  if(!touch){await press('ArrowDown');await press('ArrowDown')}
  const turn=await use('Enter',tile(4))
  check.equal(turn.state.steering.mode,'window')
  check.deepEqual(turn.state.q,start.state.q)
  check.equal(turn.state.rate,10)
  const paused=await use('Space','#guidePause')
  check.ok(paused.state.paused)
  await tryBlocked(page,touch,'e','#guideScience')
  check.deepEqual((await frame()).state,paused.state)
  check.match(await field('guideNotice'),/Resume/)
  await use('Space','#guidePause')
  check.ok((await power()).state.habitat.switches&32)
  await to(176960)
  check.equal((await use('z','#guideCamera')).mode,'chase')
  check.ok(await page.locator('#sightMark').isHidden())
  await shot('wings')
  check.ok(!(await to(177894)).state.steering.locked)
  await to(177895)
  const locked=await use('z','#guideCamera')
  check.equal(locked.mode,'right')
  check.ok(locked.state.steering.locked)
  check.equal(locked.state.steering.lockTick,'177895')
  check.equal(await field('sightStep'),'Awaiting daylight')
  if(touch)await click('#goSight')
  await shot('night')
  // Observe the 10° daylight crossing on adjacent ticks, then interrupt at 9.95 s.
  await to(234238)
  check.equal(await field('sightStep'),'Awaiting daylight')
  await to(234239)
  check.equal(await field('sightStep'),'Observing')
  await to(234437)
  check.equal(await field('sightTime'),'9.95 / 10 s')
  await shot('partial')
  check.equal((await power()).state.steering.exposure,0)
  await to(234440)
  await power()
  await to(234639)
  check.equal(await field('sightRecord'),'')
  const observed=await to(234640)
  const fix=observed.state.steering.fix
  check.equal(observed.state.steering.observed,'234640')
  check.match(await field('sightRecord'),/7\.27° N\s+50\.74° E/)
  await shot('fix')
  if(touch)await click('#goTargets')
  else{
    // Window is now followed by Normal and Anti-normal. Moving focus
    // across these targets must not disturb the completed observation.
    await press('ArrowDown')
    check.ok(await page.locator(tile(6)).evaluate(el=>document.activeElement===el))
    check.equal(await page.locator(tile(6)).textContent(),'Normal')
    await press('ArrowRight')
    check.ok(await page.locator(tile(7)).evaluate(el=>document.activeElement===el))
    check.equal(await page.locator(tile(7)).textContent(),'Anti-normal')
    await press('ArrowDown')
    check.ok(await page.locator(tile(1)).evaluate(el=>document.activeElement===el))
    check.equal(await page.locator(tile(4)).getAttribute('aria-pressed'),'true')
  }
  check.equal((await use('Enter',tile(1))).state.steering.mode,'hold')
  await use('r','#guideAxis')
  check.equal(await field('guideAxis'),'Axis Y')
  const trim=await use('w','#guidePlus')
  check.ok(Math.abs(trim.state.steering.errorDeg-5)<1e-7)
  check.deepEqual(trim.state.q,observed.state.q)
  const end=await to(236000)
  check.ok(end.state.steering.locked&&end.state.steering.errorDeg<.5)
  check.deepEqual(end.state.steering.fix,fix)
  check.ok(end.state.steering.spentKg>observed.state.steering.spentKg)
  check.equal(end.events.filter(e=>e.kind==='earth-observed').length,1)
  await shot('hold')
  await page.selectOption('#guideRate','1')
  check.equal((await frame()).state.requested,1)
  if(!touch){
    await press('F4')
    check.ok(await page.locator('#systems').isVisible())
    check.ok(await page.locator('#guide').isHidden())
    await press('F4')
    await press('g')
  }
  await use('g','#guideBack')
  check.ok(await page.locator('#guide').isHidden())
  check.equal((await read()).mode,'right')
  check.deepEqual(errors,[])
  await writeFile(out+'/'+tag+'.json',JSON.stringify(data))
  console.log(tag,end.driver,data.length,'views, sunlight, interrupted acquisition and hold trim passed')
  await page.close()
 }
}finally{await browser.close()}
