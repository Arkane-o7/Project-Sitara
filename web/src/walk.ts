import type {Cameras} from './cameras'
import type {Pilot,Snapshot,Command} from './pilot'

export function route(f:Snapshot):[string,string,string?,Command?] {
  const {zone,feet:[,,height],direction}=f.access
  const level=height.toFixed(1)+' m above deck'
  if(direction!==0) return [level,direction===1?'Going up. Turn around to face the crew arm.':'Going down to the launch deck.']
  if(zone==='lift')return [level,height>0?'Exit toward the capsule or ride down.':'Turn to face the route back to the capsule.',
    height>0?'Ride down · F':'Ride up · F','use']
  if(zone==='hatch'){
    if(f.access.door)return ['Access covers',`${f.access.door>0?'Opening':'Closing'} · ${Math.round(f.access.travel*100)}% open`]
    return f.access.sealed?['At the hatch','Board with assistance or open the covers to work through the checklist.','Board crew · F','use']:
      ['Passage clear','Enter the capsule and take your seat.','Enter capsule · F','use']
  }
  if(height>0)return ['Crew access arm','Cross the bridge to the capsule. Hold ↑ to walk or use WASD.']
  return ['Launch deck','Follow the arrows into the lift. Hold ↑ to walk or use WASD.']
}

export function walking(cameras:Cameras,pilot:Pilot,send:(key:Command,value?:number)=>unknown){
  const held=new Set<string>()
  let last=-1
  function drive(){
    const access=pilot.state?.access
    if(!access || pilot.state.paused)return
    if(access.direction || !access.sealed || pilot.state.boarded){last=-1;held.clear();return}
    const delta=(a:string,b:string)=>Number(held.has(a))-Number(held.has(b))
    const dx=delta('d','a'),dy=delta('w','s')
    const move=cameras.mode==='walk'&&(dx||dy)
    const theta=(Math.atan2(dx,dy)-cameras.yaw)*180/Math.PI
    const angle=move?(Math.round(theta*2)/2%360+360)%360:-1
    if(last!==angle){last=angle;send('walk',angle)}
  }
  function turn(){
    cameras.yaw+=Math.PI
    cameras.tilt=-.087
    drive()
  }
  function stop(){
    held.clear()
    drive()
  }
  function press(key:string){
    if(cameras.mode!=='walk')return false
    if(['w','a','s','d'].includes(key)){
      held.add(key)
      drive()
    }else if(key==='t')turn()
    else if(key==='f'){stop();send('use')}
    else return false
    return true
  }
  function release(key:string){
    if(held.delete(key))drive()
  }
  addEventListener('keyup',e=>release(e.key.toLowerCase()))
  addEventListener('blur',stop)
  document.querySelector<HTMLButtonElement>('#turnaround')!.onclick=turn
  for(const [id,key] of [['forward','w'],['back','s']]){
    const b=document.querySelector<HTMLButtonElement>('#'+id)!
    b.onpointerdown=e=>{
      e.preventDefault()
      b.setPointerCapture(e.pointerId)
      press(key)
    }
    b.onlostpointercapture=()=>release(key)
    b.onkeydown=e=>{if(e.key===' '||e.key==='Enter'){e.preventDefault();press(key)}}
    b.onkeyup=e=>{if(e.key===' '||e.key==='Enter')release(key)}
    b.onblur=()=>release(key)
  }
  return {drive,press,stop}
}
