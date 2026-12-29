import './preparation.css'
import type {Command,Snapshot,SuitTest,Preparation} from './pilot'
import {selector as $} from './platform'
import {hint as keys,keyProfile} from './keyboard'

type Guide={title:string;tip:string;action?:string;value?:number}
const steps:Record<SuitTest['step'],string>={
  change:'Changing room',donning:'Dressing',gloves:'Glove rings',closing:'Sealing',
  test:'Test ready',charging:'Filling',relief:'Venting',refit:'Leak detected',
  fan:'Passed',starting:'Connecting',portable:'Ready'
}
const kPa=(v:number)=>(v/1000).toFixed(2)
function instruction(s:SuitTest,p:Preparation):Guide {
  const other=p.crew.filter(c=>c.step!=='portable').length
  if(p.trip){
    const t=p.trip
    if(t.stage==='ride'){
      if(t.hold)return {title:t.speed?'Braking':'Waiting',tip:'Continue when you are ready. The other systems keep running.'}
      return {title:'Second Pad · Van',tip:'Final approach only. The route and van are estimates.'}
    }
    if(t.stage==='parked')return t.door<1?
      {title:'Parked',tip:'Wait for the side door to open.'}:
      {title:'At the apron',tip:'Follow the guide up the service stairs. This route is estimated.',action:'Leave van',value:5}
    if(t.stage==='walk')return {
      title:t.hold?'Guide waiting':t.feet[2]===0?'Launch deck':t.feet[0]<-10?'On the apron':'Service stairs',
      tip:t.hold?'Continue to follow the guide to the lift.':'Estimated route. Take control on the deck or skip ahead.'}
    return {title:'At the launch deck',tip:'Take control and follow the arrows to the lift.',action:'Walk to lift',value:5}
  }
  if(p.ready)return {title:'Crew ready',tip:'Three portable fans connected. Join the van for the last part of the drive.',action:'Join the van',value:5}
  const title=steps[s.step]
  switch(s.step){
    case 'change':return {title,tip:'Rehearsal suit. Follow one seat or switch as your colleagues get ready.',action:'Put on suit'}
    case 'donning':return {title,tip:'The team is fitting the pressure garment. Next, secure both gloves.'}
    case 'gloves':return {title,tip:'Check each cuff before starting the pressure test.',action:'Fit glove rings'}
    case 'closing':return {title,tip:'Seat the rings and close the visor for the pressure check.'}
    case 'test':return {title:s.outcome==='stopped'?'Test stopped':title,
      tip:'Analogue test. Rise from '+kPa(p.startPa)+' to '+kPa(p.goalPa)+' kPa in '+p.windowSeconds+' s.',action:'Start pressure test'}
    case 'charging':return {title,tip:s.fillSeconds===null?'Timing starts at +'+kPa(p.startPa)+' kPa above the room.':
      'Reach +'+kPa(p.goalPa)+' kPa within '+p.windowSeconds+' s. The suit will then vent.'}
    case 'relief':return {title:(s.outcome==='pass'?'Pass':s.outcome==='leak'?'Leak':'Stopped')+' · Venting',
      tip:'Wait for the suit to return to room pressure before continuing.'}
    case 'refit':return {title,tip:'Pressure rose too slowly. Reseat the glove rings and run the test again.',action:'Reseat rings'}
    case 'fan':return {title,tip:'Leave both gloves secured. Connect the portable fan for the journey.',action:'Connect fan'}
    case 'starting':return {title,tip:'Connecting portable ventilation for the ride.'}
    case 'portable':return {title,tip:other===1?'One more suit check in progress.':'Two more suit checks in progress.'}
  }
}

export function preparation(state:()=>Snapshot,send:(name:Command,value?:number)=>Promise<unknown>,
                           focus:()=>void,arrived:()=>void){
  const button=(id:string)=>$<HTMLButtonElement>('#'+id)
  const enter=button('suitUp'),action=button('crewAction'),hold=button('crewHold')
  const auto=button('crewAuto'),fault=button('suitFault'),skip=button('crewSkip')
  const seats=[1,2,3].map(i=>button('suitSeat'+i))
  const panel=$('#crewPanel'),roster=$('#suitRoster')
  const title=$('#crewHeading'),tip=$('#crewTip'),bar=$<HTMLProgressElement>('#crewProgress')
  const reading=$('#crewReading'),unit=$('#crewUnit'),timer=$('#crewTimer')
  const label=(node:Element,value:string)=>{if(node.textContent!==value)node.textContent=value}
  let order=0
  function press(name:Command,value:number){
    focus()
    const deck=state().prep?.trip?.stage==='deck'&&value===5&&name==='prepare'
    void send(name,value).then(()=>{if(deck&&state().access.suited)arrived()})
  }
  enter.onclick=()=>press('prepare',0)
  action.onclick=()=>press('prepare',order)
  auto.onclick=()=>press('prepare',state().prep?.delegate?7:6)
  fault.onclick=()=>press('suitFault',state().crew)
  hold.onclick=()=>press('prepare',!state().prep?.trip?8:state().prep?.trip?.hold?11:10)
  skip.onclick=()=>press('prepare',9)
  seats.forEach((el,i)=>el.onclick=()=>press('crew',i+1))

  function refresh(f:Snapshot,offer:boolean,review:boolean){
    const p=f.prep
    enter.hidden=!offer||!!p||!!f.access.suited||review||!f.access.sealed||f.role!==1||
      f.access.feet[0]!==0||f.access.feet[1]!==4.25||f.access.feet[2]!==0||f.access.heading>=0
    enter.disabled=f.paused
    if(!enter.hidden)label(enter,keys('Suit up · A'))
    panel.hidden=!p||review
    roster.hidden=panel.hidden||!!p?.trip
    if(!p||review)return
    const s=p.crew[f.crew-1],trip=p.trip
    const task=instruction(s,p)
    label(title,task.title)
    label(tip,task.tip)
    label($('#suitKey'),keyProfile().letters?keys('Next · Q'):'')
    panel.classList.toggle('leak',!trip&&s.outcome==='leak')
    for(const [i,b] of seats.entries()){
      const crew=p.crew[i]
      const selected=f.crew===i+1
      if(b.getAttribute('aria-pressed')!==String(selected))b.setAttribute('aria-pressed',String(selected))
      label(b.querySelector('span')!,steps[crew.step])
      label(b.querySelector('small')!,crew.assisted?'Auto':'You')
    }
    const progress=trip?trip.stage==='walk'||trip.stage==='deck'?trip.progress:
      trip.stage==='parked'?trip.door:trip.distance/trip.length:s.fraction
    const walking=trip?.stage==='walk'||trip?.stage==='deck'
    label(reading,trip?(walking?Math.round(progress*100).toString():trip.speed.toFixed(1)):kPa(s.pressurePa))
    label(unit,trip?walking?'% walked':'m/s':'kPa gauge')
    label(timer,trip?(walking?Math.abs(trip.feet[2]).toFixed(1)+' m below deck':
      trip.stage==='parked'?Math.round(trip.door*100)+'% open':Math.ceil(trip.length-trip.distance)+' m left'):
      s.fillSeconds!==null?s.fillSeconds.toFixed(1)+' / '+p.windowSeconds+' s':
      s.step==='charging'?'Pre-fill':s.ringFault?'Fault set':s.fraction?Math.round(s.fraction*100)+'%':'Seat 0'+f.crew)
    bar.value=progress
    bar.setAttribute('aria-label',task.title)
    order=task.value??s.next
    action.hidden=!task.action||(!p.ready&&p.delegate)
    if(task.action)label(action,task.action)
    auto.hidden=p.ready
    label(auto,keys(p.delegate?'Take over · D':'Delegate · D'))
    fault.hidden=p.ready||s.ringFault||p.delegate||!['change','donning','gloves','closing','test'].includes(s.step)
    label(fault,keys('Add leak · O'))
    hold.hidden=trip?!['ride','walk'].includes(trip.stage):s.step!=='charging'||p.delegate
    label(hold,keys(!trip?'Stop test · H':trip.hold?'Continue · H':'Ask to stop · H'))
    for(const b of [action,hold,auto,fault,skip,...seats])b.disabled=f.paused||f.role!==1
  }
  function key(k:string){
    const p=state().prep
    if(!p&&k==='a'&&!enter.hidden){enter.click();return true}
    if(!p||panel.hidden)return false
    const target=({enter:action,d:auto,h:hold,o:fault,q:seats[state().crew%3]})[k]
    if(!target||target.hidden||target.parentElement?.hidden)return false
    target.click()
    return true
  }
  return {refresh,key,task:(f:Snapshot)=>{
    const p=f.prep!,t=instruction(p.crew[f.crew-1],p)
    return [t.title,t.tip,t.action]
  }}
}
