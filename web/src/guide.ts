import './guide.css'
import {decodeKey,hint} from './keyboard'
import {selector as $} from './platform'
import {modeFor,move,sight,targets} from './sight'
import {time} from './telemetry'
import {warnings} from './circuits'
import type {Pilot,Command} from './pilot'

const write=(el:HTMLElement,text:string)=>{if(el.textContent!==text)el.textContent=text}
const field=(id:string,text:string)=>write($(id),text)
const attribute=(el:HTMLElement,name:string,value:boolean)=>{
  if(el.getAttribute('aria-'+name)!==String(value))el.setAttribute('aria-'+name,String(value))
}

export function orbitalGuide(pilot:Pilot,act:(key:Command,value?:number)=>Promise<void>,
  look:(camera:'right'|'chase')=>void,systems:()=>void,mute:()=>void){
  const panel=$<HTMLDialogElement>('#guide'),open=$('#guideOpen')
  const rate=$<HTMLSelectElement>('#guideRate')
  for(const option of $<HTMLSelectElement>('#rate').options)rate.append(option.cloneNode(true))
  const arm=$('#guideScience'),minus=$('#guideMinus'),plus=$('#guidePlus'),axis=$('#guideAxis')
  const message=$('#guideNotice'),body=$('#guideBody')
  let row=0,selected=1,windowView=true,pending=false,note=''
  const buttons=targets.map(([,name,detail],i)=>{
    const el=document.createElement('button')
    el.textContent=name
    el.title=detail
    el.setAttribute('aria-describedby','guideTip')
    el.onfocus=()=>choose(i)
    el.onclick=()=>{choose(i);point()}
    $('#guideOptions').append(el)
    return el
  })
  function choose(i:number){
    row=i
    for(const [j,b] of buttons.entries())b.tabIndex=j===i?0:-1
    field('#guideTip',targets[i][2])
  }
  function close(){
    panel.close()
    $('canvas').focus({preventScroll:true})
  }
  function refresh(live=true){
    const f=pilot.state
    open.hidden=!live||!f.steering.active||f.role!==1
    if(!panel.open)return
    const v=sight(f)
    if(!live||!v){close();return}
    field('#guideTime',time(f.met))
    field('#guideSpeed',f.paused?'Paused':f.rate+'×')
    field('#guidePause',f.paused?'Resume':'Pause')
    const preferred=String(f.requested).replace(/^0\./,'.')
    if(rate.value!==preferred)rate.value=preferred
    field('#guideCamera',windowView?'Exterior':'Window')
    field('#guideTrack',v.tracking)
    field('#guideError',v.error)
    for(const [i,b] of buttons.entries()){
      attribute(b,'pressed',v.current===i&&v.power)
      attribute(b,'disabled',!v.allowed[i])
    }
    write(axis,'Axis '+'XYZ'[selected-1])
    attribute(minus,'disabled',!v.trim)
    attribute(plus,'disabled',!v.trim)
    $('#guidePower').hidden=!v.power
    field('#guideFuel',v.tank)
    field('#guideJets',v.pulses)
    field('#sightPosition',v.position)
    field('#sightAngle',v.deviation)
    field('#sightSun',v.sun)
    field('#sightStep',v.step)
    field('#sightTime',v.progress)
    $('#sightMark').hidden=!v.power||!windowView
    $('#sightMark').classList.toggle('ready',v.onTarget)
    const progress=$<HTMLProgressElement>('#sightProgress')
    progress.hidden=!v.power
    if(progress.value!==v.fraction)progress.value=v.fraction
    write(arm,v.armed?'Experiment on · Switch off':hint('Power experiment · E'))
    attribute(arm,'pressed',v.armed)
    attribute(arm,'disabled',!v.science)
    field('#sightRecord',v.fix)
    field('#sightNote',v.hint)
    const alert=f.habitat.alarms&~f.habitat.ack
    const caution=alert?warnings(alert)+' · F4 Systems':''
    write(message,note||caution)
    message.hidden=!(note||caution)
  }
  function show(){
    if(panel.open||open.hidden)return
    const v=sight(pilot.state)
    if(!v)return
    note=''
    windowView=true
    choose(v.current)
    look('right')
    panel.showModal()
    refresh()
    buttons[row].focus({preventScroll:true})
    body.scrollTop=0
    $('#targets').scrollTop=$('#observation').scrollTop=0
    buttons[row].scrollIntoView({block:'nearest',inline:'nearest'})
  }
  async function issue(key:Command,value?:number){
    if(pending)return
    pending=true
    note=''
    try{await act(key,value)}finally{pending=false;refresh()}
  }
  function blocked(reason:string){
    note=pilot.state.paused?'Resume before using these controls.':
      !pilot.state.habitat.powered?'Restore main power in F4 Systems.':reason
    refresh()
  }
  function point(){
    const v=sight(pilot.state)
    if(v?.allowed[row])void issue('pointing',modeFor(row))
    else blocked(v?.current===row?'Target already selected.':'Service tank empty.')
  }
  function adjust(sign:number){
    if(sight(pilot.state)?.trim)void issue('trim',selected*sign)
    else blocked('Select Hold with service fuel available before trimming.')
  }
  function toggle(){
    const value=sight(pilot.state)?.science
    if(value)void issue('circuit',value)
    else blocked('Experiment unavailable.')
  }
  function swap(){
    windowView=!windowView
    look(windowView?'right':'chase')
    refresh()
  }
  const nextAxis=()=>{selected=selected%3+1;note='';refresh()}
  const freeze=()=>void issue(pilot.state.paused?'resume':'pause')
  open.onclick=show
  axis.onclick=nextAxis
  minus.onclick=()=>adjust(-1)
  plus.onclick=()=>adjust(1)
  arm.onclick=toggle
  $('#guidePause').onclick=freeze
  $('#guideBack').onclick=close
  $('#guideCamera').onclick=swap
  $('#goTargets').onclick=()=>buttons[row].focus()
  $('#goSight').onclick=()=>arm.focus()
  rate.onchange=()=>void issue('rate',Number(rate.value))
  panel.oncancel=e=>{e.preventDefault();close()}
  panel.onkeydown=e=>{
    e.stopPropagation()
    const k=decodeKey(e)
    if(!k||k==='tab')return
    if(e.repeat&&!k.startsWith('arrow')){e.preventDefault();return}
    if(k==='escape'||k==='g')close()
    else if(k==='m')mute()
    else if(k==='f4'){close();systems()}
    else if(k==='z')swap()
    else if(k==='e')toggle()
    else if(k==='r')nextAxis()
    else if(k==='q'||k==='w')adjust(k==='q'?-1:1)
    else if(k.startsWith('arrow'))buttons[move(row,k)].focus()
    else if(k===' '&&e.target===buttons[row])freeze()
    else if(k==='1'||k==='2'||k==='3')void issue('rate',k==='1'?1:k==='2'?10:1000)
    else return
    e.preventDefault()
  }
  return {open:()=>panel.open,show,refresh}
}
