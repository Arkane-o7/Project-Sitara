import {selector as $} from './platform'
import type {Command,FlightEvent,Pilot,Snapshot} from './pilot'
import {hint} from './keyboard'
import {burnCue} from './burn-cue'
import './insertion.css'

export const retryBurn=(s:Snapshot)=>['insertion-outside-band','coast-outside-band',
  'service-depleted','burn-window-missed'].includes(s.cause)

// Rewind the last manually timed engine. A late cutoff or an exhausted
// stage still has a recorded first crossing, even without a shutdown.
export function retryUpper(s:Snapshot,events:FlightEvent[]){
  if(!retryBurn(s)&&s.cause!=='unsafe-transfer'&&s.cause!=='upper-depleted')return
  const transfer=events.findIndex(e=>e.kind==='coasting')
  if(events.some((e,i)=>e.kind==='manual-insertion'&&e.value===1||
    transfer>=0&&i>transfer&&e.kind==='flight-control'&&e.value!==0))return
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
    const u=f.upper,burn=burnCue(f)
    const open=!!burn&&show&&f.role===1
    procedure.classList.toggle('burnFlight',open&&!map)
    const host=map?orbit:procedure
    if(panel.parentElement!==host)host.prepend(panel)
    orbit.classList.toggle('burnAvailable',open&&map)
    panel.hidden=!open
    if(!burn||!open)return false
    panel.classList.toggle('onCue',burn.near)
    panel.classList.toggle('missed',burn.missed)
    set(title,burn.title)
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
    set(when,burn.when)
    set(time,burn.time)
    set(target,burn.target)
    set(speed,burn.speed)
    scale.style.setProperty('--target',((1-burn.position)*50).toFixed(2)+'%')
    scale.hidden=burn.past
    fire.hidden=!burn.manual
    fire.disabled=burn.disabled
    set(fire,burn.action+' · Enter')
    set(note,burn.note)
    return true
  }
  return {sync,key}
}
