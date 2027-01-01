import {selector as $} from './platform'
import {hint,shortcutList} from './keyboard'
import type {Snapshot} from './pilot'
import {desktopAscent} from './ascent-layout'
import './flight-school.css'

type Step='start'|'count'|'hold'|'steer'|'release'|'map'|'coast'|'fast'|'direct'|'auto'|'manual'|'stage'
type Row=[string,string]
type Lesson=[string,string,string?]

function lesson(step:Step,f:Snapshot):Lesson{
  switch(step){
    case 'start':return f.phase==='countdown'&&!f.hold&&f.authority===1&&!f.pilot?.manualStages?
      ['Ready for liftoff','You steer. Staging is automatic.','Start countdown · Space']:
      ['Flight paused','The clock stops while you look around.','Resume · Space']
    case 'count':return ['Watch for liftoff',f.authority?'Steering unlocks at liftoff.':'Autopilot will steer after ignition.']
    case 'hold':return ['Countdown on hold',f.range.manual?'The flight director must release the hold.':hint('Release the hold when ready · H')]
    case 'steer':return ['Try a small turn',hint('Lower the nose with ↑ · W')]
    case 'release':return ['Release the controls','Let go to return to the guided path.']
    case 'map':return ['Turn complete','Check your projected path.','Open orbit map · 4']
    case 'coast':return ['Watch the climb',f.attached&3?'The boosters separate automatically.':'The upper stage builds horizontal speed.','Request 10× time · 2']
    case 'fast':return [f.rate>1?'Time accelerated':'Speed limited','Return to normal time to practise steering.','Normal time · 1']
    case 'direct':return ['Direct steering','Let go to keep your new aim. Select Direct to switch to autopilot.']
    case 'auto':return ['Autopilot is steering','Select Take control to steer again.']
    case 'manual':return ['Manual staging','Watch for the next stage button. Its name tells you what will happen.']
    case 'stage':return ['Stage ready','Press Enter or tap the stage button below.']
  }
}

// Describe the current objective without assuming a successful burn.
export function schoolGoal(f:Snapshot,mode:string){
  if(mode==='map')return 'The coast line shows where the vehicle would go without another burn. Return to flight to steer.'
  if(f.mobility)return 'Push off to move through the cabin. Catch a grip to stop.'
  if(f.entry.canBank)return 'Bank the capsule to turn its lift sideways. Watch the predicted landing point change.'
  if(f.upper)return 'The upper stage builds horizontal speed. '+(f.upper.manual?
    'Cut the engine as speed error reaches zero.':'Guidance handles engine cutoff. Watch the high point of the orbit rise.')
  if(f.phase==='transfer'&&f.insertion)return 'Coast toward the high point of the orbit. '+(f.insertion.manual?
    'Start the burn when the ignition timer reaches zero.':'The next burn raises the low point of the orbit.')
  if(f.phase==='circularizing')return 'Watch the low point rise. The aim is to keep both ends of the orbit inside the target band.'
  if(f.phase==='qualifying')return 'The engines are off. Complete one lap inside the target band to verify the orbit.'
  if(f.phase==='orbit'&&f.home.window?.pending)return f.home.window.consent?
    'A timed return is scheduled. The clock slows as the spacecraft turns for the burn.':
    'Review the landing estimate and confirm the return when ready.'
  if(f.phase==='orbit'&&!f.home.armed)return f.manoeuvre?.running?
    'Watch the burn progress. Cutting early changes the resulting orbit.':
    'First orbit verified. Try steering the capsule, move through the cabin or open the return plan.'
  if(f.phase==='ascent'&&f.pilot){
    if(f.pilot.manualStages)return 'Wait for the next stage button. Press it when ready to separate or ignite.'
    if(f.authority===1)return 'Make short steering inputs. Release to let guidance bring the nose back on course.'
    return f.authority?'Direct steering holds your aim after you release. Watch the pitch guide.':'Autopilot is steering. Choose Take control to fly.'
  }
  if(f.phase==='afloat')return 'Open return and recovery. Choose Recovery team to bring the crew aboard the ship.'
  if(f.phase==='recovered')return 'All three crew members are aboard. Review the log or replay your flight.'
  if(f.phase==='countdown')return 'Wait for the countdown to reach zero. The steering controls unlock at liftoff.'
  if(f.phase==='pad'&&mode==='walk')return 'Follow the arrows to the lift. Turn toward the capsule when you reach the top.'
  return ''
}

export function cruising(f:Snapshot){
  return f.role===1&&!f.mobility&&(
    f.phase==='transfer'&&!!f.insertion&&!f.insertion.manual&&!f.authority||
    f.phase==='qualifying'||f.phase==='orbit'&&!f.home.armed&&!f.manoeuvre?.running&&!f.coastEnd&&f.steering.mode!=='hold')
}

// Lessons respond to the same observed pilot state for a touch, key or stick.
// Progress belongs to this view and never changes the recorded simulation.
export function flightSchool(run:()=>void,map:()=>void,rate:(value:number)=>void){
  const root=$('#lesson'),go=$<HTMLButtonElement>('#lessonGo')
  const title=$('#lessonTitle'),detail=$('#lessonDetail'),help=$('#howTo')
  const hud=$('#hud'),panel=$('#piloting'),view=$('#lessonMap'),full=$('#fullPanel')
  view.onclick=()=>map()
  const cruise=$<HTMLButtonElement>('#cruise')
  cruise.onclick=()=>rate(cruise.dataset.fast==='true'?1:1000)
  let enabled=false,steered=false,mapped=false
  const reset=(active:boolean)=>{
    enabled=active
    steered=mapped=false
    delete root.dataset.step
  }
  function sync(f:Snapshot,inMap:boolean,available:boolean){
    if(help.hidden===available)help.hidden=!available
    const p=f.pilot
    if(enabled&&inMap&&available&&steered)mapped=true
    const early=!!p&&(f.phase==='countdown'||f.phase==='ascent')&&!p.staged&&(!panel.hidden||inMap)
    const later=enabled&&available&&cruising(f)
    const compact=enabled&&available&&f.role===1&&(early||later||!!f.upper||!!f.insertion)
    const fast=f.requested>=1000||f.phase==='orbit'
    const offer=later&&!inMap&&!f.paused&&!$('#procedure').hidden&&(f.phase!=='orbit'||f.requested>1)
    if(cruise.hidden===offer)cruise.hidden=!offer
    if(offer&&cruise.dataset.fast!==String(fast)){
      cruise.dataset.fast=String(fast)
      cruise.textContent=fast?'Normal time · 1':'Fast forward · 3'
      cruise.setAttribute('aria-keyshortcuts',fast?'1':'3')
      cruise.title=fast?'Return to normal speed':'Request up to 1000×. The flight computer can limit speed.'
    }
    const quick=available&&early&&desktopAscent(f)&&(inMap||hud.classList.contains('ascentDeck'))
    const showMap=compact||quick
    if(view.hidden===showMap)view.hidden=!showMap
    if(full.hidden===compact)full.hidden=!compact
    const nextView=inMap?'Flight':'Map'
    if(showMap&&view.textContent!==nextView)view.textContent=nextView
    const active=compact&&early&&!inMap
    hud.classList.toggle('learning',active)
    if(root.hidden===active)root.hidden=!active
    if(!active||!p)return
    const moving=p.stick.some(v=>v!==0)
    if(moving&&f.authority===1)steered=true
    const step:Step=f.paused?'start':f.hold?'hold':f.phase==='countdown'?'count':
      p.manualStages?(p.ready==='none'?'manual':'stage'):
      !f.authority?'auto':f.authority===2?'direct':f.requested>1?'fast':
      moving?'release':!steered?'steer':!mapped?'map':'coast'
    const [heading,description,label]=lesson(step,f)
    const docked=desktopAscent(f)&&f.phase==='countdown'
    const action=docked?label?.split(' · ')[0]:label
    go.title=docked&&label?label:''
    if(root.dataset.step!==step)root.dataset.step=step
    if(title.textContent!==heading)title.textContent=heading
    if(detail.textContent!==description)detail.textContent=description
    if(go.hidden===!!action)go.hidden=!action
    if(go.textContent!==(action??''))go.textContent=action??''
  }
  go.onclick=()=>{
    switch(root.dataset.step){
      case 'start':run();break
      case 'map':map();break
      case 'coast':rate(10);break
      case 'fast':rate(1);break
    }
  }
  return {sync,reset,active:()=>enabled}
}

// Show only controls owned by the current view. Advanced bindings stay in
// the existing settings so there is still one key profile across the game.
export function instructions(f:Snapshot,mode:string,body:HTMLElement){
  const rows:Row[]=[]
  const add=(keys:string,action:string,touch='')=>rows.push([shortcutList(keys)||touch,action])
  let title='Flight'
  if(['failed','scrub','recovered'].includes(f.phase)){
    title='Flight review'
    add('F6','Open the flight log')
    add('F8','Review this flight')
  }else if(f.yard?.live){
    title='Ground crew'
    add('Enter','Check or start the next job')
    add('H','Hold or resume work','Hold')
    add('D','Delegate or take back a job','Delegate')
  }else if(f.prep){
    title='Crew preparation'
    add('Enter','Continue the current task')
  }else if(f.mobility){
    title='Inside the capsule'
    add('X','Switch between seat and cabin','View')
    add('W S','Push up or down')
    add('A D','Move along the rail')
    add('F','Catch a grip')
    add('B','Return to your seat')
  }else if(mode==='map'){
    title='Orbit map'
    add('4','Return to the flight camera to steer')
    add('Home','Reset the map view')
  }else if(mode==='walk'||f.field){
    title='On foot'
    add('W S','Move forward or back','↑ ↓')
    if(shortcutList('A D'))add('A D','Step left or right')
    add('T','Turn around','Turn')
    add('Enter','Use the highlighted action')
  }else if(f.entry.canBank){
    title='Atmospheric entry'
    add('Q E','Bank left or right','Left Right')
    add('R','Level the capsule','Level')
  }else if(f.pilot&&f.role===1){
    const p=f.pilot
    title=f.authority===1?'Assisted steering':f.authority===2?'Direct steering':'Autopilot'
    if(f.phase==='countdown')add('H','Hold or release the countdown','Hold')
    if(f.authority){
      add('W S','Pitch the nose down or up','↑ ↓')
      add('A D','Turn left or right','← →')
      add('Q E','Roll left or right','↶ ↷')
    }
    add('R',f.authority===1?'Switch to direct steering':f.authority===2?'Hand steering to autopilot':'Take assisted control',
      $('#authority').textContent||'Mode')
    if(!p.staged){
      add('V',p.manualStages?'Let the computer stage':'Take over staging','Stages')
      if(p.manualStages)add('Enter','Stage when the button appears')
    }
  }else if(f.steering.active&&!f.home.armed&&!f.manoeuvre?.running&&f.role===1){
    title='In orbit'
    if(f.steering.mode==='hold'){
      add('W S','Pitch up or down on Nav','↑ ↓')
      add('A D','Turn left or right','← →')
      add('Q E','Roll left or right','↶ ↷')
    }
    add('R',f.steering.mode==='hold'?'Release attitude hold':'Hold this attitude and steer')
    add('G','Open the attitude display','Attitude')
    if(f.canUnbuckle)add('B','Leave your seat','Unbuckle')
    if(!$('#planOrbit').hidden)add('V','Plan an orbit change','Burn')
  }else if(!$('#primary').hidden){
    add('Enter',$('#primary').textContent?.split(' · ')[0]||'Continue')
  }
  const burn=f.upper??f.insertion
  if(burn&&!$('#serviceBurn').hidden&&(mode!=='map'||$('#orbit').dataset.detail==='burn')){
    add('V',burn.manual?'Let guidance time the burn':'Take over engine timing','Burn')
    if(burn.manual)add('Enter',$('#burnFire').textContent?.split(' · ')[0]||'Command engine')
  }
  if(!$('#launchReadings').hidden&&!$('#instruments').hidden&&f.role===1){
    add('5 6 7 8','Flight, fuel, orbit or navigation')
  }
  if(f.returnDesk&&!f.yard?.live&&!f.mobility)add('N',f.releaseTick===null?'Pad escape':'Return and recovery','Return')
  const group=(heading:string,lines:Row[])=>{
    const h=document.createElement('h3'),list=document.createElement('dl')
    h.textContent=heading
    body.append(h,list)
    for(const [keys,action] of lines){
      const item=document.createElement('div'),dt=document.createElement('dt'),dd=document.createElement('dd')
      dt.textContent=keys||'On screen'
      dd.textContent=action
      item.append(dt,dd)
      list.append(item)
    }
  }
  if(rows.length)group(title,rows)
  const common:Row[]=[]
  if(!['failed','scrub','recovered'].includes(f.phase)){
    common.push(['Space','Pause or resume'])
    if(!f.mobility)common.push(['1 2 3','Normal, fast or fastest available time'])
  }
  if(!f.yard?.live&&!f.prep&&!f.mobility&&!f.field){
    if(mode!=='map')common.push(['4','Open the orbit map'])
    if(f.boarded)common.push([shortcutList('X')||'Camera','Cockpit or exterior'])
  }
  common.push(['Drag','Look around'],['F2','Photo and video'],['Esc','Flight menu'])
  group('Time and view',common)
}
