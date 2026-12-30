import {game_acceptance as band} from '../../missions/gaganyaan/reference.json'
import {circuits,warnings} from './circuits'
import {reviewAim} from './burn-cue'
import type {Snapshot,FlightEvent,Command,FlightPart} from './pilot'
const fixed=(n:number,d=1)=>n.toLocaleString('en-US',{minimumFractionDigits:d,maximumFractionDigits:d})
const labels:Record<string,string>={
  'entry-interface':'Atmospheric entry','plasma-loss':'Radio blackout','plasma-clear':'Blackout ended',
  'cover-mortars':'Cover chutes fired','drogues-away':'Drogues released',
  'drogue-mortars':'Drogues fired','pilot-mortars':'Pilot chutes fired',
  'splashdown':'Splashdown','water-cutaway':'Parachutes released','ground-contact':'Ground contact',
  'primary-command':'Inflating primary floats','secondary-command':'Inflating backup floats',
  'impact-envelope':'Impact limit exceeded','hard-water-impact':'Hard splashdown','shield-breach':'Shield breached',
  'land-impact':'Inland impact','shore-unresolved':'Surface unresolved',
  'flotation-shortfall':'Incomplete inflation','manual-inflation':'Manual inflation',
  'upright':'Capsule upright','upright-lost':'Capsule tilted','coastal-uncertainty':'Uncertain shoreline',
  'crew-preparation':'Suit room','suit-don':'Dressing','suit-rings':'Fitting gloves',
  'suit-test':'Filling suit','suit-test-stop':'Test stopped','suit-relieved':'Room pressure',
  'suit-leak-introduced':'Loose ring set','suit-pass':'Pressure test passed','suit-leak':'Leak detected',
  'suit-ventilation':'Connecting fan','suit-portable':'Portable fan ready','suits-manual':'Crew control',
  'suits-delegated':'Suit checks delegated','crew-transfer-ready':'Crew ready','crew-van':'Van departing',
  'crew-transfer-hold':'Stop requested','crew-transfer-go':'Continuing','crew-parked':'Parked at apron',
  'crew-door-open':'Van door open','crew-approach':'Following guide','crew-on-deck':'On the deck',
  'suits-complete':'Ready for the lift','preparation-skipped':'Skipped to pad',
  'weather-reviewed':'Weather reviewed','weather-no-go':'Weather · NO GO','squall-start':'Training storm',
  'path-flagged':'Path deviation reported','path-readback':'Path report read back','track-selected':'Tracking target changed',
  'weather-window':'Storm window clear','weather-flash':'Cell discharge',
  'crew-reviewed':'Crew check reviewed','crew-no-go':'Crew systems · NO GO','cabin-confirmed':'Cabin check sent',
  'vehicle-reviewed':'Vehicle reviewed','vehicle-no-go':'Vehicle · NO GO','count-scrubbed':'Launch scrubbed',
  'poll-open':'Poll opened','poll-go':'Poll · GO','poll-no-go':'Poll · NO GO','poll-withdrawn':'Poll withdrawn',
  'lift-start':'Lift departing','lift-arrived':'Lift at landing','ingress-assisted':'Assisted boarding',
  'hatch-opening':'Opening access covers','hatch-open':'Passage clear','hatch-closing':'Closing covers',
  'hatch-sealed':'Both covers latched','inner-latched':'Pressure hatch latched','outer-clear':'Outer cover clear',
  'crew-queued':'Seat change queued','crew-push':'Pushed off','crew-caught':'Grip held',
  'crew-grip':'Taking hold','crew-assist':'Assistance engaged','crew-released':'Unbuckled','crew-restrained':'Secured in seat',
  'belt-secured':'Restraint secured','belt-released':'Restraint released','crew-changed':'Seat selected',
  'crew-seated':'Crew seated','cabin-ready':'Cabin ready','count-start':'Count started',
  hold:'Countdown on hold',resume:'Count resumed','arm-moving':'Arm retracting','arm-clear':'Arm clear',
  'umbilical-moving':'Service arms retracting','umbilical-clear':'Service arms clear',
  'plug-free':'Booster leads released','plug-parked':'Booster leads stowed',
  ignition:'HS200 ignition',release:'Liftoff','core-start':'L110-G ignition','solid-cutoff':'HS200 burnout',
  'booster-release':'Boosters separated','ejection-end':'Separation motors off',
  'escape-release':'Escape system released',
  'pad-exercise':'Offshore wind exercise','pad-reset':'Ordinary wind restored','pad-abort':'Pad escape commanded',
  'escape-ignition':'Escape motors ignited','local-standby':'Recovery ship on station',
  'escape-liftoff':'Crew stack clear of support','service-clear':'Folded wings clear',
  'grids-open':'Grid fins extended','pitch-ignition':'Pitch motor ignited',
  'high-tail':'High motors spent','low-tail':'Low motor spent',
  'shield-free':'Capsule separated','shroud-clear':'Fairing clear of capsule',
  'core-cutoff':'Core shutdown','core-release':'Core separated','upper-start':'C32-G ignition',
  'upper-target':'Transfer speed reached','pilot-cutoff':'Pilot cut the upper engine',
  'upper-cutoff':'Upper stage shutdown','module-release':'Orbital module released',coasting:'Transfer coast',
  'service-start':'Circularization burn','service-cutoff':'Service engines off','coast-test':'Coast test started',
  'array-deploy':'Solar array deploying','array-online':'Solar array deployed',
  'eclipse-entry':'Entered Earth shadow','eclipse-exit':'Left Earth shadow',
  'signal-lost':'Signal lost','signal-acquired':'Carrier acquired','radio-interrupted':'Transmission interrupted',
  'call-queued':'Cabin report requested','call-cancelled':'Call cancelled','call-received':'Crew call received',
  'uplink-sent':'Request transmitted','call-missed':'Pass missed','readback-recorded':'Crew reply recorded',
  'readback-sent':'Crew reply sent','readback-received':'Ground received crew reply',
  'coast-started':'Coasting to selected time','coast-arrived':'Coast complete · 1×','coast-cancelled':'Coast cancelled',
  'plane-ignition':'Plane change started','orbit-ignition':'Orbit change started','orbit-cutoff':'Orbit change stopped',
  'attitude-mode':'New attitude target','attitude-trim':'Hold adjusted','attitude-locked':'Tracking target',
  'attitude-lost':'Tracking lost','attitude-unpowered':'Jets idle · No power','attitude-empty':'Service tank empty',
  'observation-lost':'Reading interrupted','earth-observed':'Earth position recorded',
  'upper-depleted':'Upper stage empty','unsafe-transfer':'Transfer too low','orbit-certified':'Orbit verified','early-cutoff':'Early upper-stage cutoff','surface-intersection':'Orbit intersects Earth',
  'pitch-fault':'Instructor pitch bias armed','cutoff-armed':'Upper-stage cutoff scheduled','rate-requested':'Time rate set',paused:'World paused',resumed:'World running'
}
export const stations=['Crew','Vehicle','Interfaces','Weather','Telemetry']
export function label(e:Pick<FlightEvent,'kind'|'value'>){
  if(e.kind==='circuit-on'||e.kind==='circuit-off')
    return (circuits.find(([id])=>id===e.value)?.[1]??'Circuit')+(e.kind==='circuit-on'?' on':' off')
  if(e.kind==='cabin-alarm'||e.kind==='cabin-ack'||e.kind==='cabin-clear')
    return (e.kind==='cabin-alarm'?'Warning':e.kind==='cabin-ack'?'Acknowledged':'Cleared')+' · '+warnings(e.value)
  if(e.kind==='station-go'||e.kind==='station-no-go')
    return stations[Math.log2(e.value)]+' · '+(e.kind==='station-go'?'GO':'NO GO')
  if(e.kind==='crew-received')return 'Aboard ship · '+['','Left seat','Centre seat','Right seat'][e.value]
  if(e.kind==='crew-recovered')return 'Crew recovered'
  if(e.kind==='main-descent'||e.kind==='main-shortfall')return 'Main chutes · '+e.value+'/3 open'
  if(e.kind==='primary-inflation'||e.kind==='secondary-inflation')
    return (e.kind==='primary-inflation'?'Primary':'Backup')+' floats · '+e.value+'/3 filled'
  if(e.kind==='entry-bank')return !e.value?'Level requested':'Bank '+Math.abs(e.value)+'° '+(e.value>0?'left':'right')
  if(e.kind==='flight-control')return ['Autopilot','Assisted steering','Direct steering'][e.value]
  if(e.kind==='manual-upper')return e.value?'Pilot controls cutoff':'Upper cutoff delegated'
  if(e.kind==='manual-insertion')return e.value?'Manual service engines':'Service engines delegated'
  if(e.kind==='manual-stages')return e.value?'Manual stages':'Automatic stages'
  if(e.kind==='role-changed')return ['','Crew','Flight director','Vehicle engineer','Observer','Instructor','Communications','Recovery team','Crew systems','Weather','Dynamics'][e.value]
  const s=labels[e.kind]??e.kind.replaceAll('-',' ')
  return e.kind.startsWith('belt-')||e.kind.startsWith('suit-')||e.kind==='crew-changed'?s+' · '+e.value:s
}
export function time(t:number) {
  const a=t<0?Math.ceil(-t):Math.floor(t), two=(n:number)=>String(n).padStart(2,'0')
  return 'T'+(t<0?'−':'+')+[Math.floor(a/3600),Math.floor(a/60)%60,a%60].map(two).join(':')
}
export function task(f:Snapshot):[string,string,string?,Command?]{
  if(f.range.crewVeto&&f.checked&&(f.phase==='pad'||f.phase==='countdown')){
    if(f.range.needsReply)return ['Cabin check','Confirm all restraints, covers and cabin status for Crew systems.','Send check','checkCabin']
    return ['Cabin check sent','Open Mission control and select Crew systems to review the reply.']
  }
  if(f.range.weatherVeto&&(f.phase==='pad'||f.phase==='countdown'))
    return ['Weather hold','Open Mission control and select Weather to review the latest wind and storm report.']
  switch(f.phase){
    case 'pad':
      if(f.access.door)return ['Access covers',`${f.access.door>0?'Opening':'Closing'} · ${Math.round(f.access.travel*100)}% open`]
      if(!f.boarded&&!f.access.sealed)return ['Hatch open','Return to the arm with V to enter.','Close covers','hatch']
      if(!f.boarded)return ['Second launch pad','Bring all three crew members aboard and secure their restraints.','Board crew','board']
      if(!(f.access.restraints&(1<<(f.crew-1))))return ['Seat 0'+f.crew,'Fasten your restraint before the readiness poll.','Secure belt · B','belt']
      if(!f.access.sealed)return ['Hatch open','Latch the pressure hatch and close the outer cover.','Close covers · O','hatch']
      if(f.access.restraints!==7)return f.access.assist?['Crew check','Waiting for the remaining crew to secure their belts.']:
        ['Loose restraint','Select the unrestrained seat with Q.']
      if(!f.checked)return ['Crew seated','Confirm the cabin is ready for the countdown.','Confirm ready','ready']
      if(f.range.manual)return ['Crew ready','Use Mission control to poll and authorize the count.']
      return ['Ready for count','The crew arm will retract during the 60-second count.','Start countdown','count']
    case 'countdown':
      if(f.hold&&f.escape?.exercise&&f.returnDesk)
        return ['Pad escape exercise','Open Pad escape with N and confirm the command. H resumes the launch instead.']
      if(f.hold&&f.range.manual)return ['Count on hold',f.range.veto?'Vehicle NO GO. The engineer must review a new sample.':'Return to Mission control for release.']
      if(f.hold)return ['Count on hold','Range time is advancing. The arm drives and countdown are held.','Release hold','release']
      return ['Count running',f.umbilical===1?'Arms clear. Booster leads release at liftoff.':
        f.umbilical>0?'Service arms retracting · '+Math.floor(100*f.umbilical)+'%':
        f.arm===1?'Crew arm clear. Service lines connected.':f.arm>0?'Crew arm retracting · '+Math.floor(100*f.arm)+'%':
        'Hold at any time before ignition.','Hold count','hold']
    case 'transfer':return ['Transfer orbit','The module is coasting toward apogee. The service engines will raise perigee.']
    case 'circularizing':return ['Service module','Watch the speed error and both ends of the orbit.']
    case 'qualifying':return ['Orbit check',fixed(f.turns*100,1)+'% of one lap with engines off. Keep the high and low points within 380–420 km.']
    case 'orbit':{
      const a=f.manoeuvre
      if(a?.running)return ['Orbit change',Math.max(0,Math.abs(a.seconds)-(Number(f.tick)-Number(a.start))/20).toFixed(1)+
        ' s to cutoff · '+a.dv.toFixed(2)+' m/s delivered']
      if(a?.stop&&Number(f.tick)-Number(a.stop)<400)return [a.reason==='complete'?'Burn complete':'Burn stopped',
        a.dv.toFixed(2)+' m/s · '+(a.mainKg+a.jetKg).toFixed(2)+' kg used. Review the cutoff on the map.']
      return ['Orbit verified','One lap with engines off. High and low points stayed between '+fixed(f.coastMin!/1000)+' and '+fixed(f.coastMax!/1000)+' km.']
    }
    case 'recovered':return ['Crew recovered','Open the flight report to review the three handovers.']
    case 'escape':return ['Pad escape','The crew stack is leaving the launcher. Open N for thrust, air load and fin travel.']
    case 'reorient':return ['Capsule free','Watch the tower depart and the heat shield turn into the airflow.']
    case 'failed':
      if(f.cause==='upper-depleted')return ['Orbit missed',f.intersects?
        'The upper stage ran dry. Build more horizontal speed by following the pitch guide.':
        'The upper stage ran dry. Check your pitch, staging and cutoff timing.']
      if(f.cause==='unsafe-transfer')return ['Orbit missed','The transfer path failed the safety check. Follow the pitch guide and check perigee.']
      if(f.cause==='burn-window-missed')return ['Burn missed','The module coasted past its opportunity. Start the engines near the ignition cue.']
      if(f.cause==='insertion-outside-band'||f.cause==='coast-outside-band'||f.cause==='service-depleted'){
        const aim=reviewAim(f)
        if(aim)return [f.cause==='service-depleted'?'Service tank empty':'Orbit missed',aim]
      }
      if(f.cause==='insertion-outside-band'){
        const above=(f.apogee??0)>band.maximum_apsis_altitude_m
        const below=f.perigee<band.minimum_apsis_altitude_m
        return ['Orbit missed',above&&below?'Check ignition timing. The high and low points are both outside the target.':
          above?'Apogee is too high. Try cutting off sooner, near zero speed error.':
          'Perigee is too low. Try a longer burn near apogee.']
      }
      if(f.cause==='service-depleted')return ['Orbit missed','The service module ran out of propellant before completing the burn.']
      if(f.cause==='coast-outside-band')
        return ['Orbit missed','The high and low points must stay inside the target band for one full turn.']
      if(f.escape?.fired&&f.cause==='land-impact')return ['Inland impact','The capsule fell short of the sea. Open the log to review the flight.']
      if(f.cause==='land-impact')return ['Inland impact','The capsule reached land. Revisit the return burn to change the ground track.']
      if(f.cause==='hard-water-impact')return ['Hard splashdown','Contact exceeded the '+fixed(f.sea.impactLimit)+' m/s limit. Review parachute deployment.']
      if(f.cause==='shield-breach')return ['Shield breached','The remaining heat capacity ran out. Review the entry angle and shield condition.']
      if(f.cause==='shore-unresolved')return ['Shoreline uncertain','The terrain model could not determine a safe water contact.']
      return [f.cause==='surface-intersection'||f.cause==='missed-transfer'||f.cause.includes('orbit')?'Orbit missed':'Flight ended',f.cause==='surface-intersection'?'The predicted path intersects Earth. Altitude alone cannot establish orbit.':f.cause.replaceAll('-',' ')]
    case 'scrub':return ['Count scrubbed','The launch was cancelled.']
    default:return f.returnDesk?[f.returnDesk.title,f.returnDesk.note]:['','']
  }
}
export function separation(f:Snapshot,body?:FlightPart) {
  if(!body || body.attached || body.pending || body.restrained || body.landed!==null)return null
  const dr=body.r.map((x,i)=>x-f.r[i])
  const distance=Math.hypot(...dr)
  const change=dr.reduce((s,x,i)=>s+x*(body.v[i]-f.v[i]),0)
  return [Math.hypot(...body.r)-f.radius,Math.hypot(...body.v),distance,distance?change/distance:0]
}
export function instruments(f:Snapshot,globe:boolean,detached:number[]|null) {
  const channels=[
    ['Altitude · sphere',f.altitude<1000?fixed(f.altitude):fixed(f.altitude/1000,2),f.altitude<1000?'m':'km'],
    ['Speed · inertial',fixed(f.speed),'m/s']
  ]
  if(detached){
    const [height,speed,range,rate]=detached
    channels.splice(0,2,
      ['Altitude · sphere',fixed(height/1000,3),'km'],
      ['Speed · inertial',fixed(speed),'m/s'],
      ['Stack range',range<1000?fixed(range):fixed(range/1000,3),range<1000?'m':'km'],
      ['Range rate',(rate>0?'+':'')+fixed(rate),'m/s'])
  }else if(f.entry.active&&!globe){
    channels[0][0]='Alt · sphere'
    channels.splice(1,1,['Air speed',fixed(Math.hypot(...f.relative),0),'m/s'],
      ['Vertical',fixed(f.vertical,0),'m/s'],['Proper load',fixed(f.proper/9.80665,2),'g'],
      ['Heat flux',fixed(f.entry.heatWm2/1000,1),'kW/m²'],['Shield left',fixed(f.entry.remaining*100,1),'%'])
  }else if(f.escape?.fired&&!globe&&f.rig.start===null){
    channels.splice(1,1,['Vertical',fixed(f.vertical,1),'m/s'],['Dynamic pressure',fixed(f.dynamic/1000,2),'kPa'],
      ['Proper load',fixed(f.proper/9.80665,2),'g'])
  }else if(f.rig.start!==null&&(!globe||f.cause==='land-impact')){
    if(f.terrain?.surface==='land')channels[0]=['Centre · terrain',fixed(f.terrain.height,2),'m']
    // Air-relative velocity plus wind is velocity over rotating Earth.
    const ground2=f.relative.reduce((a,v,i)=>a+(v+f.wind[i])**2,0)
    const horizontal=Math.sqrt(Math.max(0,ground2-f.vertical**2))
    channels.splice(1,1,['Vertical',fixed(f.vertical,2),'m/s'],['Ground',fixed(horizontal,2),'m/s'])
  }else if(globe || ['transfer','qualifying','orbit','circularizing','failed'].includes(f.phase)){
    channels.push(['Perigee',fixed(f.perigee/1000),'km'],['Apogee',f.apogee===null?'—':fixed(f.apogee/1000),'km'],
      ['Inclination',f.inclination===null?'—':fixed(f.inclination*180/Math.PI,2),'°'],
      ['Period',!f.period||f.intersects?'—':fixed(f.period/60,2),'min'])
  }else if(f.phase==='ascent'){
    channels.push(['Dynamic pressure',fixed(f.dynamic/1000,2),'kPa'],['Proper load',fixed(f.proper/9.80665,2),'g'])
  } else channels.push(['Stack mass',fixed(f.mass/1000),'t'])
  return channels.map(([key,value,unit])=>'<div><dt>'+key+'</dt><dd>'+value+' <span>'+unit+'</span></dd></div>').join('')
}
