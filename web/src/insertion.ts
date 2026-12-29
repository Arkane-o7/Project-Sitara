import {selector as $} from './platform'
import type {Command,Pilot,Snapshot} from './pilot'
import {hint} from './keyboard'
import './insertion.css'

const two=(v:number)=>String(v).padStart(2,'0')
function clock(value:number){
  const tenths=Math.round(Math.abs(value)*10)
  return two(Math.floor(tenths/600))+':'+two(Math.floor(tenths/10)%60)+'.'+tenths%10
}

export const retryBurn=(s:Snapshot)=>['insertion-outside-band','coast-outside-band',
  'service-depleted','burn-window-missed'].includes(s.cause)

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
    const s=pilot.state,b=s.insertion
    if(!b||panel.hidden||s.role!==1||s.paused)return false
    if(panel.parentElement===orbit&&orbit.dataset.detail!=='burn')return false
    if(action==='enter'&&(!b.manual||fire.disabled))return false
    void act('insertion',action==='v'?(b.manual?0:1):s.phase==='transfer'?2:3)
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
    const b=f.insertion
    const open=!!b&&show&&f.role===1
    const host=map?orbit:procedure
    if(panel.parentElement!==host)host.prepend(panel)
    orbit.classList.toggle('burnAvailable',open&&map)
    panel.hidden=!open
    if(!b||!open)return false
    const coast=f.phase==='transfer'
    const error=coast?b.igniteIn!:b.deltaV
    const past=coast&&!b.ascending
    const near=!past&&Math.abs(error)<=(coast?1:.25)
    panel.classList.toggle('onCue',near)
    panel.classList.toggle('missed',past||!near&&error<0)
    set(title,coast?'Orbit insertion':'Service burn')
    set(control,hint((b.manual?'Manual':'Auto')+' · V'))
    control.setAttribute('aria-pressed',String(b.manual))
    control.setAttribute('aria-label',b.manual?'Manual burn. Return to guidance':'Automatic burn. Take control')
    control.disabled=f.paused
    set(when,coast?past?'Apogee':error<0?'Late by':'Ignition in':'Burn time')
    set(time,past?'Passed':clock(coast?error:b.elapsed))
    set(target,coast?'Apogee Δv':'Speed error')
    set(speed,(Math.abs(b.deltaV)<.005?'0.00':b.deltaV.toFixed(2)).replace('-','−'))
    // Display the final ±12 s, then ±3 m/s about the same zero as
    // guidance. The marker pins to the ends outside the scale.
    const position=Math.min(1,Math.max(-1,error/(coast?12:3)))
    scale.style.setProperty('--target',((1-position)*50).toFixed(2)+'%')
    scale.hidden=past
    fire.hidden=!b.manual
    fire.disabled=f.paused||!coast&&b.elapsed===0
    set(fire,(coast?'Start burn':'Cut engines')+' · Enter')
    set(note,f.paused?'Paused · Resume to fly':
      past?'Apogee passed. Check your orbit.':
      !b.manual?(coast?'Guidance will start the burn':'Guidance will cut at zero'):
      near?(coast?'Ignition window':'Cut at zero now'):
      coast?(error>0?'Start when the timer hits zero':'Late ignition changes the orbit'):
      error>0?'Cut as speed error reaches zero':'Past target · Check apogee')
    return true
  }
  return {sync,key}
}
