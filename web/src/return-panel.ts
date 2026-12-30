import './return-panel.css'
import {decodeKey,hint} from './keyboard'
import {selector as $} from './platform'
import {time} from './telemetry'
import {returnPlan} from './return-geometry'
import {dial,dispatchKey,meter,nextRow} from './return-controls'
import type {Pilot,Command,ReturnOption,Snapshot} from './pilot'

type Queue=(task:()=>Promise<unknown>)=>Promise<void>
const write=(el:HTMLElement,value:string)=>{if(el.textContent!==value)el.textContent=value}
const field=(key:string,value:string)=>write($('#return'+key),value)
const same=(a:ReturnOption,b:ReturnOption)=>a.action===b.action&&a.label===b.label&&
  a.min===b.min&&a.max===b.max&&a.step===b.step&&(a.step>0||a.value===b.value)

// Mark only actions the current crew can actually carry out. Never change
// the selected button, confirm an order, or choose which person comes out first.
function recoveryStep(f:Snapshot,o:ReturnOption){
  if(!o.enabled||o.confirm||o.step||f.paused||!['afloat','secured','deck'].includes(f.phase))return false
  switch(dispatchKey(o.action)){
    case 'role':return o.value===7
    case 'recover':return [1,5,6].includes(o.value)
    case 'well':return [1,2,4,5,6].includes(o.value)
    case 'exit':return true
    default:return false
  }
}

export function returnConsole(pilot:Pilot,queue:Queue,log:()=>void,review:()=>void,mute:()=>void,toRoom:()=>Promise<void>,showMap:()=>void,coaching:()=>boolean=()=>false){
  const panel=$<HTMLDialogElement>('#returnPanel'),open=$('#returnOpen')
  const room=$('#returnRoom'),map=$<HTMLButtonElement>('#returnMap')
  const choices=$('#returnChoices'),adjust=$('#returnAdjust'),message=$('#returnFeedback')
  const speed=$<HTMLSelectElement>('#returnSpeed'),pause=$('#returnPause'),report=$('#returnLog')
  const minus=$('button:first-child',adjust),plus=$('button:last-child',adjust)
  for(const o of $<HTMLSelectElement>('#rate').options)speed.append(o.cloneNode(true))
  const readings=Array.from({length:6},()=>{
    const dt=document.createElement('dt'),dd=document.createElement('dd')
    $('#returnMeters').append(dt,dd)
    return {dt,dd}
  })
  const readingsButton=$('#returnReadings')
  readingsButton.onclick=()=>{
    const expanded=readingsButton.getAttribute('aria-expanded')!=='true'
    readingsButton.setAttribute('aria-expanded',String(expanded))
    if(!expanded)panel.scrollTop=0
  }
  let row=0,group='',note='',pending=false
  let confirmation:ReturnOption|undefined,setting:number|undefined
  const buttons:HTMLButtonElement[]=[]
  const current=()=>pilot.state.returnDesk?.options[row]
  function select(i:number){
    if(row!==i){
      row=i
      setting=confirmation=undefined
      note=''
      refresh()
    }
  }
  function button(i:number){
    const el=document.createElement('button')
    el.setAttribute('aria-describedby','returnHint')
    el.onfocus=()=>select(i)
    el.onclick=()=>{select(i);apply()}
    choices.append(el)
    buttons.push(el)
    return el
  }
  function close(){
    panel.close()
    $('canvas').focus({preventScroll:true})
  }
  function show(){
    if(panel.open||!pilot.state.returnDesk)return
    group=note=''
    row=0
    panel.showModal()
    refresh()
    panel.scrollTop=0
    ;(current()?buttons[row]:report).focus({preventScroll:true})
  }
  function refresh(live=true){
    const f=pilot.state,d=f.returnDesk
    open.hidden=!live||!d
    if(d)write(open,hint(f.phase==='recovered'?'Recovery log · N':f.role===7?'Recovery team · N':
      f.phase==='countdown'?'Pad escape · N':
      f.phase==='escape'||f.phase==='reorient'?'Escape instruments · N':
      f.phase==='orbit'?'Return to Earth · N':f.phase==='afloat'?'Recovery · N':'Return and recovery · N'))
    if(!panel.open)return
    if(!d||!live){close();return}
    const final=d.options.length===0
    const compact=coaching()&&!final&&['afloat','secured','deck'].includes(f.phase)
    if(panel.classList.contains('recoveryLesson')!==compact){
      panel.classList.toggle('recoveryLesson',compact)
      readingsButton.setAttribute('aria-expanded','false')
      panel.scrollTop=0
    }
    map.hidden=!returnPlan(f)
    map.disabled=pending
    room.hidden=f.role!==7||final
    write(room,hint('Control room · B'))
    const key=[f.role,...d.options.map(o=>o.action+' '+o.label)].join('|')
    const refocus=key!==group&&(choices.contains(document.activeElement)||adjust.contains(document.activeElement))
    if(key!==group){
      group=key
      row=0
      setting=confirmation=undefined
      note=''
    }
    if(confirmation&&(!current()?.enabled||!same(current()!,confirmation)))confirmation=undefined
    field('Role',final?'Recovery log':f.role===7?'Recovery team':f.role===2?'Flight director':'Flight crew')
    field('Time',time(f.met))
    field('Rate',final?'Complete':f.paused?'Paused':f.rate+'×')
    field('Title',d.title)
    field('Hint',d.note)
    $('#returnHint').classList.toggle('caution',d.caution)
    pause.hidden=speed.hidden=final
    report.hidden=$('#returnReview').hidden=!final
    panel.classList.toggle('complete',final)
    $('#returnKeys').hidden=final
    write(pause,f.paused?'Resume':'Pause')
    const requested=String(f.requested).replace(/^0\./,'.')
    if(speed.value!==requested)speed.value=requested
    for(const [i,m] of d.meters.entries()){
      write(readings[i].dt,m.label)
      write(readings[i].dd,meter(m))
    }
    const steps=coaching()&&!pending&&!confirmation?d.options.filter(o=>recoveryStep(f,o)):[]
    for(const [i,o] of d.options.entries()){
      const b=buttons[i]??button(i)
      b.hidden=false
      if(steps.includes(o)){
        if(!b.dataset.next)b.dataset.next='true'
      }else if(b.dataset.next)delete b.dataset.next
      b.tabIndex=i===row?0:-1
      const confirm=!!confirmation&&i===row
      b.classList.toggle('chosen',i===row)
      b.classList.toggle('confirm',confirm)
      if(b.getAttribute('aria-disabled')!==String(!o.enabled))b.setAttribute('aria-disabled',String(!o.enabled))
      write(b,(confirm?'Confirm · ':'')+o.label)
    }
    for(let i=d.options.length;i<buttons.length;i++){
      buttons[i].hidden=true
      if(buttons[i].dataset.next)delete buttons[i].dataset.next
    }
    const option=current()
    adjust.hidden=!option?.step
    if(option?.step){
      const value=setting??option.value
      const degrees=option.action!==44
      write($('output',adjust),value.toFixed(degrees?0:1)+(degrees?'°':' m/s'))
      minus.setAttribute('aria-label','Decrease · '+option.label)
      plus.setAttribute('aria-label','Increase · '+option.label)
    }
    const suggestion=steps.length===1?'Next · '+steps[0].label:
      steps.length>1&&f.phase==='deck'?'Choose an occupied seat.':''
    write(message,confirmation?'Select again to confirm.':note||suggestion)
    if(refocus)(final?report:buttons[row]).focus({preventScroll:true})
  }
  function issue(key:Command,value=0,option?:ReturnOption){
    if(pending)return
    const owner=pilot.state.role
    const allowed=(s:Snapshot)=>!option||(owner===s.role&&!!s.returnDesk?.options.some(o=>same(option,o)&&o.enabled))
    pending=true
    setting=confirmation=undefined
    note=''
    refresh()
    void queue(async()=>{
      try{await pilot.act(key,value,allowed)}
      catch(error){note=error instanceof Error?error.message:'Command unavailable.'}
      finally{pending=false;refresh()}
    })
  }
  function adjustBy(delta:number){
    const o=current()
    if(!o?.step||pending)return
    setting=dial(o,setting??o.value,delta)
    note='Select '+o.label.toLowerCase()+' to apply.'
    refresh()
  }
  function apply(){
    const o=current()
    if(!o||pending)return
    const key=dispatchKey(o.action)
    if(!o.enabled||!key){
      note=pilot.state.paused?'Resume to use the controls.':'Waiting for conditions. Check the guidance.'
    }else if(o.confirm&&!confirmation)confirmation=o
    else if(o.step&&setting===undefined&&o.action===31)note='Use − or + to change the bank angle first.'
    else {issue(key,setting??o.value,o);return}
    refresh()
  }
  const freeze=()=>issue(pilot.state.paused?'resume':'pause')
  const sit=()=>{if(!room.hidden&&!pending)void toRoom()}
  const preview=()=>{if(!map.hidden&&!pending){close();showMap()}}
  map.onclick=preview
  room.onclick=sit
  open.onclick=show
  $('#returnBack').onclick=close
  report.onclick=()=>{close();log()}
  $('#returnReview').onclick=()=>{close();review()}
  minus.onclick=()=>adjustBy(-1)
  plus.onclick=()=>adjustBy(1)
  pause.onclick=freeze
  speed.onchange=()=>issue('rate',Number(speed.value))
  panel.oncancel=e=>{e.preventDefault();close()}
  panel.onkeydown=e=>{
    const k=decodeKey(e)
    if(!k||k==='tab')return
    const count=pilot.state.returnDesk?.options.length??0
    if(e.repeat&&!k.startsWith('arrow')){e.preventDefault();return}
    if(k==='escape'||k==='n')close()
    else if(k==='4'&&!map.hidden)preview()
    else if(k==='b'&&!room.hidden)sit()
    else if(k==='m')mute()
    else if(k==='f6'){close();log()}
    else if(k==='f8'){close();review()}
    else if(!count)return
    else if(k==='arrowup'||k==='arrowdown'){
      select(nextRow(row,count,k==='arrowup'?-1:1))
      buttons[row].focus()
    }else if(k==='arrowleft'||k==='arrowright')adjustBy(k==='arrowleft'?-1:1)
    else if(k==='enter'&&choices.contains(document.activeElement))apply()
    else if(k===' '&&choices.contains(document.activeElement))freeze()
    else if(['1','2','3'].includes(k))issue('rate',k==='1'?1:k==='2'?10:1000)
    else return
    e.preventDefault()
    e.stopPropagation()
  }
  return {refresh,show,close,open:()=>panel.open,issueOrder:(order:ReturnOption)=>{
    const key=dispatchKey(order.action)
    if(key&&order.enabled&&!order.confirm&&!order.step)issue(key,order.value,order)
  }}
}
export type ReturnConsole=ReturnType<typeof returnConsole>
