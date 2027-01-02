import './flight.css'
import {titleMenu} from './title-menu'
import {menuEntry} from './menu-entry'
import {describeAim} from './flight-cues'
import {describeEntry} from './entry-cue'
import {describeBurn} from './burn-cue'
import {cockpitKeys} from './bezel'
import {entryBank} from './entry-bank'
import {landingResult} from './contact-result'
import {touchdown} from './touchdown'
import {launchInstruments} from './launch-instruments'
import {flightCapture} from './flight-capture'
import {retryBurn,retryUpper,serviceBurn} from './insertion'
import {piloting,quickFlight} from './piloting'
import {flightSchool,instructions,schoolGoal,cruising} from './flight-school'
import {decodeKey,studyRangeExit,guardHold,hint as keyHint,instruction,keyProfile} from './keyboard'
import {installKeyHints,keyboardPanel} from './keyboard-panel'
import {controller,type Context} from './controller'
import type {PadAction} from './gamepad'
import {controllerPanel} from './controller-panel'
import {meter,formatDuration} from './return-controls'
import {readiness} from './readiness'
import {returnConsole} from './return-panel'
import {orbitalGuide} from './guide'
import {orbitalRadio} from './radio'
import {mobility} from './mobility'
import {cabinSystems} from './systems'
import {Timeline} from './timeline'
import './study.css'
import {orbitBurn} from './manoeuvre'
import {coastPanel} from './coast'
import {orbitalMap} from './orbital'
import {missionControl,remoteRole} from './control'
import type {Study} from './study'
import {Pilot, type Command, type PhaseCard} from './pilot'
import {phases} from './starter'
import {career} from './career'
import './career.css'
import {Checkpoints,checkpointName,rangeTime} from './checkpoints'
import {sound} from './sound'
import {flightCues} from './flight-sounds'
import {isCabin as inside,portrait} from './cabin-lens'
import {openWorld} from './world'
import {type CameraName,serviceView,flightView,carrier,signal,nextFlight,recoveryShot} from './cameras'
import {instruments,separation,label,task,time} from './telemetry'
import {armStart,route,walking} from './walk'
import {preparation} from './preparation'
import {travelViews} from './transport'
import {surveyPlan,surveyCard,centreSurvey,nextPoint} from './field'
import {visits,firstIndex,firstCard} from './first'
import {low,selector as $,options,problem,fullscreen,openingMark} from './platform'

import {slot,version,saveLocal} from './recording-data'
import {flightFiles} from './flight-files'

const pilot=new Pilot()
const manual=options.has('manual')
let motion=!matchMedia('(prefers-reduced-motion: reduce)').matches
const canvas=$<HTMLCanvasElement>('canvas')
const camera=$<HTMLSelectElement>('#camera'),rate=$<HTMLSelectElement>('#rate')
const drawer=$<HTMLDialogElement>('#drawer'),body=$('#body')
const hud=$('#hud'),home=$('#home'),primary=$<HTMLButtonElement>('#primary')
const hidden=(node:HTMLElement,value:boolean)=>{if(node.hidden!==value)node.hidden=value}
function text(css:string,s:string) {
  const node=$(css)
  if(node.textContent!==s)node.textContent=s
}
function launchGuide(show:boolean){
  const guide=$('#launchGuide')
  guide.hidden=!show
  if(!show)return
  const touch=matchMedia('(pointer:coarse)').matches||!keyProfile().letters
  const labels=touch?['↑','↓','←','→','↶','↷']:['W','S','A','D','Q','E'].map(key=>keyHint(key))
  guide.querySelectorAll('kbd').forEach((node,i)=>{node.textContent=labels[i]})
}
const launchLights=(view:'seat'|'cabin'|'chase')=>text('#loadingMessage',{
  seat:'Preparing the cockpit…',cabin:'Preparing the crew view…',chase:'Preparing the launch pad…'
}[view])
let noticeTimer=0, noticeTick:number|undefined, pauseNotice=false
const hideConfirmation=()=>{
  const toast=$('#notice')
  if(!toast.hidden&&toast.dataset.saved==='true')toast.hidden=true
}
addEventListener('keydown',hideConfirmation,true)
addEventListener('keydown',guardHold,true)
addEventListener('pointerdown',hideConfirmation,true)
function notice(message:unknown,lifetime?:'event'|'saved'|'media'|'paused') {
  const content=message instanceof Error?message.message:String(message)
  if(drawer.open){
    const warning=body.querySelector('[role="alert"]')??document.createElement('p')
    warning.textContent=content
    warning.setAttribute('role','alert')
    body.prepend(warning)
    drawer.scrollTop=0
    return
  }
  pauseNotice=lifetime==='paused'
  $('#notice').dataset.saved=String(lifetime==='saved')
  $('#notice').dataset.media=String(lifetime==='media')
  noticeTick=lifetime&&lifetime!=='media'?Number(pilot.state.tick):undefined
  text('#notice',content)
  $('#notice').hidden=false
  clearTimeout(noticeTimer)
  noticeTimer=window.setTimeout(()=>{$('#notice').hidden=true},4200)
}
function stored(key=slot){
  try {return localStorage.getItem(key)}catch{return null}
}

function keepRecording(record:string){
  try{saveLocal(slot,record)}
  catch(error){
    if(error instanceof DOMException)
      throw Error('Device storage is unavailable. Use Flight files to download a copy.')
    throw error
  }
}

async function start(){
  const audio=sound(options,notice)
  audio.interactive()
  audio.ambience('console')
  const keyHints=installKeyHints()
  const entry=menuEntry()
  const motionButton=$('#motion')
  function setMotion(value:boolean){
    motion=value
    motionButton.dataset.still=String(!motion)
    motionButton.textContent=motion?'Pause animation':'Play animation'
  }
  setMotion(motion)
  matchMedia('(prefers-reduced-motion: reduce)').addEventListener('change',e=>setMotion(!e.matches))
  const lab=$<HTMLAnchorElement>('#explore')
  const labOptions=new URLSearchParams()
  if(low)labOptions.set('quality','low')
  if(options.get('backend')==='gl')labOptions.set('backend','gl')
  lab.search=labOptions.toString()
  if(options.has('mute'))labOptions.set('mute','1')
  $<HTMLAnchorElement>('#hangarOpen').search='parts&'+labOptions.toString()
  $<HTMLAnchorElement>('#historyOpen').search=labOptions.toString()
  $('#resume').hidden=!stored()
  const interactive=!options.has('practice')&&!options.has('shot')&&options.get('fly')!=='1'
  const read=pilot.run('read')
  // Keep this promise observed even if loading the renderer itself fails.
  void read.catch(()=>{})
  const scene=await openWorld(canvas,pilot,interactive?read:undefined).catch(e=>{
    entry.failure('the 3D scene',e)
  })
  if(!scene)return
  const world=scene
  const closeOpening=interactive&&!pilot.state?entry.browse(world.opening,()=>motion,setMotion,launchGuide):undefined
  try{await read}catch(e){
    closeOpening?.()
    entry.failure('the simulator',e)
    return
  }
  const front=closeOpening?.()
  const playFlightCue=flightCues(audio.cue)
  const readingsPanel=launchInstruments(pilot,canvas)
  const checkpoints=new Checkpoints(pilot.state.model,notice)
  const choosingCheckpoint=():boolean=>training.open()||drawer.open&&drawer.dataset.panel==='checkpoints'
  type Choice=CameraName|'cinematic'
  const crewAngles=Array.from(camera.querySelectorAll<HTMLOptionElement>('#crewAngles option'))
  const cameraNames=Array.from(camera.options,x=>x.value).filter(n=>n!=='cinematic'&&n!=='engineer'&&!portrait(n)) as CameraName[]
  function nextCrewAngle(){
    const index=crewAngles.findIndex(o=>o.value===world.cameras.mode)
    const next=crewAngles[(index+1)%crewAngles.length]
    if(!next.disabled)setCamera(next.value as CameraName)
  }
  let directed=false,cleanStart=false
  const driver=pilot.native?'Native core · Development':'WebAssembly'
  let composing=false
  let onTitle=true,display=true,elapsed=front?.age??0,fraction=0,manualTicks=0,busy=false,beginning=false
  let previous=performance.now(),waveClock:number|undefined
  let study:Study|undefined,inspecting=false
  let command:Command|undefined
  let confirmFault=false
  let current=''
  let actions=Promise.resolve()
  const queue=(action:()=>Promise<unknown>)=>{
    actions=actions.then(async()=>{await action()}).catch(notice)
    return actions
  }
  // A completed order may enqueue an assessment. Finish its follow-up
  // before handing a matching frame to a deterministic capture or test.
  async function settleOrders(){
    let last
    do{last=actions;await last}while(actions!==last)
  }
  const replay=new Timeline(pilot,queue)
  const lens=$<HTMLSelectElement>('#workView')
  const focusGround=(index:number)=>{
    world.cameras.workView=index
    lens.selectedIndex=index
    world.cameras.reset()
    audio.reset()
  }
  lens.onchange=()=>{focusGround(lens.selectedIndex);canvas.focus()}
  let step=0
  const ground=readiness(pilot,queue,()=>replay.active,notice)
  // Recalculate only when the viewport or a panel changes size.
  const readings=$('#groundReadings'),orders=$('#groundWork')
  function measureGround(){
    world.cameras.workWindow=innerWidth<=660&&innerHeight>innerWidth&&
      readings.offsetHeight&&orders.offsetHeight?{
        top:readings.getBoundingClientRect().bottom/innerHeight,
        bottom:orders.getBoundingClientRect().top/innerHeight
      }:undefined
  }
  const crewView=$<HTMLSelectElement>('#crewView')
  const crewControls=$('#crewPanel'),crewSeats=$('#suitRoster')
  const suitViews=Array.from(crewView.options,o=>o.text)
  let viewSet=''
  function focusCrew(n:number){
    crewView.selectedIndex=n
    world.cameras.crewView=n
    world.cameras.reset()
  }
  crewView.onchange=()=>{focusCrew(crewView.selectedIndex);canvas.focus()}
  function frameCrew(){
    const camera=world.cameras
    if(crewControls.hidden||hud.hidden){camera.crewWindow=undefined;return}
    const a=crewSeats.getBoundingClientRect(),b=crewControls.getBoundingClientRect()
    const portrait=matchMedia('(max-width:680px) and (orientation:portrait)').matches
    camera.crewWindow=portrait?
      {top:crewSeats.hidden?65/innerHeight:a.bottom/innerHeight,bottom:b.top/innerHeight,left:0,right:1}:
      {top:0,bottom:1,left:a.right/innerWidth,right:b.left/innerWidth}
  }
  const fitPanels=new ResizeObserver(frameCrew)
  for(const p of [crewControls,crewSeats,hud])fitPanels.observe(p)
  addEventListener('resize',frameCrew)
  const visitNote=$('#procedure'),visitHead=$('.clock'),visitData=$('#instruments')
  function measureSite(){
    if(!hud.classList.contains('visiting')||hud.hidden)return
    const upper=innerWidth<=600&&innerHeight>=innerWidth?visitData:visitHead
    world.cameras.siteWindow={
      top:upper.getBoundingClientRect().bottom/innerHeight,
      bottom:visitNote.getBoundingClientRect().top/innerHeight
    }
  }
  const sceneEdges=new ResizeObserver(measureSite)
  for(const node of [visitHead,visitData,visitNote])sceneEdges.observe(node)
  addEventListener('resize',measureSite)
  const panels=new ResizeObserver(measureGround)
  panels.observe(readings)
  panels.observe(orders)
  addEventListener('resize',measureGround)
  const starts=phases(pilot,(card,cinema)=>void queue(()=>begin(null,false,card,cinema)))
  const training=career(pilot,{
    notice,refresh,
    allowReport:()=>!beginning&&!onTitle&&display&&!composing&&!capture.recording()&&!inspecting&&
      !replay.active&&!replay.pending&&!desk.visible()&&!document.querySelector('dialog[open]'),
    focus:()=>{if(!onTitle&&!beginning)canvas.focus({preventScroll:true})},
    start:(id,record)=>{void queue(async()=>{
      let card:PhaseCard|undefined
      if(!record&&(id===3||id===4)){
        const launch=id===3?8:12
        card=(await pilot.run('starts')).starts?.find(c=>c.id===launch)
        if(!card)throw Error('Rebuild the flight core to enable this exercise.')
      }
      if(!await begin(record,false,card,false,!record&&id===5,id))training.show(!onTitle)
    })}
  })
  const act=(name:Command,value=0)=>queue(async()=>{
    if(replay.active)return
    await pilot.act(name,value)
    if(name==='role'&&value!==1)await receiverView()
  })
  const float=mobility(pilot,act,canvas,world.cameras,mode=>setCamera(mode),()=>!motion,message=>notice(message,'event'))
  const burn=serviceBurn(pilot,act,canvas)
  const bank=entryBank(pilot,queue,canvas)
  const landed=touchdown(pilot,openReplay)
  const helm=piloting(pilot,act,()=>!composing&&!onTitle&&!beginning&&!inspecting&&!drawer.open&&!desk.visible()&&
    !replay.active&&!replay.pending&&!pilot.state.mobility&&world.cameras.mode!=='map'&&!document.querySelector('dialog[open]'))
  const school=flightSchool(
    ()=>{if(pilot.state.paused)void act('resume');canvas.focus()},
    ()=>{setCamera(world.cameras.mode==='map'?globe.back():'map');canvas.focus()},
    value=>{void act('rate',value);canvas.focus()}
  )
  $('#fullPanel').onclick=()=>{
    school.reset(false)
    refresh()
    canvas.focus({preventScroll:true})
  }
  async function centreStick(){
    if(replay.active)return
    if(pilot.state.pilot?.stick.some(x=>x!==0))await pilot.act('stick',0)
    if(pilot.state.steering.stick?.some(x=>x!==0))await pilot.act('slew',0)
  }
  const departure=preparation(()=>pilot.state,act,()=>canvas.focus(),()=>setCamera('walk'))
  const homeward=returnConsole(pilot,queue,log,review,audio.toggle,async():Promise<void>=>desk.fromRecovery(),previewReturn,school.active)
  const systems=cabinSystems(pilot,act)
  const guide=orbitalGuide(pilot,act,mode=>setCamera(mode,{yaw:0,tilt:0,zoom:1}),systems.show,audio.toggle)
  const radio=orbitalRadio(pilot,act,notice,async()=>{
    let saved=''
    await queue(async()=>{
      const {save}=await pilot.run('save')
      if(save){keepRecording(save);saved='Flight saved on this device.'}
    })
    return saved||'Could not save. Check device storage.'
  },review,async():Promise<void>=>desk.fromRadio())
  const foot=walking(world.cameras,pilot,act,()=>!replay.active&&!replay.pending,()=>keyProfile().tap)
  const desk=missionControl(world,pilot,act,foot.stop,menu,notice,radio,homeward,refresh)
  const readMap=()=>{void queue(()=>pilot.run('read'))}
  const coast=coastPanel(pilot,canvas,act,refresh)
  const globe=orbitalMap(world.cameras,pilot,readMap,message=>notice(message,'event'),()=>homeward.show(),coast)
  function previewReturn(){
    change.clear()
    if(world.cameras.mode!=='map')setCamera('map')
    else refresh()
    globe.returnView()
    canvas.focus({preventScroll:true})
  }
  const change=orbitBurn(pilot,canvas,{act,read:readMap,refresh,
    enter:()=>setCamera('map'),leave:()=>setCamera(globe.back())})
  const walkOption=$<HTMLOptionElement>('#camera option[value="walk"]')
  const firstBack=$<HTMLButtonElement>('#firstBack')
  const firstGroup=$<HTMLOptGroupElement>('#firstGroup')
  const visiting=()=>firstIndex(world.cameras.mode)
  const fieldStop=$<HTMLSelectElement>('#fieldStop')
  const fieldGuide=$('#fieldGuide')
  const engineer=$<HTMLOptionElement>('#camera option[value="engineer"]')
  const plan=surveyPlan(fieldStop)
  let observing=0
  function returnCrew(){
    if(pilot.state.paused){notice('Resume to return to the crew.');return}
    foot.stop();act('role',1);canvas.focus()
  }
  function fieldVisit(n=visiting()>=0?4:1){
    camera.value=world.cameras.mode
    if(pilot.state.paused||replay.active)return
    if(world.cameras.mode==='map')globe.leave()
    foot.stop();act('field',n);canvas.focus()
  }
  function resetAim(){
    world.cameras.reset()
    if(pilot.state.field&&world.cameras.mode==='walk')
      Object.assign(world.cameras,centreSurvey(pilot.state.field))
  }
  fieldStop.onchange=()=>fieldVisit(Number(fieldStop.value))
  const canVisit=()=>!pilot.state.prep&&!pilot.state.field&&!pilot.state.yard?.live&&!pilot.state.boarded&&pilot.state.phase==='pad'&&!replay.active
  function nextStation(){
    if(!canVisit())return
    setCamera(visits[(visiting()+1)%visits.length].id)
    canvas.focus()
  }
  const cover=$<HTMLButtonElement>('#openCover')
  const page=$<HTMLButtonElement>('#flightPage')
  const changeSeat=$<HTMLButtonElement>('#changeSeat')
  const pickSeat=()=>{
    act('crew',pilot.state.crew%3+1)
    setCamera('seat')
    canvas.focus()
  }
  function refresh(){
    const f=pilot.state
    if(pauseNotice&&!f.paused||noticeTick!=null&&Math.abs(Number(f.tick)-noticeTick)>12*20){
      pauseNotice=false
      $('#notice').hidden=true
      noticeTick=undefined
    }
    if(onTitle||beginning)return
    const yard=f.yard?.live?f.yard:undefined
    const job=yard?.step??0
    if(step!==job){
      step=job
      focusGround(0)
    }
    hidden(lens,!yard)
    if(yard?.views){
      for(const [i,v] of yard.views.entries()){
        const title=v.label+keyHint(' · C')
        if(lens.options[i].textContent!==title)lens.options[i].textContent=title
      }
    }
    ground.sync(f)
    homeward.refresh(!replay.active)
    systems.refresh(!replay.active)
    guide.refresh(!replay.active)
    const field=replay.active?undefined:f.field
    if((field?.at??0)!==observing){
      observing=field?.at??0
      directed=false
      // Only a recording seek resets input history. On a loaded walk the
      // camera switch may already have sent the single neutral command.
      if(!replay.active){
        world.set(field?'walk':'director')
        camera.value=world.cameras.mode
        resetAim()
      }
    }
    hud.classList.toggle('surveying',!!field)
    hidden(fieldStop,!field)
    hidden(fieldGuide,!field)
    hidden(camera,!!field||!!f.prep)
    engineer.disabled=!!f.prep||!!field||!!yard||f.boarded||f.phase!=='pad'||f.paused||
      !f.access.sealed||!!f.access.direction||replay.active
    if(field){
      fieldStop.disabled=f.paused
      plan(field,world.cameras.yaw)
    }
    if(replay.active){if(desk.visible())desk.leave()}
    else if(desk.sync(f))return
    radio.refresh(!replay.active)
    hud.classList.toggle('reviewing',replay.active)
    for(const id of ['#timeline','#replayRate','#fork','#endReview'])hidden($(id),!replay.active)
    if(!inspecting)hud.hidden=composing||!display
    const station=visiting()
    const blockVisit=!canVisit()
    if(firstGroup.disabled!==blockVisit)firstGroup.disabled=blockVisit
    hud.classList.toggle('visiting',station>=0)
    if(station<0)world.cameras.siteWindow=undefined
    hidden(firstBack,station<0&&!field)
    text('#firstBack',keyHint(field?'Crew · C':'Second Pad · C'))
    firstBack.disabled=!!field&&f.paused
    const turning=world.cameras.mode==='map'
    const active=!replay.active&&!desk.visible()&&!inspecting
    float.sync(f,active&&!turning&&!composing)
    const flying=active&&!f.mobility
    const inserting=burn.sync(f,flying,turning)
    const cutting=change.sync(f,flying,turning,composing)
    coast.sync(f,flying&&turning,composing)
    bank.sync(f,flying&&!turning&&!composing)
    landed(f,flying&&!turning&&!composing)
    hud.classList.toggle('entryFlight',f.entry.active&&!turning)
    if(turning)globe.update()
    const walkingNow=world.cameras.mode==='walk'&&!f.boarded
    const cabin=inside(world.cameras.mode)
    const pilotSeat=world.cameras.mode==='seat'&&!world.cameras.lookBack&&!!(f.pilot||f.insertion||f.entry.active)
    hud.classList.toggle('pilotSeat',pilotSeat)
    const {access:a}=f
    walkOption.disabled=!!f.prep||!!yard||f.boarded||f.phase!=='pad'
    for(const item of Array.from(camera.options)){
      if(inside(item.value as CameraName))item.disabled=!f.boarded
      if(flightView(item.value))item.disabled=!signal(item.value,f)
      if(serviceView(item.value))item.disabled=f.met>60
    }
    hidden(cover,!!field||!walkingNow||a.zone!=='hatch'||!!a.door)
    cover.disabled=f.paused
    text('#openCover',keyHint(a.sealed?'Open covers · O':'Close covers · O'))
    hud.classList.toggle('following',!!recoveryShot(f)&&!turning&&
      ['chase','director'].includes(world.cameras.mode)&&!replay.active)
    const landing=f.phase==='entry'||f.rig.start!==null||f.phase==='failed'&&f.home.entry!==null
    hud.classList.toggle('landing',landing&&!turning&&!cabin&&!replay.active)
    const captions=$('#caption')
    const narrow=!replay.active&&matchMedia('(max-width:600px) and (orientation:portrait)').matches
    const compactSeat=!replay.active&&cabin&&matchMedia('(max-height:510px) and (orientation:landscape),(max-width:980px) and (orientation:portrait)').matches
    const seatCaption=compactSeat||pilotSeat&&f.entry.active
    const parent=f.prep&&!replay.active&&narrow?$('#crewPanel'):station>=0||field?$('#procedure'):yard&&!replay.active?$('#groundMeta'):seatCaption&&f.phase!=='orbit'&&!f.mobility?$('#cabin'):narrow&&!turning&&(landing||f.phase==='pad')?$('#procedure'):hud
    if(captions.parentElement!==parent)parent.append(captions)
    hidden($('#cabin'),!cabin||!!f.mobility)
    if(cabin){
      const secured=!!(a.restraints&(1<<(f.crew-1)))
      const view=world.pages.current(f)
      hidden(page,!active||!pilotSeat||!f.habitat.powered)
      if(!page.hidden){
        const order=world.pages.next(f)
        if(page.dataset.order!==order)page.dataset.order=order
        text('#flightPage',keyHint(({data:'Data',guide:'Guidance',burn:'Burn',entry:'Entry'}[order])+' · 8'))
      }
      text('#guideReadout',page.hidden?'':view==='guide'?describeAim(f):view==='burn'?describeBurn(f):
        view==='entry'?describeEntry(f,pilot.landing):'')
      hidden($('#lookHatch'),world.cameras.mode!=='seat'||f.phase!=='pad'||!a.manual)
      text('#lookHatch',keyHint(world.cameras.lookBack?'Instruments · T':'Face hatch · T'))
      const angle=portrait(world.cameras.mode)
      text('#station',(angle?camera.selectedOptions[0]?.text:'Seat 0'+f.crew)+' · Reconstruction')
      const shroud=!angle&&world.cameras.mode!=='seat'&&!!(f.attached&64)
      text('#viewNote',keyProfile().letters?
        keyHint(angle?'Shift+X to change angle · X for instruments':shroud?'Shroud in place until separation. X returns to instruments.':
          'Z for windows · X for seat or exterior'):
        shroud?'Shroud in place until separation.':'Choose a view with Camera.')
      text('#restraint',keyHint(secured?'Release · B':'Secure · B'))
      text('#toggleHatch',keyHint(a.sealed?'Open · O':'Close · O'))
      // Keep Q for roll or entry bank. Advertise the actual binding,
      // including remapped letters, to both visual and keyboard users.
      const roll=f.pilot&&f.authority||f.steering.mode==='hold'||f.entry.active
      const shortcut=keyProfile().letters?keyHint(roll?'Shift+Q':'Q'):''
      text('#changeSeat',shortcut?'Next seat · '+shortcut:'Next seat')
      if(shortcut!==(changeSeat.getAttribute('aria-keyshortcuts')??'')){
        if(shortcut)changeSeat.setAttribute('aria-keyshortcuts',shortcut)
        else changeSeat.removeAttribute('aria-keyshortcuts')
      }
      changeSeat.disabled=f.paused
    }
    const outside=station<0&&!walkingNow&&!f.boarded&&f.phase==='pad'&&!turning&&!yard
    hidden($('#walk'),!outside||!!f.prep)
    departure.refresh(f,outside,replay.active)
    const stage=f.prep?.trip?.stage
    const lenses=stage==='ride'||stage==='parked'?'shuttle':stage?'path':f.prep?'fitting':''
    if(lenses!==viewSet){
      viewSet=lenses
      if(lenses){
        directed=false
        if(!replay.active){world.set('director');camera.value='director'}
        const names=lenses==='shuttle'?travelViews:suitViews
        const label=lenses==='shuttle'?'Shuttle camera':'Fitting camera'
        crewView.replaceChildren(...names.map(n=>new Option(n)))
        crewView.setAttribute('aria-label',label)
        crewView.title=label+' · C'
        focusCrew(0)
        frameCrew()
      }
    }
    hidden(crewView,!lenses||lenses==='path')
    hud.classList.toggle('preparing',!!f.prep)
    hidden($('#steps'),!walkingNow || !!f.access.direction || !a.sealed || f.paused)
    hidden($('#instruments'),walkingNow||cabin||turning)
    hidden($('#testFlight'),f.cutoff===null)
    if(f.cutoff!==null){
      text('#trim',(f.pitchFaultDeg?f.pitchFaultDeg.toFixed(1)+'° · ':'')+'Cutoff T+')
      text('#cut',f.cutoff+' s')
    }
    text('#met',f.prep?formatDuration((Number(f.tick)-Number(f.prep.began))/20):yard?formatDuration((Number(f.tick)-Number(yard.began))/20):time(f.met))
    const upperLimit=f.upper&&f.requested>f.rate&&f.rate>0
    text('#phase',f.paused?'Paused':f.prep?f.prep.trip?'To the pad':'Suit check':yard?yard.panel!.title+' · '+f.rate+'×':f.hold?'Hold':f.phase==='qualifying'?'Orbit check':
      upperLimit?'Ascent '+(f.rate===.25?'¼':f.rate)+'×':f.phase)
    text('#pause',f.paused?'▶':'Ⅱ')
    $('#pause').setAttribute('aria-label',f.paused?'Resume':'Pause')
    rate.disabled=!!f.mobility
    rate.value=String(f.requested).replace(/^0\./,'.')
    if(!rate.value)rate.value=String(f.requested)
    text('#rateNote',f.coastEnd&&!turning&&!f.paused?'1× in '+formatDuration((Number(f.coastEnd)-Number(f.tick))/20):
      fraction>.35&&!f.paused?'Clock catching up':
      !upperLimit&&f.requested>f.rate&&!f.paused && f.limit>0?'Limited to '+f.rate+'× · '+(yard?'ground':f.phase):'')
    const readingsVisible=readingsPanel.sync(f,!cabin&&!turning&&!walkingNow&&!inspecting&&
      !replay.active&&!desk.visible()&&station<0&&!flightView(world.cameras.mode))
    const rewind=f.phase==='failed'&&f.releaseTick!==null&&
      (readingsVisible||cabin&&active&&readingsPanel.eligible(f))
    hidden($('#reviewTurn'),!rewind)
    const retry=rewind?retryUpper(f,pilot.events):undefined
    if(rewind)text('#reviewTurn',retry!==undefined?'Rewind cutoff':retryBurn(f)?'Rewind burn':'Rewind ascent')
    hidden($('#location'),readingsVisible)
    hidden($('#channels'),readingsVisible)
    const controls=helm.sync(f,flying&&!turning)||cutting
    const orbitControl=controls&&f.steering.active
    $('#procedure').classList.toggle('inOrbit',orbitControl)
    $('#procedure').classList.toggle('flying',inserting&&!turning||controls&&!!f.authority||
      orbitControl&&f.steering.mode==='hold')
    if(yard||f.prep||f.mobility){
      command=undefined
      hidden($('#procedure'),true)
      hidden($('#instruments'),true)
    }else{
      const stage=f.releaseTick===null?'Sriharikota':f.phase==='escape'?'Crew escape':(f.firing&3)?'HS200':(f.attached&4)?'L110-G':(f.attached&8)?'C32-G':(f.attached&16)?'Orbital module':'Crew module'
      const mount=flightView(world.cameras.mode)?carrier(world.cameras.mode,f):undefined
      const detached=separation(f,mount)
      $('#instruments').classList.toggle('flightLens',!!mount)
      $('#instruments').classList.toggle('mountedAscent',!!mount && f.phase==='ascent')
      text('#location',station>=0?'HLVM3 · Second Pad':turning?'Orbital elements':directed?'Cinematic · '+(world.cameras.mode==='west'?'Crown':
        serviceView(world.cameras.mode)||world.cameras.mode==='remote'?world.cameras.mode:stage):mount?(detached?mount.id+' · Detached':'Virtual · '+stage):
        serviceView(world.cameras.mode)?'Virtual camera':stage)
      if(!readingsVisible){
        const dl=instruments(f,turning,detached)
        if(current!==dl){$('#channels').innerHTML=dl;current=dl}
      }
      const manualGate=training.active()===2&&!replay.active&&walkingNow&&a.zone==='hatch'&&a.sealed&&!a.door
      const [title,hint,button,key]=field?surveyCard(field):station>=0?firstCard(station):
        manualGate?['At the hatch','','Open covers · O','hatch' as const]:walkingNow?route(f):task(f)
      if(manualGate)hidden(cover,true)
      hidden($('#procedure'),!title&&!controls||turning)
      text('#task',title)
      text('#hint',retry!==undefined?'Rewind the C32-G burn and cut near zero speed error.':
        station>=0||field?hint:(!replay.active&&training.guide(f))||instruction(f.phase,hint))
      text('#primary',button?keyHint(button):'')
      hidden(primary,!button)
      primary.disabled=station<0&&f.paused
      command=key
      if(cabin){
        hidden($('#restraint'),f.checked||f.paused||key==='belt')
        hidden($('#toggleHatch'),!!a.door||f.checked||f.paused||key==='hatch')
      }
    }
    const event=Array.from(pilot.events).reverse().find(e=>e.kind!=='role-changed'&&e.kind!=='rate-requested'&&e.kind!=='paused'&&e.kind!=='resumed')
    text('#cue',event && f.world-Number(event.tick)/20<15?label(event):'')
    school.sync(f,turning,!onTitle&&!inspecting&&!replay.active&&!desk.visible()&&!composing)
    replay.refresh()
  }
  addEventListener('resize',refresh)
  // The worker may finish the next step partway through a display frame.
  // Keep the DOM clock, instrument panels and 3-D scene on the same reply.
  let dirty=false
  let presented=pilot.state,frameEvents=pilot.events,presentedLanding=pilot.landing
  pilot.onchange=(reply,seek,advance)=>{
    checkpoints.write(reply.checkpoints)
    if(!beginning&&!onTitle&&!replay.active&&!replay.pending){
      const assess=training.needsCheck(reply)
      const boarding=!seek&&reply.state.access.manual&&reply.events.some(e=>e.kind==='crew-seated')
      if(boarding||assess)void queue(async()=>{
        if(boarding)await boardView()
        if(assess)await training.assess()
      })
    }
    if(seek){world.cameras.ingress=undefined;fraction=manualTicks=0;waveClock=undefined;audio.reset();foot.restored()}
    if(reply.forecastError)notice(reply.forecastError)
    dirty=advance&&!manual
    if(!dirty)refresh()
  }
  world.cameras.override=()=>{
    world.cameras.ingress=undefined
    if(directed&&!onTitle&&!inspecting&&!desk.visible())setCamera(composing?world.cameras.mode:'chase')
  }
  function setCamera(choice:Choice,restore?:{yaw:number,tilt:number,zoom:number,workView?:number}) {
    directed=choice==='cinematic'
    const name=choice==='cinematic'?'director':choice
    foot.stop()
    const from=world.cameras.mode
    if(from!=='map'&&name==='map')globe.enter(from)
    if(name!=='map'&&pilot.mapBody!==null)globe.leave()
    camera.value=choice
    world.set(name)
    if(name==='walk'&&pilot.state.field)resetAim()
    else if(name==='walk'&&pilot.state.access.feet[2]>0)world.cameras.yaw=Math.PI
    if(restore){
      if(restore.workView!==undefined&&pilot.state.yard?.live){
        step=pilot.state.yard.step
        focusGround(restore.workView)
      }
      const {yaw,tilt,zoom}=restore
      Object.assign(world.cameras,{yaw,tilt,zoom})
    }
    refresh()
    if(visiting()>=0)measureSite()
  }
  const syncKeys=cockpitKeys(world.cameras,world.screen,()=>({
    f:pilot.state,command,enabled:display&&!hud.hidden&&!onTitle&&!beginning&&!composing&&!inspecting&&
      !replay.active&&!replay.pending&&!desk.visible()&&!drawer.open
  }),canvas)
  let drawnWidth=innerWidth,drawnHeight=innerHeight,listener=0
  let submitted:CameraName|undefined
  function draw(){
    if(dirty){dirty=false;refresh()}
    if(visiting()>=0&&!canVisit())setCamera('director')
    if(!directed && pilot.state.met>60 && serviceView(world.cameras.mode))setCamera('director')
    if(pilot.state.boarded && world.cameras.mode==='walk'){
      const cross=motion&&(options.has('arm')||training.active()===2)&&pilot.state.access.manual&&!replay.active
      setCamera(pilot.state.access.manual?'seat':'director')
      if(cross)world.cameras.ingress=Number(pilot.state.tick)
    }
    const auto=directed&&!composing&&!onTitle&&!inspecting&&!desk.visible()
    // Keep the seated crop that was on screen when recording began.
    // Neither tapping a key nor hiding the overlays should reframe a take.
    const seated=world.cameras.mode==='seat'&&!pilot.state.mobility
    if(!seated||!capture.recording())
      world.cameras.cabinPanel=(!!pilot.state.mobility||seated)&&!composing&&
        display&&!replay.active&&!desk.visible()&&!capture.recording()
    const prior=world.cameras.mode
    if(observing&&pilot.state.field)plan(pilot.state.field,world.cameras.yaw)
    desk.room.draw(pilot.state,()=>world.draw(pilot.state,onTitle,elapsed,inspecting,auto))
    syncKeys()
    if(auto && prior!==world.cameras.mode){
      audio.reset()
      refresh()
    }
    if(!onTitle&&!inspecting&&world.cameras.mode==='map')globe.render()
    if(!onTitle){
      const receiver=radio.open()?pilot.state.role:0
      if(receiver!==listener){listener=receiver;audio.reset()}
      const f=pilot.state
      const pose=composing||inspecting||training.open()||receiver===6||desk.room.visible()?undefined:
        world.sound(f,replay.active?replay.rate:f.rate,receiver===1)
      audio.ambience(pose&&school.active()&&f.paused&&f.phase==='countdown'&&f.met===-5?'standby':undefined)
      audio.send(pose)
      playFlightCue(f.world,f.countdown,f.hold,f.attached,!!pose&&!replay.active&&!f.paused&&
        f.rate>0&&f.rate<=1&&(f.phase==='countdown'||f.phase==='ascent'))
      if(homeward.open())text('#returnCaption',$('#caption').textContent??'')
      if(guide.open())text('#guideSound',$('#caption').textContent??'')
      if(receiver)text('#radioAudio',receiver===6?'Data link only · No voice channel':$('#caption').textContent??'')
    }
    if(inspecting)study?.draw(pilot.state,replay.active)
    if(!directed && !onTitle && !desk.visible() && world.cameras.mode!==camera.value) {
      camera.value=world.cameras.mode
      refresh()
      notice('Tracking ended at the surface. Following the crew.','event')
    }
    presented=pilot.state
    presentedLanding=pilot.landing
    frameEvents=pilot.events
    if(submitted!==world.cameras.mode){
      submitted=world.cameras.mode
      openingMark('view.'+submitted)
    }
    capture.update()
    training.present()
  }
  const capture=flightCapture({
    canvas,lens:world.cameras,camera,sound:audio,draw,message:line=>notice(line,'media'),
    current:()=>pilot.state,choose:choice=>setCamera(choice),reset:resetAim,
    canOpen:()=>!onTitle&&!inspecting&&!beginning&&!desk.visible()&&!replay.pending&&
      !document.querySelector('dialog[open]'),
    mapZoom:()=>globe.report().zoom,
    bookmark:()=>{
      const name=camera.value as Choice
      const {yaw,tilt,zoom,lookBack,cabinPeek,ingress}=world.cameras
      const map=world.cameras.mode==='map'?globe.bookmark():undefined
      return ()=>{
        if(camera.value!==name)setCamera(name)
        Object.assign(world.cameras,{yaw,tilt,zoom,lookBack,cabinPeek,ingress})
        map?.()
      }
    },
    freeze:value=>{
      if(value){helm.stop();foot.stop()}
      composing=value
      hud.inert=value
      hud.hidden=value||!display
      // Photography can change cameras without advancing the mission.
      // Restore the flight controls even when the clock is stopped.
      if(!value)refresh()
      fraction=0
      waveClock=undefined
      previous=performance.now()
      audio.reset()
    },
    settle:async()=>{
      await actions
      await pilot.run('read')
    }
  })
  async function submittedFrame(){
    if(world.backend==='WebGPU'){
      const backend=world.renderer.backend as {device?:{queue:GPUQueue}}
      await backend.device?.queue.onSubmittedWorkDone()
    }
  }
  async function presentView(){
    if(world.backend==='WebGPU')await submittedFrame()
    else{
      // Parallel linking does not finish the first WebGL draws. Poll a
      // fence between frames while the loading view still owns the clock.
      const gl=world.renderer.getContext() as WebGL2RenderingContext
      const fence=gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE,0)
      if(fence){
        try{
          gl.flush()
          do{
            await new Promise(requestAnimationFrame)
          }while(!gl.isContextLost()&&gl.clientWaitSync(fence,0,0)===gl.TIMEOUT_EXPIRED)
        }finally{gl.deleteSync(fence)}
      }
    }
    await new Promise(requestAnimationFrame)
    await new Promise(requestAnimationFrame)
  }
  let receiverOpen=false
  async function receiverView(){
    if(receiverOpen||beginning||onTitle||!desk.visible()||world.cameras.mode!=='remote'||
        composing||capture.recording()||inspecting||desk.room.visible())return
    // The pad tracker sees the whole vehicle and site. Its light set can
    // be new even after an entire walk and all three cockpit views.
    beginning=true
    try{
      text('#loadingMessage','Connecting the tracking camera…')
      $('#loading').hidden=false
      await new Promise(requestAnimationFrame)
      if(world.parallelShaders)await world.prepareGround(pilot.state)
      world.draw(pilot.state,false,0)
      await presentView()
      receiverOpen=true
    }finally{
      previous=performance.now()
      waveClock=undefined
      beginning=false
      $('#loading').hidden=true
      refresh()
      if(desk.visible())desk.focus()
    }
  }
  let cabinOpen=false
  async function boardView(){
    if(cabinOpen||beginning||!pilot.state.boarded||capture.recording()||
       !pilot.state.access.manual||composing||world.cameras.mode!=='walk')return
    // The manual hatch is open. Its lighting uses a different pipeline
    // from the sealed crew cabin at launch. Prepare this actual seat only
    // after the pilot has boarded, at the accepted ingress tick.
    beginning=true
    try{
      text('#loadingMessage','Preparing the cockpit…')
      $('#loading').hidden=false
      await new Promise(requestAnimationFrame)
      await world.prepareIngress(pilot.state,motion&&(options.has('arm')||training.active()===2))
      await presentView()
      cabinOpen=true
    }finally{
      previous=performance.now()
      waveClock=undefined
      beginning=false
      $('#loading').hidden=true
      refresh()
    }
  }
  async function begin(record?:string|null,exercise=false,card?:PhaseCard,cinema=false,fly=false,course=0,learn=false){
    if(beginning)return
    capture.finish('Flight changed.')
    beginning=true
    void audio.enable()
    try{
      openingMark('loading')
      launchGuide(fly)
      text('#loadingMessage','Preparing Sriharikota…')
      $('#loading').hidden=false
      if(onTitle){
        try{
          if(!await entry.scenery(world.enter(),world.progress))return
        }catch(e){
          entry.failure('the launch site',e,true)
          return
        }
      }else await world.enter()
      openingMark('ready')
      if(record){
        const pack=version(record)
        if(pack && pack!==pilot.state.model)throw Error('This flight needs model '+pack.slice(0,12)+'. The earlier recording is preserved.')
        if(!await starts.build(record))return
      }else if(card){
        if(!await starts.build(card))return
      }else if(!onTitle || pilot.state.tick!=='0' || pilot.state.sequence>0){
        await pilot.run('reset')
        if(exercise){
          await pilot.act('pitch',7.7)
          await pilot.act('cutoff',680)
        }
      }
      openingMark('restored')
      if(record)await centreStick()
      if(fly)await quickFlight(pilot)
      if(learn)await pilot.act('pause')
      school.reset(learn)
      const arm=!fly&&!card&&!record&&!exercise&&(course?course===2:options.get('arm')==='1')
      if(arm)await armStart(pilot)
      await training.enter(course)
      openingMark('pilot')
      $('#notice').hidden=true
      step=0;world.cameras.workView=0;lens.selectedIndex=0
      readingsPanel.reset()
      world.pages.reset()
      cleanStart=cinema
      display=!cinema;onTitle=false;fraction=manualTicks=0;previous=performance.now()
      home.hidden=true
      desk.leave()
      hud.hidden=!display
      // Leave the input gate and loading message up until the first
      // exterior frame has actually had a chance to reach the screen.
      // The clock must not repay shader compilation as missed flight ticks.
      if(fly&&!manual){
        text('#loadingMessage','Preparing launch lights…')
        await new Promise(requestAnimationFrame)
      }
      const f=pilot.state
      const resumeFlying=record&&(f.authority||f.upper?.manual||f.insertion?.manual||
        f.role===1&&f.home.entry!==null||f.steering.active&&f.steering.mode==='hold')
      const onFoot=!f.boarded&&f.phase==='pad'&&(arm||options.has('walk')||
        !!record&&f.role===1&&foot.away())
      const opening:Choice=fly||resumeFlying?'chase':cinema?'cinematic':
        f.mobility?(motion?'seat':'cabin'):f.field?'walk':
        card||f.yard?.live?'chase':f.boarded&&f.access.manual?'seat':onFoot?'walk':'director'
      const padSave=record&&['pad','countdown'].includes(f.phase)
      const restoreFeed=!!padSave&&remoteRole(f.role)&&!f.yard?.live&&!f.field
      if(fly||card||record){
        await world.prepareCabin(f,fly||padSave&&world.parallelShaders?launchLights:undefined,
          restoreFeed?'handover':opening==='director'?'director':'chase')
      }
      // Initialise the first command before the controls become visible.
      openingMark('camera')
      beginning=false
      setCamera(opening)
      // Match the selected ground camera (including the path along the arm)
      // before the first live draw. Keep commands, animation and the mission
      // clock gated while WebGPU or KHR_parallel_shader_compile prepares
      // the visible materials. Leave synchronous WebGL on its single draw.
      if(restoreFeed&&desk.visible()&&world.cameras.mode==='remote'){
        // Let the desk set the receiver aspect before warming the live feed.
        beginning=true
        text('#loadingMessage','Connecting the tracking camera…')
        openingMark('prepare.remote')
        if(world.parallelShaders)await world.prepareGround(f)
        beginning=false
      }else if(!fly&&!card&&!record&&!cinema&&world.parallelShaders&&pilot.state.phase==='pad'&&
          (world.cameras.mode==='walk'||world.cameras.mode==='director')){
        beginning=true
        text('#loadingMessage',world.cameras.mode!=='walk'?'Preparing the launch pad…':
          f.access.feet[2]===0?'Preparing the lift and access arm…':'Preparing the access arm…')
        await new Promise(requestAnimationFrame)
        await world.prepareGround(f)
        beginning=false
      }
      refresh()
      openingMark('draw')
      draw()
      openingMark('submit')
      if(!manual||course){
        beginning=true
        // A first walk, phase jump or launch can queue seconds of GPU work.
        // Give the player a presented frame before starting the live clock.
        await presentView()
      }
      previous=performance.now()
      waveClock=undefined
      beginning=false
      if(desk.visible())desk.focus()
      else canvas.focus({preventScroll:true})
      if(restoreFeed&&desk.visible()&&world.cameras.mode==='remote')receiverOpen=true
      openingMark('interactive')
      if(!cinema&&card?.role===7&&pilot.state.returnDesk)homeward.show()
      return true
    } finally {
      beginning=false;$('#loading').hidden=true
      launchGuide(false)
    }
  }
  function open(title:string){
    delete drawer.dataset.panel
    foot.stop()
    text('#headline',title)
    body.replaceChildren()
    if(!drawer.open)drawer.showModal()
  }
  const paragraph=(message:string)=>{
    const node=document.createElement('p')
    node.textContent=message
    body.append(node)
  }
  const option=(title:string,action:()=>void,warning=false)=>{
    const node=document.createElement('button')
    node.textContent=title
    if(warning)node.className='confirm'
    node.onclick=action
    body.append(node)
    return node
  }
  const close=()=>{drawer.close();if(!onTitle)desk.visible()?desk.focus():canvas.focus()}
  const files=()=>queue(()=>flightFiles({
    pilot,checkpoints,active:!onTitle,drawer,body,open,option,paragraph,notice,
    back:()=>queue(library),
    restore:async record=>{
      let loaded=false
      await queue(async()=>{
        if(!choosingCheckpoint())return
        if(await begin(record)){loaded=true;close()}
      })
      return loaded
    }
  }))
  async function library(){
    open(onTitle?'Recordings':'Automatic checkpoints')
    drawer.dataset.panel='checkpoints'
    drawer.scrollTop=0
    const filesButton=option('Open or download a file…',files)
    const waiting=document.createElement('p')
    waiting.textContent='Opening this model’s recordings…'
    body.append(waiting)
    $('#close').focus()
    void populate(filesButton,waiting)
  }
  async function populate(filesButton:HTMLElement,waiting:HTMLElement){
    const rows=await checkpoints.list().catch(()=>undefined)
    if(!choosingCheckpoint()||!filesButton.isConnected)return
    waiting.remove()
    if(!rows){
      paragraph('Cannot read automatic checkpoints on this device. Flight files remain available.')
      return
    }
    if(!rows.length)paragraph('No checkpoints for this model yet. Start a flight and make a change to keep a place here.')
    else {
      paragraph('Range time starts when the rehearsal begins. Two recent saves and four earlier decisions or transitions are kept separately from your manual recording.')
      const dates=new Intl.DateTimeFormat(undefined,{month:'short',day:'numeric',hour:'2-digit',minute:'2-digit',second:'2-digit'})
      for(const row of rows){
        const name=checkpointName(row)
        const clock=rangeTime(row.tick)
        const restore=()=>queue(async()=>{
          close()
          await begin(row.record)
        })
        const button=option('',()=>{
          if(onTitle){void restore();return}
          body.replaceChildren()
          paragraph(name+' · '+clock+' range time')
          paragraph('Replace the current flight? Your manual recordings will stay on this device.')
          option('Load checkpoint',restore,true)
          const back=option('Back to checkpoints',()=>queue(library))
          drawer.scrollTop=0
          back.focus()
        })
        button.dataset.tick=row.tick
        button.dataset.before=row.before??''
        const title=document.createElement('span')
        title.textContent=name
        const stamp=document.createElement('code')
        stamp.textContent=clock
        const sub=document.createElement('small')
        sub.textContent=dates.format(row.when)+' · Run '+row.run+' · Branch '+row.branch
        button.append(title,stamp,sub)
      }
    }
  }
  function mix(){
    open('Sound')
    audio.panel(body)
    paragraph('Listen at 1× or slower. The map and inspection views are silent. The clock keeps running while this panel is open.')
    option('Return to flight',close)
    drawer.scrollTop=0
    $('#close').focus()
  }
  function saveFlight(){
    return queue(async()=>{
      if(replay.active)return
      const {save}=await pilot.run('save')
      if(!save)throw Error('Unable to save this flight')
      keepRecording(save)
      await training.assess(true)
      if(drawer.open)close()
      notice('Flight saved on this device','saved')
    })
  }
  function howTo(){
    if(onTitle||beginning||replay.active||inspecting||desk.visible()||composing)return
    const f=pilot.state
    const done=['recovered','failed','scrub'].includes(f.phase)
    const running=!f.paused&&!done
    if(running)pause()
    open('How to fly')
    drawer.dataset.panel='school'
    const goal=schoolGoal(f,world.cameras.mode)
    if(goal){
      const note=document.createElement('p')
      note.id='schoolGoal'
      note.textContent=goal
      body.append(note)
    }
    if(!done)paragraph('Flight paused. Close to stay paused.')
    const resume=()=>{
      close()
      if(!done)void act('resume')
    }
    option(done?'Back to flight':'Resume flight',resume).id='schoolResume'
    if((f.upper||f.insertion||f.phase==='qualifying')&&!$('#instruments').hidden&&!$('#launchReadings').hidden){
      option('Resume with orbit readings',()=>{
        readingsPanel.key('7')
        resume()
      }).id='schoolReadings'
    }
    instructions(f,world.cameras.mode,body)
    if(f.role===1&&(f.pilot||cruising(f))){
      option(school.active()?'Hide first flight tips':'Show first flight tips',()=>{
        school.reset(!school.active())
        close()
        refresh()
      }).id='lessonSwitch'
    }
    option('Keyboard settings…',keyboardOptions)
    option('Controller settings…',controllerOptions)
    option('Flight menu',menu)
    drawer.scrollTop=0
    $('#close').focus({preventScroll:true})
  }
  $('#howTo').onclick=howTo
  function menu(){
    if(replay.active){replay.playing=false;replay.refresh();branchPanel();return}
    open('Flight menu')
    drawer.dataset.panel='flight'
    paragraph('Gaganyaan · '+driver+' · '+world.backend+' · '+(low?'Low':'High'))
    paragraph(pilot.state.paused?'Flight paused':'The flight continues while this menu is open.')
    option('Return to flight',close).className='resumeFlight'
    let section:HTMLElement
    function group(name:string){
      section=document.createElement('section')
      const heading=document.createElement('h3')
      heading.textContent=name
      section.append(heading)
      body.append(section)
    }
    const item=(...args:Parameters<typeof option>)=>section.append(option(...args))
    group('Mission')
    if(!desk.visible())item('How to fly · ?',howTo)
    if(training.active())item('Astronaut career',()=>queue(async()=>{
      await training.assess(true)
      close()
      training.show(true)
    }))
    if(pilot.state.returnDesk)item(keyHint('Return and recovery · N'),()=>{close();homeward.show()})
    if(pilot.state.steering.active&&pilot.state.role===1)item(keyHint('Attitude and Earth sight · G'),()=>{close();guide.show()})
    if(pilot.state.network.active)item(keyHint('Orbital radio · T'),()=>{close();radio.show()})
    item('Controls and sources',about)
    group('Controls')
    item('Sound and captions · F7',mix)
    item('Keyboard settings…',keyboardOptions)
    item('Controller settings…',controllerOptions)
    item('Fullscreen',()=>queue(fullscreen))
    group('Saved flights')
    item('Save on this device',saveFlight)
    const manualSave=stored()
    if(manualSave)item('Load saved flight',()=>queue(async()=>{if(await begin(manualSave))close()}))
    item('Automatic checkpoints',()=>queue(library))
    item('Flight files…',files)
    group('Scenarios')
    item('Choose phase…',()=>{close();queue(()=>starts.show(true))})
    item('Prepare launch…',()=>{close();queue(()=>starts.show(true,true))})
    if(!pilot.state.yard?.live && pilot.state.releaseTick===null && pilot.state.cutoff===null)item(
      confirmFault?'Confirm early cutoff at T+550 s':'Test an upper-stage cutoff',()=>{
        if(!confirmFault){confirmFault=true;menu();return}
        confirmFault=false
        close()
        act('cutoff',550)
      },confirmFault)
    item('High arc exercise',()=>{
      open('High arc exercise')
      paragraph('This test replaces the unsaved flight. A +7.7° pitch trim bias and an early upper-stage cutoff at T+680 s can carry the stack above 400 km on a path that intersects Earth.')
      option('Start high arc exercise',()=>{close();queue(()=>begin(null,true))},true)
      option('Cancel',close)
    })
    item('Restart…',()=>{
      open('Start again?')
      paragraph('Unsaved changes will be lost. The saved flight stays on this device.')
      option('Fly from T−5',()=>{close();queue(()=>begin(null,false,undefined,false,true))},true)
      option('Restart rehearsal',()=>{close();queue(()=>begin())},true)
      option('Cancel',close)
    })
  }
  function about(){
    open('About this flight')
    option('Keyboard settings…',keyboardOptions)
    option('Controller settings…',controllerOptions)
    paragraph('A fictional three-person rehearsal based on ISRO’s Gaganyaan programme and the uncrewed G1 hardware example. Launch timing, steering, masses, winds, service fittings and interiors are reconstructed.')
    paragraph('First flight starts paused with tips. Quick launch takes you to T−5. Open Help for the controls in your current view. Assisted steering returns to guidance. Direct steering holds your aim. Choose Manual stages to release boosters after burnout and the core after cutoff, then ignite the upper stage.')
    paragraph('In the outside view, use 5 for speed and thrust, 6 for propellant, 7 for orbit and 8 for Nav. Ground is horizontal speed relative to rotating Earth at your height. Inertial includes rotation. The orbit page uses the current position and velocity, before future burns.')
    paragraph('On Nav the amber wings mark the nose. Blue is sky, brown is ground. The green ring shows your direction of travel. Offset is the angle from your nose. A dashed ring points toward motion behind you. Tap the dial or press 8 again for inertial speed. Surface speed includes your climb.')
    paragraph('Choose phase → Practice cutoff to fly the last 20 seconds of the C32-G burn. Press V during upper stage flight to take or delegate cutoff. Time slows near the target. Press Enter to stop at zero speed error. The timer estimates remaining burn time at the current attitude. Watch the orbit with 4. After a miss choose Rewind cutoff, Branch and Fly from here.')
    paragraph('After module release choose Steer to control pointing separately from engine timing. Forward shows the fraction of thrust along the orbit. Aim for 100%. The white diamond is the command, the amber wings show your nose. The Guide page in the seat shows the active jets and the propellant they have used. Attitude jets draw from the service tank even if you hand control back.')
    paragraph('Choose phase → Practice insertion to start near the burn. During Transfer, switch the orbit insertion panel to Manual. Start the engines at zero. Apogee Δv estimates an instantaneous push at the high point. While burning, cut when the speed error reaches zero. Watch both ends of the orbit on the map. For a retry choose Rewind burn, then Branch and Fly from here.')
    paragraph('In First orbit, open the map with 4, then J to coast. Choose a crossing or a high or low point with A/D. W stops four minutes early and S targets the point itself. Enter starts or cancels. Use V to open burn controls at the approach.')
    paragraph('In First orbit, V opens Orbit burn. Prograde adds speed. Retrograde takes speed away. Select a duration, align with Enter and press Enter again after lock to ignite. Cut early with Enter or let the timer run out. V returns to the previous view. The service bank stays on across camera changes.')
    paragraph('To tilt the orbit, press Q in Orbit burn. Pick Normal or Anti-normal with A/D. Compare the inclination at cutoff with the coast. The graph shows the gap across the flight path. At the northbound equator crossing, Normal increases inclination. Half a turn later it lowers it.')
    paragraph('In First orbit, press B or Unbuckle while drifting. W pushes to your rail, A heads for seat 03 and D for 01. Catch with F. W lines up above your seat, S pushes down and B secures the restraint. H assists a crossing. B away from the seat returns and secures you. X switches between helmet and crew views. Z looks through a window above the seats.')
    paragraph('In First orbit, press R or select Fly in orbit. Fast time drops to 1×. Hold W/S, A/D or Q/E to rotate the target. The spacecraft turns on jets, brakes and holds that direction. Watch the angle error, rotation rate and fuel spent on jets. Press R again to drift. G opens the Earth sight, N plans the return.')
    paragraph('Use the camera button or F2 to stop time and frame a clean photo. Back returns to the previous shot. Record video keeps your framing. F3 starts or stops a live clip with game audio. Finish recording before leaving the flight.')
    if(keyProfile().letters){
      const explain=(words:string)=>paragraph(keyHint(words))
      explain('Press F on the title screen to fly. W and S pitch forward and back. A and D steer across the track. Q and E roll. R cycles steering modes. V toggles manual stages and Enter triggers the next available stage. Once C32-G ignites, V takes cutoff and Enter stops the engine. During Transfer, use V to take control of the service engines and Enter to start or cut the burn.')
      explain('A on the opening screen starts ground preparation. Enter checks the next task, then starts it. H holds or resumes work. D delegates the current phase or takes it back. Keys 1–3 set time to 1×, 10× or up to 1000×. Keys 4–6 set equipment to quarter, half or full speed. C cycles three virtual cameras for each job. Drag or use arrows to look around, + and − to zoom and Home to reset. The moving carrier takes time to stop. Holding a pump leaves the world clock running. Use Space to pause everything. F5 saves your flight.')
      explain('Before boarding, choose First Pad from Camera or use F from an exterior view. F advances the visit and C returns to Second Pad. Drag or use the arrows to look around, + and − to zoom and Home to reset.')
      explain('On the crew arm use O to open the covers, F to enter and B to secure your belt. O closes the covers. X shows the seat or exterior, Q selects a crew member and Z cycles the two windows. The cabin layout and mechanisms are illustrative.')
      explain('After orbit verification press G. Choose Window with the arrows and Enter. Power the experiment with E and hold the right window steady above sunlit ground. Z shows the spacecraft from outside. In Hold, R changes the trim axis and Q or W moves the target by five degrees. Drift leaves the module free to turn.')
      explain('During atmospheric entry use Q or E to move the bank 15° left or right. R requests level. The white diamond is your request and the amber arrow shows actual bank. A larger bank turns more of the lift sideways. Bank changes slow the clock to 1×. Use 2 to speed up. The jets need time to turn the capsule. X opens the cockpit. Use the keys under the screen to bank or level, or press 8 to see the seat readings. Hold and Level compare estimated landings for keeping your request or levelling now.')
      explain('After orbit verification, open Return and recovery with N. Select a window and press 4 to preview its ground track. Landing frames the target. W and S step through the prediction. N returns to the controls. Confirm twice to send the ship. Switch to the recovery team after splashdown. B enters the Recovery chair. A brings the search plot closer. Cycle orders with Q and apply with Enter. B restores the panel for heading and speed. Use ↑ ↓ to select, ← → to adjust and Enter to apply. F6 opens the flight log.')
      explain('At the pad, A opens the optional suit exercise. Q picks the next seat. Enter starts the next step. D delegates or returns control. O adds a loose ring before testing. H vents a running test or asks the van or guide to stop or continue. C cycles the fitting cameras, then the van exterior, front passenger seat, crew seats, follow view and port and starboard cameras. Use Skip to pad at any point.')
      explain('After upper stage separation, T opens the radio. Select the next uplink with the arrow keys and request a report with Enter. B opens the Communications chair. In the room use Q to cycle uplinks and B to return to the full panel. K switches between ground and crew. Record a reply with Enter. If contact drops, the original sample waits for the next pass. Estimates use a clear horizon and omit future thrust. These are training procedures.')
      explain('Before boarding, use Camera → Engineer or E for the ground survey. Walk with W A S D, turn by dragging or with the arrows. Home faces the nearest target. F logs a range or advances to the next point. Choose any point for fast travel. C returns to the crew. These measurements are estimates from the 3D models.')
      explain('K switches between your camera and the rehearsal control desk. B opens the 3D room. Drag or use the arrow keys to look around and Home to center. U hides the controls. As director, poll with P and authorize with Enter. Use E for vehicle, N for NO GO and R to review a newer sample. C opens Crew systems. Its NO GO needs a check sent from the capsule with Enter and a review after reception. Switch back with D, repeat the poll and use H to release. F holds the graph for the arrow keys. This training station uses an assumed receiver, data delay and wind limit.')
      explain('At Mission control, W opens Weather. I brings in a training storm before the service arm moves. Check the wind and flashes. Press 3 to accelerate the hold. R withdraws the weather objection once safe. Return to the director with D and poll again with P. All limits are for this exercise.')
      explain('At Mission control, G opens Dynamics. I adds a +2° training error before launch. Use D to poll and authorize. Return with G to compare received positions with the nominal ascent. N flags an excursion. The director reads it back with R. Pick a separated body above the map and press V to switch between fix and orbit data. The 30-second coast assumes no thrust or staging.')
      explain('Use I for live inspection. Select a stage or press A/D, then 1–5 to change view. W/S moves the plane, X/Y/Z snaps, F flips it and Shift + arrows tilts it. Press Q to choose a layer, G to filter it and I to return. The mission clock keeps its current setting.')
      explain('J looks across the launch table. G cycles three virtual views of the crew bridge, cryogenic arm and ground leads until T+60. The arm sequence, release times and lower cable returns are illustrative. Crew and service arms must both clear before ignition.')
      explain('Choose Cinematic or press P while flying to follow arm movement, the distant ignition and the booster release automatically. C, dragging the scene, or choosing another camera takes manual control. Continuous keeps one shot through the flight.')
      explain('M mutes the sound. F7 opens the mix and captions. Space pauses the world. H holds or releases the count. C changes cameras. Y cycles the virtual flight mounts. Look down from the cryogenic stage, or ride either booster. Once aboard, Shift+X cycles through the crew cameras. X returns to the instruments. Use 8 in a seat to cycle the available Data, Guidance, Burn and Entry pages. The engine switch hands timing to you or back to guidance. The red key starts or cuts the engine when available. Shift+Q changes seats while Q controls roll or entry bank. Drag or use the arrow keys to orbit. Use + or − to zoom, Home to reset, 4 for the map, L for the log, F8 to review the flight and U to hide or show the display. Escape opens the menu.')
      explain('On the map use D for an airborne part and G to cycle the ground track and inertial path. Pinch to zoom. Drag the time slider or use W/S to preview a coast without future thrust or staging. Home follows the vehicle again. Station times use the geometric horizon alone.')
    }else{
      paragraph('Letter shortcuts are off. Tab through the controls and press Enter to choose. Switch them on in Keyboard settings for a guide to each shortcut.')
      paragraph('Choose Prepare launch for ground operations, or Begin mission to start at the pad. Use Walk the pad to board by the lift, or Board crew for assistance. Choose a seat from Camera.')
      paragraph('Space pauses the world. Open the return console to plan recovery. F5 saves this flight, F6 opens the report and F8 opens replay.')
    }
    paragraph('The clock and flight dynamics run at 20 Hz. Time acceleration slows near critical events. A full engine-off turn with both apsides between 380 and 420 km is required for this rehearsal.')
    paragraph('Earth imagery by NASA Earth Observatory, Reto Stöckli, Robert Simmon and the Black Marble team. Contains modified Copernicus Sentinel data 2026. Cloud patterns and illumination are illustrative. Independent project with no agency endorsement.')
    for (const [path,title] of [['/signal.html','Play First Signal'],['/versions.html','Version log'],['/sources.json','Reference register'],['/credits.csv','Asset credits'],['/three-LICENSE.txt','Three.js license'],['/wasm-notices.txt','Simulation licenses']]){
      const link=document.createElement('a')
      link.href=path;link.target='_blank';link.rel='noopener';link.textContent=title;body.append(link)
    }
  }
  function secureParent(source:string){
    const parent=slot+'.parent',old=localStorage.getItem(parent)
    if(old&&old!==source){
      const archive=parent+'.'+Date.now()
      if(localStorage.getItem(archive))throw Error('Earlier recording exists. No changes made.')
      localStorage.setItem(archive,old)
    }
    saveLocal(parent,source)
    const id=Math.max(Number(localStorage.getItem(slot+'.branch'))||1,pilot.state.branch)+1
    localStorage.setItem(slot+'.branch',String(id))
    return id
  }
  let previousShot:{name:Choice,yaw:number,tilt:number,zoom:number,hud:boolean,workView?:number}|undefined
  $('#reviewTurn').onclick=()=>{
    const f=pilot.state
    if(f.releaseTick!==null&&!replay.active){
      const launch=Number(f.releaseTick)
      const start=pilot.events.find(e=>e.kind==='service-start')
      const transfer=pilot.events.find(e=>e.kind==='coasting')
      const upper=retryUpper(f,pilot.events)
      if(upper!==undefined)openReplay(upper)
      else if(retryBurn(f)&&transfer){
        const coast=Number(transfer.tick)
        openReplay(start?Math.max(coast,Number(start.tick)-45*20):coast)
      }else openReplay(Math.min(launch+20*20,Math.max(launch,Number(f.tick)-100)))
    }
  }
  function review(){openReplay()}
  function openReplay(atTick?:number){
    if(replay.pending)return
    capture.finish(replay.active?'Back in flight.':'Replay opened.')
    helm.stop()
    if(drawer.open)close()
    if(inspecting)leaveStudy()
    foot.stop()
    queue(async()=>{
      if(replay.active){
        await replay.finish()
        display=previousShot?.hud??true
        setCamera(previousShot?.name??'director',previousShot)
        previousShot=undefined
      }else{
        const {mode,yaw,tilt,zoom}=desk.parked()??world.cameras
        previousShot={name:directed?'cinematic':mode,yaw,tilt,zoom,hud:display,
          workView:pilot.state.yard?.live?world.cameras.workView:undefined}
        await replay.start(atTick)
        display=true
        refresh()
      }
      previous=performance.now()
      draw()
      if(!desk.visible())canvas.focus({preventScroll:true})
    })
  }
  function branchPanel(){
    replay.playing=false
    replay.refresh()
    open('Replay')
    paragraph('The original flight stays on this device. A new branch starts from '+time(pilot.state.met)+' and keeps all earlier decisions.')
    const branch=(cut:boolean)=>queue(async()=>{
      await replay.branch(secureParent,cut)
      await centreStick()
      await training.enter(training.active())
      close()
      const f=pilot.state
      const seated=previousShot?.name==='seat'&&f.boarded&&f.role===1&&(f.pilot||f.insertion||f.entry.active)
      previousShot=undefined
      setCamera(seated?'seat':f.authority||f.upper?.manual||f.insertion?.manual||f.entry.active?'chase':'director')
      previous=performance.now()
      draw()
    })
    option('Fly from here',()=>branch(false))
    const f=pilot.state
    if(!f.escape?.fired&&f.met<550&&!f.paused&&f.cutoff==null&&!['failed','scrub'].includes(f.phase))
      option('Branch with cutoff at T+550 s',()=>branch(true),true)
    option('Cancel',close)
    option('Return to original flight',review)
    paragraph('Use the play button or Space. Page Up and Page Down move between events. Comma or period moves one tick. Brackets move one second. Switch cameras or inspect the recorded vehicle. F8 returns to flight.')
  }
  $('#endReview').onclick=review
  $('#fork').onclick=branchPanel
  function revisit(){
    open('Return to the escape decision?')
    paragraph('The failed flight will stay on this device. The new branch will hold the count before the escape motors fire. The same wind and vehicle conditions will apply.')
    option('Save flight and return to hold',()=>queue(async()=>{
      const recording=(await pilot.run('save')).save
      if(!recording)throw Error('Could not preserve the original flight')
      await pilot.run('revisit '+secureParent(recording))
      await training.enter(training.active())
      close()
      display=true
      setCamera('chase')
      previous=performance.now()
      draw()
      notice('Count on hold. Release the hold to launch, or open Pad escape to review the decision.')
    }),true)
    option('Cancel',log).focus()
  }
  function log(){
    open('Flight log')
    const f=pilot.state
    option('Replay this flight',review)
    if(f.escape?.canRevisit&&!replay.active)option('Return to the escape decision',revisit)
    const contact=landingResult(f)
    if(!replay.active&&f.role===1&&f.home.entry!=null&&(contact||f.phase==='failed'))
      option('Rewind entry',()=>openReplay(Number(f.home.entry)))
    if(f.releaseTick!==null) {
      const certified=pilot.events.some(e=>e.kind==='orbit-certified')
      const recovery=f.phase==='recovered'
      const result=f.phase==='failed'?(f.cause==='surface-intersection'?'Insertion failed. The path intersects Earth. Height alone cannot establish orbit.':
        'Flight ended · '+f.cause.replaceAll('-',' ')):recovery?'Crew recovered. All three are aboard the ship.':
        f.phase==='afloat'?'Capsule afloat.':f.phase==='secured'?'Capsule secured.':
        f.phase==='deck'?'Recovery in progress.':
        certified?'Orbit verified.':'Orbit qualification pending.'
      if(f.escape?.fired)paragraph(recovery?'Pad escape complete. All three crew members reached the ship.':
        f.cause==='land-impact'?'The capsule reached land. Sea recovery was unavailable.':
        f.phase==='failed'?result:'Pad escape in progress. The launcher stayed on the ground.')
      else paragraph(result+' '+(certified?'Both apsides stayed in the 380–420 km band for the first unpowered turn.':
        'Both apsides must stay between 380 and 420 km for a full unpowered turn.'))
      const dl=document.createElement('dl')
      dl.className='readout'
      const km=(n:number|null)=>n==null?'Unbound':(n*.001).toFixed(3)+' km'
      const deskAtSea=f.returnDesk&&(recovery||f.sea.strike&&!contact&&!f.escape?.fired)?f.returnDesk:null
      const figures=deskAtSea?deskAtSea.meters.map(m=>[m.label,meter(m)]):
        f.escape?.fired?[
          ['Peak altitude',km(f.escape.peakAltitude)],['Vertical speed',f.vertical.toFixed(1)+' m/s'],
          ['Escape peak',f.escape.peakLoad==null?'Pending':f.escape.peakLoad.toFixed(2)+' g'],
          ['Split pressure',f.escape.splitPressure==null?'Pending':(f.escape.splitPressure/1000).toFixed(2)+' kPa'],
          ['Grid stroke',Math.round(f.escape.grids*100)+'%'],['Branch',String(f.branch)]]:
        contact?[['Branch',String(f.branch)]]:
        [['Height · sphere',km(f.altitude)],['Speed · inertial',f.speed.toFixed(1)+' m/s'],
         ['Perigee',km(f.perigee)],['Apogee',km(f.apogee)],['Quiet turns',f.turns.toFixed(6)],['Branch',String(f.branch)]]
      if(contact){
        paragraph('First contact · '+contact.status)
        const {hit}=contact
        const rows=[['Contact latitude',meter({label:'',value:hit.latitude,unit:'lat',decimals:4})],
          ['Contact longitude',meter({label:'',value:hit.longitude,unit:'lon',decimals:4})],
          ['Contact MET',formatDuration(hit.world-Number(f.releaseTick)/20)],
          ['Contact speed',contact.speed],['Peak on entry',contact.load]]
        if(contact.forecast)rows.unshift(['From burn forecast',contact.forecast.distance],
          ['Arrival vs forecast',contact.forecast.arrival])
        if(contact.centre)rows.unshift(['From zone centre',contact.centre])
        figures.unshift(...rows.filter(([name])=>name!=='Peak on entry'||!recovery))
      }
      for(const [name,value] of figures){
        const pair=document.createElement('div'),dt=document.createElement('dt'),dd=document.createElement('dd')
        dt.textContent=name;dd.textContent=value;pair.append(dt,dd);dl.append(pair)
      }
      body.append(dl)
    }
    if(f.cutoff!==null)paragraph('Instructor test · '+f.pitchFaultDeg.toFixed(1)+'° pitch bias · Commanded cutoff T+'+f.cutoff+' s')
    paragraph('Range time in seconds · '+pilot.events.length+' events · branch '+f.branch)
    const list=document.createElement('ul')
    for(const e of pilot.events.slice().reverse()){
      const li=document.createElement('li'),t=document.createElement('code')
      t.textContent=(Number(e.tick)/20).toFixed(2)
      li.append(t,label(e))
      list.append(li)
    }
    body.append(list)
    if(f.releaseTick!==null) {
      paragraph('Peak dynamic pressure '+(f.peakQ/1000).toFixed(2)+' kPa · Peak load '+f.peakG.toFixed(2)+' g')
      for(const part of f.parts)if(part.initial>0)
        paragraph(part.id+' · '+part.propellant.toFixed(1)+' / '+part.initial.toFixed(1)+' kg remaining')
    }
    if(Number(f.tick)>100)option('Branch 5 seconds earlier',()=>queue(async()=>{
      const old=(await pilot.run('save')).save
      if(!old)throw Error('Could not preserve the original flight')
      const sibling=secureParent(old)
      await pilot.run('branch '+(BigInt(pilot.state.tick)-100n)+' '+sibling)
      await training.enter(training.active())
      close()
    }))
    const parent=stored(slot+'.parent')
    if(parent)option('Return to original branch',()=>queue(async()=>{
      if(await begin(parent))close()
    }))
  }

  const flyRocket=()=>queue(()=>begin(null,false,undefined,false,true))
  $('#fly').onclick=flyRocket
  $('#firstFlight').onclick=()=>queue(()=>begin(null,false,undefined,false,true,0,true))
  $('#begin').onclick=()=>queue(()=>begin())
  // Touch users can return from a clean shot without a hardware keyboard.
  canvas.addEventListener('click',()=>{
    if(!composing&&cleanStart&&!onTitle&&!display&&!inspecting&&!replay.active){
      cleanStart=false
      display=true
      hud.hidden=false
      if(pilot.state.prep)frameCrew()
    }
  })
  $('#chooseStart').onclick=()=>queue(()=>starts.show(false))
  $('#prepareLaunch').onclick=()=>queue(()=>starts.show(false,true))
  $('#resume').onclick=()=>queue(async()=>{
    const record=stored()
    if(!record)throw Error('The manual save is unavailable. Open Recordings to choose another flight.')
    await begin(record)
  })
  $('#resume').hidden=!stored()
  $('#checkpoints').onclick=()=>queue(library)
  $('#menu').onclick=()=>{confirmFault=false;menu()}
  $('#about').onclick=about
  motionButton.onclick=()=>setMotion(!motion)
  $('#log').onclick=log
  $('#close').onclick=close
  drawer.addEventListener('close',()=>{
    // File and checkpoint rows hold immutable input streams. Release them
    // as soon as browsing ends, including an Escape or platform back gesture.
    if(!drawer.open&&drawer.dataset.panel==='checkpoints')body.replaceChildren()
  })
  const pause=()=>{
    if(replay.active){if(!inspecting)replay.toggle();return}
    helm.stop();foot.stop();act(pilot.state.paused?'resume':'pause')
  }
  // A pointer click returns command keys to flight. Tab and switch users
  // retain focus so Space/Enter still operate their selected button.
  for(const node of document.querySelectorAll<HTMLElement>('#pause,#authority,#stageMode,#stageNow')){
    node.addEventListener('click',e=>{
      if(e.detail>0&&document.activeElement===node)canvas.focus({preventScroll:true})
    })
  }
  $('#pause').onclick=pause
  function leaveStudy(){
    study?.hide()
    inspecting=false
    hud.hidden=!display
    canvas.inert=false
    canvas.focus({preventScroll:true})
    refresh()
    draw()
  }
  function inspect(){
    replay.playing=false
    foot.stop()
    return queue(async()=>{
      if(inspecting||onTitle)return
      if(!study){
        const module=await import('./study')
        study=await module.openStudy(world,pause,leaveStudy)
      }
      hud.hidden=true
      canvas.inert=true
      inspecting=true
      study.show()
      draw()
    })
  }
  $('#inspect').onclick=inspect
  $('#walk').onclick=()=>{setCamera('walk');canvas.focus()}
  cover.onclick=()=>{foot.stop();act('hatch');canvas.focus()}
  $('#toggleHatch').onclick=cover.onclick
  $('#restraint').onclick=()=>{act('belt');canvas.focus()}
  function faceDoor(){
    const back=!world.cameras.lookBack
    world.cameras.reset()
    world.cameras.lookBack=back
    refresh()
    canvas.focus()
  }
  $('#lookHatch').onclick=faceDoor
  page.onclick=()=>{
    if(page.hidden||world.cameras.mode!=='seat'||replay.active||composing||desk.visible())return
    world.pages.cycle(pilot.state)
    refresh()
    canvas.focus({preventScroll:true})
  }
  changeSeat.onclick=pickSeat
  firstBack.onclick=()=>{if(observing)returnCrew();else{setCamera('director');canvas.focus()}}
  primary.onclick=()=>{
    if(visiting()>=0)nextStation()
    else if(command==='field'&&pilot.state.field)fieldVisit(nextPoint(pilot.state.field))
    else if(command){foot.stop();act(command);canvas.focus()}
  }
  camera.onchange=()=>{if(camera.value==='engineer')fieldVisit();else setCamera(camera.value as Choice);canvas.focus()}
  rate.onchange=()=>{act('rate',Number(rate.value));canvas.focus()}
  function cycleCamera(){
    if(observing){returnCrew();return}
    const mode=world.cameras.mode
    if(pilot.state.prep){
      if(!crewView.hidden)focusCrew((world.cameras.crewView+1)%crewView.options.length)
      return
    }
    if(pilot.state.yard?.live)focusGround((world.cameras.workView+1)%3)
    else if(visiting()>=0)setCamera('director')
    else if(directed||flightView(mode))setCamera('chase')
    else{
      const names=cameraNames.filter(n=>!flightView(n)&&!serviceView(n)&&firstIndex(n)<0&&
        (n==='walk'?!walkOption.disabled:!inside(n)||pilot.state.boarded))
      setCamera(names[(names.indexOf(mode)+1)%names.length])
    }
  }
  function keyboardOptions(){
    open('Keyboard')
    drawer.dataset.panel='keyboard'
    keyboardPanel(body,()=>{
      foot.stop()
      keyHints()
      refresh()
    })
    drawer.scrollTop=0
    $('#close').focus({preventScroll:true})
  }
  function controllerOptions(){
    open('Controller')
    drawer.dataset.panel='controller'
    controllerPanel(body,pad.profile(),pad.status(),pad.set)
    drawer.scrollTop=0
    $('#close').focus({preventScroll:true})
  }
  function startWalking(){
    void queue(async()=>{if(await begin())setCamera('walk')})
  }
  function padAction(key:PadAction,context:Context){
    if(training.open()||beginning||replay.pending)return
    const f=pilot.state,mode=world.cameras.mode
    if(context==='title'){
      if(key==='primary')$('#begin').click()
      else if(key==='back')startWalking()
      else if(key==='secondary')$('#chooseStart').click()
      else if(key==='alternate')$('#prepareLaunch').click()
      else if(key==='camera')$('#checkpoints').click()
      else if(key==='pause')motionButton.click()
      else if(key==='menu')controllerOptions()
      return
    }
    if(context==='photo'){
      if(key==='primary')capture.still()
      else if(key==='back')capture.back()
      else if(key==='secondary')capture.video()
      else if(key==='camera')capture.cycle()
      else if(key==='centre')resetAim()
      return
    }
    if(context==='study'){
      if(key==='back')leaveStudy()
      else if(key==='centre')$('#resetStudy').click()
      else if(key==='pause'&&!replay.active)pause()
      else if(key==='menu')mix()
      return
    }
    if(key==='pause'){
      if(replay.active||!['recovered','failed','scrub'].includes(f.phase))pause()
      return
    }
    if(key==='review'){review();return}
    if(key==='menu'){confirmFault=false;menu();return}
    if(context==='desk'){
      if(key==='back')desk.key('escape')
      else if(key==='station')desk.key('k')
      else if(key==='primary')desk.key('enter')
      else if(key==='secondary')desk.key('p')
      else if(key==='alternate')desk.key('h')
      else if(key==='camera')$('#toOther').click()
      return
    }
    if(f.prep&&!replay.active){
      if(key==='primary')departure.key('enter')
      else if(key==='secondary')departure.key('q')
      else if(key==='alternate')departure.key('d')
      else if(key==='back')departure.key('h')
      else if(key==='station')desk.key('k')
      else if(key==='camera')cycleCamera()
      else if(key==='centre')resetAim()
      return
    }
    if(key==='camera'){cycleCamera();canvas.focus();return}
    if(key==='centre'){resetAim();canvas.focus();return}
    if(context==='replay'){
      if(key==='primary')branchPanel()
      else if(key==='back')review()
      else if(key==='secondary')replay.key('pageup',false)
      else if(key==='alternate')replay.key('pagedown',false)
      return
    }
    if(context==='ground'){
      if(key==='primary')ground.key('enter')
      else if(key==='secondary')ground.key('d')
      else if(key==='alternate')ground.key('h')
      else if(key==='back')menu()
      return
    }
    if(key==='primary'&&bank.key('r'))return
    if((f.upper||f.insertion)&&(key==='primary'||key==='secondary')&&burn.key(key==='primary'?'enter':'v'))return
    if(mode!=='map'&&f.role===1){
      if(f.mobility){
        const k=key==='primary'?f.mobility.available.includes(5)?'f':f.mobility.overhead?'h':'w':
          key==='secondary'?'z':key==='alternate'?'h':key==='back'?'b':''
        if(k){float.key(k);return}
      }else if(f.canUnbuckle&&key==='primary'){float.key('b');return}
    }
    if(mode!=='map'&&f.pilot&&key==='secondary'){helm.cycle();return}
    if(mode!=='map'&&f.pilot?.manualStages&&key==='primary'&&f.pilot.ready!=='none'){helm.trigger();return}
    if(key==='alternate'&&!$('#suitUp').hidden)departure.key('a')
    else if(f.field&&key==='back')returnCrew()
    else if(f.field&&key==='secondary')fieldVisit(nextPoint(f.field))
    else if(f.field&&key==='alternate')foot.press('t')
    else if(key==='station')desk.key('k')
    else if(key==='primary'&&visiting()>=0)nextStation()
    else if(key==='primary'&&!primary.hidden&&!primary.disabled&&command&&mode!=='map')primary.click()
    else if(key==='back'){
      if(mode==='map')setCamera(globe.back())
      else if(!walkOption.disabled)setCamera(mode==='walk'?'director':'walk')
      else if(f.boarded)setCamera(mode==='seat'?'director':'seat')
    }else if(key==='secondary'){
      if(f.returnDesk)homeward.show()
      else if(context==='walk'&&!cover.hidden)cover.click()
      else if(f.boarded&&f.phase==='pad'&&!f.checked&&!f.paused&&!f.access.door)cover.click()
      else if(f.steering.active)guide.show()
      else if(canVisit()&&mode!=='walk'&&mode!=='map')nextStation()
    }else if(key==='alternate'){
      if(context==='walk')foot.press('t')
      else setCamera(directed?'chase':'cinematic')
    }
  }
  const pad=controller({
    context:()=>composing?'photo':onTitle?'title':inspecting?'study':replay.active?'replay':
      desk.visible()?'desk':pilot.state.yard?.live?'ground':world.cameras.mode==='walk'?'walk':'flight',
    action:padAction,
    steer:foot.steer,
    cancelWalk:()=>{foot.stop();helm.stop()},
    fly:(x,y)=>{if(bank.active())bank.pad(x);else helm.pad(x,y)},
    canFly:()=>helm.steering()||bank.active(),
    notice:message=>{
      if(drawer.open&&drawer.dataset.panel==='controller')text('#padStatus',message)
      else if(!drawer.open)notice(message,'event')
    },
    look:(dx,dy,zoom)=>{
      if(onTitle||beginning||replay.pending)return
      if(inspecting){study?.look(dx,dy,zoom);return}
      world.cameras.override?.()
      if(dx||dy)world.cameras.move(dx,dy)
      if(zoom!==1)world.cameras.magnify(zoom)
    }
  })
  // Some panels own keyboard events, including propagation. Reserve
  // Save before they run, so an unavailable command cannot reload a flight.
  addEventListener('keydown',e=>{
    if(e.key==='F5'&&decodeKey(e)&&!radio.open()&&(beginning||!onTitle&&
       (drawer.open||starts.open()||inspecting||systems.open()||guide.open()||
        homeward.open()||replay.active)))e.preventDefault()
  },true)
  addEventListener('keydown',e=>{
    if(training.open())return
    if((e.target instanceof HTMLSelectElement||e.target instanceof HTMLInputElement&&e.target.id==='playhead')&&!e.defaultPrevented&&!e.ctrlKey&&!e.metaKey&&!e.altKey&&
      (e.key==='F3'||e.key==='F2'||composing&&e.key==='Escape')&&
      (hud.contains(e.target)||$('#photoMode').contains(e.target))){
      if(capture.key(e,e.key.toLowerCase()))e.preventDefault()
      return
    }
    const key=decodeKey(e)??(inspecting?studyRangeExit(e):null)
    if(!key)return
    if(!onTitle&&!inspecting&&!drawer.open&&!desk.visible()&&
       (composing||key==='f2'||key==='f3')){
      if(capture.key(e,key))e.preventDefault()
      return
    }
    if(starts.open()||beginning||systems.open()||radio.open()||guide.open()||homeward.open())return
    if(!onTitle&&!inspecting&&!drawer.open&&!desk.visible()&&!replay.active&&e.key==='F4'&&!e.repeat){
      e.preventDefault()
      systems.show()
      return
    }
    if(!onTitle && !inspecting && !choosingCheckpoint() && e.key==='F7' && !e.repeat){
      e.preventDefault()
      if(drawer.open && $('#headline').textContent==='Sound')close()
      else mix()
      return
    }
    if(drawer.open)return
    if(onTitle){
      if(!e.repeat&&key==='m'){audio.toggle();return}
      if(!e.repeat&&key==='f'){e.preventDefault();void flyRocket();return}
      if(!e.repeat&&key==='j'){e.preventDefault();queue(library);return}
      if(!e.repeat&&key==='c'){e.preventDefault();training.show(false);return}
      if(!e.repeat&&['a','p'].includes(key)){
        e.preventDefault();queue(()=>starts.show(false,key==='a'));return
      }
      if(e.repeat||e.target instanceof HTMLButtonElement||e.target instanceof HTMLAnchorElement)return
      if(e.key===' '){e.preventDefault();setMotion(!motion)}
      if(e.key==='Enter'){e.preventDefault();queue(()=>begin())}
      if(key==='v'){
        e.preventDefault()
        startWalking()
      }
      return
    }
    if(!e.repeat&&key==='m'){audio.toggle();return}
    if(inspecting){study?.key(e,key);return}
    if(e.repeat)return
    if(key==='?'&&!replay.active&&!desk.visible()){e.preventDefault();howTo();return}
    if(key==='f8'){e.preventDefault();review();return}
    if(replay.active){
      if(e.target instanceof HTMLButtonElement&&(key==='enter'||key===' '))return
      if(replay.key(key,e.shiftKey)){e.preventDefault();return}
      if(key==='escape'){e.preventDefault();review();return}
      if(key==='enter'||key==='n'){e.preventDefault();branchPanel();return}
      if(!['c','u','4','i','g','z','x','y','j','s','w','d','p'].includes(key))return
    }
    // Home belongs to the timeline in replay and to the inspector in Study.
    // A canvas listener would otherwise consume it before this routing.
    if(key==='home'&&e.target===canvas&&!desk.visible()){
      e.preventDefault()
      resetAim()
      return
    }
    if(key==='t'&&pilot.state.network.active&&!replay.active){
      e.preventDefault()
      if(pilot.state.role===6&&desk.room.visible())desk.room.seat(6)
      else radio.show()
      return
    }
    if(!replay.active&&!desk.visible()&&float.key(key)){e.preventDefault();return}
    if(key==='n'&&!replay.active&&pilot.state.role!==10&&pilot.state.returnDesk){
      e.preventDefault()
      if(pilot.state.role===7&&desk.room.visible())desk.key('b')
      else homeward.show()
      return
    }
    if(key==='f6'&&!replay.active){
      e.preventDefault();log();return
    }
    if(key==='f5'&&!replay.active){e.preventDefault();void saveFlight();return}
    if(desk.visible()||key==='k'&&!pilot.state.yard?.live){
      if(e.target instanceof HTMLButtonElement&&(key==='enter'||key===' '))return
      if(desk.key(key))e.preventDefault()
      return
    }
    if(key==='g'&&pilot.state.steering.active&&!replay.active&&world.cameras.mode!=='map'){
      e.preventDefault();guide.show();return
    }
    if(key==='i'){e.preventDefault();inspect();return}
    if(!replay.active&&!(e.target instanceof HTMLButtonElement&&key==='enter')&&(coast.key(key)||change.key(key))){
      e.preventDefault()
      return
    }
    if(key==='escape'){e.preventDefault();confirmFault=false;menu();return}
    if(e.target instanceof HTMLButtonElement&&(key==='enter'||key===' '))return
    if(!replay.active&&e.shiftKey&&key==='q'&&inside(world.cameras.mode)&&!pilot.state.mobility&&
       pilot.state.boarded&&!pilot.state.paused){
      e.preventDefault()
      pickSeat()
      return
    }
    if(!replay.active&&(bank.key(key)||burn.key(key)||helm.key(e,key))){e.preventDefault();return}
    if(!replay.active&&departure.key(key)){e.preventDefault();return}
    if(pilot.state.prep&&![' ','l','u','1','2','3','c'].includes(key))return
    if(pilot.state.yard?.live){
      if(key==='c'){e.preventDefault();cycleCamera();return}
      if(ground.key(key)){e.preventDefault();return}
      if(!replay.active&&['1','2','3'].includes(key)){
        e.preventDefault();act('rate',[1,10,1000][Number(key)-1]);return
      }
      if(![' ','l','u'].includes(key))return
    }
    if(observing){
      if(key==='c'||key==='e'||key==='v'){e.preventDefault();returnCrew();return}
      if(key==='f'||key==='enter'){e.preventDefault();primary.click();return}
      if(!['w','a','s','d','t',' ','u','l'].includes(key))return
    }else if(key==='e'&&!engineer.disabled){
      e.preventDefault();fieldVisit();return
    }
    if(key==='4'){
      e.preventDefault();setCamera(world.cameras.mode==='map'?globe.back():'map')
      canvas.focus({preventScroll:true})
      return
    }
    if(world.cameras.mode==='map'&&globe.key(key)){e.preventDefault();return}
    if(key==='8'&&!page.hidden&&world.cameras.mode==='seat'){
      e.preventDefault()
      if(!e.repeat)page.click()
      return
    }
    if(readingsPanel.key(key)){e.preventDefault();return}
    if(!replay.active&&foot.press(key,e.key.toLowerCase())){e.preventDefault();return}
    if(!replay.active&&['1','2','3'].includes(key)){
      e.preventDefault();act('rate',[1,10,1000][Number(key)-1]);return
    }
    if((key==='f'&&canVisit()&&!['walk','map'].includes(world.cameras.mode))||
       (key==='enter'&&visiting()>=0)){
      e.preventDefault();nextStation();return
    }
    if(key==='t'&&world.cameras.mode==='seat'&&pilot.state.phase==='pad'&&pilot.state.access.manual){
      e.preventDefault();faceDoor();return
    }
    if(key==='p'){e.preventDefault();setCamera(directed?'chase':'cinematic');canvas.focus()}
    else if(key==='v'&&!pilot.state.boarded&&pilot.state.phase==='pad'){setCamera(world.cameras.mode==='walk'?'director':'walk');canvas.focus()}
    else if(key===' '){e.preventDefault();pause()}
    else if(key==='o'){foot.stop();act('hatch')}
    else if(key==='b'&&pilot.state.boarded)act('belt')
    else if(key==='q'&&pilot.state.boarded&&!pilot.state.paused)pickSeat()
    else if(key==='x'&&pilot.state.boarded&&e.shiftKey)nextCrewAngle()
    else if(key==='x'&&pilot.state.boarded)setCamera(world.cameras.mode==='seat'?'director':'seat')
    else if(key==='z'&&pilot.state.boarded)setCamera(world.cameras.mode==='right'?'left':world.cameras.mode==='left'?'seat':'right')
    else if(key==='h'&&pilot.state.hold&&pilot.state.range.manual)notice('Only the flight director can release this hold.')
    else if(key==='h'&&pilot.state.phase==='countdown')act(pilot.state.hold?'release':'hold')
    else if(key==='enter'&&command&&!primary.disabled)act(command)
    else if(key==='j' && !inside(world.cameras.mode) && world.cameras.mode!=='walk' && pilot.state.met<=60)
      setCamera(world.cameras.mode==='table'?'director':'table')
    else if(key==='g' && !inside(world.cameras.mode) && world.cameras.mode!=='walk' && pilot.state.met<=60){
      const mode=world.cameras.mode
      setCamera(mode==='bridge'?'cryo':mode==='cryo'?'leads':mode==='leads'?'director':'bridge')
    }
    else if(key==='y' && !inside(world.cameras.mode) && world.cameras.mode!=='walk')
      setCamera(nextFlight(world.cameras.mode,pilot.state))
    else if(key==='c')cycleCamera()
    else if(key==='l')log()
    else if(key==='u'){
      cleanStart=false
      display=!display
      hud.hidden=!display
      // Manual-step rendering can run before the next resize callback.
      if(pilot.state.prep)frameCrew()
    }
  })
  document.addEventListener('visibilitychange',()=>{
    previous=performance.now()
    if(document.hidden&&replay.active){replay.playing=false;replay.refresh()}
    else if(document.hidden && !onTitle && !pilot.state.paused && !manual && !choosingCheckpoint())pause()
  })
  // Back from the lab can restore this document with its worker still in use.
  addEventListener('pagehide',event=>{
    if(!event.persisted){audio.close();pilot.close()}
  })
  text('#build',driver+' · '+world.backend)
  $('#loading').hidden=true;home.hidden=false
  draw()
  const shots=new Map([['orbit',1],['entry',2],['night',3],['tow',4],['descent',5],['splashdown',6],['recovery',7]])
  const requested=shots.get(options.get('shot')??'')
  if(front?.pending)front.pending.click()
  else if(options.get('practice')==='orbit')await starts.show(false)
  else if(options.get('practice')==='upper')await starts.show(false,false,undefined,'upper')
  else if(options.get('practice')==='burn')await starts.show(false,false,undefined,'burn')
  else if(options.get('practice')==='entry')await starts.show(false,false,undefined,'entry')
  else if(requested)await starts.show(false,false,requested)
  else if(options.get('fly')==='1')await flyRocket()
  else if(!manual&&!options.has('arm')&&!options.has('walk')&&!stored()){
    world.prepareTitle(pilot.state,()=>onTitle&&!beginning&&!document.hidden&&!document.querySelector('dialog[open]'))
  }
  function animate(now:number) {
    if(beginning&&!onTitle){
      requestAnimationFrame(animate)
      return
    }
    // A callback queued before an expensive frame can carry a timestamp
    // older than the clock reset after it. Never charge that wait twice.
    now=Math.max(previous,now)
    const seconds=(now-previous)*.001
    previous=now
    pad.tick(seconds,now)
    if(onTitle && motion)elapsed+=seconds
    const f=pilot.state
    if(!onTitle&&!composing&&!replay.active&&!training.open())foot.drive()
    if(!composing&&replay.active && !document.hidden && replay.playing && !inspecting){
      if(busy)replay.accrue(seconds*1000)
      else{
        busy=true
        replay.step(seconds*1000).catch(notice).finally(()=>{busy=false})
      }
    }
    const live=!onTitle && !composing && !beginning && !choosingCheckpoint() && !manual && !replay.active && !replay.pending && f.rate>0 && !document.hidden
    // The first plume can compile shaders on a cold device. Start both
    // clocks with its first presentation, before requesting another tick.
    const ignition=live&&presented.releaseTick===null&&f.releaseTick===f.tick
    const device=live&&f.releaseTick!==null&&f.met<8?audio.seconds():undefined
    if(live&&!ignition){
      // Store unused wall seconds. If a critical event interrupts a large
      // request, its remainder will be paid at the new effective rate.
      fraction+=device!==undefined&&waveClock!==undefined?Math.max(0,device-waveClock):seconds
      const ticksPerSecond=20*f.rate
      if(!busy && fraction*ticksPerSecond>=1){
        const remaining=f.phase==='countdown'&&!f.hold?Math.max(1,Math.round(f.countdown*20)):1200
        const amount=Math.min(1200,remaining,Math.floor(fraction*ticksPerSecond))
        const before=Number(f.tick)
        busy=true
        pilot.advance(amount).then(reply=>{
          const taken=Number(reply.state.tick)-before
          if(taken>=0&&taken<=amount)fraction=Math.max(0,fraction-taken/ticksPerSecond)
        }).catch(problem).finally(()=>{busy=false})
      }
    }
    draw()
    waveClock=device
    if(ignition){fraction=0;previous=performance.now();waveClock=audio.seconds()}
    requestAnimationFrame(animate)
  }
  if(!manual)requestAnimationFrame(animate)
  if(manual && options.has('probe')){
    const {survey,crownReference}=await import('./survey')
    Object.assign(window,{sitaraIndirect:(v:boolean)=>{
      if(typeof v!=='boolean')throw Error('Expected a lighting switch')
      world.setIndirect(v);draw()
    },sitaraWorkLights:(v:boolean)=>{
      if(typeof v!=='boolean')throw Error('Expected work light power')
      world.setWorkLights(v);draw()
    },sitaraCrownReference:()=>{
      if(world.cameras.mode!=='west'||world.cameras.review)throw Error('Use the west flight lens')
      world.cameras.review=crownReference
      try{draw()}finally{world.cameras.review=undefined}
    },sitaraWet:(n:number|null)=>{
      if(n!==null&&(!Number.isFinite(n)||n<0||n>1))throw Error('Wetness out of range')
      world.wet(n);draw()
    },sitaraFades:(terrain:boolean,trees:boolean)=>{
      if(typeof terrain!=='boolean'||typeof trees!=='boolean')throw Error('Expected two switches')
      world.fades(terrain,trees);draw()
    },sitaraPan:(yaw:number)=>{
      if(!Number.isFinite(yaw)||Math.abs(yaw)>Math.PI)throw Error('Invalid pan')
      world.cameras.yaw=yaw;draw()
    },sitaraSurvey:(i:number,dx=0)=>{
      if(!Number.isInteger(i)||i< -1||i>39||!Number.isFinite(dx)||Math.abs(dx)>8)throw Error('Unknown survey view')
      world.cameras.firstParkedReview=i>=29&&i<=34
      world.cameras.review=i===-1?undefined:(frame,c)=>survey(i,frame,c,world.cameras.parts,dx)
      draw()
    }})
  }
  window.advanceTime=async(ms,waitForFrame=false)=>{
    // Let the new viewport reach the compositor before submitting an offline
    // frame. The normal clock already runs in requestAnimationFrame.
    if(drawnWidth!==innerWidth||drawnHeight!==innerHeight){
      drawnWidth=innerWidth;drawnHeight=innerHeight
      await new Promise<void>(resolve=>requestAnimationFrame(()=>resolve()))
      world.resize()
    }
    // A manual seek can replace the scene while the preceding draw is
    // still queued. Fence the earlier pose before updating shared uniforms.
    if(manual&&ms>0&&world.backend==='WebGPU')await submittedFrame()
    if(manual)pad.tick(ms/1000,performance.now())
    if(!composing&&!replay.active&&!training.open())foot.drive()
    await settleOrders()
    if(composing){draw();if(manual&&waitForFrame)await submittedFrame();return}
    if(replay.active&&!inspecting&&ms>0)await replay.step(ms)
    if(!onTitle && ms>0 && !choosingCheckpoint() && !replay.active && !pilot.state.paused){
      manualTicks+=ms/50
      const ticks=Math.floor(manualTicks+1e-9)
      manualTicks-=ticks
      if(ticks)await pilot.advance(ticks,0)
      if(training.active())await settleOrders()
    }
    else if(onTitle && motion)elapsed+=ms/1000
    draw()
    // A large deterministic seek may reach a previously unseen pipeline.
    // Optionally separate completion of that GPU work from the next input.
    // Normal play stays asynchronous.
    if(manual&&waitForFrame)await submittedFrame()
  }
  window.render_game_to_text=()=>{
    // Keep the rendered state and its event prefix together even if another
    // step finished or a seek replaced the log before the next animation.
    const state=presented
    const events=frameEvents.length===state.events?frameEvents:frameEvents.slice(0,state.events)
    return JSON.stringify({
      state,capture:{photo:composing,video:capture.recording()},workerTick:pilot.state.tick,backend:world.backend,driver,directed,mode:onTitle?'title':world.cameras.mode,
      opening:onTitle?{moving:motion,elapsed,art:world.art()}:null,
      career:training.report(),
      replay:replay.report(),
      landing:options.has('probe')?presentedLanding:undefined,
      panelCorners:options.has('probe')?world.panelCorners(state.crew):undefined,
      map:options.has('probe')&&world.cameras.mode==='map'?globe.report():null,
      study:inspecting?study?.report():null,plume:options.has("probe")?world.plume():undefined,
      reading:flightView(world.cameras.mode)?separation(state,carrier(world.cameras.mode,state)):null,
      lighting:options.has('probe')?world.lighting():undefined,
      optics:options.has('probe')?world.cameras.optics():undefined,
      mst:options.has('probe')?world.position('FLP.MST'):undefined,
      rescue:options.has('probe')?world.rescue():undefined,
      hall:options.has('probe')?world.hall():undefined,
      entryLight:options.has('probe')?world.entryLight():undefined,
      sea:options.has('probe')?world.sea():undefined,
      fabric:options.has('probe')?world.fabric():undefined,
      wings:options.has('probe')?world.wings():undefined,
      grids:options.has('probe')?world.grids():undefined,
      audio:options.has('probe')?audio.report():undefined,
      room:options.has('probe')?desk.room.report():undefined,
      memory:options.has('probe')?world.renderer.info.memory:undefined,
      basis:'ECI metres with north +Z. Render positions are east, up, south relative to the active mass centre.',
      resolution:[canvas.width,canvas.height],cm:world.position('CM'),west:world.position('HS.1'),
      bridgeEnd:world.connector('ARM','crossing'),cryoEnd:world.connector('UMB','cryo'),plugEnd:world.connector('T0','west'),
      arm:world.position('ARM'),events:options.has('probe')?events:events.slice(-6),
      cabin:world.cabin(),lift:world.position('LIFT'),eye:world.cameras.camera.position.toArray(),
      transport:state.prep?.trip?{lens:world.cameras.crewView,parts:world.transport(),lamps:world.headlights()}:null,
      fitting:state.prep&&!state.prep.trip?{lens:world.cameras.crewView,parts:world.fitting()}:null,
      workLens:state.yard?.live?world.cameras.workView:null,
      workAim:state.yard?.live?[world.cameras.yaw,world.cameras.tilt,world.cameras.zoom]:null,
      task:state.prep?departure.task(state):state.yard?.live?[state.yard.title,state.yard.panel?.note,state.yard.panel?.options[0].label]:
        (visiting()>=0?firstCard(visiting()):(world.cameras.mode==='walk'?route:task)(state)).slice(0,3)
    })
  }
}
const studioURL=new URL(location.href)
studioURL.searchParams.delete('opening')
studioURL.searchParams.set('film','launch')
$<HTMLAnchorElement>('#directFilm').href=studioURL.href
if(options.has('film'))import('./film/studio').then(m=>m.openStudio(canvas,pilot)).catch(problem)
else {titleMenu();start().catch(problem)}
