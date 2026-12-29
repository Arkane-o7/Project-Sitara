import type {Cameras} from './cameras'
import type {Pilot,Snapshot,Command} from './pilot'

export function route(f:Snapshot):[string,string,string?,Command?] {
  const {zone,feet:[,,height],direction}=f.access
  const level=height.toFixed(1)+' m above deck'
  if(direction!==0) return [level,direction===1?'Reconstructed lift. Turn around to face the crew arm.':'Going down to the launch deck.']
  if(zone==='lift')return [level,height>0?'Exit toward the capsule or ride down.':'Reconstructed lift. Turn to face the crew arm.',
    height>0?'Ride down · F':'Ride up · F','use']
  if(zone==='hatch'){
    if(f.access.door)return ['Access covers',`${f.access.door>0?'Opening':'Closing'} · ${Math.round(f.access.travel*100)}% open`]
    return f.access.sealed?['At the hatch','Board with assistance or open the covers to work through the checklist.','Board crew · F','use']:
      ['Passage clear','Enter the capsule and take your seat.','Enter capsule · F','use']
  }
  if(height>0)return ['Crew access arm','Face the capsule. Hold W or the ↑ button to cross. T turns you around.']
  return ['Launch deck','Follow the arrows to the lift. Hold W or the ↑ button to walk.']
}

export function walking(cameras:Cameras,pilot:Pilot,send:(key:Command,value?:number)=>unknown,
                        live:()=>boolean=()=>true,tap:()=>boolean=()=>false){
  // A hardware key, a held button and each touch own separate sources.
  // Releasing one must never cancel another input with the same direction.
  const held=new Map<string,string>()
  let last=pilot.state.access.heading
  const entry=pilot.state.access.feet
  let side=0,forward=0,steeredAt:string|undefined
  let latched:{key:string,zone:string}|undefined
  const arrows=[['forward','w'],['back','s']].map(([id,key])=>({
    id,key,b:document.querySelector<HTMLButtonElement>('#'+id)!
  }))
  let displayed='initial'
  function sync(){
    const active=tap()?latched?.key??'idle':'hold'
    if(displayed===active)return
    displayed=active
    for(const {b,key} of arrows){
      if(active==='hold')b.removeAttribute('aria-pressed')
      else b.setAttribute('aria-pressed',String(active===key))
      b.textContent=active===key?'■':key==='w'?'↑':'↓'
      b.title=active==='hold'?'Hold to walk '+(key==='w'?'forward':'backward'):
        active===key?'Tap again to stop':'Tap to walk '+(key==='w'?'forward':'backward')
    }
  }
  function clear(){
    held.clear()
    latched=undefined
    sync()
    side=forward=0
    steeredAt=undefined
  }
  function restored(){
    clear()
    last=pilot.state.field?.heading??pilot.state.access.heading
  }
  function away(){
    const a=pilot.state.access
    return a.heading>=0||!!a.direction||a.feet.some((v,i)=>Math.abs(v-entry[i])>1e-6)
  }
  function drive(immediate=false){
    const f=pilot.state,a=f.access
    if(!live()||f.paused){clear();return}
    if(f.phase!=='pad'||(f.role!==1&&!f.field)||f.yard?.live||a.direction||!a.sealed||f.boarded){
      last=-1
      clear()
      return
    }
    if(latched&&f.field&&f.field.gap<=1.20&&latched.zone!==String(f.field.station)){
      // A latched walk comes to rest on reaching another survey mark.
      clear()
    }
    if(latched&&!f.field&&a.zone!==latched.zone){
      if(a.zone==='lift'||a.zone==='hatch')clear()
      else latched.zone=a.zone
    }
    let dx=side,dy=forward
    if(held.size){
      const keys=new Set(held.values())
      dx=Number(keys.has('d'))-Number(keys.has('a'))
      dy=Number(keys.has('w'))-Number(keys.has('s'))
    }
    const move=cameras.mode==='walk'&&(dx||dy)
    const theta=(Math.atan2(dx,dy)-cameras.yaw)*180/Math.PI
    const angle=move?(Math.round(theta*2)/2%360+360)%360:-1
    if(last!==angle){
      const analog=angle>=0&&!held.size
      if(analog&&last>=0&&!immediate){
        // Some displays sample a moving thumb dozens of times per world
        // step. Keep the latest direction for the next tick. Ignore drift
        // either side of north without delaying a release or a direct key.
        const change=Math.abs(angle-last)
        if(steeredAt===f.tick||Math.min(change,360-change)<=1)return
      }
      steeredAt=analog?f.tick:undefined
      last=angle
      send('walk',angle)
    }
  }
  function steer(x:number,y:number){
    if(latched&&(x||y))clear()
    side=x;forward=y
    drive()
  }
  function turn(){
    if(latched)clear()
    cameras.yaw+=Math.PI
    cameras.tilt=-.087
    drive(true)
  }
  function stop(){
    clear()
    drive()
  }
  function press(key:string,source=key){
    if(cameras.mode!=='walk'||!live())return false
    if(['w','a','s','d'].includes(key)){
      if(tap()){
        const cancel=latched?.key===key
        clear()
        if(!cancel){
          latched={key,zone:pilot.state.field?String(pilot.state.field.station):pilot.state.access.zone}
          held.set('tap',key)
          sync()
        }
      }else held.set(source,key)
      drive()
    }else if(key==='t')turn()
    else if(key==='f'){
      stop()
      if(!pilot.state.paused)send('use')
    }else return false
    return true
  }
  function release(source:string){
    if(held.delete(source))drive(true)
  }
  addEventListener('keyup',e=>release(e.key.toLowerCase()))
  addEventListener('blur',stop)
  document.addEventListener('visibilitychange',()=>{if(document.hidden)stop()})
  document.querySelector<HTMLButtonElement>('#turnaround')!.onclick=turn
  for(const {b,id,key} of arrows){
    // Use a completed native click for tap mode. Pointer cancellation,
    // scrolling away and keyboard repeats must never start a movement.
    b.onclick=()=>{if(tap())press(key,id)}
    b.onpointerdown=e=>{
      if(e.button!==0||tap())return
      e.preventDefault()
      b.setPointerCapture(e.pointerId)
      press(key,'touch'+e.pointerId)
    }
    b.onpointerup=b.onpointercancel=b.onlostpointercapture=e=>release('touch'+e.pointerId)
    b.onkeydown=e=>{
      if(tap()||e.defaultPrevented||e.isComposing||e.metaKey||e.ctrlKey||e.altKey)return
      if(e.key===' '||e.key==='Enter'){e.preventDefault();if(!e.repeat)press(key,id)}
    }
    b.onkeyup=e=>{if(e.key===' '||e.key==='Enter')release(id)}
    b.onblur=()=>release(id)
  }
  sync()
  return {drive,press,stop,steer,restored,away}
}

// Replay the ordinary approach up to the same mark as the surface review.
// This records steering and lift events through Pilot, including the stops.
export async function armStart(pilot:Pilot){
  await pilot.act('walk',0)
  await pilot.advance(122,0)
  await pilot.act('walk',-1)
  await pilot.act('use')
  await pilot.advance(480,0)
  await pilot.act('walk',180)
  await pilot.advance(107,0)
  await pilot.act('walk',-1)
  if(pilot.state.access.zone!=='arm')throw Error('The access arm is unavailable.')
}
