import {selector as $} from './platform'
import type {Command,FlightEvent,Pilot,Snapshot} from './pilot'
import {hint} from './keyboard'
import './insertion.css'

const two=(v:number)=>String(v).padStart(2,'0')
function clock(value:number){
  const tenths=Math.round(Math.abs(value)*10)
  return two(Math.floor(tenths/600))+':'+two(Math.floor(tenths/10)%60)+'.'+tenths%10
}

export const retryBurn=(s:Snapshot)=>['insertion-outside-band','coast-outside-band',
  'service-depleted','burn-window-missed'].includes(s.cause)

// Rewind the last manually timed engine. A late cutoff or an exhausted
// stage still has a recorded first crossing, even without a shutdown.
export function retryUpper(s:Snapshot,events:FlightEvent[]){
  if(!retryBurn(s)&&s.cause!=='unsafe-transfer'&&s.cause!=='upper-depleted')return
  if(events.some(e=>e.kind==='manual-insertion'&&e.value===1))return
  let armed:number|undefined
  for(const e of events){
    if(e.kind==='manual-upper')armed=e.value===1?Number(e.tick):undefined
    if(e.kind==='flight-delegated')armed=undefined
    if(armed!==undefined&&['upper-target','pilot-cutoff','upper-depleted'].includes(e.kind))
      return Math.max(armed,Number(e.tick)-20*20)
  }
}

// A single set of controls moves between the exterior and map. No
// forward-playing overlay, secondary clock or correction to recorded input.
export function serviceBurn(pilot:Pilot,act:(name:Command,value:number)=>Promise<void>,canvas:HTMLCanvasElement){
  const panel=$('#serviceBurn'),procedure=$('#procedure'),orbit=$('#orbit')
  const control=$<HTMLButtonElement>('#burnMode')
  const fire=$<HTMLButtonElement>('#burnFire')
  const title=$('#burnTitle'),when=$('#burnWhen'),time=$('#burnClock')
  const target=$('#burnTarget'),speed=$('#burnSpeed'),scale=$('#burnScale'),note=$('#burnHint')
  const set=(node:HTMLElement,text:string)=>{
    if(node.textContent!==text)node.textContent=text
  }
  function key(action:string){
    if(action!=='v'&&action!=='enter')return false
    const s=pilot.state,b=s.upper??s.insertion
    if(!b||panel.hidden||s.role!==1||s.paused)return false
    if(panel.parentElement===orbit&&orbit.dataset.detail!=='burn')return false
    if(action==='enter'&&(!b.manual||fire.disabled))return false
    void act(s.upper?'upper':'insertion',action==='v'?(b.manual?0:1):s.upper||s.phase==='transfer'?2:3)
    return true
  }
  function button(el:HTMLButtonElement,letter:string){
    el.onclick=e=>{
      if(key(letter)&&e.detail)canvas.focus({preventScroll:true})
    }
  }
  button(control,'v')
  button(fire,'enter')
  function sync(f:Snapshot,show:boolean,map:boolean){
    const u=f.upper,b=f.insertion
    const open=!!(u||b)&&show&&f.role===1
    procedure.classList.toggle('upperFlight',open&&!!u&&!map)
    const host=map?orbit:procedure
    if(panel.parentElement!==host)host.prepend(panel)
    orbit.classList.toggle('burnAvailable',open&&map)
    panel.hidden=!open
    const burn=u??b
    if(!burn||!open)return false
    const coast=f.phase==='transfer'
    const error=coast?b!.igniteIn!:burn.deltaV
    const past=coast&&!b!.ascending
    const near=!past&&Math.abs(error)<=(coast||u?1:.25)
    panel.classList.toggle('onCue',near)
    panel.classList.toggle('missed',past||!near&&error<0)
    set(title,u?'C32-G cutoff':coast?'Orbit insertion':'Service burn')
    const label=u?'Upper stage cutoff':'Service module burn'
    if(panel.getAttribute('aria-label')!==label){
      panel.setAttribute('aria-label',label)
      control.title=u?'Take over or delegate upper stage cutoff':'Take over or delegate the service burn'
    }
    set(control,hint((burn.manual?'Manual':'Auto')+' · V'))
    control.setAttribute('aria-pressed',String(burn.manual))
    control.setAttribute('aria-label',u?(u.manual?'Manual cutoff. Return to guidance':'Automatic cutoff. Take control'):
      burn.manual?'Manual burn. Return to guidance':'Automatic burn. Take control')
    control.disabled=f.paused
    const passed=!!u&&u.deltaV<0,unreachable=!!u&&!passed&&u.cutIn===null
    set(when,u?(unreachable?'Fuel left':'Est. cut in'):coast?past?'Apogee':error<0?'Late by':'Ignition in':'Burn time')
    set(time,u?(passed?(near?'00:00.0':'Passed'):clock(u.cutIn??u.fuelIn)):past?'Passed':clock(coast?error:b!.elapsed))
    set(target,coast?'Apogee Δv':'Speed error')
    set(speed,(Math.abs(burn.deltaV)<.005?'0.00':burn.deltaV.toFixed(2)).replace('-','−'))
    // The upper stage changes speed much faster than the service bank.
    // Keep its last 16 m/s visible on both sides of zero.
    const position=Math.min(1,Math.max(-1,error/(u?16:coast?12:3)))
    scale.style.setProperty('--target',((1-position)*50).toFixed(2)+'%')
    scale.hidden=past
    fire.hidden=!burn.manual
    fire.disabled=f.paused||(u?!u.canCut:!coast&&b!.elapsed===0)
    set(fire,(u?'Cut engine':coast?'Start burn':'Cut engines')+' · Enter')
    set(note,f.paused?'Paused · Resume to fly':
      past?'Apogee passed. Check your orbit.':
      unreachable?'Check aim and fuel':
      !burn.manual?(coast?'Guidance will start the burn':'Guidance will cut at zero'):
      near?(coast?'Ignition window':'Cut at zero now'):
      coast?(error>0?'Start when the timer hits zero':'Late ignition changes the orbit'):
      error>0?'Cut as speed error reaches zero':'Past target · Check apogee')
    return true
  }
  return {sync,key}
}
