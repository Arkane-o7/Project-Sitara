import {action,contents,distance,tag,row,clock} from './elements'
import {mission,relative} from './fleet'
import type {Mission,Programme} from './programme'

export function roster(p:Programme,current:Mission|undefined,enable:(value:boolean)=>void,fly:(id:number)=>void,meet:(id:number)=>void){
  const active=current?.slot,f=p.fleet.last
  const status=tag('div','','fleetTitle')
  const count=f?.ships.filter(t=>t.phase==='flying').length??0
  status.append(tag('strong',count+' flying'),tag('span',f?'Day '+(1+Math.floor(f.clock/1728000))+' · '+clock(f.clock*.05%86400):'No launches yet'))
  contents.append(status)
  if(!current){
    const on=p.fleet.enabled
    const toggle=action(on?'Switch to solo':'Launch with fleet',()=>enable(!on),on?'':'bright')
    toggle.id=on?'leaveFleet':'enableFleet'
    contents.append(tag('p',on?'New launches join this programme. All craft fly together. Solo practice leaves them paused.':
      'Share one clock between rockets. Leave one in orbit, launch another and switch between them. Each craft keeps its own fuel and controls.'),row(toggle))
  }else if(!active)contents.append(tag('p','You are in a solo flight. Return to the hangar to switch craft.'))
  else if(current.goal===12)contents.append(tag('p',f?.ships.find(t=>t.id===active)?.busLink?
    'Fly the satellite controller to pilot the pair, or the empty carrier to change its orbit.':
    'Meet appears for other rockets carrying a docking satellite. Use Fly to switch control.'))
  else contents.append(tag('p',count>1?'Fly switches control. Meet plans a transfer from your active rocket. Violet marks the other flights on the map.':
    'Park in orbit, then return to the hangar and launch a second rocket to meet this one.'))
  if(!f)return
  const pilot=f.ships.find(t=>t.id===active)
  for(const t of f.ships.slice().reverse()){
    const r=mission(p,t.id)
    const here=t.id===active
    const item=tag('div','','flightCard')
    const label=tag('div')
    label.append(tag('b',r.ship.name),tag('small','Flight '+t.id+' · T+'+clock(t.tick*.05)))
    const header=row(label)
    if(here)header.append(tag('strong','In control'))
    else if(t.phase==='flying'&&(!current||active)){
      const switchTo=action('Fly',()=>fly(t.id))
      switchTo.setAttribute('aria-label','Fly '+r.ship.name+', flight '+t.id)
      switchTo.id='ship'+t.id
      if(pilot&&!pilot.busLink&&!t.busLink&&!t.twins&&!pilot.twins&&
          (current?.goal!==12||r.ship.payload===6)){
        const plan=action('Meet',()=>meet(t.id),'bright')
        plan.id='meet'+t.id
        plan.setAttribute('aria-label','Meet '+r.ship.name+', flight '+t.id)
        header.append(row(switchTo,plan))
      }else header.append(switchTo)
    }
    item.append(header)
    if(t.phase==='flying'){
      const j=t.journey
      const orbit=t.landing?'Moon · '+distance(t.landing.clearance)+' clearance':j?(j.captured?'Moon · '+distance(j.periapsis)+' × '+distance(j.apoapsis):
        distance(j.moonHeight)+' above Moon'):t.period&&t.periapsis>0?distance(t.periapsis)+' × '+distance(t.apoapsis):distance(t.height)+' altitude'
      item.append(tag('p',orbit+' · '+Math.floor(t.reserve)+' m/s left'))
      if(t.busLink){
        const paired=t.twins?.twoLaunch?'Controls both satellites · '+t.twins.mode:'Empty carrier · Fly '+t.busLink+' for satellites'
        item.append(tag('small',paired))
      }else if(r.ship.payload===6)item.append(tag('small','Docking satellite aboard'))
      const m=t.meeting
      if(m){
        const status=m.mode==='complete'?(m.matched?'Matched':'Missed'):m.mode==='cancelled'?'Cancelled':
          m.mode==='failed'?'Lost contact':'Approaching'
        item.append(tag('small',status+' · Flight '+m.target+' · Aim '+distance(m.gap)+' behind'))
      }
      if(pilot&&!here){
        const approach=relative(pilot,t)
        const rate=approach.closing
        item.append(tag('small',distance(approach.range)+' away · '+(rate>=0?'closing ':'opening ')+Math.abs(rate).toFixed(1)+' m/s'))
      }
    }else if(t.phase==='recovered')item.append(tag('p','Capsule recovered at sea'))
    else if(t.capsule?.mode==='landfall')item.append(tag('p','Landed outside the recovery area'))
    else if(t.phase==='landed'&&t.landing){
      item.append(tag('p','Landed on the Moon · '+Math.abs(t.landing.vertical).toFixed(2)+' m/s at contact'))
    }else item.append(tag('p',t.phase==='impact'?'Impact':'Lost to flight loads'))
    contents.append(item)
  }
}
