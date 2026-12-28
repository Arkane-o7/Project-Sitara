import {selector as $} from './platform'
import type {SearchFix,Snapshot,ReturnOption} from './pilot'

const source={prediction:'Predicted',flash:'Flash fix',radio:'Radio fix',direct:'In sight'}
export const positionSource=(fix?:SearchFix|null,held=false)=>held?'Held fix':fix?source[fix.source]:'No fix'
export const aboard=(s:Snapshot)=>{
  const mask=s.recovery?.egress?.received??0
  return (mask&1)+((mask>>1)&1)+((mask>>2)&1)
}
export function recoveryWatch(send:(order:ReturnOption)=>void,focus:()=>void){
  const list=$<HTMLSelectElement>('#watchOrder'),apply=$<HTMLButtonElement>('#watchApply')
  const note=$('#roomNote'),initial=note.textContent
  let orders:ReturnOption[]=[],signature=''
  const chosen=()=>orders[list.selectedIndex]
  const update=()=>{apply.disabled=!chosen()?.enabled}
  function issue(){
    const o=chosen()
    if(o?.enabled){focus();send(o)}
  }
  list.onchange=()=>{update();focus()}
  apply.onclick=issue
  function sync(s:Snapshot){
    const visible=s.role===7,d=s.returnDesk
    apply.hidden=list.hidden=!visible||s.phase==='recovered'
    if(!visible||!d){
      if(signature){note.textContent=initial;signature='';orders=[]}
      return null
    }
    // Use only the actual ship command rows. Manual helm and speed dials
    // stay accessible in the full recovery panel.
    orders=d.options.filter(o=>!o.confirm&&!o.step&&[41,46,47].includes(o.action))
    const next='station/'+orders.map(o=>o.action+' '+o.value+' '+o.label).join('/')
    if(next!==signature){
      signature=next
      list.replaceChildren(...orders.map((o,i)=>new Option(o.label,String(i))))
      if(!orders.length)list.add(new Option('Stand by',''))
    }
    list.disabled=s.paused||!orders.length
    update()
    const r=s.recovery,fix=r?.best,crew=aboard(s)
    const station=s.phase==='recovered'?'Recovered':r?.egress?'Crew transfer':
      r?.well?.start?'Well deck':positionSource(fix,r?.plot?.held)
    const received='Aboard ship '+crew+' / 3'
    const status=r?.egress?received:fix?'Search radius '+fix.uncertainty.toFixed(1)+' m':'Awaiting a report'
    const msg='Training · '+status
    if(note.textContent!==msg)note.textContent=msg
    return {station,hint:s.phase==='recovered'?'All three aboard. Open the desk for the log.':
      !orders.length?d.title+' · Return to crew for flight controls.':
      d.title+' · '+(r?.egress?received:'Boat '+r?.boat.order),caution:s.phase!=='recovered'&&(d.caution||!fix||fix.source==='prediction'||r?.plot?.held)}
  }
  function key(k:string){
    if(k==='enter')issue()
    if(k==='q'&&!list.disabled){
      list.selectedIndex=(list.selectedIndex+1)%orders.length
      update()
      focus()
    }
  }
  return {sync,key}
}
