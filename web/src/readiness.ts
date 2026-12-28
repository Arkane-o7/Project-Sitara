import './readiness.css'
import {hint,keyProfile} from './keyboard'
import {meter} from './return-controls'
import {pickOrder,stillValid,workStatus,type WorkOrder} from './work-orders'
import {selector as $} from './platform'
import type {Pilot,Snapshot} from './pilot'

function put(node:HTMLElement,label:string) {
  if(node.textContent!==label)node.textContent=label
}

export function readiness(pilot:Pilot,queue:(f:()=>Promise<unknown>)=>Promise<unknown>,
                          reviewing:()=>boolean,notice:(message:string)=>void) {
  const root=$('#groundWork'),readings=$('#groundReadings'),dl=$('#groundReadings dl')
  const hud=$('#hud'),drive=$('#workDrive'),orders=$('#workOrders')
  const heading=$('#workTitle'),step=$('#workStep'),state=$('#workState'),note=$('#workNote')
  const progress=$<HTMLProgressElement>('#workProgress'),percent=$('#workPercent')
  const keys=$('#workKeys'),role=$('#groundSource'),feed=$('#driveLabel')
  const basis=$('#groundBasis')
  const canvas=$('canvas')
  const gauges=Array.from({length:4},()=>{
    const pair=document.createElement('div')
    const name=document.createElement('dt'),value=document.createElement('dd')
    pair.append(name,value)
    dl.append(pair)
    return {name,value}
  })
  const bindings=['enter','d','4','5','6']
  const buttons=['#workPrimary','#workDelegate','#drive25','#drive50','#drive100']
    .map(id=>$<HTMLButtonElement>(id))
  function send(order:WorkOrder){
    const o=order.option
    if(reviewing())return
    if(!o.enabled){
      notice(pilot.state.paused?'Resume time first.':o.value===4?'Resume work before delegating.':
        o.value>=6?'Already at this setting.':'Review the current step.')
      return
    }
    if(o.action!==49&&o.action!==11)throw Error('Unrecognized ground order.')
    canvas.focus({preventScroll:true})
    void queue(async()=>{
      if(!reviewing())await pilot.act(o.action===49?'works':'role',o.value,s=>stillValid(s,order))
    })
  }
  function key(k:string) {
    if(reviewing()||!pilot.state.yard?.live)return false
    const order=pickOrder(pilot.state,k)
    if(order)send(order)
    else if(k==='h')notice('Start the equipment to use Hold.')
    else if(['4','5','6'].includes(k))notice('Manual drive is unavailable for this step.')
    else return false
    return true
  }
  for(const [i,b] of buttons.entries()){
    let down:WorkOrder|undefined
    b.onpointerdown=()=>{down=pickOrder(pilot.state,bindings[i])}
    b.onpointercancel=()=>{down=undefined}
    b.onclick=e=>{
      const order=e.detail?down:undefined
      down=undefined
      if(order)send(order)
      else key(bindings[i])
    }
  }
  function sync(s:Snapshot){
    const y=s.yard,p=y?.panel
    const active=!!y?.live,review=reviewing()
    hud.classList.toggle('groundWork',active)
    root.hidden=!active
    readings.hidden=!active
    if(!active)return
    if(!p||p.meters.length!==4)throw Error('Rebuild the pilot for ground operations.')
    put(heading,y.title)
    put(step,p.title+' · '+String(y.step).padStart(2,'0')+' / 17')
    put(state,workStatus(s))
    put(note,p.note)
    put(basis,y.basis??'Rehearsal')
    put(role,review?'Recorded instruments':s.role===3?'Vehicle engineer':'Ground instruments')
    progress.value=y.fraction
    // Do not round up to an apparent completion before the physical stop.
    put(percent,Math.floor(100*y.fraction)+'%')
    root.classList.toggle('caution',p.caution)
    for(const [i,m] of p.meters.entries()){
      put(gauges[i].name,m.label)
      put(gauges[i].value,meter(m))
    }
    orders.hidden=keys.hidden=review
    if(review)return
    const manual=p.options.some(o=>o.action===49&&o.value===6)
    drive.hidden=!manual
    if(manual){
      const type=y.segment===1?'Hoist':y.segment===3?'Pump':y.direction?'Drive':'Rate'
      put(feed,type)
      drive.setAttribute('aria-label',type+' setting')
    }
    put(keys,'1–3 time'+(manual?' · 4–6 equipment':'')+(y.running&&keyProfile().letters?hint(' · H hold'):''))
    for(const [i,b] of buttons.entries()){
      const o=p.options[i]
      b.hidden=!o
      if(!o)continue
      b.disabled=!o.enabled
      if(i<2)put(b,o.label+(i?hint(' · D'):' · ↵'))
      else b.setAttribute('aria-pressed',String(y.feed===2**(o.value-8)))
    }
  }
  return {sync,key}
}
