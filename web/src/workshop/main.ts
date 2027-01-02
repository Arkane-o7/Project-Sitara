import './workshop.css'
import {options,problem} from '../platform'
import {sound} from '../sound'
import {workshopCue} from '../flight-sounds'
import {openScene} from './scene'
import {preflight} from './preflight'
import {suitControls} from './spacewalk'
import {pairControls} from './docking'
import {orbitPanel} from './orbit-panel'
import {capsuleControls,returnPanel} from './capsule-panel'
import {coordinates} from './capsule-advice'
import {landerControls,landingPanel} from './landing-panel'
import {location as landingLocation} from './landing-advice'
import {lunarHUD,lunarPanel,interval} from './lunar-panel'
import {planetPanel,planetHUD,marsCoast} from './planet-panel'
import {Simulator,waitingForCore,canTransfer,canCapture,canRetarget,type PlanetRoute,onWalk,isBurning,canPlan,canDepart,type Route,type State,type Design} from './vehicle'
import {editor} from './editor'
import {bayEditor} from './bay'
import {pilotStick} from './stick'
import {flightDeck,advice} from './flight-deck'
import {timingPanel} from './ignition-panel'
import {ascentLog} from './ascent-log'
import {rewind} from './rewind'
import {instruments,turnDue,hand,orbit} from './attitude'
import {Archive,missions,guidance,insertionHint,objective,type Mission} from './programme'
import {library,manual} from './library'
import {cameraFiles} from './capture'
import {mission,recover,relative,sync} from './fleet'
import {approaching,type Contact,type MeetingPath} from './vehicle'
import {meetingHUD,meetingPanel,meetingResult} from './meeting-panel'
import {roster} from './roster'
import {$,action,button,clock,contents,distance,input,panel,pressed,row,select,tag,tell,text} from './elements'

async function start(){
  const canvas=$<HTMLCanvasElement>('#view')
  const sim=new Simulator()
  const archive=new Archive()
  const audio=sound(options,tell)
  audio.interactive()
  audio.ambience('hangar')
  const view=await openScene(canvas)
  const gate=preflight(view)
  const flight=$('#flight')
  const workshop=$('#editor')
  const compose=$('#compose')
  const liveClock=!options.has('manual')
  const speed=()=>Number(select('rate').value)
  let run:Mission|undefined
  let coasting=false,stopCoast=false
  let route:Route|undefined
  let planetRoute:PlanetRoute|undefined
  let state:State
  let meeting:MeetingPath|undefined
  let contact:Contact|undefined
  let watchingLauncher=false
  function updateContact(next?:Contact,launcher?:Contact){
    if(!next&&!contact&&!launcher&&!watchingLauncher)return
    watchingLauncher=!!launcher
    const selector=select('camera')
    if(next&&!contact){
      selector.add(new Option('Formation','formation'))
      selector.add(new Option('Reverse','reverse'))
    }
    if(!next&&contact){
      if(view.mode()==='formation'||view.mode()==='reverse')camera('chase')
      selector.querySelector('option[value=formation]')?.remove()
      selector.querySelector('option[value=reverse]')?.remove()
    }
    contact=next
    const other=next??launcher
    view.contact(other,other?mission(archive.data,other.id).ship:undefined)
  }
  function plotMeeting(path?:MeetingPath){
    meeting=path
    view.rendezvous(path,state.radius)
    dirty=true
  }
  let playing=false,photo=false,busy=false,paused=false,dirty=false
  let residual=0,lastSave=0,frameAt=performance.now()
  let pitch=90,heading=90,power=100,steer=true,auto=true,bank=0
  let commands:string[]=[]
  const stick=pilotStick()
  const cockpit=()=>!!(playing&&run?.handLaunch&&state.parts&&state.phase==='flying'&&!state.twins&&
    !state.planet&&!state.journey&&!state.capsule&&!state.landing&&!state.busLink&&!onWalk(state)&&!approaching(state))
  const direct=()=>cockpit()&&!isBurning(state)
  const held=new Set<string>()
  let heldTime=0
  function fail(e:unknown){
    playing=false
    audio.send()
    problem(e)
  }
  let fleetUnavailable=''
  function fleetState(){
    return run?.slot?archive.data.fleet.last:undefined
  }
  function fleetLabel(){
    const ops=archive.data.fleet
    const active=playing?!!run?.slot:ops.enabled
    const count=ops.last?.ships.filter(t=>t.phase==='flying').length??0
    pressed(button('fleet'),active)
    text('fleet',active?'Fleet · '+count:'Fleet')
    button('fleet').hidden=!!run&&!run.slot
    view.fleet(fleetState())
  }
  async function switchCraft(id:number){
    if(fleetUnavailable||busy)return
    const p=archive.data
    const requested=mission(p,id)
    if(requested.phase!=='flying'||!await gate.request())return
    busy=true
    button('closePanel').disabled=true
    files.stop()
    audio.send()
    try{
      save()
      const reply=await sim.request('select '+id)
      if(reply.result||!reply.fleet){tell(reply.message);return}
      if(reply.state.tick!==requested.tick||reply.fleet.clock!==p.fleet.last?.clock)
        throw Error('Saved clock mismatch. Flight stopped.')
      p.goal=requested.goal
      p.fleet.enabled=true
      sync(p,reply.fleet,'select '+id)
      // Changing the controlled craft must not issue a new build command.
      // Its design is applied to the editor only after leaving the flight.
      if(reply.state.journey||requested.route)await view.prepareMoon()
      if(reply.state.landing)await view.prepareLanding()
      run=requested
      state=reply.state
      plotMeeting(approaching(state)?reply.meeting:undefined)
      updateContact(reply.contact,reply.launcher)
      view.rebuild(run.ship,state)
      commands=[]
      panel.close()
      pause(true)
      ready()
      tell('Flying '+run.ship.name+' · Space resumes')
    }finally{
      busy=false
      button('closePanel').disabled=false
    }
  }
  async function fleetMenu(){
    if(photo||panel.open||playing&&!run?.slot)return
    open('Space programme')
    await settle()
    if(!panel.open)return
    if(fleetUnavailable){contents.append(tag('p',fleetUnavailable));return}
    if(run){
      for(const line of commands.splice(0))await execute(line)
      save()
    }
    roster(archive.data,run,value=>{
      archive.data.fleet.enabled=value
      fleetLabel()
      save()
      panel.close()
      void shop.start().catch(fail)
    },id=>void switchCraft(id).catch(fail),planMeeting)
  }
  function planMeeting(id:number){
    const f=fleetState(),target=f?.ships.find(t=>t.id===id)
    const own=f?.ships.find(t=>t.id===run?.slot)
    if(!run?.slot||!target||!own||busy)return
    if(approaching(state)){tell('Stop the current transfer first.');panel.close();return}
    const original=view.mode()
    const before=state.tick
    const contact=relative(own,target)
    pause(true)
    rate(1)
    $('#notice').hidden=true
    open('Meet in orbit')
    camera('map')
    view.forecast(panel)
    pendingCleanup=meetingPanel(sim,state,target,mission(archive.data,id).ship.name,contact.range,plotMeeting,async line=>{
      if(!panel.open||busy||!run||state.tick!==before)throw Error('Reopen Fleet to update this plan.')
      busy=true
      button('closePanel').disabled=true
      try{
        await execute(line)
        if(!approaching(state))throw Error('Flight changed. Reopen Fleet to plan again.')
        defaults(state)
        save()
        panel.close()
        cleanPanel()
        telemetry()
        draw()
        canvas.focus({preventScroll:true})
      }finally{
        busy=false
        button('closePanel').disabled=false
      }
    },run.goal===12)
    const clean=pendingCleanup
    pendingCleanup=()=>{
      clean()
      view.forecast()
      if(!approaching(state)){
        plotMeeting()
        camera(original)
      }
      dirty=true
    }
  }
  function commandMeeting(line:'nextmeet'|'cancel'){
    if(!playing||photo||panel.open||!approaching(state)||commands.includes(line))return
    if(line==='cancel')commands=commands.filter(c=>c!=='nextmeet')
    if(line==='nextmeet'&&commands.includes('cancel'))return
    pause(true)
    residual=0
    rate(1)
    $('#notice').hidden=true
    commands.push(line)
  }
  button('meetStart').onclick=()=>{
    if(button('meetStart').hidden||photo||panel.open||!run?.slot)return
    pause(true)
    const action=button('meetStart').dataset.action
    if(action==='alignpair'||action==='unpack'){
      if(!commands.includes(action)){
        residual=0
        rate(1)
        commands.push(action)
      }
      canvas.focus({preventScroll:true})
      return
    }
    if(action==='return'&&state.busLink){void switchCraft(state.busLink).catch(fail);return}
    void (action==='choose'?fleetMenu():returnToShip()).catch(fail)
  }
  button('meetNext').onclick=()=>commandMeeting('nextmeet')
  button('meetStop').onclick=()=>commandMeeting('cancel')
  button('fleet').onclick=()=>void fleetMenu().catch(fail)
  const catalog=(await sim.request('parts')).catalogue
  if(!catalog)throw Error('Update the pilot files for the parts catalogue.')
  view.catalogue(catalog)
  const quick=editor(archive,{build:d=>sim.build(d),compare(d,apply){
    const {goal,fleet}=archive.data
    open('Compare starts')
    pendingCleanup=timingPanel(sim,d,goal!==8&&(fleet.enabled||goal===11||goal===12),delay=>{
      panel.close()
      apply(delay)
    })
  },render(d,s){
    state=s
    view.rebuild(d,s)
    draw()
  },fail})
  const shop=bayEditor(archive,quick,catalog,view,draw,audio.cue)
  let lastTrail=-1,readingTrail:Mission|undefined
  let review:State|undefined,reviewRate=0
  function draw(){
    if(review){
      view.draw(review)
      audio.send(reviewRate===1?view.mix(review,reviewRate):undefined)
      dirty=false
      return
    }
    if(run&&playing&&view.mode()==='map'&&!state.journey&&!state.capsule&&!state.planet&&
        run!==readingTrail&&(lastTrail<0||lastTrail<36000&&state.tick-lastTrail>=40)){
      const active=readingTrail=run
      lastTrail=state.tick
      void sim.request('trace').then(reply=>{
        if(run!==active||!reply.trace)return
        view.trail(reply.trace)
        dirty=true
      }).catch(()=>{if(run===active)tell('Ascent trace unavailable. Forecast still active.')})
        .finally(()=>{if(readingTrail===active)readingTrail=undefined})
    }
    view.draw(state,route??run?.route,planetRoute??run?.planetRoute)
    if(!playing)shop.frame()
    if(playing)audio.send(paused||panel.open||photo?undefined:view.mix(state,speed()))
    dirty=false
  }
  const files=cameraFiles(canvas,audio,()=>('Sitara-'+(run?.ship??shop.design()).name.replace(/[^a-z0-9_-]+/gi,'-')+(review?'-review-'+review.tick:'-'+state.tick)),draw)
  function save(){
    archive.write()
    lastSave=performance.now()
    if(archive.problem)tell(archive.problem)
  }
  function neutralize(){
    held.clear()
    if(stick.neutral()&&direct()&&!steer)helm()
    if(bank){bank=0;commands.push('roll 0')}
  }
  function pause(value:boolean){
    paused=value
    text('pause',value?'Resume':'Pause')
    neutralize()
    if(playing&&state.parts)telemetry()
    if(paused){audio.send();save()}
    else audio.reset()
    frameAt=performance.now()
    dirty=true
  }
  // Native dialog close events can arrive after the next key reopens it.
  let pendingCleanup:(()=>void)|undefined
  function cleanPanel(){
    pendingCleanup?.()
    pendingCleanup=undefined
  }
  function open(title:string){
    cleanPanel()
    if(photo)composeView(false)
    if(!panel.open)panel.showModal()
    text('panelTitle',title)
    contents.replaceChildren()
    neutralize()
    for(const el of document.querySelectorAll('.down'))el.classList.remove('down')
    audio.send()
    if(run)save()
  }
  panel.onclose=()=>{
    if(panel.open)return
    cleanPanel()
    frameAt=performance.now()
    dirty=true
    if(playing)canvas.focus({preventScroll:true})
  }
  function dismiss(){
    panel.close()
    // close() restores focus to the launcher before the asynchronous close
    // event. A fast Space or Enter must reach the pilot in this interval.
    if(playing)canvas.focus({preventScroll:true})
  }
  button('closePanel').onclick=dismiss
  function help(){
    if(panel.open){dismiss();return}
    open('How to play')
    manual(playing,playing&&!!state.twins,playing&&!!state.journey,playing&&onWalk(state),playing&&(!!state.planet||run?.goal===8),playing&&!!state.landing,playing&&!!state.capsule,cockpit())
    const soundPanel=tag('details')
    soundPanel.append(tag('summary','Sound and captions'))
    const controls=tag('div')
    soundPanel.append(controls)
    audio.panel(controls)
    contents.append(soundPanel)
  }
  button('help').onclick=help
  const suit=suitControls(line=>{
    if(!playing||photo||panel.open)return
    if(line==='walk'){
      for(const k of held)hold(k,false)
      bank=0
    }
    if(line.startsWith('push ')||line==='grip'||line==='haul')rate(1)
    commands.push(line)
  })
  const pair=pairControls(line=>{
    if(!playing||photo||panel.open)return
    if(line==='nextpair'){
      if(commands.includes(line))return
      pause(true)
      rate(1)
      residual=0
      $('#notice').hidden=true
    }
    if(line==='deploy'){
      for(const k of held)hold(k,false)
      bank=0
    }
    if(line.startsWith('jet ')||line==='hold'||line==='undock')rate(1)
    commands.push(line)
  })
  const lander=landerControls(()=>state,line=>{
    if(!playing||photo||panel.open||!state.landing||state.phase!=='flying')return
    if(line==='nextland'||line==='step 100'){
      if(commands.includes(line))return
      pause(true)
      residual=0
    }
    $('#notice').hidden=true
    rate(1)
    commands.push(line)
  },()=>void planLanding().catch(fail))
  const capsule=capsuleControls(()=>state,line=>{
    if(!playing||photo||panel.open||state.phase!=='flying')return
    if(line==='nextentry'||line==='separate'){
      if(commands.includes(line))return
      pause(true)
      residual=0
      rate(1)
    }
    $('#notice').hidden=true
    commands.push(line)
  },()=>void planReturn().catch(fail))
  const dial=instruments()
  const deck=flightDeck(stick,telemetry)
  const startButton=(s:State)=>waitingForCore(s)&&(!s.solids||!!s.solidFuel)
  function telemetry(){
    const s=state
    if(!run)return
    text('time','T+'+clock(s.time))
    text('altitude',distance(s.height))
    text('speed',Math.round(s.speed)+' m/s')
    text('climb',Math.round(s.vertical)+' m/s')
    text('load',s.load.toFixed(2)+' g')
    text('apogee',s.period?distance(s.apoapsis):'Open')
    text('perigee',distance(s.periapsis))
    text('objective',run.winner?'Goal met':missions[run.goal].title)
    const bar=$<HTMLProgressElement>('#progress')
    bar.hidden=run.goal===3
    bar.value=run.winner?1:objective(s,run.ship,run.goal)
    const pilot=cockpit(),onMap=view.mode()==='map'
    const tip=guidance(s,run.ship,run.goal,paused,pilot,onMap)
    text('advice',pilot?advice(s,paused,tip,onMap):tip)
    pair.draw(s,run.ship)
    lunarHUD(s,run.route,coasting)
    planetHUD(s,run.planetRoute,coasting)
    suit.draw(s,run.ship)
    lander.draw(s,run.ship.payload,coasting)
    const wide=select('camera').options[1],lensTitle=s.capsule?'Wide':'Ground'
    if(wide.text!==lensTitle)wide.text=lensTitle
    capsule.draw(s,run.ship.payload)
    flight.classList.toggle('setu',!s.twins&&(run.goal===11||run.goal===12||approaching(s)))
    const transfer=meetingHUD(s,fleetState(),run.goal,run.winner,archive.data,contact)
    const rocket=!(transfer||s.twins||s.journey||s.planet||s.capsule||onWalk(s))
    if(!rocket){deck.update(s,run.ship,false,false,false,false,false);dial(s,false);return}
    text('assist',steer?'Guidance on':'Guidance off')
    pressed(button('assist'),steer)
    pressed(button('automatic'),auto)
    text('automatic',auto?'Auto stage':'Manual stage')
    const solid=s.solids>0
    const stage=button('stage')
    const last=s.active===s.stages.length-1
    const burning=isBurning(s),plan=canPlan(s)
    button('planOrbit').hidden=!plan
    button('stopBurn').hidden=!burning
    const deploying=!button('homeOpen').hidden||!button('separateCM').hidden||!button('deploy').hidden||!button('leaveLab').hidden
    const lunar=(run.goal===6||run.goal===9||run.goal===3&&!deploying)&&canDepart(s)
    const mars=(run.goal===8||run.goal===3)&&!run.slot&&canTransfer(s,run.ship)
    button('moonOpen').hidden=!lunar
    button('marsOpen').hidden=!mars
    stage.hidden=burning||deploying||plan&&last
    button('planOrbit').hidden=!plan||lunar&&(!last||deploying||mars)
    button('planOrbit').classList.toggle('bright',!lunar&&!mars&&!deploying)
    if(!button('meetStart').hidden){
      button('planOrbit').classList.remove('bright')
      if(deploying)button('planOrbit').hidden=true
    }
    button('automatic').hidden=lunar||mars||deploying||plan&&!last||!button('meetStart').hidden
    for(const item of document.querySelectorAll<HTMLButtonElement>('#steering button,#automatic'))item.disabled=burning
    input('throttle').disabled=burning
    const canStart=startButton(s)
    const delay=s.ignition?.trigger??-1
    const primed=s.ignition&&s.ignition.first<0&&s.active===0
    stage.disabled=!canStart&&(burning||(solid?s.solidFuel>0:last)||s.phase!=='flying')
    stage.setAttribute('aria-keyshortcuts',canStart?'I':'Enter')
    stage.title=canStart?'Ignite the core now · I':'Release stage · Enter'
    stage.textContent=canStart?'Ignite · I':solid?(s.solidFuel>0?'Boost '+Math.ceil((s.solidDuration??135)*s.solidFuel/s.solidCapacity)+' s':'Drop boosters'):
      last?'Final stage':'Stage '+(s.active+2)+' ↗'
    const fuel=s.fuel[s.active]
    text('fuel','S'+(s.active+1)+' · '+(fuel/1000).toFixed(1)+' t'+(solid?'  + '+(s.solidFuel*s.solids/1000).toFixed(0)+' t':''))
    const percent=burning?Math.round(s.throttle*100):power
    text('percent',primed?(delay<0?'Off':s.tick<delay?'In '+Math.ceil((delay-s.tick)/20)+' s':power?'Armed':'Off'):percent+'%')
    input('throttle').setAttribute('aria-valuetext',percent+'% requested, '+Math.round(s.throttle*100)+'% delivered')
    if(input('throttle').valueAsNumber!==percent)input('throttle').value=String(percent)
    $('#fuel').title='Liquid stage fuel plus total solid propellant'
    $('#percent').title=percent+'% requested. Delivered '+Math.round(s.throttle*100)+'%.'
    const classic=!s.parts||!!s.landing||s.phase!=='flying'
    const orbital=deck.update(s,run.ship,!classic,cockpit(),paused,auto,steer)
    dial(s,rocket,orbital)
    if(cockpit())$('#lesson').hidden=true
  }
  function defaults(s:State){
    stick.reset(s)
    const input=s.stick
    if(input&&(input.pitch||input.yaw||input.roll||input.slew)&&s.phase==='flying')
      commands.push(stick.line(s.lever,s.automatic))
    pitch=Math.round(s.target)
    heading=Math.round(s.heading)%360
    power=s.inserted?0:s.lever
    steer=s.assisted
    auto=s.automatic
    bank=s.bank
    if(bank){commands.push('roll 0');bank=0}
  }
  function camera(mode:string){
    if(!['chase','mounted','track','map'].includes(mode)&&(!['formation','reverse'].includes(mode)||!contact))return
    select('camera').value=mode
    view.switchTo(mode as 'chase'|'mounted'|'track'|'map'|'formation'|'reverse')
    flight.classList.toggle('chart',mode==='map')
    if(playing&&state.parts)telemetry()
    audio.reset()
    dirty=true
  }
  function ready(){
    if(!run)return
    playing=true
    audio.ambience()
    view.trail([])
    lastTrail=-1
    $('#notice').hidden=true
    workshop.hidden=true
    flight.hidden=false
    text('location',run.slot&&run.goal===12?'Flight '+run.slot+' · '+run.ship.name:run.ship.name)
    text('blueprints','Flight log')
    fleetLabel()
    commands=[]
    held.clear()
    defaults(state)
    select('rate').value='1'
    residual=0
    camera(approaching(state)?'map':contact?'formation':'chase')
    telemetry()
    canvas.focus({preventScroll:true})
    draw()
    frameAt=performance.now()
    save()
  }
  async function launch(asFleet=archive.data.fleet.enabled,byHand=false){
    if(!shop.ready()||playing||busy)return
    void audio.enable()
    if(!await gate.request()||!shop.ready()||playing||busy)return
    button('handLaunch').disabled=button('launch').disabled=true
    shop.save()
    const ops=archive.data.fleet
    if(archive.data.goal===8)asFleet=false
    if(archive.data.goal===11||archive.data.goal===12)asFleet=true
    const next=(ops.last?.ships.at(-1)?.id??0)+1
    const response=await sim.request(asFleet?'depart '+next:'go')
    if(response.result){
      button('handLaunch').disabled=button('launch').disabled=false
      tell(response.message)
      return
    }
    state=response.state
    if(archive.data.goal===11||archive.data.goal===12)ops.enabled=true
    run=archive.begin(shop.design(),archive.data.goal,state,response.fleet)
    if(byHand){
      run.handLaunch=true
      await execute(state.parts?'stick 0 0 0 1 100 0 0 1':'helm 90 90 100 0 0')
      if(state.assisted||state.automatic)throw Error('Manual controls unavailable.')
    }
    pause(byHand)
    ready()
  }
  button('launch').onclick=()=>void launch().catch(fail)
  button('handLaunch').onclick=()=>void launch(undefined,true).catch(fail)
  function helm(){
    const line=direct()&&!steer?stick.line(power,auto):['helm',pitch,heading,power,+steer,+auto].join(' ')
    if(/^(helm|stick) /.test(commands.at(-1)??''))commands.pop()
    commands.push(line)
    telemetry()
  }
  function takeStick(){
    pitch=Math.round(state.pitch)
    heading=Math.round(Math.abs(state.pitch)>89.5?state.heading:state.yaw)%360
    if(!state.inserted&&state.tick>0&&state.fuel[state.active]&&power===state.lever&&state.thrust>0)
      power=Math.min(power,Math.round(100*state.throttle))
    steer=false
  }
  function changeAssist(){
    if(steer){
      if(state.parts&&run&&!isBurning(state))run.handLaunch=true
      takeStick()
    }else{
      stick.neutral()
      steer=true
    }
    helm()
    tell(steer?'Guidance steering toward orbit.':'You have control. W tips forward, S raises the nose.')
  }
  function arrow(key:string,step=3){
    if(steer)takeStick()
    if(key==='w'||key==='s')pitch=Math.min(90,Math.max(-90,pitch+(key==='w'?-step:step)))
    if(key==='a'||key==='d')heading=(heading+(key==='a'?-step:step)+360)%360
    helm()
  }
  function hold(key:string,on:boolean){
    if(on&&isBurning(state))return
    if(on&&playing&&state.parts&&run&&!cockpit()&&steer&&!state.twins&&!state.journey&&!state.capsule&&!state.planet&&!state.landing)run.handLaunch=true
    if(direct()){
      if(on&&steer)takeStick()
      if(!steer&&stick.input(key,on,state.tick,paused))helm()
      return
    }
    if(on===held.has(key))return
    if(on)held.add(key)
    else held.delete(key)
    document.querySelector('[data-axis="'+key+'"]')?.classList.toggle('down',on)
    if(key==='q'||key==='e'){
      bank=(held.has('e')?1:0)-(held.has('q')?1:0)
      commands.push('roll '+bank)
    }else if(on){arrow(key);heldTime=-.19}
  }
  function rate(n:number){
    select('rate').value=String(n)
    audio.reset()
    dirty=true
  }
  const canTick=()=>playing&&!paused&&!photo&&!panel.open&&!document.hidden&&state.phase==='flying'
  async function execute(line:string){
    const active=run
    if(!active||state.phase!=='flying')return
    const response=await sim.request(line)
    if(run!==active)return
    if(response.result){tell(response.message);return}
    const previous=state
    const won=active.winner
    state=response.state
    if(state.stick&&line.startsWith('step ')&&previous.stick?.slew){
      const prior=previous.lever
      if(power===prior)power=state.lever
      // A throttle release may arrive while the worker is in a step.
      for(let i=0;i<commands.length;i++){
        if(!commands[i].startsWith('stick '))continue
        const words=commands[i].split(' ')
        if(Number(words[5])===prior){words[5]=String(state.lever);commands[i]=words.join(' ')}
      }
    }
    archive.journal(active,line,state,response.fleet)
    updateContact(response.contact,response.launcher)
    if(response.meeting)plotMeeting(response.meeting)
    if(approaching(previous)&&!approaching(state)){
      plotMeeting()
      if(contact&&state.meeting?.mode==='complete'&&state.meeting.matched&&view.mode()==='map'&&!files.active())camera('formation')
      rate(1)
      pause(true)
      defaults(state)
    }
    if(line==='alignpair'){held.clear();defaults(state);$('#notice').hidden=true}
    if(['nextmeet','alignpair','nextpair'].includes(line)||state.meeting?.mode!==previous.meeting?.mode)save()
    if(active.slot)fleetLabel()
    if(line==='nextcue'||line==='ignite'||hand(state)&&!line.startsWith('step '))save()
    if(state.ignition?.prompt===state.tick&&state.tick>previous.tick&&waitingForCore(state)){
      rate(1)
      residual=0
      pause(true)
      tell(power?'Core off · Press I to ignite, then resume':'Throttle off · Raise power and press I')
    }else if(line==='ignite')tell(paused?'Start armed · Resume to fire':'Core start requested')
    else if(previous.ignition?.first===-1&&state.ignition&&state.ignition.first>=0)
      tell('Core fired at T+'+Number((state.ignition.first*.05).toFixed(2))+' s')
    if(!paused&&speed()===1&&view.mode()!=='map'){
      // Instrument feedback only. No exterior engine sound in vacuum.
      const feedback=workshopCue(previous,state,line)
      if(feedback)audio.cue(feedback)
    }
    if(hand(state)&&orbit(state)&&!orbit(previous)&&state.lever){
      rate(1)
      tell('Orbit reached · X cuts liquid power')
    }
    else if(!won&&active.winner)tell('Mission complete · '+missions[active.goal].title)
    else if(previous.solids&&!state.solids)tell('Boosters separated')
    else if(previous.active!==state.active)tell('Stage '+(state.active+1)+' ignited')
    if(state.inserted&&!previous.inserted&&!isBurning(state)){
      power=0
      rate(1)
      if(active.goal===11||active.goal===12){
        pause(true)
        $('#notice').hidden=true
      }else tell(insertionHint(active.goal,active.ship.payload,cockpit(),view.mode()==='map'))
    }
    if(line==='cancel'&&!state.journey)delete active.route
    if(!state.planet&&!isBurning(state))delete active.planetRoute
    if(line==='cancel'&&previous.planet?.correcting&&active.planetRoute){
      const forecast=await sim.request('pass '+active.planetRoute.intercept)
      const path=forecast.planetRoute
      if(!path)throw Error(forecast.message||'Cannot forecast the interrupted correction.')
      active.planetRoute={...path,arrival:state.tick+path.ticks,gate:state.tick+path.brakeAt}
    }
    if(!previous.planet&&state.planet){
      camera('chase')
      held.clear()
      rate(1)
    }
    if(state.capsule){
      if(!previous.capsule){
        held.clear()
        defaults(state)
        camera('chase')
        rate(1)
      }
      if(state.capsule.mode!==previous.capsule?.mode||!line.startsWith('step '))save()
      if(state.capsule.mode==='final'&&previous.capsule?.mode!=='final'&&speed()>1){rate(1);pause(true)}
    }
    if(state.landing){
      const leg=state.landing.mode
      if(!previous.landing||leg!==previous.landing.mode){
        if(!previous.landing){held.clear();camera('chase');rate(1)}
        if((!previous.landing||leg==='survey')&&!active.slot&&state.phase==='flying'){
          active.landingSave={log:[...active.log],tick:state.tick,maxHeight:state.maxHeight}
        }
        if(leg==='survey'&&speed()>1){rate(1);pause(true)}
        save()
      }else if(line!=='nextland'&&!line.startsWith('step '))save()
    }
    if(!previous.journey&&state.journey&&view.mode()==='track')camera('chase')
    const lab=state.lab
    if(lab&&(lab.mode!==previous.lab?.mode||lab.fixed!==previous.lab?.fixed)){
      if(lab.mode==='opening'){
        held.clear()
        defaults(state)
        camera('chase')
        tell(previous.lab?'Airlock opening':'Fairing released · Airlock opening')
      }
      if(lab.mode==='inside'){
        defaults(state)
        camera('chase')
      }
      if(['opening','inside','rail','hauling','panel'].includes(lab.mode))rate(1)
      save()
    }
    const t=state.twins,before=previous.twins
    if(t&&!before){
      held.clear()
      defaults(state)
      rate(1)
      camera('chase')
      tell('Satellites released · V changes view')
    }
    if(t?.twoLaunch&&t.mode==='holding'&&before?.cue==='station'&&!t.cue)rate(1)
    if(t&&before&&((t.mode==='approach'&&before.gap>.4&&t.gap<=.4)||
        (t.mode!==before.mode&&['latched','docked','damaged','holding'].includes(t.mode)))){
      rate(1)
    }
    if(t&&(t.mode!==before?.mode||t.link!==before?.link))save()
    if(approaching(previous)&&!approaching(state)&&state.meeting){
      if(state.meeting.mode==='complete')$('#notice').hidden=true
      else tell(meetingResult(state.meeting))
    }
    if(isBurning(previous)&&!isBurning(state)&&!approaching(previous)){
      rate(1)
      defaults(state)
      save()
      if(!previous.planet&&state.planet)tell('Probe released · Space to watch it unfold')
      else if(state.planet?.captured)tell('Mars orbit · Goal met')
      else tell((state.burn.status==='complete'?'Burn complete':'Burn stopped')+' · '+state.burn.delivered.toFixed(1)+' m/s')
    }
    if(!auto&&(previous.solidFuel>0&&!state.solidFuel||previous.fuel[previous.active]>0&&!state.fuel[state.active]))rate(1)
    if(state.phase!=='flying'||state.active!==previous.active||performance.now()-lastSave>1500)save()
  }
  async function drive(seconds:number){
    if(busy||!run||!playing||state.phase!=='flying'||photo||panel.open)return
    busy=true
    try{
      for(const line of commands.splice(0))await execute(line)
      residual+=seconds*20
      let count=Math.floor(residual+1e-8)
      residual-=count
      while(count>0&&run&&state.phase==='flying'){
        const untilEnd=state.planet?Math.round(725760000-state.world*20):Infinity
        const left=approaching(state)?state.meeting!.arrival-state.tick:Infinity
        const cue=state.ignition?.prompt
        const stop=cue&&cue>state.tick&&waitingForCore(state)?cue-state.tick:Infinity
        const tapEnd=direct()?stick.next()-state.tick:Infinity
        const ticks=Math.min(count,24000,untilEnd,left,stop,tapEnd)
        if(ticks<=0){pause(true);tell('End of dated flight window · Open Flight log');break}
        await execute('step '+ticks)
        count-=ticks
        if(direct()&&stick.expire(state.tick)&&!steer)await execute(stick.line(power,auto))
        if(paused)break
      }
      if(!playing)return
      telemetry()
      draw()
      if(state.phase!=='flying'){
        files.stop()
        pause(true)
        if(state.phase!=='landed'&&state.phase!=='recovered')report()
      }
    }finally{busy=false}
  }
  async function settle(){
    while(busy)await new Promise(resolve=>setTimeout(resolve,1))
  }
  let forecast:State|undefined
  async function planReturn(){
    if(!playing||!run||photo||coasting||panel.open||button('homeOpen').hidden)return
    $('#notice').hidden=true
    open('Return to Earth')
    await settle()
    if(!panel.open||!canPlan(state)){panel.close();return}
    pendingCleanup=returnPanel(sim,view.atlas,v=>{forecast=v;dirty=true},async line=>{
      if(!forecast||busy||!run)throw Error('Wait for the forecast.')
      busy=true
      button('closePanel').disabled=true
      try{
        const checkpoint={log:[...run.log],tick:state.tick,maxHeight:state.maxHeight}
        await execute(line)
        if(!isBurning(state))throw Error('Check the fuel and orbit before braking.')
        if(!run.slot)run.entrySave=checkpoint
        commands=[]
        pause(true)
        residual=0
        await execute('burn')
        defaults(state)
        camera('chase')
        telemetry()
        draw()
        panel.close()
        tell('Burn complete · Enter separates the capsule.')
      }finally{busy=false;button('closePanel').disabled=false}
    })
  }
  async function planLanding(){
    if(!playing||!run||photo||coasting||panel.open||button('landOpen').hidden)return
    $('#notice').hidden=true
    open('Land on the Moon')
    await settle()
    if(!panel.open||state.landing||!state.journey?.captured){panel.close();return}
    pendingCleanup=landingPanel(sim,v=>{forecast=v;dirty=true},async line=>{
      if(!forecast||busy||!run)throw Error('Wait for a forecast before release.')
      busy=true
      button('closePanel').disabled=true
      try{
        await view.prepareLanding()
        await execute(line)
        if(!state.landing)throw Error('The flight changed. Check your orbit.')
        commands=[]
        defaults(state)
        pause(true)
        residual=0
        telemetry()
        // Replace the integrated rocket before revealing the new controls.
        // A pilot can resume immediately, even before the next frame.
        draw()
        cleanPanel()
        panel.close()
      }finally{busy=false;button('closePanel').disabled=false}
    })
  }
  async function planOrbit(lunar=false,mars=false){
    const trim=()=>canRetarget(state,run?.planetRoute)
    const allowed=()=>!state.landing&&(mars?(state.planet?canCapture(state)||trim():!!run&&!run.slot&&canTransfer(state,run.ship)):lunar?(state.journey?!isBurning(state):canDepart(state)):canPlan(state))
    if(!playing||photo||panel.open||!allowed()||coasting)return
    cleanPanel()
    const original=view.mode()
    open(mars?(trim()?'Correct course':state.planet?'Mars braking':'Fly to Mars'):lunar?(state.journey?'Lunar braking':'Fly to the Moon'):'Change orbit')
    await settle()
    if(!panel.open||!run||!allowed()){panel.close();return}
    // Apply any pending helm edit before copying the flight for the map.
    for(const line of commands.splice(0))await execute(line)
    if(!allowed()){panel.close();tell('Cut power to plan a burn.');return}
    camera('map')
    let committed=false
    const planner=mars?planetPanel:lunar?lunarPanel:orbitPanel
    pendingCleanup=planner(sim,state,{
      preview(value?:State,path?:Route|PlanetRoute){
        forecast=value
        route=path&&'moon' in path?path:undefined
        planetRoute=path&&'gate' in path?path:undefined
        view.forecast(panel,value)
        dirty=true
      },
      async commit(command,watch){
        if(!forecast||!run||busy)throw Error('Wait for a forecast before flying.')
        busy=true
        button('closePanel').disabled=true
        try{
          if(lunar)await view.prepareMoon()
          if(mars)await view.prepareMars()
          await execute(command)
          if(!isBurning(state))throw Error('The flight changed. Plan again.')
          if(route)run.route=route
          if(planetRoute)run.planetRoute=planetRoute
          if(command.startsWith('capture '))delete run.planetRoute
          if(command.startsWith('brake '))delete run.route
          if(!watch)await execute('burn')
          else if(forecast.burn.target-state.tick>1200){
            const resume=forecast.burn.ignition-240
            while(isBurning(state)&&state.tick<resume){
              const previous=state.tick
              await execute('step '+Math.min(24000,resume-state.tick))
              if(state.tick===previous)throw Error('The coast could not continue.')
            }
          }
          commands=[]
          defaults(state)
          committed=true
          rate(1)
          if(lunar||mars)camera('chase')
          else if(watch)camera(original==='map'?'chase':original)
          pause(!watch)
          residual=0
          telemetry()
          save()
          cleanPanel()
          panel.close()
        }finally{busy=false;button('closePanel').disabled=false}
      },
      close(){
        forecast=undefined
        route=undefined
        planetRoute=undefined
        view.forecast()
        if(!committed)camera(original)
        dirty=true
      }
    },run.planetRoute)
  }
  button('planOrbit').onclick=()=>void planOrbit().catch(fail)
  function toMoon(){
    if(!state.journey&&!canDepart(state)){
      tell('Coast between 150 and 1,200 km to plan a lunar flight.')
      return
    }
    void planOrbit(true).catch(fail)
  }
  function toMars(){
    if(!run)return
    if(!state.planet&&!canTransfer(state,run.ship)){
      tell('Park a survey probe between 150 and 950 km with a full upper stage.')
      return
    }
    if(state.planet&&!canCapture(state)&&!canRetarget(state,run.planetRoute)){
      tell(state.planet.captured?'In orbit · Try V for a survey view.':'Wait for the braking point within 7,000 km of Mars.')
      return
    }
    void planOrbit(false,true).catch(fail)
  }
  button('moonOpen').onclick=toMoon
  button('correctMars').onclick=button('marsOpen').onclick=toMars
  button('lunarBrake').onclick=()=>state.planet?toMars():toMoon()
  async function coast(ticks:number){
    if(!run||!playing||coasting||panel.open||photo||state.landing||(!state.journey&&!state.planet)||isBurning(state)||ticks<=0)return
    const target=state.tick+ticks
    coasting=true
    stopCoast=false
    files.stop()
    pause(true)
    if(busy)await settle()
    busy=true
    $('#notice').hidden=true
    residual=0
    const shared=!!run.slot&&!!fleetState()?.ships.some(t=>t.phase==='flying'&&t.id!==run?.slot)
    const elements=['#nav','#cameras','#timeControls'].map(id=>$(id))
    try{
      elements.forEach(e=>e.inert=true)
      // Keep all physics ticks. Amortise drawing while the worker can
      // still finish a request in about 40 ms. Old journals play as saved.
      let chunk=shared?24000:Math.max(36000,Math.ceil(ticks/20))
      telemetry()
      button('stopCoast').focus({preventScroll:true})
      while(!stopCoast&&state.phase==='flying'&&state.tick<target){
        const from=state.tick
        const start=performance.now()
        await execute((state.planet?'cruise ':'sail ')+Math.min(chunk,target-from))
        if(shared){
          const next=chunk*40/Math.max(1,performance.now()-start)
          chunk=Math.max(1000,Math.min(chunk*2,120000,Math.round(next)))
        }
        if(state.tick===from)break
        telemetry()
        draw()
        if(state.tick<target&&state.phase==='flying')await new Promise<void>(resolve=>requestAnimationFrame(()=>resolve()))
      }
    }finally{
      elements.forEach(e=>e.inert=false)
      busy=coasting=false
      canvas.focus({preventScroll:true})
      telemetry()
      save()
      draw()
      if(state.phase!=='flying')report()
      else if(stopCoast)tell('Coast stopped · Space resumes')
      else if(run.planetRoute?.gate===state.tick)tell('Braking point · Brake to orbit Mars')
      else if(run.planetRoute?.arrival===state.tick)tell('Closest pass · V looks down at Mars')
      else if(run.planetRoute&&run.planetRoute.arrival-state.tick===72000)tell('One hour to Mars · V looks ahead')
      else if(run.route?.arrival===state.tick)tell('Closest pass · Brake to stay at the Moon.')
      else if(run.route&&run.route.arrival-state.tick===12000)tell('10 min to pass · V looks at the Moon')
      frameAt=performance.now()
    }
  }
  button('coastMoon').onclick=()=>void coast(state.planet?marsCoast(state,run?.planetRoute,'gate'):(run?.route?.arrival??0)-state.tick).catch(fail)
  button('approachMoon').onclick=()=>void coast(state.planet?marsCoast(state,run?.planetRoute,'approach'):(run?.route?.arrival??0)-state.tick-12000).catch(fail)
  button('halfMoon').onclick=()=>void coast(state.planet?marsCoast(state,run?.planetRoute,'short'):interval(state,run?.route)).catch(fail)
  button('moonLap').onclick=()=>void coast(state.planet?marsCoast(state,run?.planetRoute,'lap'):Math.round((state.journey?.period??0)*20)).catch(fail)
  button('stopCoast').onclick=()=>{stopCoast=true}
  function stopBurn(){
    if(!isBurning(state))return
    commands.push('cancel')
    rate(1)
  }
  button('stopBurn').onclick=button('stopBrake').onclick=stopBurn
  async function returnToShip(retry=false){
    if(!run)return
    await settle()
    files.stop()
    save()
    const previous=run
    $('#notice').hidden=true
    run=undefined
    updateContact()
    plotMeeting()
    playing=false
    panel.close()
    pause(false)
    audio.send()
    flight.hidden=true
    workshop.hidden=false
    audio.ambience('hangar')
    workshop.classList.remove('editing')
    text('blueprints','My rockets')
    text('location','Hangar')
    view.switchTo('design')
    fleetLabel()
    if(retry&&previous.slot)await shop.load(previous.ship)
    else await shop.start()
    if(retry)await launch(!!previous.slot,previous.handLaunch)
  }
  async function openReplay(){
    if(!run||run.slot||!panel.open||review)return
    const source=run
    const opener=button('rewindOpen')
    if(files.active()){opener.textContent='Stop recording to rewind';return}
    opener.disabled=true
    await settle()
    if(!panel.open||!opener.isConnected||run!==source)return
    open('Rewind ascent')
    pendingCleanup=rewind(sim,view,files,audio,{
      show(s,rate){
        review=s
        reviewRate=rate??0
        draw()
      },
      exit(){
        report()
        document.getElementById('rewindOpen')?.focus()
      },
      resume(s,log){
        // The worker already has the chosen state. Leave the old command
        // history and any later plans on the original flight only.
        cleanPanel()
        const branch=archive.fork(source,s,log)
        run=branch
        state=s
        route=planetRoute=undefined
        forecast=undefined
        view.forecast(undefined)
        panel.close()
        pause(true)
        ready()
        tell(archive.problem||'New attempt · Original flight kept in My rockets')
      }
    })
  }
  function report(){
    if(!run)return
    const splash=state.phase==='recovered'
    const touchdown=state.phase==='landed'||splash
    const ended=state.phase!=='flying'&&!touchdown
    open(splash?'Splashdown':state.capsule?.mode==='landfall'?'Landed on dry ground':touchdown?'Soft touchdown':ended?(state.planet?'Probe lost':state.phase==='impact'?'Surface impact':'Vehicle lost'):'Flight log')
    button('closePanel').hidden=ended
    contents.append(tag('h3',run.ship.name+' · T+'+clock(state.time)),
      tag('p',run.winner?'Goal met. '+missions[run.goal].title:missions[run.goal].brief),
      tag('p','Peak '+distance(state.maxHeight)+' · '+state.maxLoad.toFixed(1)+' g · '+(state.maxQ/1000).toFixed(1)+' kPa'),
      tag('p',guidance(state,run.ship,run.goal,paused,cockpit(),view.mode()==='map')))
    if(state.ignition){
      const {first,trigger}=state.ignition
      contents.append(tag('p',first>=0?'Core fired at T+'+Number((first*.05).toFixed(2))+' s':
        trigger<0?'No core start commanded.':'Core did not fire. Start set for T+'+Number((trigger*.05).toFixed(2))+' s.'))
    }
    if(state.meeting)contents.append(tag('p',meetingResult(state.meeting)))
    const m=state.planet
    if(m)contents.append(tag('p','Mars · '+(m.entry?'Atmospheric entry':m.captured?
      distance(m.periapsis)+' × '+distance(m.apoapsis):'Closest so far '+distance(m.minimum))+' · '+
      m.propellant.toFixed(1)+' kg left · '+Math.floor(state.reserve)+' m/s · '+m.lightTime.toFixed(1)+' s one-way signal time'))
    const c=state.capsule
    if(c)contents.append(tag('p',coordinates(c)+' · '+state.vertical.toFixed(2)+' m/s vertical · '+
      (c.peakHeat/1000).toFixed(1)+' kW/m² peak · '+c.maxLoad.toFixed(2)+' g during return'))
    if(c&&c.touch>=0)contents.append(tag('p','Splashdown at '+Math.abs(c.contactVertical).toFixed(2)+
      ' m/s · '+c.hang.toFixed(1)+'° from vertical · '+c.impactLoad.toFixed(2)+' g peak water load'))
    if(run.entrySave){
      const previous=run,checkpoint=run.entrySave
      const retry=action('Retry from orbit',()=>{
        const copy=structuredClone(previous)
        Object.assign(copy,checkpoint,{log:[...checkpoint.log],id:crypto.randomUUID(),phase:'flying',
          winner:previous.goal===10?false:previous.winner,met:checkpoint.tick*.05,started:Date.now()})
        delete copy.entrySave
        files.stop()
        save()
        playing=false
        run=undefined
        void restore(copy,true).catch(fail)
      })
      retry.id='returnRetry'
      contents.append(row(retry))
    }
    const j=state.journey
    const d=state.landing
    if(d){
      contents.append(tag('p',landingLocation(d)+' · '+d.vertical.toFixed(2)+' m/s vertical · '+d.speed.toFixed(2)+
        ' m/s drift · '+d.slope.toFixed(1)+'° slope · '+d.fuel.toFixed(1)+' kg left'))
      if(run.landingSave){
        const previous=run,checkpoint=run.landingSave
        const retry=action(checkpoint.tick===d.release?'Retry from release':'Retry final approach',()=>{
          const copy=structuredClone(previous)
          Object.assign(copy,checkpoint,{log:[...checkpoint.log],id:crypto.randomUUID(),phase:'flying',
            winner:false,met:checkpoint.tick*.05,started:Date.now()})
          files.stop()
          save()
          playing=false
          run=undefined
          void restore(copy,true).catch(fail)
        })
        retry.id='tryDescent'
        contents.append(row(retry))
      }
    }else if(j)contents.append(tag('p','Moon · '+(j.impact?'Surface impact':j.captured?
      distance(j.periapsis)+' × '+distance(j.apoapsis):'Closest so far '+distance(j.minimum))+' · '+Math.floor(state.reserve)+' m/s left'))
    const lab=state.lab
    if(lab)contents.append(tag('p',(lab.fixed?'Array connected':'Array offline')+' · '+lab.energy.toFixed(2)+
      ' Wh generated · '+lab.gas.toFixed(3)+' kg suit gas · '+Math.round(lab.peakTension)+' N peak pull'+
      (lab.strike>.01?' · '+Math.round(lab.strike*100)+' cm/s fastest contact':'')))
    const t=state.twins
    if(t)contents.append(tag('p','Saathi · '+t.docks+' captures · '+(t.contactSpeed*1000).toFixed(1)+
      ' mm/s last contact · '+t.received.toFixed(2)+' Wh delivered · '+t.a.fuel.toFixed(3)+' kg chaser fuel'))
    if(!ended)contents.append(row(action(touchdown?'Look around':'Continue flying',dismiss,'bright')))
    contents.append(row(action('Back to hangar',()=>void returnToShip().catch(fail),ended?'bright':''),
      action('Retry',()=>void returnToShip(true).catch(fail))))
    if(!ended)contents.append(tag('p','Returning to the hangar saves this flight under My rockets.'))
    if(run.branch)contents.append(tag('p','New attempt from T+'+clock(run.branch.tick/20)+'. The earlier launch is in My rockets.'))
    if(state.tick>0&&!run.slot){
      const past=action('Rewind ascent',()=>void openReplay().catch(fail))
      past.id='rewindOpen'
      past.title='Review the first 30 minutes and fly a new attempt from an earlier moment.'
      contents.append(row(past))
    }
    if(state.tick>0)contents.append(ascentLog(sim))
  }
  async function restore(r:Mission,attempt=false){
    if(playing||busy)return
    void audio.enable()
    if(r.slot){await switchCraft(r.slot);return}
    if(!await gate.request())return
    contents.replaceChildren(tag('p','Replaying saved controls…'))
    button('closePanel').hidden=true
    busy=true
    try{
      archive.data.goal=r.goal
      await shop.load(r.ship)
      if(!shop.ready())throw Error('Saved design cannot launch with these simulation inputs.')
      let latest=shop.current()
      for(const line of r.log){
        const response=await sim.request(line)
        if(response.result)throw Error('Cannot resume this flight. '+response.message)
        latest=response.state
      }
      if(latest.tick!==r.tick||latest.phase!==r.phase||Math.abs(latest.maxHeight-r.maxHeight)>.001)
        throw Error('This recording belongs to another simulation revision.')
      if(latest.journey||r.route)await view.prepareMoon()
      if(latest.planet||r.planetRoute)await view.prepareMars()
      if(latest.landing)await view.prepareLanding()
      if(attempt){
        if(!latest.landing&&!(r.ship.payload===1&&canPlan(latest)))throw Error('This recording has no valid retry point.')
        r.periapsis=latest.periapsis
        r.apoapsis=latest.apoapsis
        archive.data.runs.unshift(r)
      }
      state=latest
      run=r
      panel.close()
      pause(true)
      ready()
      if(!r.slot&&(latest.phase==='breakup'||latest.phase==='impact')){
        report()
        return
      }
      tell(latest.phase==='recovered'?'Splashdown · F2 for a photo':latest.phase==='landed'?'Touchdown · F2 for a photo':'Flight restored · Space resumes')
    }catch(e){
      await shop.start()
      contents.replaceChildren(tag('p',String(e)))
    }finally{if(!playing||!panel.open)button('closePanel').hidden=false;busy=false}
  }
  button('blueprints').onclick=()=>{
    if(playing){report();return}
    open('My rockets')
    pendingCleanup=library(archive,shop.inspection()?.valid===false?null:shop.design(),d=>{panel.close();shop.load(d)},r=>void restore(r).catch(fail),catalog,view.plate)
  }
  panel.addEventListener('close',()=>{if(!panel.open)button('closePanel').hidden=false})
  panel.oncancel=e=>{
    if(panel.classList.contains('rewinding')){
      e.preventDefault()
      button('closePanel').click()
      return
    }
    if(busy||playing&&state.phase!=='flying'&&state.phase!=='landed'&&state.phase!=='recovered')e.preventDefault()
    else if(playing){e.preventDefault();dismiss()}
  }
  button('assist').onclick=changeAssist
  button('automatic').onclick=()=>{auto=!auto;helm()}
  button('pause').onclick=()=>pause(!paused)
  function ignite(){
    if(!waitingForCore(state)||commands.includes('ignite'))return
    if(!power){tell('Raise the liquid throttle before ignition.');return}
    commands.push('ignite')
    canvas.focus({preventScroll:true})
  }
  button('stage').onclick=()=>startButton(state)?ignite():commands.push('stage')
  function changePower(value:number){
    if(isBurning(state))return
    if(state.inserted&&value>0)takeStick()
    power=value
    helm()
  }
  function nextCue(){
    if(cockpit()||!turnDue(state)||steer||commands.includes('nextcue'))return
    pause(true)
    residual=0
    rate(1)
    $('#notice').hidden=true
    commands.push('nextcue')
  }
  function setCue(){
    if(cockpit()||!turnDue(state)||steer)return
    pitch=Math.round(state.cue)
    helm()
  }
  button('nextCue').onclick=nextCue
  button('setCue').onclick=setCue
  button('cutEngine').onclick=()=>changePower(0)
  input('throttle').oninput=()=>changePower(input('throttle').valueAsNumber)
  select('rate').onchange=()=>{
    rate(speed())
    if(playing)canvas.focus({preventScroll:true})
  }
  select('camera').onchange=()=>{
    camera(select('camera').value)
    if(playing)canvas.focus({preventScroll:true})
  }
  function composeView(on:boolean){
    if(on===photo)return
    if(on&&files.active()){tell('Stop the recording before pausing for a photo.');return}
    if(on&&view.mode()==='map')camera('chase')
    compose.hidden=!on
    flight.hidden=on
    $('#nav').hidden=on
    photo=on
    audio.send()
    if(on){
      $('#notice').hidden=true
      neutralize()
      input('lens').value=String(view.optics())
      text('lensValue',Math.round(view.optics())+'°')
      button('still').focus()
    }else{
      canvas.focus({preventScroll:true})
      frameAt=performance.now()
    }
    dirty=true
  }
  button('photo').onclick=()=>composeView(true)
  button('leavePhoto').onclick=()=>composeView(false)
  input('lens').oninput=()=>{
    view.setLens(input('lens').valueAsNumber)
    text('lensValue',Math.round(view.optics())+'°')
    dirty=true
  }
  button('still').onclick=files.photo
  button('record').onclick=files.toggle
  for(const btn of document.querySelectorAll<HTMLButtonElement>('[data-axis]')){
    const key=btn.dataset.axis!
    btn.onpointerdown=e=>{
      e.preventDefault()
      btn.setPointerCapture(e.pointerId)
      hold(key,true)
    }
    btn.onlostpointercapture=()=>hold(key,false)
    btn.onclick=e=>{if(!e.detail){if(direct()){hold(key,true);hold(key,false)}else arrow(key)}}
  }
  function commandDeck(action:()=>void){
    if(!playing||!run||!state.parts||isBurning(state)||panel.open||photo)return
    run.handLaunch=true
    action()
    telemetry()
    canvas.focus({preventScroll:true})
  }
  view.mapFraming(()=>{dirty=true})
  button('mapSwitch').onclick=()=>{
    camera(view.mode()==='map'?'chase':'map')
    canvas.focus({preventScroll:true})
  }
  button('cut').onclick=()=>commandDeck(()=>{if(steer)takeStick();changePower(0)})
  button('full').onclick=()=>commandDeck(()=>pilotKey('z',false))
  button('lockPose').onclick=()=>commandDeck(()=>pointTo(steer||!stick.mode()?1:0))
  button('jets').onclick=()=>commandDeck(()=>{
    if(steer){takeStick();helm()}else pilotKey('r',false)
  })
  button('fine').onclick=()=>commandDeck(()=>pilotKey('f',false))
  select('reference').onchange=()=>commandDeck(()=>{
    const val=Number(select('reference').value)
    if(val<0){if(!steer)changeAssist()}
    else pointTo(val)
  })
  function pointTo(mode:number){
    if(!direct())return
    if(steer)takeStick()
    stick.command(mode)
    helm()
  }
  function pilotKey(k:string,repeat:boolean){
    if(k===' '||k==='p'){
      if(!repeat){
        if(k==='p'||paused)pause(!paused)
        else if(button('stage').disabled){
          tell(state.solidFuel?'Boosters still burning':'No further stage')
        }else if(!button('stage').hidden)button('stage').click()
      }
      return true
    }
    if(k==='u'){if(!repeat)audio.toggle();return true}
    if(k==='m'||k==='o'){
      if(!repeat){
        if(k==='m')camera(view.mode()==='map'?'chase':'map')
        else if(canPlan(state))void planOrbit().catch(fail)
        else tell('Coast above 100 km with fuel to change orbit.')
      }
      return true
    }
    if(!direct())return false
    if(k==='shift'||k==='control'){if(!repeat)hold(k,true);return true}
    if(!['z','r','t','f','c'].includes(k))return false
    if(repeat)return true
    if(k==='c'){camera(view.mode()==='mounted'?'chase':'mounted');return true}
    if(steer)takeStick()
    if(k==='z')power=100
    if(k==='t')stick.command(stick.mode()?0:1)
    if(k==='r')stick.toggleJets()
    if(k==='f')stick.toggleFine()
    helm()
    return true
  }
  window.addEventListener('keydown',e=>{
    const k=e.key.toLowerCase()
    if((e.metaKey||e.ctrlKey)&&k==='z'&&!playing&&!shop.currentBay()&&!panel.open&&e.target!==input('name')){
      e.preventDefault();button('undo').click();return
    }
    if(e.metaKey||e.altKey||e.ctrlKey&&k!=='control')return
    if(shop.currentBay()&&e.target instanceof HTMLInputElement)return
    if(coasting){
      if(k===' '||k==='escape'){e.preventDefault();stopCoast=true}
      return
    }
    if(panel.open&&(panel.classList.contains('charting')||panel.classList.contains('rewinding')))return
    if(e.target instanceof HTMLInputElement||e.target instanceof HTMLSelectElement){
      if(k==='escape'&&photo){composeView(false);return}
      if(k==='escape'){canvas.focus();return}
      if(k==='enter'&&e.target===input('name')){e.target.blur();return}
      if(e.target===input('name')||!['f2','f3','?',' ','p','x','n','c','r','i'].includes(k))return
    }
    if(k==='?'){e.preventDefault();help();return}
    if(k==='l'&&!panel.open&&!photo&&!e.repeat){e.preventDefault();void fleetMenu().catch(fail);return}
    if(panel.open)return
    if(k==='home'){view.reset();dirty=true;e.preventDefault();return}
    if(k==='+'||k==='='||k==='-'){view.dolly(k==='-'?.14:-.14);dirty=true;e.preventDefault();return}
    if(k.startsWith('arrow')){
      view.turn(k==='arrowleft'?12:k==='arrowright'?-12:0,k==='arrowup'?12:k==='arrowdown'?-12:0)
      dirty=true
      e.preventDefault()
      return
    }
    if(!playing){
      if(k==='escape')workshop.classList.remove('editing')
      return
    }
    if(k==='f2'||photo&&k==='escape'){e.preventDefault();if(!e.repeat)composeView(!photo);return}
    if(photo)return
    if((k===' '||k==='enter')&&e.target instanceof HTMLButtonElement&&e.target.matches(':focus-visible'))return
    if(approaching(state)&&['n','x','p','c','r','w','s','a','d','q','e','[',']','g','enter'].includes(k)){
      e.preventDefault()
      if(e.repeat)return
      if(k==='n')commandMeeting('nextmeet')
      else if(k==='x')commandMeeting('cancel')
      else tell('Press X to stop the transfer before taking control.')
      return
    }
    if(k==='enter'&&!button('meetStart').hidden&&button('meetStart').hasAttribute('aria-keyshortcuts')){
      e.preventDefault()
      if(!e.repeat)button('meetStart').click()
      return
    }
    if(capsule.key(k,e.repeat)){e.preventDefault();return}
    if(lander.key(k,e.repeat)){e.preventDefault();return}
    if(suit.key(state,k,e.repeat)){e.preventDefault();return}
    if(k==='n'&&!state.twins&&!e.repeat){
      e.preventDefault()
      if(state.planet||run?.goal===8)toMars()
      else toMoon()
      return
    }
    if(state.planet&&['w','a','s','d','q','e','[',']','enter','g','p'].includes(k)){
      e.preventDefault()
      if(k==='p'&&!e.repeat)toMars()
      return
    }
    if(state.journey&&['w','a','s','d','q','e','[',']','enter','g','p'].includes(k)){
      e.preventDefault()
      if(k==='p'&&!e.repeat)toMoon()
      return
    }
    if(pair.key(state,k,e.repeat)){e.preventDefault();return}
    if(isBurning(state)&&['w','a','s','d','q','e','[',']','enter','g'].includes(k)){
      e.preventDefault()
      if(!e.repeat)tell('Press X to stop this burn before taking control.')
      return
    }
    if(cockpit()&&pilotKey(k,e.repeat)){e.preventDefault();return}
    if(['w','a','s','d','q','e'].includes(k)){
      hold(k,true)
      e.preventDefault()
      return
    }
    if(k==='['||k===']'){
      changePower(Math.max(0,Math.min(100,power+(k==='['?-5:5))))
      return
    }
    if(e.repeat)return
    if(k===' '&&state.phase==='flying')pause(!paused)
    else if(k==='p'){
      if(canPlan(state))void planOrbit().catch(fail)
      else tell('Coast in orbit above 100 km with fuel to change orbit.')
    }
    else if(k==='i'&&waitingForCore(state))ignite()
    else if(k==='c'&&turnDue(state))nextCue()
    else if(k==='r'&&turnDue(state))setCue()
    else if(k==='x'&&hand(state))changePower(0)
    else if(k==='x')stopBurn()
    else if(k==='enter')commands.push('stage')
    else if(k==='g')changeAssist()
    else if(k==='5'&&contact)camera(view.mode()==='formation'?'reverse':'formation')
    else if(k==='4')camera(view.mode()==='map'?'chase':'map')
    else if(k==='v'){
      const lens=select('camera')
      camera(lens.options[(lens.selectedIndex+1)%lens.length].value)
    }else if(['1','2','3'].includes(k))rate([1,5,20][Number(k)-1])
    else if(k==='m')audio.toggle()
    else if(k==='f3')files.toggle()
    else if(k==='escape')report()
    else return
    e.preventDefault()
  })
  window.addEventListener('keyup',e=>{
    const k=e.key.toLowerCase()
    if(held.has(k)||stick.pressed(k))hold(k,false)
  })
  window.addEventListener('blur',neutralize)
  document.addEventListener('visibilitychange',()=>{
    if(document.hidden&&playing){stopCoast=true;pause(true);files.stop()}
    frameAt=performance.now()
  })
  window.addEventListener('pagehide',()=>{if(run)save();files.stop();audio.close()})
  let drag:{id:number,x:number,y:number,length:number,pan:boolean}|undefined
  canvas.onpointerdown=e=>{
    drag={id:e.pointerId,x:e.clientX,y:e.clientY,length:0,pan:shop.currentBay()&&(e.button===1||e.shiftKey)}
    canvas.setPointerCapture(e.pointerId)
  }
  canvas.onpointermove=e=>{
    if(drag?.id!==e.pointerId)return
    const x=e.clientX-drag.x,y=e.clientY-drag.y
    drag.length+=Math.hypot(x,y)
    if(drag.length>3){
      if(drag.pan)view.raise(y)
      else view.turn(x,y)
    }
    drag.x=e.clientX;drag.y=e.clientY
    dirty=true
  }
  canvas.onpointerup=e=>{
    if(drag?.id===e.pointerId&&drag.length<=4){
      if(shop.currentBay()){
        const key=view.pickSlot(e.clientX,e.clientY)
        if(key)shop.pick(key)
      }else{
        const key=view.pick(e.clientX,e.clientY)
        if(key!==undefined)shop.choose(key)
      }
    }
    drag=undefined
  }
  canvas.onlostpointercapture=()=>{drag=undefined}
  canvas.addEventListener('wheel',e=>{
    e.preventDefault()
    if(shop.currentBay()&&e.shiftKey)view.raise(-(e.deltaY||e.deltaX))
    else view.dolly(Math.max(-.25,Math.min(.25,e.deltaY*.0012)))
    dirty=true
  },{passive:false})
  for(const el of document.querySelectorAll<HTMLButtonElement>('[data-view]')){
    el.onclick=()=>{
      if(el.dataset.view==='reset')view.reset()
      else view.dolly(el.dataset.view==='plus'?-.2:.2)
      dirty=true
    }
  }
  window.addEventListener('resize',()=>{dirty=true})
  new ResizeObserver(()=>{dirty=true}).observe($('#configure'))
  function update(time:number){
    const elapsed=Math.max(0,Math.min(.25,(time-frameAt)*.001))
    if(!busy){
      frameAt=time
      if(liveClock&&canTick()&&held.size){
        heldTime+=elapsed
        if(heldTime>.065){
          const delta=Math.floor(heldTime/.065)
          for(const key of held)if('wasd'.includes(key))arrow(key,delta)
          heldTime-=delta*.065
        }
      }
      if(!panel.open&&playing&&!photo&&(commands.length||liveClock&&canTick())){
        const delta=canTick()&&liveClock?elapsed*speed():0
        if(commands.length||residual+delta*20>=1)void drive(delta).catch(fail)
        else{residual+=delta*20;if(dirty)draw()}
      }else if(dirty)draw()
    }
    requestAnimationFrame(update)
  }
  if(archive.data.fleet.history.length){
    const f=archive.data.fleet
    const update=(n:number)=>text('loadStatus','Restoring fleet · '+n+' of '+f.history.length+' commands')
    update(0)
    try{await recover(sim,f,update)}
    catch(e){fleetUnavailable=String(e);archive.block(fleetUnavailable)}
  }
  fleetLabel()
  await shop.start()
  if(!shop.current())return
  window.advanceTime=async(ms:number)=>{
    await settle()
    if(!Number.isFinite(ms)||ms<0||ms>3600000)throw Error('Choose a duration up to one hour.')
    if(playing&&(canTick()||commands.length))await drive(canTick()?ms*.001:0)
    else draw()
    await settle()
    frameAt=performance.now()
  }
  window.render_game_to_text=()=>JSON.stringify({mode:view.mode(),state,review,reviewRate,playing,paused,photo,recording:files.active(),
    bay:shop.inspection(),scene:view.stats(),forecast,meeting,route:route??run?.route,planetRoute:planetRoute??run?.planetRoute,coasting,fleet:fleetState(),design:run?.ship??shop.design(),goal:archive.data.goal,won:run?.winner,
    report:panel.open?contents.textContent:undefined,sound:audio.report(),coordinates:'Inertial SI. Body +Z toward nose.'})
  $('#interface').hidden=false
  $('#loading').hidden=true
  gate.warm()
  if(archive.problem)tell(archive.problem)
  const home=$<HTMLAnchorElement>('#home')
  const flags=new URLSearchParams()
  for(const k of ['backend','quality','mute'])if(options.has(k))flags.set(k,options.get(k)!)
  if(flags.size)home.search=flags.toString()
  requestAnimationFrame(update)
}
start().catch(problem)
