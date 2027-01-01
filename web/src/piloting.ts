import type {Command,Pilot,Snapshot} from './pilot'
import {hint,keyProfile} from './keyboard'
import {selector as $} from './platform'
import {deflection} from './flight-cues'
import {desktopAscent} from './ascent-layout'
import './piloting.css'
import {steeringPad} from './steering-pad'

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
  const {x,y}=deflection(pitch,yaw,guide,41)
  path.setAttribute('transform','translate('+x.toFixed(2)+' '+y.toFixed(2)+')')
}
function label(f:Snapshot){
  const p=f.pilot!
  if(f.paused)return 'Paused · Resume to fly'
  if(f.phase==='countdown')return f.authority?'Steering unlocks at liftoff':''
  if(f.insertion){
    if(!f.habitat.powered)return 'Restore main power'
    if(f.authority===1)return 'Release to align with orbit'
    if(f.authority===2){
      if(Math.abs(p.pitch)>6)return p.pitch>0?'Lower the nose toward 0°':'Raise the nose toward 0°'
      if(Math.abs(p.yaw)>6)return p.yaw>0?'Steer left toward 0°':'Steer right toward 0°'
      return 'Release to hold your aim'
    }
    return ''
  }
  if(p.manualStages){
    if(p.ready!=='none')return 'Stage ready · Enter'
    if(f.attached&3)return f.firing&3?'Wait for booster burnout':'Wait for safe separation'
    if(f.attached&4)return 'Wait for core cutoff'
    return 'Wait for core clearance'
  }
  if(!p.stick.some(n=>n!==0))return ''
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
  const syncPad=steeringPad($('.pilotModes'),$('#stickKeys'))
  const note=$('#pilotHint'),guidance=$('#guidance'),slew=$('#slewReadings')
  const error=$('#slewError'),rate=$('#slewRate'),jets=$('#slewJets'),used=$('#slewUsed')
  const ascentTitle=mode.title
  const guideLabel=$('#guideLabel')
  const alongTitle='Forward component of the nose along the orbit. At 100% all thrust acts along the local horizontal. Negative values slow forward motion.'
  const serviceTitle='Steer the service module. Burn timing stays independent. Taking the stick uses propellant for attitude control.'
  const pitchButtons=[$<HTMLButtonElement>('[data-axis=w]'),$<HTMLButtonElement>('[data-axis=s]')]
  const pitchTitles=pitchButtons.map(b=>b.title)
  const pitchOrbit=['Pitch toward the top of Nav · W','Pitch toward the bottom of Nav · S']
  const describe=(button:HTMLButtonElement,title:string,label:string)=>{
    if(button.title!==title)button.title=title
    if(button.getAttribute('aria-label')!==label)button.setAttribute('aria-label',label)
  }
  const buttons=[...document.querySelectorAll<HTMLButtonElement>('#stickKeys button')]
  const down=new Map<string,string>()
  let padX=0,padY=0,last=0
  const orbit=(f:Snapshot)=>f.steering.active&&!f.home.armed&&!f.manoeuvre?.running
  const holding=(f:Snapshot)=>orbit(f)&&f.steering.mode==='hold'
  const ready=(f:Snapshot)=>!!f.pilot||orbit(f)
  const available=()=>flight()&&pilot.state.role===1&&ready(pilot.state)&&!pilot.state.paused
  const airborne=(s:Snapshot)=>!!s.pilot&&(s.phase==='ascent'||!!s.insertion)&&s.authority!==0
  const steering=()=>available()&&(holding(pilot.state)||airborne(pilot.state))
  function transmit(){
    const pressed=new Set(down.values())
    const diff=(a:string,b:string)=>Number(pressed.has(a))-Number(pressed.has(b))
    const code=percent(padY+diff('w','s'))+201*percent(padX+diff('d','a'))+
      40401*percent(diff('e','q'))
    if(code===last)return
    last=code
    // Store a single combined sample, including the release edge. A lost
    // focus while steering must still send zero after leaving the panel.
    if(!code||steering())void act(holding(pilot.state)?'slew':'stick',code)
  }
  function release(id:string){
    if(down.delete(id))transmit()
  }
  function stop(send=true){
    padX=padY=0
    down.clear()
    const f=pilot.state
    if(send&&last&&(holding(f)||f.pilot&&f.authority)&&!f.paused)transmit()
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
    if(!available()||mode.disabled)return
    stop()
    const f=pilot.state
    if(orbit(f)){
      // The canonical orbit start can be running at 1,000×. Record
      // normal clock and pointing orders before accepting hand inputs.
      if(!holding(f)&&f.requested>1)void act('rate',1)
      void act('pointing',holding(f)?0:1)
    }else{
      if(f.insertion&&!f.authority&&f.requested>1)void act('rate',1)
      void act('authority',(f.authority+1)%3)
    }
  }
  const trigger=()=>{
    const p=pilot.state.pilot
    if(available()&&p?.manualStages&&p.ready!=='none')void act('stage',2)
  }
  mode.onclick=cycle
  stages.onclick=()=>{
    if(available()&&pilot.state.pilot&&!pilot.state.pilot.staged)void act('stage',pilot.state.pilot!.manualStages?0:1)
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
    else if((f.authority||holding(f))&&axes.includes(letter)){
      if(steering()){
        down.set(e.code||e.key.toLowerCase(),letter)
        transmit()
      }
    }else return false
    return true
  }
  function indicators(f:Snapshot,stick:number[]){
    const keys=keyProfile().letters
    for(const node of buttons){
      const index=axes.indexOf(node.dataset.axis!)
      const on=stick[Math.floor(index/2)]*(index%2?-1:1)>0
      node.setAttribute('aria-pressed',String(on))
      node.disabled=f.paused||!airborne(f)&&!holding(f)
      node.querySelector('kbd')!.hidden=!keys
    }
  }
  function orbital(f:Snapshot){
    const a=f.steering,hand=holding(f)
    stages.hidden=stage.hidden=true
    const empty=!f.parts.some(p=>p.id==='SM'&&p.attached&&p.propellant>0)
    const button=hand?'Release':'Fly in orbit'
    write(mode,hint(button+' · R'))
    const title=hand?'Release attitude hold. The spacecraft keeps rotating.':'Capture this attitude and steer. Slows fast time to 1×.'
    describe(mode,title,button+'. '+title)
    mode.disabled=f.paused||!f.habitat.powered||empty
    write(note,!f.habitat.powered?'Restore main power':empty?'Service tank empty':f.paused?'Paused':
      !hand?'':a.locked?'Holding attitude':a.stick!.some(n=>n!==0)?'Steering':'Acquiring hold')
    if(!hand)return
    write(error,a.errorDeg===null?'—':a.errorDeg.toFixed(2)+'°')
    write(rate,(Math.hypot(...f.omega)*180/Math.PI).toFixed(2)+'°/s')
    write(jets,String(a.jets))
    write(used,a.spentKg.toFixed(3)+' kg')
    indicators(f,a.stick!)
  }
  function sync(f:Snapshot,show:boolean){
    const p=f.pilot
    const open=ready(f)&&show&&f.role===1
    const active=!!f.authority||holding(f)
    if(!open||f.paused||!active)stop(!f.paused&&active&&f.role===1)
    panel.hidden=!open
    if(!open)return false
    syncPad(keyProfile().letters)
    panel.classList.toggle('active',active)
    aim.hidden=!active
    guidance.hidden=!p
    slew.hidden=!!p
    const titles=p?pitchTitles:pitchOrbit
    pitchButtons.forEach((b,i)=>{if(b.title!==titles[i])b.title=titles[i]})
    if(!p){
      orbital(f)
      return true
    }
    const service=f.insertion
    const authority=f.authority?modes[f.authority]:service?'Steer':'Take control'
    write(mode,desktopAscent(f)?authority:hint(authority+' · R'))
    const title=service?serviceTitle:ascentTitle
    describe(mode,title,modes[f.authority]+'. Switch to '+modes[(f.authority+1)%3]+(service?'. '+title:''))
    const stageLabel=p.manualStages?'Manual stages':'Auto stages'
    write(stages,stageLabel)
    stages.setAttribute('aria-pressed',String(p.manualStages))
    stages.hidden=p.staged||!f.authority&&!p.manualStages
    stage.hidden=!p.manualStages||p.ready==='none'
    write(stage,operation[p.ready])
    mode.disabled=stages.disabled=stage.disabled=f.paused||!!service&&!f.habitat.powered
    write(note,label(f))
    if(!f.authority)return true
    write(pitch,degrees(p.actualPitch))
    write(guideLabel,service?'Forward':'Guide')
    if(guide.title!==(service?alongTitle:''))guide.title=service?alongTitle:''
    write(guide,service?(100*service.along).toFixed(1)+'%':degrees(p.guide))
    write(yaw,degrees(p.actualYaw))
    write(roll,degrees(f.omega[2]*180/Math.PI)+'/s')
    marker(needle,p.actualPitch,p.actualYaw,p.guide)
    marker(target,p.pitch,p.yaw,p.guide)
    indicators(f,p.stick)
    return true
  }
  return {sync,key,steering,pad,stop,cycle,trigger}
}
