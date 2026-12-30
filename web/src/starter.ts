import './starter.css'
import {loadFlight} from './load-flight'
import {decodeKey,hint as keyHint,keyProfile} from './keyboard'
import {selector as $} from './platform'
import {time} from './telemetry'
import type {Pilot, PhaseCard} from './pilot'

export function phases(pilot:Pilot,fly:(phase:PhaseCard,cinematic:boolean)=>void) {
  const picker=$<HTMLDialogElement>('#phasePicker'),loading=$<HTMLDialogElement>('#loadFlight')
  const list=$('#phaseList'),start=$<HTMLButtonElement>('#phaseFly'),hint=$('#phaseHint')
  const meter=$<HTMLProgressElement>('#startMeter'),cancel=$<HTMLButtonElement>('#startCancel')
  let index=0,all:PhaseCard[]=[],cards:PhaseCard[]=[],live=false,confirmed=false,cancelled=false
  let bookmark:number|undefined
  const focus=(i:number)=>{
    const b=list.children[i] as HTMLButtonElement
    b.focus({preventScroll:true})
    b.scrollIntoView({block:'nearest'})
  }
  const select=(n:number)=>{
    index=n
    const card=cards[n]
    for(const [i,b] of Array.from(list.children).entries())b.setAttribute('aria-pressed',String(i===n))
    const tag=card.id===12||card.id===13?'Pilot exercise':card.id===8?'Pad exercise':card.practice?'Early exercise':'Nominal'
    const ground=card.ground
    $('#phaseTrack').textContent=ground?'Ground operations   /   Vehicle engineer':
      tag+'   /   '+(card.role===7?'Recovery team':'Flight crew')
    $('#phaseName').textContent=card.name
    const fraction=String(Math.abs(card.ticks)%20*5).padStart(2,'0')
    $('#phaseTime').textContent=ground?'Before countdown':time(card.ticks/20)+'.'+fraction
    $('#phasePrior').textContent=card.prior
    $('#phaseCondition').textContent=card.condition
    $('#phaseNext').textContent=card.next
    confirmed=false
    start.textContent='Start here'
    hint.textContent=card.id===bookmark?'Tap or press U for controls. P releases the camera.':
      live?'A new start replaces unsaved progress.':
      card.id===1?'Press R or tap Fly in orbit for hand control.':
      card.id===2?keyProfile().letters?keyHint('Bank left or right with Q or E. R requests level.'):
        'Bank left or right. Use Level to put lift back up.':
      card.id===13?'Start here, then cut at zero speed error.':
      card.id===12?keyProfile().letters?keyHint('R to steer. Enter to ignite or cut.'):
        'Tap Steer. Use the burn controls to ignite or cut.':'Your recording stays on this device.'
  }
  async function show(replacing:boolean,ground=false,requested?:number,exercise?:'burn'|'entry'|'upper'){
    if(picker.open||loading.open)return
    if(!all.length){
      const response=await pilot.run('starts')
      if(!response.starts?.length)throw Error('Rebuild the pilot to enable phase selection.')
      all=response.starts
    }
    const group=all.filter(c=>c.ground===ground)
    if(!group.length)throw Error('Rebuild the flight core to enable ground operations.')
    $('#phaseHeading').textContent=ground?'Prepare launch':'Choose a phase'
    if(cards[0]!==group[0]){
      list.replaceChildren()
      cards=group
      for(const [i,card] of cards.entries()){
        const b=document.createElement('button')
        b.type='button'
        const number=document.createElement('span')
        const shortcut=String((i+1)%10)
        number.textContent=shortcut
        number.setAttribute('aria-hidden','true')
        b.setAttribute('aria-keyshortcuts',shortcut)
        b.append(number,card.name)
        b.onclick=()=>select(i)
        list.append(b)
      }
    }
    live=replacing
    start.disabled=false
    // A shared shot still goes through the visible phase chooser. It
    // cannot replace an active rehearsal, bypass confirmation or preload
    // a fabricated vehicle state.
    bookmark=replacing||ground||exercise?undefined:requested
    const selected=exercise==='upper'?13:exercise==='burn'?12:exercise==='entry'?2:bookmark
    const indexOfCard=cards.findIndex(c=>c.id===selected)
    if(exercise&&indexOfCard<0)throw Error('Rebuild the pilot to enable this practice flight.')
    select(Math.max(0,indexOfCard))
    picker.showModal()
    list.scrollTop=picker.scrollTop=0
    focus(index)
  }
  const apply=()=>{
    if(start.disabled)return
    if(live&&!confirmed){
      start.textContent='Confirm start'
      hint.textContent='Select again to replace the current flight.'
      confirmed=true
      start.focus()
      return
    }
    start.disabled=true
    fly(cards[index],cards[index].id===bookmark)
  }
  start.onclick=apply
  $('#phaseBack').onclick=()=>picker.close()
  picker.onkeydown=e=>{
    const key=decodeKey(e)
    if(!key)return
    const delta=key==='arrowdown'||key==='arrowright'?1:key==='arrowleft'||key==='arrowup'?-1:0
    if(delta||/^[0-9]$/.test(key)){
      const next=delta?(index+delta+cards.length)%cards.length:(Number(key)+9)%10
      if(next<cards.length){select(next);focus(next)}
    }else if(key==='enter'&&list.contains(e.target as Node)){
      const n=Array.from(list.children).indexOf(e.target as Element)
      if(n!==index&&n>=0)select(n)
      if(!e.repeat)apply()
    }else return
    e.preventDefault()
  }
  const stop=()=>{cancelled=true;cancel.disabled=true;cancel.textContent='Cancelling…'}
  cancel.onclick=stop
  loading.oncancel=e=>{e.preventDefault();stop()}
  async function build(input:string|PhaseCard) {
    const record=typeof input==='string'
    $('#loadHeading').textContent=record?'Your recording':input.name
    cancelled=false
    cancel.disabled=false
    cancel.textContent='Cancel'
    meter.max=1;meter.value=0
    $('#loadPercent').textContent='0%'
    loading.showModal()
    cancel.focus({preventScroll:true})
    try{
      const ok=await loadFlight(pilot,record?input:input.id,status=>{
        meter.max=Math.max(1,status.target)
        meter.value=status.ready?meter.max:status.tick
        $('#loadPercent').textContent=Math.floor(100*meter.value/meter.max)+'%'
        if(status.ready)cancel.disabled=true
        return !cancelled
      })
      if(ok&&picker.open)picker.close()
      return ok
    }finally{
      loading.close()
      start.disabled=false
      if(picker.open){select(index);start.focus()}
    }
  }
  return {show,build,open:()=>picker.open||loading.open}
}
