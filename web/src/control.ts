import './control.css'
import {warnings} from './circuits'
import {trackUnits,trackChannels,differences,rangeMap,navigationFields,navigationNote,pathNotice} from './dynamics'
import {contact} from './contact'
import {recoveryWatch} from './recovery-watch'
import type {ReturnConsole} from './return-panel'
import type {OrbitalRadio} from './radio'
import {roomPanel} from './room-panel'
import {hint,shortcutList,stationShortcuts} from './keyboard'
import {selector as $} from './platform'
import {label,stations,time} from './telemetry'
import type {Command,Pilot,Snapshot} from './pilot'
import type {World} from './world'
import type {CameraName} from './cameras'

const trendNames=['','Altitude · km','Inertial speed · m/s','Dynamic pressure · kPa','Stack mass · t','Thrust · kN','Pad wind · m/s','Mass flow · kg/s',
  'Cabin pressure · kPa','CO₂ · Pa','Oxygen · kPa','Charge · %','Load · W','Air · K']
const units=[1,1e-5,.001,.001,.001,.001,.001,.001,.001,.01,.001,.001,.1,.01]
const windChannels=['East wind · m/s','North wind · m/s','Wind at 2 km · m/s','Wind at 6 km · m/s','Shear to 2 km · m/s','Cloud column · %']
// Comms and recovery can also enter the room, but resume at their own panels.
export const remoteRole=(role:number)=>role===2||role===3||role===8||role===9||role===10
const deskRole=(role:number)=>remoteRole(role)||role===6
const button=(id:string)=>$<HTMLButtonElement>('#'+id)
const set=(element:Element,text:string)=>{if(element.textContent!==text)element.textContent=text}
const write=(id:string,text:string)=>set($('#'+id),text)
const tint=(element:HTMLElement,hue:string)=>{if(element.dataset.tint!==hue)element.dataset.tint=hue}
const reading=(v:number,precision=2)=>v.toFixed(precision)
const row=(where:string,html:string)=>{
  const node=document.createElement('div')
  node.innerHTML=html
  $(where).append(node)
  return node
}

// A cursor samples a particular delivered packet. The graph's time origin is
// held with it while the other two instruments continue to receive data.
function plot(){
  const path=$('#series'),dot=$('#dot'),hair=$('#hair'),empty=$('#emptyPlot')
  const older=button('older'),newer=button('newer'),freeze=button('freeze')
  let locked:Snapshot|undefined,column=6,offset=0
  const series=(f:Snapshot)=>f.role===10?f.range.tracking.plot.filter(r=>r.length>column):f.range.plot
  function paint(f:Snapshot){
    const ref=locked??f,rows=series(ref)
    const n=rows.length-1
    offset=Math.max(0,Math.min(offset,n))
    freeze.disabled=n<0&&!locked
    freeze.setAttribute('aria-pressed',String(!!locked))
    write('freeze',locked?'Return live':'Freeze')
    const weather=ref.role===9
    write('channel',(ref.role===10?trackChannels[column]:weather?windChannels[column-8]:trendNames[column])+'  ›')
    older.hidden=newer.hidden=!locked
    older.disabled=offset>=n;newer.disabled=offset<=0
    hair.hidden=dot.hidden=n<0
    empty.hidden=n>=0
    tint($('#graphValue'),locked?'amber':'blue')
    if(n<0){
      path.setAttribute('d','')
      write('upper','');write('lower','');write('graphValue','—')
      return
    }
    const x=(i:number)=>100*(1-(ref.world-rows[i][0]/20)/60)
    const scale=ref.role===10?trackUnits[column]:weather?(column===13?.1:.001):units[column]
    const values=rows.map(r=>r[column]*scale)
    let low=Math.min(...values),high=Math.max(...values)
    const margin=Math.max(.005,(high-low)*.11)
    low-=margin;high+=margin
    const y=(i:number)=>100*(high-values[i])/(high-low)
    const which=n-offset
    const v=reading(values[which],3)+'   /   '+reading(rows[which][0]/20)+' s'
    write('upper',reading(high,3));write('lower',reading(low,3))
    write('graphValue',v)
    const d=rows.map((r,i)=>(i===0||r[0]-rows[i-1][0]>10?'M':'L')+(10*x(i)).toFixed(2)+' '+y(i).toFixed(2)).join(' ')
    path.setAttribute('d',d)
    dot.style.left=hair.style.left=x(which)+'%'
    dot.style.top=y(which)+'%'
  }
  return {
    paint,reset(role=0){locked=undefined;offset=0;column=role===10?5:role===8||role===9?8:6},
    move(key:string,f:Snapshot){
      if(key==='z'){column=f.role===10?column%8+1:f.role===8||f.role===9?8+(column-7)%6:column%7+1;offset=0}
      if(key==='f' && (locked||series(f).length)){locked=locked?undefined:f;offset=0}
      if(locked && key==='arrowleft')offset=Math.min(series(locked).length-1,offset+1)
      if(locked && key==='arrowright')offset=Math.max(0,offset-1)
      paint(f)
    }
  }
}

export function missionControl(world:World,pilot:Pilot,act:(name:Command,value?:number)=>unknown,
    stop:()=>void,menu:()=>void,notice:(text:string,lifetime?:'paused')=>void,radio:OrbitalRadio,homeward:ReturnConsole,refresh:()=>void){
  const root=$('#desk'),feed=$('#feed'),hud=$('#hud')
  const canvas=$<HTMLCanvasElement>('canvas'),caption=$('#caption'),announce=$('#announce')
  const span=$<HTMLSelectElement>('#deskRate')
  const cams=world.cameras
  let saved:{mode:CameraName;yaw:number;tilt:number;zoom:number}|undefined
  let station=1,confirm=false
  const job=$<HTMLSelectElement>('#job')
  job.onchange=()=>{switchRole(Number(job.value));focus()}
  const graph=plot(),map=rangeMap(()=>world.dayImage)
  let orbitPage=false,tracked=-1
  map.field.onchange=()=>{act('track',Number(map.field.value));focus()}
  const votes=stations.map(s=>row('#votes','<b>'+s+'</b><strong></strong><span></span>'))
  const names=['Altitude · sphere','Speed · inertial','Dynamic pressure','Thrust','Mass flow']
  const habitat=['Cabin pressure','Oxygen','Carbon dioxide','Air temperature','Battery']
  const data=names.map((s,i)=>row('#inbound','<dt>'+s+'</dt><dd><b>—</b><span>'+['km','m/s','kPa','kN','kg/s'][i]+'</span></dd>'))
  const history=Array.from({length:6},()=>{
    const node=document.createElement('li')
    node.innerHTML='<span></span><span></span>'
    $('#messages').append(node)
    return node
  })
  const tabs=Array.from(root.querySelectorAll<HTMLButtonElement>('[data-pane]'))
  function pane(name:string){
    if(root.dataset.view!==name)root.dataset.view=name
    for(const tab of tabs)tab.setAttribute('aria-pressed',String(tab.dataset.pane===name))
  }
  for(const tab of tabs)tab.onclick=()=>pane(tab.dataset.pane!)
  pane('readiness')
  span.innerHTML=$('#rate').innerHTML
  span.onchange=()=>{act('rate',Number(span.value));root.focus({preventScroll:true})}
  const focus=()=>root.focus({preventScroll:true})
  function resize(){
    if(root.hidden)return
    cams.receiverAspect=root.hasAttribute('data-room')?4/3:feed.clientWidth/Math.max(1,feed.clientHeight)
    world.resize()
  }
  const watch=recoveryWatch(homeward.issueOrder,focus)
  const recoveryJob=$<HTMLOptionElement>('option[value="7"]',job)
  const commsJob=$<HTMLOptionElement>('option[value="6"]',job)
  const route=$<HTMLSelectElement>('#callRoute')
  route.onchange=()=>{if(!route.disabled)radio.select(Number(route.value));focus()}
  const room=roomPanel(world,switchRole,focus,resize,notice,()=>{
    if(station===6){radio.returnPanel();refresh()}
    if(station===7)refresh()
  })
  async function fromRecovery(){
    if(!await room.prepare()||!homeward.open()||pilot.state.role!==7)return
    homeward.close()
    if(!saved)enter()
    await room.open('recovery')
    refresh()
  }
  async function fromRadio(){
    if(!await room.prepare()||!radio.open()||pilot.state.role!==6)return
    radio.close()
    if(!saved)enter()
    await room.open('comms')
    refresh()
  }
  new ResizeObserver(resize).observe(feed)
  function leave(){
    if(!saved)return
    room.leave()
    map.release()
    root.hidden=true
    document.body.prepend(canvas)
    hud.append(caption,announce)
    canvas.inert=false
    Object.assign(cams,saved)
    saved=undefined
    cams.receiverAspect=0
    world.resize()
    graph.reset()
    station=1
    confirm=false
    canvas.focus({preventScroll:true})
  }
  function enter(){
    saved={mode:cams.mode,yaw:cams.yaw,tilt:cams.tilt,zoom:cams.zoom}
    hud.hidden=true
    root.hidden=false
    canvas.inert=true
    feed.prepend(canvas)
    feed.append(caption,announce)
    world.set('remote')
    resize()
    focus()
    pane('readiness')
  }
  function sync(f:Snapshot){
    if(f.role===7&&(!room.visible()||!f.returnDesk)){
      const wasDesk=!!saved
      leave()
      if(wasDesk)homeward.show()
      return false
    }
    if(f.yard?.live||f.field||(!deskRole(f.role)&&f.role!==7)||f.role===6&&!room.visible()){leave();return false}
    if(!saved)enter()
    const changed=station!==f.role
    if(changed){
      station=f.role;confirm=false;graph.reset(station);focus()
      orbitPage=false
      if(station!==10)map.release()
      root.toggleAttribute('data-tracking',station===10)
      for(const id of ['groundScope','scopeInfo','trackBar'])$('#'+id).hidden=station!==10
      $('#videoLabel').hidden=station===10
      $('#readiness').setAttribute('aria-label',station===10?'Difference from the ascent plan':'Readiness')
      $('[data-pane="readiness"]').textContent=station===10?'Plan':'Poll'
      if(station===8||station===9)pane('telemetry')
      else pane('readiness')
    }
    const canRecover=!!f.recovery?.available||f.role===7
    if(commsJob.disabled===f.network.active||recoveryJob.disabled===canRecover){
      recoveryJob.disabled=!canRecover
      commsJob.disabled=!f.network.active
      stationShortcuts(job)
    }
    if(job.value!==String(station))job.value=String(station)
    const complete=f.phase==='recovered'
    job.disabled=f.paused||confirm||complete
    span.disabled=button('deskPause').disabled=complete
    room.sync(f,confirm)
    const recovery=watch.sync(f)
    const comms=station===6?contact(f):null
    button('deskRadio').hidden=!f.network.active||!!comms||!!recovery
    button('deskRadio').setAttribute('aria-haspopup',room.visible()?'false':'dialog')
    route.hidden=!comms
    if(comms){
      if(!comms.selectable)radio.select(f.network.route)
      if(route.value!==String(radio.selection()))route.value=String(radio.selection())
      route.disabled=f.paused||!comms.selectable
      write('callSend',comms.command==='call'?'Request report':comms.command==='cancelCall'?'Cancel request':'Awaiting reply')
    }
    const r=f.range,p=r.packet,dir=station===2,cabin=station===8,weather=station===9
    const dynamics=station===10,t=r.tracking,fix=t.sample
    if(dynamics){
      if(tracked!==t.body){tracked=t.body;graph.reset(10)}
      map.paint(f)
      write('trackPage',hint(orbitPage?'Fix · V':'Orbit · V'))
    }
    const pad=f.phase==='pad',count=f.phase==='countdown',held=f.hold,ground=pad||count
    const fresh=comms?f.network.fresh:dynamics?t.fresh:r.fresh,denied=r.approved!==r.answered,veto=r.veto||r.crewVeto||r.weatherVeto
    const own=weather?r.weatherVeto:cabin?r.crewVeto:r.veto
    const source=dynamics?fix:p
    const age=source?reading(f.world-Number(source.tick)/20)+' s':'—'
    const closed=f.phase==='scrub'
    const holdTime=r.heldSince===null?'':reading(f.world-Number(r.heldSince)/20,1)+' s'
    const clear=r.cleared||(count&&!r.manual)
    write('jobLabel','Mission control'+(f.cutoff===null?'':' · Test '+f.cutoff))
    write('clockT',time(f.met))
    write('clockUT',new Date((f.epoch+f.world)*1000).toISOString().slice(11,19)+' UTC')
    write('deskPause',f.paused?'Resume':'Pause')
    if(Number(span.value)!==f.requested)span.value=String(f.requested).replace(/^0\./,'.')
    write('countState',recovery?recovery.station:comms?comms.link:closed?'Scrubbed':held?'Count held':count?'Count running':pad?'Prelaunch':dynamics&&!fix?'Acquiring':fresh?'Tracking':'No carrier')
    tint($('#countState'),recovery?recovery.caution?'amber':'green':comms?fresh?'green':'amber':denied||veto||closed?'red':held||!fresh||(pad&&!r.cleared)?'amber':'green')
    write('elapsed',f.paused?'Paused':(held?holdTime+'  ·  ':'')+f.rate+'×')
    write('instruction',confirm?'End this attempt and cancel launch?':
      closed?'Attempt closed by the flight director.':f.paused?'Resume to continue the procedure.':
      recovery?recovery.hint:
      comms?f.network.stage==='received'&&comms.reply?'Reply via '+comms.reply.receiver+' · '+comms.reply.pressure+' · '+comms.reply.charge:
        comms.guidance:
      dynamics?navigationNote(f):
      dir&&pathNotice(t)?pathNotice(t):
      !ground&&!fresh?'No coverage. Last reception held.':
      weather&&r.weatherVeto?r.canReviewWeather?'Weather limits met. Review to withdraw NO GO.':
        p?.holdSeconds?'Training hold. Each new flash can extend the wait.':'Await a fresh wind and storm report.':
      weather&&ground?'Check wind and storm activity before GO.':
      cabin&&r.crewVeto?r.canReviewCrew?'Crew reply received. Review to withdraw NO GO.':
        p?.alarms?'Check cabin cautions before review.':'Return to the crew and send a cabin check.':
      cabin&&ground?'NO GO requests a check from the crew.':
      cabin&&p?p.alarms?warnings(p.alarms):'Cooling '+(p.switches&8?'on':'off')+' · Load '+reading(p.drawnW,1)+' W':
      !ground?'Telemetry received at SHAR.':
      r.weatherVeto&&(dir||!r.veto)?'Weather NO GO. Check with Weather.':
      r.crewVeto&&(!r.veto||dir)?'Crew NO GO. Check with Crew systems.':
      r.veto?dir?'Vehicle NO GO. Switch to the engineer for review.':
        r.canReview?'A new sample is ready for review.':'Awaiting a new vehicle sample.':
      r.active?'Collecting five station reports.':
      !dir?'Report a vehicle NO GO to inhibit launch.':
      count&&!held?'Hold before ignition if needed.':
      held&&clear?'Cleared to release or scrub.':pad&&clear?'All five stations GO. Authorize the count.':
      pad&&!p?.checked?'Return to crew for boarding and readiness.':'Call a new readiness poll.')
    write('pollTitle',dynamics?'Ascent plan':ground?'Readiness':'Launch record')
    write('round',dynamics?(fix?.offset?'Error':'No match'):r.round?'Poll '+String(r.round).padStart(2,'0'):'Automatic')
    const details=p?[
      p.belts.toString(2).split('1').length-1+'/3 belts · Covers '+(p.sealed?'sealed':'open'),
      reading(p.mass/1000)+' t · '+reading(p.flow,1)+' kg/s',
      'Arm '+Math.floor(100*p.arm)+'% · Services '+Math.floor(100*p.service)+'%',
      p.holdSeconds?'Cell · ≥ '+Math.ceil(p.holdSeconds)+' s hold':reading(p.wind)+' m/s · Test limit '+r.windLimit,
      'SHAR · Age '+age]:[]
    const comparison=dynamics?differences(t):null
    for(const [i,node] of votes.entries()){
      const result=node.children[1] as HTMLElement
      if(comparison){
        const [name,text,note]=comparison[i],a=fix?.offset
        set(node.children[0],name)
        set(result,a?text:'—')
        tint(result,!fresh?'muted':a&&(i===3&&a.distance>t.limit||i===4&&a.deltaV>t.speedLimit)?'amber':'blue')
        set(node.children[2],note)
        continue
      }
      set(node.children[0],stations[i])
      const bit=1<<i,answered=r.answered&bit,approved=r.approved&bit
      const stop=(r.weatherVeto&&i===3)||(r.veto&&i===1)||(r.crewVeto&&i===0)||(answered&&!approved)
      const vote=stop?'NO GO':r.active&&!answered?'Polling':!ground?approved?'GO':'Auto':
        !fresh||!p||!(p.checks&bit)?'Wait':answered?'GO':'Ready'
      const field=node.children[1] as HTMLElement
      set(field,vote)
      tint(field,stop?'red':vote==='GO'||vote==='Ready'?'green':'amber')
      set(node.children[2],details[i]??'Acquiring')
    }
    write('quality',source?(fresh?'Live · ':'Stale · ')+age:'Acquiring')
    tint($('#quality'),fresh?'green':'amber')
    tint($('#inbound'),fresh?'text':'muted')
    const optics=r.optical
    if($('#lost').hidden!==(dynamics||optics.visible))$('#lost').hidden=dynamics||optics.visible
    write('lost',optics.state==='horizon'?'Below the camera horizon':'Target below camera resolution')
    write('videoMode',optics.visible?optics.state==='plume'?'Plume only':'Direct':'No view')
    tint($('#videoMode'),optics.visible?'blue':'amber')
    write('sourceName',dynamics?orbitPage?'Orbit':'Fix':weather?'Weather':cabin?'Cabin':'Range telemetry')
    const storm=p&&p.cellRange!==null
    const metNames=storm?['Pad wind','Shear to 2 km','Cell centre','Flashes','Wait at least']:
      ['Pad wind','Wind at 2 km','Wind at 6 km','Shear to 2 km','Storm cell']
    const values=p?weather?storm?[p.wind,p.shear,p.cellRange!/1000,p.flashes,Math.ceil(p.holdSeconds)]:
      [p.wind,p.wind2km,p.wind6km,p.shear,0]:cabin?[p.airPa/1000,p.o2Pa/1000,p.co2Pa,p.kelvin,p.charge*100]:
      [p.altitude/1000,p.velocity,p.dynamic/1000,p.thrust/1000,p.flow]:[]
    const units=weather?storm?['m/s','m/s','km','','s']:['m/s','m/s','m/s','m/s','']:cabin?['kPa','kPa','Pa','K','%']:['km','m/s','kPa','kN','kg/s']
    const fields=dynamics?navigationFields(t,orbitPage):null
    data.forEach((node,i)=>{
      if(fields){
        const [name,value,unit]=fields[i]
        set(node.children[0],name)
        set(node.children[1].children[0],value)
        set(node.children[1].children[1],unit)
        return
      }
      set(node.children[0],cabin&&i===4&&p?(p.reserve?'CM':'SM')+' battery':(weather?metNames:cabin?habitat:names)[i])
      set(node.children[1].children[0],!p?'—':weather&&!storm&&i===4?'None':
        reading(values[i],weather?storm&&i>=3?0:2:i===0?3:2))
      set(node.children[1].children[1],units[i])
    })
    history.forEach((li,i)=>{
      const event=r.notices[i]
      if(li.hidden===!!event)li.hidden=!event
      if(!event)return
      set(li.children[0],label(event))
      set(li.children[1],reading(Number(event.tick)/20))
    })
    graph.paint(f)
    const allow=(id:string,show:boolean,enabled=true)=>{
      const b=button(id)
      if(b.hidden===show)b.hidden=!show
      const block=f.paused||!enabled
      if(b.disabled!==block)b.disabled=block
    }
    write('toOther',hint(dir?'Vehicle · E':'Director · D'))
    const otherKey=shortcutList(dir?'E':'D')
    if(otherKey)button('toOther').setAttribute('aria-keyshortcuts',otherKey)
    else button('toOther').removeAttribute('aria-keyshortcuts')
    allow('callSend',!!comms,!!comms?.command)
    allow('toCrew',true,!confirm&&f.phase!=='recovered')
    allow('toOther',true,!confirm&&f.phase!=='recovered')
    allow('poll',dir&&(pad||held),!r.active&&!veto)
    allow('authorize',dir&&pad,clear)
    allow('squall',weather&&ground&&!f.storm,r.canSquall)
    allow('flagPath',dynamics&&!ground&&f.phase!=='scrub',t.canFlag)
    allow('readPath',dir&&t.flag?.ack===null)
    allow('bias',dynamics&&pad&&!f.pitchFaultDeg,t.canBias)
    allow('veto',!dir&&!dynamics&&ground&&!own)
    allow('review',!dir&&!dynamics&&ground&&own,weather?r.canReviewWeather:cabin?r.canReviewCrew:r.canReview)
    write('deskHold',hint(held?'Release · H':'Hold · H'))
    allow('deskHold',!cabin&&!weather&&!dynamics&&count&&(!held||dir),!held||clear)
    allow('scrub',dir&&held)
    allow('confirmScrub',confirm)
    $('#decisions').hidden=confirm
    $('#warning').hidden=!confirm
    // Resolve new panel dimensions before the next draw, including paused
    // handovers and immediate returns from the coverage map.
    if(changed&&!room.visible())resize()
    return true
  }
  function switchRole(role:number){
    if(pilot.state.paused){notice('Resume before changing station.','paused');return}
    if(confirm)return
    stop()
    act('role',role)
  }
  function key(k:string) {
    const f=pilot.state
    if(f.field){
      if(k==='k'&&!f.paused){stop();act('field',0);return true}
      return false
    }
    if(!deskRole(f.role)&&!(f.role===7&&room.visible())){
      if(k==='k'){switchRole(2);return true}
      return false
    }
    if(f.role===7&&f.phase==='recovered'){room.key(k);return true}
    if(k===' '){act(f.paused?'resume':'pause');return true}
    if(confirm){
      if(k==='escape'){confirm=false;sync(f);focus()}
      else if(k==='y'&&!f.paused){confirm=false;act('scrub');focus()}
      return k==='escape'||k==='y'
    }
    if(room.key(k))return true
    if(k==='k'&&f.role===6){radio.answer();return true}
    if(k==='escape'||k==='k'){switchRole(1);return true}
    const duty=k==='y'&&f.recovery?.available?7:k==='g'?10:k==='w'?9:k==='c'?8:k==='e'?3:k==='d'?2:0
    if(duty){if(f.role!==duty)switchRole(duty);else room.seat(duty);return true}
    if(f.role===7&&!['1','2','3'].includes(k)){watch.key(k);return true}
    if(f.role===6){
      if(k==='q'&&!route.disabled){
        radio.select((radio.selection()+1)%3)
        route.value=String(radio.selection());focus()
      }
      if(k==='enter'&&!button('callSend').disabled){focus();radio.primary()}
      if(!['1','2','3'].includes(k))return true
    }
    if(f.role===10&&(k==='q'||k==='a')){
      const target=k==='a'?0:Number(map.field.options[map.field.selectedIndex+1]?.value??0)
      if(!map.field.disabled&&target!==f.range.tracking.body){focus();act('track',target)}
      return true
    }
    if(f.role===10&&k==='v'){
      orbitPage=!orbitPage;pane('telemetry');sync(f);focus();return true
    }
    if(['z','f','arrowleft','arrowright'].includes(k)){
      graph.move(k,f);pane('trend');return true
    }
    if(['1','2','3'].includes(k)){act('rate',k==='1'?1:k==='2'?10:1000);return true}
    if(f.paused)return false
    if(k==='s'&&!button('scrub').hidden){
      confirm=true;sync(f);button('keepHold').focus();return true
    }
    const issue=(id:string,command:Command,value=0)=>{
      const b=button(id)
      if(!b.disabled&&!b.hidden){focus();act(command,value)}
    }
    const report=f.role===9?'weatherReport':f.role===8?'crewReport':'report'
    if(f.role===10&&k==='i')issue('bias','pitch',2)
    else if(f.role===10&&k==='n')issue('flagPath','flagPath')
    else if(f.role===2&&k==='r')issue('readPath','flagPath',1)
    else if(k==='i')issue('squall','squall')
    else if(k==='p')issue('poll','poll')
    else if(k==='h'||k==='enter'&&f.hold&&f.role===2)issue('deskHold',f.hold?'release':'hold')
    else if(k==='n')issue('veto',report)
    else if(k==='r'||k==='enter'&&f.role!==2)issue('review',report,1)
    else if(k==='enter')issue('authorize','count')
    else return false
    return true
  }
  for(const [id,k] of Object.entries({
    callSend:'enter',missionControl:'k',bias:'i',flagPath:'n',readPath:'r',trackPage:'v',squall:'i',toCrew:'k',authorize:'enter',deskHold:'h',veto:'n',review:'r',poll:'p',scrub:'s',
    confirmScrub:'y',keepHold:'escape',channel:'z',freeze:'f',older:'arrowleft',newer:'arrowright',deskPause:' '
  }))button(id).onclick=()=>key(k)
  button('deskMenu').onclick=menu
  button('toOther').onclick=()=>key(station===2?'e':'d')
  return {sync,key,leave,focus,room,fromRadio,fromRecovery,visible:()=>!!saved,parked:()=>saved}
}
