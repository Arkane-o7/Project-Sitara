import './rewind.css'
import {action,button,clock,contents,distance,panel,tag} from './elements'
import type {Scene} from './scene'
import type {Simulator,State,Replay} from './vehicle'
import type {cameraFiles} from './capture'
import type {sound} from '../sound'

type Hooks={
  show:(state?:State,rate?:number)=>void
  resume:(s:State,log:string[])=>void
  exit:()=>void
}
const time=(tick:number)=>'T+'+clock(tick/20)+'.'+String(tick%20*5).padStart(2,'0')
const label={launch:'Liftoff',ignition:'Core fired',boosters:'Boosters off',stage:'Next stage'}
const makeSelect=(id:string,title:string)=>{
  const s=tag('select')
  s.id=id
  s.setAttribute('aria-label',title)
  return s
}
function makeButton(id:string,text:string,act:()=>void){
  const b=action(text,act)
  b.id=id
  return b
}

export function rewind(sim:Simulator,view:Scene,files:ReturnType<typeof cameraFiles>,audio:ReturnType<typeof sound>,hooks:Hooks){
  const restore=view.saveCamera()
  const close=button('closePanel')
  const onclick=close.onclick
  const title=tag('output')
  title.id='pastTime'
  title.setAttribute('aria-live','off')
  const hud=tag('div','','pastHUD')
  const info=tag('div','','pastInfo')
  const data=tag('div','','pastData')
  const hint=tag('span','Reading your flight…','pastHint')
  hint.id='replayStatus'
  hint.setAttribute('role','status')
  const viewport=tag('div')
  viewport.id='pastViewport'
  viewport.tabIndex=0
  viewport.setAttribute('role','group')
  viewport.setAttribute('aria-label','Recorded flight. Drag or press arrow keys to look around. Use plus or minus to zoom.')
  const controls=tag('div','','pastControls')
  const tools=tag('div','','pastTools')
  const rail=tag('div','','pastRail')
  let revision=0,wanted=0,pending=false,disposed=false,forking=false
  let showing:State|undefined,last:Replay|undefined,playing=false
  let elapsed=0,stamp=0,raf=0
  const camera=makeSelect('pastCamera','Replay camera')
  camera.add(new Option('Follow','chase'))
  camera.add(new Option('Ground','track'))
  camera.add(new Option('Onboard','mounted'))
  const events=makeSelect('pastEvents','Jump to an event')
  const cues=new Map<number,string>()
  const rate=makeSelect('pastRate','Playback rate')
  for(const r of [.25,1,5,20])rate.add(new Option(r+'×',String(r),false,r===1))
  const cursor=tag('input')
  cursor.id='pastTick'
  cursor.type='range'
  cursor.min='0';cursor.max='0';cursor.step='1';cursor.value='0'
  cursor.setAttribute('aria-label','Rewind ascent in steps of 0.05 seconds')
  const before=tag('input')
  before.type='checkbox'
  before.id='pastBefore'
  const timing=tag('label')
  timing.append(before,'Before inputs')
  timing.title='Inspect this tick before the pilot acted. Automatic separation still follows the physics.'
  const play=makeButton('pastPlay','Play',playPause)
  play.setAttribute('aria-keyshortcuts','Space')
  const photo=makeButton('pastPhoto','Photo',still)
  photo.setAttribute('aria-keyshortcuts','F2')
  const film=makeButton('pastRecord','Record',record)
  film.setAttribute('aria-keyshortcuts','F3')
  const take=makeButton('pastFly','Fly from here',()=>void fly())
  take.className='bright'
  take.title='Create a new flight at this moment and keep the original'
  const previous=makeButton('pastBack','−',()=>adjacent(-1))
  const next=makeButton('pastNext','+',()=>adjacent(1))
  previous.setAttribute('aria-label','Back one tick')
  next.setAttribute('aria-label','Forward one tick')
  close.textContent='Flight log'
  close.setAttribute('aria-label','Back to Flight log')
  close.hidden=false
  close.onclick=()=>{if(!forking)hooks.exit()}
  panel.classList.add('rewinding')
  panel.scrollTop=0
  info.append(title,data)
  hud.append(info,hint)
  tools.append(events,timing,camera,photo,film,take)
  rail.append(play,rate,previous,cursor,next)
  controls.append(rail,tools)
  contents.append(hud,viewport,controls)

  function feedback(){
    const ready=!!showing&&!forking&&!pending
    take.disabled=!ready||playing||showing?.phase!=='flying'
    photo.disabled=(!ready&&!playing)||files.active()
    film.disabled=forking||!showing||pending&&!playing&&!files.active()||button('record').disabled
    film.textContent=files.active()?'Stop':'Record'
    film.classList.toggle('active',files.active())
    play.disabled=!showing||forking
    play.textContent=playing?'Pause':'Play'
    close.disabled=forking
    previous.disabled=!wanted||forking
    next.disabled=!last||wanted>=last.end||forking
    cursor.disabled=events.disabled=before.disabled=rate.disabled=camera.disabled=forking||!last
  }
  function draw(){
    if(!showing||disposed)return
    hooks.show(showing,playing?Number(rate.value):0)
  }
  function failure(e:unknown){
    stop()
    hint.textContent=String(e)
    if(showing){
      wanted=showing.tick
      cursor.value=String(wanted)
      before.checked=last?.before??false
    }
    feedback()
  }
  function render(s:State,r:Replay){
    if(!last){
      cursor.max=String(r.end)
      events.add(new Option('Jump to…',''))
      const prompt=s.ignition?.prompt
      if(prompt!==undefined&&prompt<=r.end&&!r.events.some(([t,k])=>k==='ignition'&&t<prompt))
        cues.set(prompt,'Pilot cue')
      for(const [t,kind] of r.events)cues.set(t,label[kind])
      if(!cues.has(r.end))cues.set(r.end,'End')
      for(const [t,name] of [...cues].sort((a,b)=>a[0]-b[0]))
        events.add(new Option(name+' · '+time(t),String(t)))
    }
    showing=s
    last=r
    title.textContent=time(s.tick)
    const core=s.ignition
    const stage='Stage '+(s.active+1)
    const engine=core&&core.first===-1&&s.active===0?
      (core.trigger>=0&&core.trigger<=s.tick?'Core armed':'Core off'):
      s.thrust?'Liquid firing':s.boosterThrust?'Solids':'Coasting'
    const status=s.phase==='breakup'?'Breakup':s.phase==='impact'?'Impact':s.tick===0?'Liftoff':engine
    data.textContent=distance(s.height)+' · '+Math.round(s.speed)+' m/s · '+stage+' · '+status
    cursor.setAttribute('aria-valuetext',time(s.tick)+' · '+data.textContent)
    events.value=cues.has(s.tick)?String(s.tick):''
    const message=s.phase!=='flying'?'Move back before the loss to fly again.':
      files.active()?(audio.quiet()?'Recording · Muted':'Recording'):
      playing?(rate.value==='1'?'Replay':'Replay · Sound off'):
      cues.get(s.tick)==='Pilot cue'?'Fly from here, then press I to ignite.':
      before.checked?'Showing the moment before your input.':'Fly from here keeps both attempts.'
    if(hint.textContent!==message)hint.textContent=message
    draw()
  }
  // Only one operation in flight. Intermediate pointer events can be discarded,
  // but the final chosen tick and input side must agree before allowing a fork.
  async function seek(){
    if(disposed||pending||forking)return
    const key=revision
    pending=true
    feedback()
    try{
      const r=await sim.request('review '+wanted+(before.checked?' before':''))
      if(disposed||revision!==key)return
      if(r.result||!r.replay||!r.preview||r.preview.tick!==wanted)
        throw Error(r.message||'Replay data unavailable.')
      render(r.preview,r.replay)
    }catch(e){if(!disposed&&revision===key)failure(e)}
    finally{
      pending=false
      if(!disposed){
        if(revision!==key)void seek()
        else feedback()
      }
    }
  }
  function set(t:number){
    if(forking||disposed)return
    wanted=Math.max(0,Math.min(last?.end??0,t))
    cursor.value=String(wanted)
    revision++
    void seek()
  }
  function stop(){
    playing=false
    cancelAnimationFrame(raf)
    audio.send()
    feedback()
  }
  function go(t:number){
    stop()
    set(t)
  }
  function adjacent(n:number){go(wanted+n)}
  function animate(now:number){
    if(!playing||disposed||!last)return
    elapsed+=Math.max(0,Math.min(.18,(now-stamp)*.001))*20*Number(rate.value)
    stamp=now
    if(!pending){
      if(wanted>=last.end){
        stop()
        if(files.active())files.stop()
        if(showing)render(showing,last)
        feedback()
        return
      }
      const ticks=Math.floor(elapsed)
      if(ticks>0){
        elapsed-=ticks
        set(wanted+ticks)
      }
    }
    raf=requestAnimationFrame(animate)
  }
  function playPause(){
    if(disposed||forking||!last)return
    if(playing){stop();if(showing)render(showing,last);return}
    audio.reset()
    playing=true
    stamp=performance.now()
    elapsed=0
    if(before.checked||wanted===last.end){
      before.checked=false
      set(wanted===last.end?0:wanted)
    }
    feedback()
    raf=requestAnimationFrame(animate)
  }
  function still(){
    if(!showing||pending&&!playing||files.active()||forking)return
    stop()
    if(pending)set(showing.tick)
    files.photo()
    hint.textContent='Saving a clean frame…'
    feedback()
  }
  function record(){
    if(!showing||forking||pending&&!playing&&!files.active()||button('record').disabled)return
    const start=!files.active()
    files.toggle()
    if(start&&files.active()&&!playing)playPause()
    feedback()
  }
  async function fly(){
    if(!showing||!last||take.disabled||forking||pending)return
    const frame=showing
    forking=true
    stop()
    files.stop()
    try{
      const result=await sim.request('branch '+frame.tick+(last.before?' before':''))
      if(result.result||!result.replay?.log)throw Error(result.message||'Cannot start here.')
      hooks.resume(result.state,result.replay.log)
    }catch(e){forking=false;failure(e)}
  }

  rate.onchange=()=>{audio.reset();draw()}
  before.onchange=()=>go(wanted)
  cursor.oninput=()=>go(cursor.valueAsNumber)
  events.onchange=()=>{if(events.value!=='')go(Number(events.value))}
  camera.onchange=()=>{
    view.switchTo(camera.value as 'mounted'|'chase'|'track')
    audio.reset()
    draw()
  }
  let drag:{id:number,x:number,y:number}|undefined
  viewport.onpointerdown=e=>{
    drag={id:e.pointerId,x:e.clientX,y:e.clientY}
    viewport.setPointerCapture(e.pointerId)
  }
  viewport.onpointermove=e=>{
    if(drag?.id===e.pointerId){
      view.turn(e.clientX-drag.x,e.clientY-drag.y)
      drag.x=e.clientX;drag.y=e.clientY
      draw()
    }
  }
  viewport.onlostpointercapture=()=>{drag=undefined}
  viewport.onwheel=e=>{
    e.preventDefault()
    view.dolly(Math.max(-.25,Math.min(.25,e.deltaY*.0012)))
    draw()
  }
  const keyboard=(e:KeyboardEvent)=>{
    const k=e.key.toLowerCase()
    if(e.metaKey||e.ctrlKey||e.altKey)return
    if(k==='escape'){if(!forking)hooks.exit()}
    else if(k==='f2'){if(!e.repeat)still()}
    else if(k==='f3'){if(!e.repeat)record()}
    else if(k===' '&&(e.target===viewport||e.target===cursor)){if(!e.repeat)playPause()}
    else if(e.target===viewport&&['arrowleft','arrowright','arrowup','arrowdown'].includes(k)){
      view.turn(k==='arrowleft'?12:k==='arrowright'?-12:0,k==='arrowup'?12:k==='arrowdown'?-12:0)
      draw()
    }else if(e.target===viewport&&['+','=','-'].includes(k)){view.dolly(k==='-'?.14:-.14);draw()}
    else return
    e.preventDefault()
    e.stopPropagation()
  }
  panel.addEventListener('keydown',keyboard)
  const suspended=()=>{if(document.hidden){stop();files.stop()}}
  document.addEventListener('visibilitychange',suspended)
  const recorder=new MutationObserver(()=>{if(!disposed)feedback()})
  recorder.observe(button('record'),{attributes:true,attributeFilter:['disabled','class']})
  const resize=new ResizeObserver(()=>{if(!disposed){view.replayArea(viewport);draw()}})
  resize.observe(viewport)
  view.switchTo('chase')
  view.replayArea(viewport)
  void seek()
  viewport.focus({preventScroll:true})
  return ()=>{
    disposed=true
    stop()
    files.stop()
    document.removeEventListener('visibilitychange',suspended)
    panel.removeEventListener('keydown',keyboard)
    recorder.disconnect()
    resize.disconnect()
    panel.classList.remove('rewinding')
    close.disabled=false
    close.textContent='×'
    close.setAttribute('aria-label','Close')
    close.onclick=onclick
    view.replayArea(undefined)
    restore()
    hooks.show()
  }
}
