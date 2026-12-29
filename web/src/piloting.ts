import type {Command,Pilot,Snapshot} from './pilot'
import {hint,keyProfile} from './keyboard'
import {selector as $} from './platform'
import './piloting.css'

type Act=(key:Command,value?:number)=>Promise<void>
const modes=['Autopilot','Assisted','Direct']
const operation={none:'',boosters:'Release boosters',core:'Release core',upper:'Ignite upper stage'}
const axes=['w','s','d','a','e','q']
const percent=(n:number)=>Math.round(Math.max(-1,Math.min(1,n))*100)
const write=(node:HTMLElement,text:string)=>{if(node.textContent!==text)node.textContent=text}
const degrees=(n:number)=> (Math.abs(n)<.05?0:n).toFixed(1)+'°'

// The shortcut only advances ordinary orders. A hold or rejected order
// cannot be bypassed by asking for the last few seconds of the countdown.
export async function quickFlight(pilot:Pilot){
  for(const step of ['board','ready','count'] as const)await pilot.act(step)
  await pilot.act('authority',1)
  const time=Math.round((pilot.state.countdown-5)*20)
  if(time>0)await pilot.advance(time,0)
  if(!pilot.state.pilot||pilot.state.hold||pilot.state.phase!=='countdown')
    throw Error('Check the launch holds before flying. Start from Begin mission.')
}

function marker(path:SVGPathElement,pitch:number,yaw:number,guide:number){
  // The graticule follows nominal ascent. A spoke is three degrees.
  // W tips downrange, so a lower elevation moves up the display.
  const x=yaw,y=(pitch-guide+540)%360-180
  const scale=41/Math.max(7,Math.hypot(x,y))
  path.setAttribute('transform','translate('+(scale*x).toFixed(2)+' '+(scale*y).toFixed(2)+')')
}
function label(f:Snapshot){
  const p=f.pilot!
  if(f.paused)return 'Paused · Resume to fly'
  if(f.phase==='countdown')return f.authority?'Steering unlocks at liftoff':''
  if(p.manualStages){
    if(p.ready!=='none')return 'Stage ready · Enter'
    if(f.attached&3)return f.firing&3?'Wait for booster burnout':'Wait for safe separation'
    if(f.attached&4)return 'Wait for core cutoff'
    return 'Wait for core clearance'
  }
  if(f.authority===1)return 'Release to follow guidance'
  if(f.authority===2)return 'Release to hold your aim'
  return ''
}

export function piloting(pilot:Pilot,act:Act,flight:()=>boolean){
  const panel=$('#piloting'),aim=$('#aimPanel')
  const mode=$<HTMLButtonElement>('#authority')
  const stages=$<HTMLButtonElement>('#stageMode')
  const stage=$<HTMLButtonElement>('#stageNow')
  const pitch=$('#pilotPitch'),yaw=$('#pilotYaw'),guide=$('#pilotGuide'),roll=$('#pilotRoll')
  const needle=document.querySelector<SVGPathElement>('#flightNeedle')!
  const target=document.querySelector<SVGPathElement>('#stickTarget')!
  const note=$('#pilotHint')
  const buttons=[...document.querySelectorAll<HTMLButtonElement>('#stickKeys button')]
  const down=new Map<string,string>()
  let padX=0,padY=0,last=0
  const available=()=>flight()&&pilot.state.role===1&&!!pilot.state.pilot&&!pilot.state.paused
  const steering=()=>available()&&pilot.state.phase==='ascent'&&pilot.state.authority!==0
  function transmit(){
    const pressed=new Set(down.values())
    const diff=(a:string,b:string)=>Number(pressed.has(a))-Number(pressed.has(b))
    const code=percent(padY+diff('w','s'))+201*percent(padX+diff('d','a'))+
      40401*percent(diff('e','q'))
    if(code===last)return
    last=code
    // Store a single combined sample, including the release edge. A lost
    // focus while steering must still send zero after leaving the panel.
    if(!code||steering())void act('stick',code)
  }
  function release(id:string){
    if(down.delete(id))transmit()
  }
  function stop(send=true){
    padX=padY=0
    down.clear()
    if(send&&last&&pilot.state.pilot&&pilot.state.authority&&!pilot.state.paused)transmit()
    last=0
  }
  function pad(x:number,y:number){
    if(!steering())x=y=0
    if(padX===x&&padY===y)return
    padX=x
    padY=y
    transmit()
  }
  function cycle(){
    if(!available())return
    stop()
    void act('authority',(pilot.state.authority+1)%3)
  }
  const trigger=()=>{
    const p=pilot.state.pilot
    if(available()&&p?.manualStages&&p.ready!=='none')void act('stage',2)
  }
  mode.onclick=cycle
  stages.onclick=()=>{
    if(available()&&!pilot.state.pilot!.staged)void act('stage',pilot.state.pilot!.manualStages?0:1)
  }
  stage.onclick=trigger
  for(const node of buttons){
    const axis=node.dataset.axis!
    node.onpointerdown=e=>{
      if(e.button!==0||!steering())return
      e.preventDefault()
      node.setPointerCapture(e.pointerId)
      down.set('pointer'+e.pointerId,axis)
      transmit()
    }
    node.onlostpointercapture=node.onpointercancel=node.onpointerup=e=>release('pointer'+e.pointerId)
    node.oncontextmenu=e=>e.preventDefault()
    node.onkeydown=e=>{
      if(e.key!=='Enter'&&e.key!==' ')return
      e.preventDefault()
      if(e.repeat||!steering())return
      down.set(e.code,axis)
      transmit()
    }
    node.onblur=()=>{release('Enter');release('Space')}
    // Keyboard and switch activation through a synthesized accessibility
    // click can toggle a single axis even without a pointer-down event.
    node.onclick=e=>{
      if(e.detail||!steering())return
      if(down.get('switch')===axis)down.delete('switch')
      else down.set('switch',axis)
      transmit()
    }
  }
  addEventListener('keyup',e=>release(e.code||e.key.toLowerCase()),true)
  addEventListener('blur',()=>stop())
  document.addEventListener('visibilitychange',()=>{if(document.hidden)stop()})
  document.addEventListener('focusin',e=>{
    if(e.target instanceof Element&&e.target.closest('dialog'))stop()
  })
  function key(e:KeyboardEvent,letter:string){
    if(!available())return false
    const f=pilot.state
    if(letter==='r')cycle()
    else if(letter==='v'&&!stages.hidden)stages.click()
    else if(letter==='enter'&&!stage.hidden)trigger()
    else if(f.authority&&axes.includes(letter)){
      if(steering()){
        down.set(e.code||e.key.toLowerCase(),letter)
        transmit()
      }
    }else return false
    return true
  }
  function sync(f:Snapshot,show:boolean){
    const p=f.pilot
    const open=!!p&&show&&f.role===1
    if(!open||f.paused||!f.authority)stop(!f.paused&&!!f.authority&&!!p)
    panel.hidden=!open
    if(!open||!p)return false
    panel.classList.toggle('active',!!f.authority)
    aim.hidden=!f.authority
    const keys=keyProfile().letters
    write(mode,hint((f.authority?modes[f.authority]:'Take control')+' · R'))
    mode.setAttribute('aria-label',modes[f.authority]+'. Switch to '+modes[(f.authority+1)%3])
    write(stages,p.manualStages?'Manual stages':'Auto stages')
    stages.setAttribute('aria-pressed',String(p.manualStages))
    stages.hidden=p.staged||!f.authority&&!p.manualStages
    stage.hidden=!p.manualStages||p.ready==='none'
    write(stage,operation[p.ready])
    mode.disabled=stages.disabled=stage.disabled=f.paused
    write(note,label(f))
    if(!f.authority)return true
    write(pitch,degrees(p.actualPitch))
    write(guide,degrees(p.guide))
    write(yaw,degrees(p.actualYaw))
    write(roll,degrees(f.omega[2]*180/Math.PI)+'/s')
    marker(needle,p.actualPitch,p.actualYaw,p.guide)
    marker(target,p.pitch,p.yaw,p.guide)
    for(const node of buttons){
      const index=axes.indexOf(node.dataset.axis!)
      const on=p.stick[Math.floor(index/2)]*(index%2?-1:1)>0
      node.setAttribute('aria-pressed',String(on))
      node.disabled=f.paused||f.phase!=='ascent'
      node.querySelector('kbd')!.hidden=!keys
    }
    return true
  }
  return {sync,key,steering,pad,stop,cycle,trigger}
}
