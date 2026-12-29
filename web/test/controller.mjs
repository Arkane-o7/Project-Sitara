// Only the Gamepad API is substituted. The extracted game runs its own WASM
// pilot. Never assign to application state, or fabricate telemetry here.
import assert from 'node:assert/strict'
import {openBrowser} from './browser.mjs'
import {mkdir,writeFile} from 'node:fs/promises'
const out=process.env.ART??'../artifacts/verify/controllers'
const base=process.env.BASE??'http://127.0.0.1:4179'
await mkdir(out,{recursive:true})
const browser=await openBrowser()

async function run(tag,width,height,extra){
  const page=await browser.newPage({hasTouch:tag==='touch',viewport:{width,height},reducedMotion:'reduce'})
  const errors=[],observations=[]
  page.on('pageerror',e=>errors.push(e.message))
  page.on('console',e=>{if(e.type()==='error')errors.push(e.text())})
  await page.addInitScript(()=>{
    let port=null
    Object.defineProperty(navigator,'getGamepads',{value:()=>[null,port]})
    window.samplePad=({down=[],axes=[0,0,0,0],connected=true})=>{
      port=connected?{mapping:'standard',index:1,id:'Standard test input',connected,axes,
        buttons:Array.from({length:17},(_,i)=>({pressed:down.includes(i),value:+down.includes(i)}))}:null
    }
  })
  async function open(){
    await page.goto(base+'/flight.html?manual=1&mute&probe=1'+extra)
    await page.waitForFunction(()=>window.render_game_to_text&&document.getElementById('loading').hidden)
    assert.ok(await page.evaluate(()=>document.hasFocus()))
  }
  const get=(ms=0,down=[],axes,connected=true)=>page.evaluate(async p=>{
    window.samplePad(p)
    await window.advanceTime(p.ms)
    const {state,mode,driver,replay,study,backend,workLens,workAim,directed}=JSON.parse(window.render_game_to_text())
    const active=document.activeElement
    return {state,mode,driver,replay,study,backend,workLens,workAim,directed,
      active:active?.id||active?.dataset?.binding||active?.tagName,modal:document.querySelector('dialog[open]')?.id}
  },{ms,down,axes,connected})
  async function press(i){
    await get(0,[i])
    return get()
  }
  async function activate(){
    const initial=await get()
    assert.equal(initial.driver,'WebAssembly')
    await get(0,[0])
    assert.deepEqual((await get(300,[0])).state,initial.state)
    const ready=await get()
    assert.equal(ready.mode,'title')
    assert.equal(ready.active,'begin')
    return ready
  }
  async function snap(name,view){
    observations.push({name,mode:view.mode,backend:view.backend,tick:view.state.tick,
      sequence:view.state.sequence,phase:view.state.phase,role:view.state.role,active:view.active})
    await page.screenshot({path:out+'/'+tag+'-'+name+'.png'})
  }
  const focus=async selector=>{
    let result=await get()
    for(let n=0;n<45;n++){
      const status=await page.evaluate(s=>{
        const a=document.activeElement
        if(!a.matches(s))return null
        const r=a.getBoundingClientRect()
        const hit=document.elementFromPoint(r.left+r.width/2,r.top+r.height/2)
        return {visible:r.top>=-1&&r.bottom<=innerHeight+1&&r.left>=-1&&r.right<=innerWidth+1&&a.contains(hit),
          outline:getComputedStyle(a).outlineStyle!=='none',x:r.left,y:r.top,width:r.width,height:r.height,id:a.id}
      },selector)
      if(status){
        assert.ok(status.visible&&status.outline,tag+' '+selector+' '+JSON.stringify(status))
        return result
      }
      result=await press(13)
    }
    assert.fail('No focus on '+selector+' via directional pad. Stopped at '+result.active)
  }
  const saved=()=>page.evaluate(()=>JSON.parse(localStorage.getItem('sitara.controller.1')))
  try{
    await open()
    const initial=await activate()
    const settings=await press(8)
    assert.equal(settings.modal,'drawer')
    assert.equal(settings.active,'close')
    await snap('settings',settings)
    assert.equal(await page.locator('#controller select').count(),10)
    assert.ok(await page.evaluate(()=>document.querySelector('#drawer').scrollWidth<=document.querySelector('#drawer').clientWidth+1))
    await focus('#controller summary')
    await press(0)
    const hints=page.locator('#controller details div')
    assert.match(await hints.innerText(),/Right walks the pad/)
    await press(0)
    await focus('#controller input[type=range]')
    await press(15)
    assert.equal((await saved()).dead,.19)
    await snap('swap',await focus('select[data-binding=primary]'))
    await press(15)
    const changed=await saved()
    assert.equal(changed.bindings.primary,1)
    assert.equal(changed.bindings.back,0)
    assert.match(await hints.textContent(),/Bottom walks the pad/)
    assert.equal((await press(0)).modal,undefined)
    await open()
    await activate()
    await press(8)
    assert.equal(await page.locator('select[data-binding=primary]').inputValue(),'1')
    await focus('#controller button')
    await press(1)
    assert.equal((await saved()).bindings.primary,0)
    await press(1)
    assert.deepEqual((await get()).state,initial.state)
    const phases=await press(2)
    assert.equal(phases.modal,'phasePicker')
    const next=await press(13)
    assert.equal(await page.locator('#phaseList button').nth(1).getAttribute('aria-pressed'),'true')
    await snap('phase',next)
    assert.equal((await press(1)).mode,'title')
    const onFoot=await press(1)
    assert.equal(onFoot.mode,'walk')
    const exterior=await press(1)
    assert.equal(exterior.mode,'director')
    const hall=await press(2)
    assert.equal(hall.mode,'siteHall')
    assert.equal((await press(0)).mode,'siteCurve')
    assert.equal((await press(2)).mode,'siteApproach')
    assert.equal((await press(0)).mode,'siteTower')
    assert.equal((await press(2)).mode,'siteFrame')
    assert.equal((await press(0)).mode,'siteDuct')
    assert.equal((await press(2)).mode,'sitePark')
    const returned=await press(5)
    assert.equal(returned.mode,exterior.mode)
    assert.equal(returned.state.sequence,exterior.state.sequence)
    assert.equal(returned.state.boarded,false)
    assert.equal((await press(1)).mode,'walk')
    const forward=[0,-1,0,0]
    const moving=await get(250,[],forward)
    assert.equal(moving.state.access.heading,0)
    const lost=await get(0,[],undefined,false)
    assert.equal(lost.state.access.heading,-1)
    assert.deepEqual((await get(750,[],undefined,false)).state.access.feet,lost.state.access.feet)
    await get(0,[0],forward)
    assert.deepEqual((await get(100,[],forward)).state.access.feet,lost.state.access.feet)
    await get()
    await press(8)
    await page.getByRole('button',{name:'Keyboard settings…'}).click()
    await focus('#tapWalk')
    await press(0)
    await press(1)
    await focus('#forward')
    const stepped=await press(0)
    assert.equal(stepped.state.access.heading,0)
    const drop=await get(0,[],undefined,false)
    assert.equal(drop.state.access.heading,-1,'disconnect must also cancel a tapped direction')
    assert.deepEqual(drop.state.access.feet,lost.state.access.feet)
    await get(0,[0])
    await get()
    await get(5850,[],forward)
    assert.equal((await get()).state.access.zone,'lift')
    await press(3)
    const up=await press(0)
    assert.equal(up.state.access.direction,1)
    await get(12000)
    const paused=await press(9)
    assert.ok(paused.state.paused)
    assert.deepEqual((await get(500)).state,paused.state)
    await press(9)
    await get(12000)
    await get(7800,[],forward)
    const end=await get()
    assert.equal(end.state.access.zone,'hatch')
    await snap('hatch',end)
    await press(2)
    assert.equal((await get(4000)).state.access.travel,1)
    const boarded=await get(0,[0])
    assert.equal(boarded.mode,'seat')
    assert.equal(boarded.state.access.restraints,0)
    assert.deepEqual((await get(0,[0])).state,boarded.state,'held button must not fasten restraint')
    await get()
    assert.equal((await press(0)).state.access.restraints,1)
    await press(0)
    const seats=await get(4000)
    assert.equal(seats.state.access.restraints,7)
    assert.equal(seats.state.access.sealed,true)
    await snap('belt',seats)
    await focus('#changeSeat')
    assert.equal((await press(0)).state.crew,2)
    const ready=await press(0)
    assert.ok(ready.state.checked)
    const director=await press(4)
    assert.equal(director.state.role,2)
    assert.equal((await press(5)).state.role,3)
    assert.equal((await press(1)).state.role,1)
    const prev=await get(500)
    const review=await press(10)
    assert.ok(review.replay)
    assert.equal(review.replay.end,Number(prev.state.tick))
    assert.ok(Number((await press(2)).state.tick)<review.replay.end)
    assert.equal((await press(0)).modal,'drawer')
    await press(1)
    const live=await press(10)
    assert.equal(live.replay,null)
    assert.deepEqual(live.state,prev.state)
    if(tag!=='touch'){
      await focus('#inspect')
      const model=await press(0)
      assert.ok(model.study)
      const zoomed=await get(50,[7])
      assert.ok(zoomed.study.distance<model.study.distance)
      await get()
      await page.keyboard.press('-')
      assert.ok((await get()).study.distance>zoomed.study.distance)
      await press(11)
      assert.equal((await press(1)).study,null)
    }
    await open()
    await activate()
    assert.equal((await press(3)).modal,'phasePicker')
    const yard=await press(0)
    assert.ok(yard.state.yard.live)
    assert.equal((await press(5)).workLens,1)
    const look=await get(50,[6],[0,0,1,-.7])
    assert.ok(look.workAim[0]<0&&look.workAim[1]>0&&look.workAim[2]>1)
    await get()
    assert.deepEqual((await press(11)).workAim,[0,0,1])
    const checked=await get(0,[0])
    assert.ok(checked.state.yard.approved)
    assert.deepEqual((await get(0,[0])).state,checked.state)
    await get()
    assert.ok((await press(0)).state.yard.running)
    await get(1000)
    assert.ok((await press(3)).state.yard.stopped)
    await snap('held',await get())
    await open()
    await activate()
    assert.equal((await press(0)).mode,'director')
    const exercise=await press(3)
    assert.equal(exercise.state.prep?.crew[0].step,'change')
    assert.equal((await press(0)).state.prep.crew[0].step,'donning')
    assert.equal((await press(2)).state.crew,2)
    assert.equal((await press(3)).state.prep.delegate,true)
    assert((await get(120000)).state.prep.ready)
    assert.equal((await press(0)).state.prep.trip.stage,'ride')
    await get(7200)
    await press(1)
    const halted=await get(5000)
    assert(halted.state.prep.trip.hold&&halted.state.prep.trip.speed===0)
    await snap('held-van',halted)
    await press(1)
    await get(32000)
    assert.equal((await press(0)).state.prep.trip.stage,'walk')
    await get(68000)
    const intoLift=await press(0)
    assert(intoLift.state.access.suited&&intoLift.mode==='walk')
    assert.deepEqual(errors,[])
    await writeFile(out+'/'+tag+'.json',JSON.stringify(observations,null,2)+'\n')
    console.log(tag,initial.backend,'controller menu, walking, disconnect, crew, replay, equipment, suits and transfer passed')
  }catch(error){
    await page.screenshot({path:out+'/'+tag+'-failure.png'}).catch(()=>{})
    console.error(tag,errors)
    throw error
  }finally{await page.close()}
}
try{
  for(const config of [['high',1280,720,''],['touch',393,852,'&quality=low&backend=gl']]){
    if(!process.env.ONLY||config[0]===process.env.ONLY)await run(...config)
  }
}finally{await browser.close()}
