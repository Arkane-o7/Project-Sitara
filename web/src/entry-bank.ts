import type {Pilot,Snapshot} from './pilot'
import {entryEstimate} from './entry-estimate'
import {hint} from './keyboard'
import {selector as $} from './platform'
import './entry-bank.css'

// +X is radial × air-relative velocity. Viewed downrange, positive
// rotation about the incident wind turns the lift to the pilot's left.
const step=15
const describe=(angle:number|null,precision:number)=>{
  if(angle===null)return '—'
  const degrees=Math.abs(angle).toFixed(precision)
  return (Number(degrees)===0?'':angle>0?'L ':'R ')+degrees+'°'
}

export function entryBank(pilot:Pilot,queue:(fn:()=>Promise<unknown>)=>Promise<unknown>,canvas:HTMLCanvasElement){
  const estimate=entryEstimate()
  const panel=$('#entryBank'),note=$('#bankNote'),actions=$('#bankActions')
  const requested=$('#bankGoalText'),measured=$('#bankAngle')
  const goal=document.querySelector<SVGPathElement>('#bankGoal')!
  const pointer=document.querySelector<SVGPathElement>('#bankPointer')!
  const left=$<HTMLButtonElement>('#bankLeft'),level=$<HTMLButtonElement>('#bankLevel'),right=$<HTMLButtonElement>('#bankRight')
  const set=(node:HTMLElement,value:string)=>{if(node.textContent!==value)node.textContent=value}
  const canSteer=(f:Snapshot)=>!panel.hidden&&f.role===1&&f.phase==='entry'&&f.entry.canBank&&!f.paused
  const active=()=>canSteer(pilot.state)&&!document.querySelector('dialog[open]')
  const demand=(f:Snapshot,delta:number)=>delta===0?0:
    Math.min(90,Math.max(-90,Math.round(f.entry.bankDemandDeg)+delta))
  function adjust(delta:number){
    if(!active())return
    // Read the accepted target inside the queue so quick consecutive
    // key presses are independent of the worker's round trip time.
    void queue(async()=>{
      const f=pilot.state
      if(!canSteer(f)||demand(f,delta)===Math.round(f.entry.bankDemandDeg))return
      if(f.requested>1)await pilot.act('rate',1)
      if(canSteer(pilot.state))await pilot.act('bank',demand(pilot.state,delta),canSteer)
    })
  }
  for(const [button,delta] of [[left,step],[level,0],[right,-step]] as const){
    button.onclick=e=>{
      adjust(delta)
      if(e.detail)canvas.focus({preventScroll:true})
    }
  }
  function key(k:string){
    // Entry retains Q after closeout so a late left request cannot
    // switch seats. The cabin selector remains available.
    if(!active())return !panel.hidden&&pilot.state.entry.active&&k==='q'
    if(k==='q'||k==='a')adjust(step)
    else if(k==='e'||k==='d')adjust(-step)
    else if(k==='r')adjust(0)
    else return false
    return true
  }
  let direction=0
  function pad(x:number){
    if(!active()||Math.abs(x)<.28){direction=0;return}
    if(Math.abs(x)<.58||Math.sign(x)===direction)return
    direction=Math.sign(x)
    adjust(-direction*step)
  }
  function sync(f:Snapshot,visible:boolean){
    const e=f.entry
    panel.hidden=!visible||!e.active||f.role!==1
    if(panel.hidden){direction=0;return}
    estimate(f,pilot.landing)
    const angle=e.bankDeg,target=e.bankDemandDeg
    set(requested,describe(target,0))
    set(measured,describe(angle,1))
    goal.setAttribute('transform','rotate('+(-target)+')')
    pointer.style.display=angle===null?'none':''
    if(angle!==null)pointer.setAttribute('transform','rotate('+(-angle)+')')
    actions.hidden=!e.canBank
    left.disabled=f.paused||target>=90
    level.disabled=f.paused||Math.abs(target)<.001
    right.disabled=f.paused||target<=-90
    set(left,hint('Left · Q'));set(level,hint('Level · R'));set(right,hint('Right · E'))
    set(note,!e.canBank?'Bank closed. Watch for cover release.':f.paused?'Resume to steer.':
      '15° per press · Level keeps lift up.')
  }
  return {sync,key,active,pad}
}
