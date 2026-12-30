import {landingResult} from './contact-result'
import {Logbook} from './career-book'
import {reviewAim} from './burn-cue'
import {hint,keyProfile} from './keyboard'
import {selector as $} from './platform'
import type {Assessment,Pilot,Reply,Snapshot} from './pilot'

const courses=[
  {name:'Launch watch',label:'Count',brief:'At Sriharikota, stop the countdown while range time keeps running.',
   goals:['Board, confirm ready and start the count','Hold the count before ignition','Wait at least 3 seconds, then release'],
   tip:'Use Hold count and Release hold. Pause freezes both clocks.',keys:'Enter advances each check. H holds and releases.'},
  {name:'Cockpit readiness',label:'Cockpit',brief:'Cross the access arm and take a seat. Open the covers yourself to practise the cabin checks.',
   goals:['Open both covers at the hatch','Enter the crew module','Secure your restraint','Seal the cabin and confirm ready'],
   tip:'Move forward to the hatch. Let each cover finish moving.',keys:'W walks. O operates the covers, F boards and B secures the belt.'},
  {name:'Pad escape',label:'Escape',brief:'The count is held at seven seconds to ignition. Separate the crew while the rocket stays on the pad.',
   goals:['Order and confirm pad escape','Separate the crew module','Descend on the main parachutes','Reach the water safely'],
   tip:'Open Pad escape and confirm twice. Releasing the hold starts the count.',keys:'N opens the panel. Enter selects the highlighted command.'},
  {name:'Orbit insertion',label:'Insertion',brief:'The service module is coasting to apogee. You have both engine commands.',
   goals:['Ignite near zero on the start clock','Cut near zero speed error','Keep both apsides at 380–420 km for one lap'],
   tip:'Use the burn panel. Speed up for the coast and slow down before each command.',keys:'Enter ignites or cuts. 1, 2 and 3 change time scale.'},
  {name:'Crewed rehearsal',label:'Rehearsal',brief:'Take HLVM3 from the last five seconds of countdown to the recovery vessel. Bring everyone home.',
   goals:['Lift off','Verify a full orbit','Use the day-three window and enter','Splash down','Recover all three crew members'],
   tip:'Fly with assistance or take control. Approve the day-three return in orbit. Switch to Recovery team after splashdown.',keys:'R changes steering. N opens return and recovery.'}
]
const reasons:Record<string,string>={
  launched:'The boosters ignited before the exercise was complete. Keep the count on hold until you are ready.',
  scrub:'The range scrubbed the count. Start again and use a temporary hold.',
  assisted:'The flight used assisted boarding or delegated an action. Use the manual controls shown below.',
  'auto-start':'Guidance started the service burn. Keep Manual selected and command ignition yourself.',
  'auto-cut':'Guidance ended the burn. Keep Manual selected and cut the engines yourself.',
  'insertion-outside-band':'The cutoff left an apsis outside 380–420 km. Time ignition near zero, then watch the speed error.',
  'early-return':'This return missed the day-three objective. Select the day-three window in orbit and approve it.',
  escape:'The escape system fired. A separate exercise covers crew escape. Retry for a nominal flight.'
}
const pad=(n:number)=>String(n).padStart(2,'0')

function summary(g:Assessment,f:Snapshot){
  if(g.status==='failed'){
    const orbital=g.reason==='insertion-outside-band'&&f.perigee!==null&&f.apogee!==null
    const actual=orbital?' '+(f.perigee!/1000).toFixed(1)+' / '+(f.apogee!/1000).toFixed(1)+' km.':''
    const aiming=orbital?reviewAim(f):undefined
    return (aiming??reasons[g.reason]??'Flight ended early. '+g.reason.replaceAll('-',' ')+'. Check the flight log for the last events.')+actual
  }
  if(g.status==='active')return g.reason==='short-hold'?
    'Released after '+(g.holdTicks/20).toFixed(2)+' s. Hold again for at least 3 seconds.':courses[g.course-1].brief
  switch(g.course){
    case 1:return 'Count released after '+(g.holdTicks/20).toFixed(2)+' s on hold. The countdown stopped while the range clock continued.'
    case 2:return 'All three seats secured. The pressure hatch and outer cover were latched before the cabin was cleared.'
    case 3:return 'The launcher stayed on the pad. The crew module reached the water'+(f.sea.strike?
      ' at '+Math.abs(f.sea.strike.normal).toFixed(2)+' m/s normal to the surface':'')+'.'
    case 4:return 'Both commands were yours. The unpowered orbit stayed within the band'+
      (f.coastMin!=null&&f.coastMax!=null?' at '+(f.coastMin/1000).toFixed(2)+' to '+(f.coastMax/1000).toFixed(2)+' km':'')+'.'
    case 5:{
      const landing=landingResult(f)
      const duration=f.releaseTick&&g.at?' after '+((Number(g.at)-Number(f.releaseTick))/72000).toFixed(2)+' hours of flight':''
      const range=landing?.centre?' Splashdown was '+landing.centre+' from the zone centre'+
        (landing.forecast?' and '+landing.forecast.distance+' from the burn forecast':'')+'.':''
      return 'All three crew members reached the ship'+duration+'.'+range
    }
    default:throw Error('Missing training exercise.')
  }
}

type Hooks={
  start:(id:number,record?:string)=>void
  allowReport:()=>boolean
  focus:()=>void
  notice:(message:string)=>void
  refresh:()=>void
}

export function career(pilot:Pilot,hooks:Hooks){
  const dialog=$<HTMLDialogElement>('#careerPanel'),openButton=$('#careerOpen')
  const list=$('#careerList'),back=$('#courseBack'),go=$<HTMLButtonElement>('#courseStart')
  const again=$('#courseAgain'),warning=$('#courseWarning'),goals=$('#courseGoals')
  const book=new Logbook(pilot.state.model)
  const menu=$('#menu'),brand=$('#menu span'),title=brand.textContent
  let current=0,grade:Assessment|undefined,selection=1,confirm=false,live=false
  let epoch=0,report=false,alerted=false,lastEvent=-1
  function identity(){
    const counter=$('#careerCount')
    counter.hidden=!book.qualified
    counter.textContent=book.qualified+'/5'
    menu.classList.toggle('training',!!current)
    brand.textContent=current&&grade?courses[current-1].label+' · '+grade.done+'/'+grade.total:title
    menu.title=current?'Flight menu · Astronaut career · Escape':'Flight menu · Escape'
  }
  identity()
  const buttons=courses.map((course,index)=>{
    const b=document.createElement('button')
    b.dataset.course=String(index+1)
    const number=document.createElement('span'),name=document.createElement('strong'),state=document.createElement('small')
    number.textContent=pad(index+1)
    name.textContent=course.name
    b.append(number,name,state)
    b.onclick=()=>select(index+1)
    list.append(b)
    return {b,state,course}
  })
  function select(id:number,reset=false){
    selection=id
    confirm=reset
    const recent=book.recent(id),g=recent?.grade,passed=g?.status==='passed',failed=g?.status==='failed'
    const earned=!!book.award(id),same=live&&current===id,locked=id>book.qualified+1
    const next=passed&&id<courses.length,course=courses[id-1]
    for(const [i,{b,state,course:c}] of buttons.entries()){
      const qualified=i<book.qualified,later=i>book.qualified
      const last=book.recent(i+1)?.grade.status
      const label=qualified?'Qualified':later?'Locked':last==='failed'?'Retry':last?'In progress':'Available'
      state.textContent=label
      b.classList.toggle('earned',qualified)
      b.classList.toggle('later',later)
      b.setAttribute('aria-pressed',String(i+1===id))
      b.setAttribute('aria-label',pad(i+1)+' · '+c.name+' · '+label)
    }
    $('#courseProgress').textContent=book.qualified+' of 5 qualified'
    $('#courseDetail').classList.toggle('earned',!!passed)
    $('#courseCode').textContent=pad(id)+' / '+(reset?'Restart':locked?'Preview':passed?'Qualified':failed?'Debrief':g?'In progress':'Briefing')
    $('#courseName').textContent=course.name
    $('#courseSummary').textContent=recent?.detail??course.brief
    goals.replaceChildren(...course.goals.map((text,i)=>{
      const li=document.createElement('li')
      li.textContent=text
      if(i<(g?.done??0)){
        li.className='done'
        li.setAttribute('aria-label','Complete. '+text)
      }else if(!locked&&i===(g?.done??0))li.setAttribute('aria-current','step')
      return li
    }))
    $('#courseTip').textContent=locked?'Qualify in '+courses[id-2].name+' to continue. You can fly any phase outside career.':
      passed?next?'Next flight · '+courses[id].name:'Five qualifications earned. Fly any exercise again or continue this mission.':
      course.tip+(keyProfile().letters?' '+hint(course.keys):'')
    back.textContent=live?'To flight':'Back'
    warning.hidden=!book.warning
    warning.textContent=book.warning?book.warning+' New progress lasts only in this tab.':''
    $('#courseNote').textContent=reset?'Replace this attempt? Earned qualifications stay in your logbook.':
      earned&&!passed?'Your previous qualification is safe.':
      book.warning?'Training in this tab only.':live?'Clock stopped. Resume your saved exercise from Career.':'Fictional training. Each objective saves in this browser.'
    again.hidden=!recent||!!failed||!!locked||passed&&!next
    again.textContent=reset?'Cancel':passed?'Retry':'Start over'
    go.disabled=locked
    go.textContent=reset?'Confirm restart':locked?'Locked':next?'Next exercise':passed||failed?'Retry exercise':
      same?'Return to flight':recent?'Resume exercise':'Start exercise'
  }
  function show(inFlight:boolean){
    report=false
    live=inFlight
    select(current||book.resumeCourse())
    if(!dialog.open)dialog.showModal()
    dialog.scrollTop=0
    go.focus({preventScroll:true})
  }
  back.onclick=()=>dialog.close()
  dialog.addEventListener('close',()=>{if(!dialog.open)hooks.focus()})
  again.onclick=()=>{select(selection,!confirm);go.focus()}
  go.onclick=()=>{
    if(go.disabled)return
    const row=book.recent(selection),status=row?.grade.status
    if(!confirm&&status==='passed'&&selection<5){select(selection+1);return}
    dialog.close()
    if(!confirm&&live&&current===selection&&status==='active')return
    hooks.start(selection,!confirm&&status==='active'?row?.record:undefined)
  }
  dialog.onkeydown=e=>{
    if(e.key==='F5'||e.repeat&&e.key==='Enter'){e.preventDefault();return}
    if(e.ctrlKey||e.metaKey||e.altKey)return
    const delta=['ArrowRight','ArrowDown'].includes(e.key)?1:['ArrowLeft','ArrowUp'].includes(e.key)?-1:0
    if(delta){
      e.preventDefault()
      select((selection+delta+4)%5+1)
      buttons[selection-1].b.focus()
    }
  }
  openButton.onclick=()=>show(false)

  // Hold the next tick as soon as we can show a debrief. Open it only
  // after the frame with the qualifying action reaches the flight display.
  const due=()=>report&&!dialog.open&&hooks.allowReport()
  function present(){
    if(due())show(true)
  }
  async function assess(save=false){
    if(!current||grade&&grade.status!=='active')return
    const id=current,start=epoch
    const r=await pilot.run('career '+id)
    if(epoch!==start)return
    if(!r.career||r.career.course!==id||r.career.total!==courses[id-1].goals.length)
      throw Error('Rebuild the flight core to enable astronaut career.')
    const g=r.career
    const checkpoint=save||!grade||grade.done!==g.done||grade.reason!==g.reason||grade.status!==g.status
    grade=g
    lastEvent=r.state.events
    if(!checkpoint)return
    book.update(r,summary(g,r.state))
    if(book.warning&&!alerted){hooks.notice(book.warning+' New progress lasts only in this tab.');alerted=true}
    identity()
    hooks.refresh()
    if(g.status!=='active')report=true
  }
  function enter(id:number){
    ++epoch
    current=id
    grade=undefined
    lastEvent=-1
    report=false
    identity()
    return assess(true)
  }
  function needsCheck(r:Reply){
    return current&&grade?.status==='active'&&!r.career&&!r.preparation&&!r.replayEnd&&r.state.events!==lastEvent
  }
  function guide(f:Snapshot){
    if(grade?.status!=='active')return
    if(current===1&&f.phase==='countdown'&&!f.range.manual){
      if(f.hold){
        const held=(Number(f.tick)-Number(f.range.heldSince??f.tick))/20
        return held>=3?'Hold complete. Release the count now.':'On hold · '+held.toFixed(2)+' / 3.00 s. Keep the clock running.'
      }
      return grade.reason==='short-hold'?summary(grade,f):'Hold count before ignition, wait 3 seconds and release.'
    }
    if(current===2&&!f.boarded&&f.access.zone==='hatch'&&f.access.sealed&&!f.access.door)
      return 'Open the covers first. Assisted boarding skips your restraint check.'
    if(current===5&&f.phase==='orbit'&&!f.home.armed)return 'Open Return to Earth. Select the day-three window and approve it.'
  }
  return {enter,assess,show,present,guide,needsCheck,open:()=>dialog.open||due(),active:()=>current,
    report:()=>{
      const state=pilot.state
      const view={qualified:book.qualified,course:current,...grade}
      if(current===1&&grade?.status==='active'&&state.hold&&state.range.heldSince!==null)
        view.holdTicks=Number(state.tick)-Number(state.range.heldSince)
      return view
    }}
}
