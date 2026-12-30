export type V3=[number,number,number]
export type Quat=[number,number,number,number]
interface Rigid {r:V3;v:V3;q:Quat;omega:V3}
export type FlightPart={
  id:string; station:V3; mass:number; propellant:number; initial:number; flow:number
  jetFlow:number; noseFlow:number; baseFlow:number; jettisonN?:number; restrained?:boolean
  released:string|null; landed:string|null
} & ({attached:true;pending?:never}|({attached:false;pending?:never}&Rigid)|
  {attached:false;pending:true;suspended?:true})
export type YardView={label:string;eye:V3;aim:V3;vertical:number}
export type YardPose={id:string;offset:V3;rotation:Quat}
export type Yard={
  live:boolean;segment:number;step:number;title:string;detail:string;basis?:string;panel?:ReturnDesk
  running:boolean;automatic:boolean;stopped:boolean;approved:boolean;inspected:number;released:number
  began:string;finished:string|null;worked:number;duration:number|null;fraction:number
  payload:number;delta:V3;hookKg:number;lowering:number;braking:number;gate:number;jack:number
  liftRate:number;adjustable:boolean;feed:number;offset:V3;yaw:number;speed:number;acceleration:number
  distance:number;turnback:number;length:number;direction:number;ram:number;retreat:number;park:number
  trucks:{pivot:V3;swivel:number;roll:number;grade:number}[]
  views?:YardView[];poses?:YardPose[];platforms?:{id:string;rotation:Quat}[];hoist?:(YardPose&{stretch:number})[]
  ventAge:number;ventTrail?:number[];vented:number;delivered:number;flow:number;loss:number
}
export type StationReport={tick:string;received:string;met:number;altitude:number;velocity:number
  dynamic:number;mass:number;thrust:number;wind:number;flow:number;arm:number;service:number
  eastWind:number;northWind:number;wind2km:number;wind6km:number;shear:number;overcast:number
  flashes:number;lastFlash:string|null;cellRange:number|null;holdSeconds:number
  firing:number;belts:number;checks:number;sealed:boolean;checked:boolean;reply:string|null
  airPa:number;o2Pa:number;co2Pa:number;kelvin:number;charge:number;drawnW:number
  occupants:number;switches:number;alarms:number;powered:boolean;reserve:boolean}
export type GroundOptics={pier:V3;width:number;visible:boolean;state:'airframe'|'plume'|'horizon'|'unresolved'}
type PositionFix={tick:string;latitude:number;longitude:number;altitude:number}
type Difference={distance:number;deltaV:number}
type PathError=Difference&{radial:number;transverse:number;normal:number;altitude:number;speed:number}
export type RangeTrack={
  body:number;mask:number;fresh:boolean;contact:boolean;link:string
  canFlag:boolean;canBias:boolean;limit:number;speedLimit:number
  flag:null|Difference&{body:number;at:string;ack:string|null;tick:string}
  sample:null|PositionFix&{received:string;met:number;speed:number;offset:PathError|null;powered:boolean
    perigee:number;apogee:number|null;inclination:number|null;period:number|null;intersects:boolean}
  forecast:'inactive'|'waiting'|'stale'|'powered'|'configuration'|'surface'|'coast'
  projection:PositionFix|null;plot:number[][]
}
export type RangeData={tracking:RangeTrack;optical:GroundOptics;round:number;manual:boolean;veto:boolean;active:boolean;resolved:boolean
  weatherVeto:boolean;canReviewWeather:boolean;canSquall:boolean
  crewVeto:boolean;crewRequest:string|null;needsReply:boolean;canReviewCrew:boolean
  approved:number;answered:number;cleared:boolean;canReview:boolean;contact:boolean;fresh:boolean
  started:string|null;heldSince:string|null;windLimit:number;packet:StationReport|null
  plot:number[][];notices:Pick<FlightEvent,'tick'|'kind'|'value'>[]}
export type Habitat={
  occupants:number;external:boolean;service:boolean;switches:number;powered:boolean;radio:boolean
  alarms:number;ack:number;asleep:number;reserve:boolean;charge:number
  serviceJ:number;cabinJ:number;serviceCapacityJ:number;cabinCapacityJ:number
  supplyW:number;demandW:number;drawnW:number;batteryW:number
  deployed:number;hinge:number;illumination:number;incidence:number
  wings:{offset:V3;rotation:Quat}[]
  kelvin:number;airPa:number;o2Pa:number;co2Pa:number;humidity:number
  oxygenKg:number;waterKg:number;scrubKg:number;serviceO2Kg:number;cabinO2Kg:number
  breathedKg:number;drinkKg:number;condensedKg:number;removedKg:number;exhaledKg:number
  metabolicW:number;rejectedW:number;energyResidualJ:number;massResidualKg:number
}
export type RadioReading=Pick<Habitat,'airPa'|'co2Pa'|'charge'|'kelvin'|'drawnW'|'alarms'>
export type RadioPacket=RadioReading & {tick:string;received:string|null;station:number}
export type GroundStation={name:string;visible:boolean;edge:string|null;azimuth:number;elevation:number
  range:number;lightSeconds:number;delay:number}
export type Network={
  active:boolean;stage:'idle'|'queued'|'uplink'|'readback'|'stored'|'downlink'|'received'
  route:number;via:number;station:number;planned:string|null;missed:number;passes:number
  completed:number;interruptions:number;acquired:string|null;lost:string|null
  queued:string|null;sent:string|null;asked:string|null;due:string|null;fresh:boolean
  stations:GroundStation[];latest:RadioPacket|null;stored:RadioPacket|null;report:RadioPacket|null
}
export type SurfaceFix={hit:true;distance:number;latitude:number;longitude:number;sunDeg:number}
export type Sight={angleDeg:number;rate:number;steady:boolean;daylight:boolean}&
  (SurfaceFix|{hit:false;distance:null;latitude:null;longitude:null;sunDeg:null})
export type Steering={
  active:boolean;tidal:boolean;mode:'drift'|'hold'|'track'|'sun'|'window'|'retro'|'shield'|'normal'|'antinormal'
  selected:string|null;lockTick:string|null;locked:boolean;errorDeg:number|null;errorRate:number|null
  stick?:V3;correction:V3;target:Quat;torque:V3;jets:number;flow:number;spentKg:number
  observationHold:number;angleLimit:number;rateLimit:number;sunLimit:number
  exposure:number;observed:string|null;sight:Sight|null;fix:(SurfaceFix&Sight)|null
}
export type ReturnPlan={
  at:string;burn:number;mainKg:number;dv:number;flight:number;gammaDeg:number
  latitude:number;longitude:number;speed:number
  nominalLanding:{latitude:number;longitude:number;surface:'land'|'ocean';nearShore:boolean
    level:number;afterBurn:number;toCover:number;down:number}|null
}
export type ReturnTrack={source:'aim'|'window'|'burn';at:string;split:number;path:number[]}
export type ReturnOption={
  label:string;action:number;value:number;enabled:boolean;confirm:boolean;step:number;min:number;max:number
}
export type ReturnMeter={label:string;value:number|null;unit:string;decimals:number}
export type SearchFix={
  latitude:number;longitude:number;epoch:string;received:string
  source:'prediction'|'flash'|'radio'|'direct';uncertainty:number;range:number;bearing:number
}
export type SeaOffset={east:number;north:number}
export type SearchPlot={step:number;boatToFix:number|null;held:boolean;fix:SeaOffset|null;target:SeaOffset|null;boat:SeaOffset|null}
export type SeaWatch={tick:string;latitude:number;longitude:number;level:number;vertical:number}
export type BodyPose={id:string;r:V3;q:Quat}
export type RecoveryView={
  poses:BodyPose[]
  collarZ:number
  lines:{eye:V3;bridle:V3;rest:number}[]
  shot:{subject:'boat'|'well'|'gate'|'egress';centre:V3;direction:V3;width:number}|null
}
export type ReturnDesk={title:string;note:string;caution:boolean;options:ReturnOption[];meters:ReturnMeter[]}
type RigNode={r:V3;landed:boolean}
type Chute=Partial<RigNode>&{index:number;anchor?:V3;fill:number;released:string|null;stage:string}
export type SuitTest={
  step:'change'|'donning'|'gloves'|'closing'|'test'|'charging'|'relief'|'refit'|'fan'|'starting'|'portable'
  outcome:'none'|'pass'|'leak'|'stopped'
  pressurePa:number;elapsedSeconds:number;fillSeconds:number|null;trials:number;next:number
  ringFault:boolean;fraction:number;assisted:boolean;visor:number
}
export type CrewTrip={
  stage:'ride'|'parked'|'walk'|'deck';rear:V3;heading:number;curvature:number;steer:number
  hold:boolean;brake:boolean;speed:number;distance:number;length:number;door:number;wheels:[number,number,number,number]
  feet:V3;look:V3;progress:number
}
export type Preparation={
  rig:{id:string;r:V3;q:Quat}[]
  began:string;startPa:number;goalPa:number;windowSeconds:number;ready:boolean;delegate:boolean
  crew:[SuitTest,SuitTest,SuitTest];trip?:CrewTrip
}
export interface Snapshot extends Rigid {
  entry:{active:boolean;heatWm2:number;skinK:number;incidenceDeg:number;trimDeg:number
    maxWm2:number;maxK:number;energyJm2:number;peakHeat:string|null;blackout:boolean
    canBank:boolean;bankDeg:number|null;bankDemandDeg:number;remaining:number;maxG:number}
  rig:{active:boolean;fault:number;start:string|null;pilots:string|null;cover:RigNode|null;canopies:Chute[]}
  terrain:{surface:'land'|'ocean';nearShore:boolean;level:number;height:number}|null
  recovery:{available:boolean;approach:SeaWatch|null;best:SearchFix|null;plot:SearchPlot|null
    egress:{active:number;received:number}|null;ship:{up:V3;assigned:boolean};well:{start:string|null;depth:number;width:number;height:number;length:number;gate:number};tow:{fill:number}
    boat:{order:string;ready:boolean;visible:boolean;seen:string|null;motion:{up:V3;heading:V3;speed:number;surge:number;trimDeg:number;heave:number}|null};view:RecoveryView|null}|null
  sea:{touch:string|null;solved:boolean;swell:number;impactLimit:number
    strike:{world:number;normal:number;latitude:number;longitude:number;level:number
      surface:'ocean'|'land'|'unknown';nearShore:boolean;miss:number|null}|null
    water:{origin:V3;phase:number;clearance:number;level:number;gradient:V3;elapsed:number
      floats?:{centre:V3;radius:number;fill:number;stuck:boolean;index:number}[]}|null}
  returnDesk:ReturnDesk|null
  escape?:{
    exercise:boolean;available:boolean;canRevisit:boolean;fired:string|null;liftoff:string|null
    trail:number[];gridArea:number;panels:Habitat['wings']
    serviceClear:string|null;shroudClear:string|null;grids:number
    supportSeconds:number|null;peakAltitude:number|null;peakLoad:number|null
    wingMargin:number|null;crewMargin:number|null;splitPressure:number|null
    opening:number|null;shieldAngle:number|null;lowN:number;highEachN:number;pitchN:number
  }
  steering:Steering
  home:{armed:boolean;entry:string|null;start:string|null;plan:ReturnPlan|null;reviewed:string|null;canCommit:boolean
    window:{pending:boolean;early:boolean;plan:ReturnPlan;consent:string|null;missed:string|null
      cancelled:string|null;fired:string|null;targetLat:number;targetLon:number;radius:number;range:number}|null}
  network:Network
  habitat:Habitat
  range:RangeData
  schema:number;scenario:string;revision:number;model:string;seed:number;run:number;branch:number
  tick:string;releaseTick:string|null;sequence:number;events:number;pending:number
  phase:'pad'|'countdown'|'escape'|'reorient'|'ascent'|'transfer'|'circularizing'|'qualifying'|'orbit'|'failed'|'scrub'|
    'deboost'|'return'|'approach'|'entry'|'cover'|'drogue'|'extraction'|'descent'|'afloat'|'secured'|'deck'|'recovered'
  cause:string;epoch:number;world:number;met:number;countdown:number;paused:boolean;hold:boolean
  canCoast?:boolean;coastEnd?:string;canUnbuckle?:boolean
  mobility?:{
    seat:number;nextCrew:number;unitKg:number;hip:V3;eye:V3;poses:BodyPose[]
    activity:'grip'|'push'|'catch'|'drift';goal:'manual'|'seat'|'left'|'right'
    speed:number;velocity:V3;lift:number;overhead:boolean;aligned:boolean;available:number[]
  }
  rate:number;requested:number;limit:number;boarded:boolean;checked:boolean;polled:boolean;arm:number;umbilical:number;plug:number
  role:number;crew:number;authority:number;cutoff:number|null;pitchFaultDeg:number
  upper?:{manual:boolean;deltaV:number;cutIn:number|null;fuelIn:number;canCut:boolean}
  serviceDv?:{total:number;radial:number;transverse:number;normal:number}
  insertion?:{manual:boolean;ascending:boolean;apoIn:number|null;igniteIn:number|null;deltaV:number;elapsed:number
    jetControl:boolean;along:number}
  pilot?:{
    guide:number;pitch:number;yaw:number;actualPitch:number;actualYaw:number;stick:V3
    manualStages:boolean;staged:boolean;ready:'none'|'boosters'|'core'|'upper'
  }
  manoeuvre?:{
    start:string;stop:string|null;seconds:number;running:boolean
    reason:'burning'|'complete'|'pilot'|'alignment'|'power'|'handover'|'failure'
    dv:number;mainKg:number;jetKg:number;perigee:number;apogee:number
    actualPerigee:number|null;actualApogee:number|null
    plane?:PlaneChange&{currentTilt?:number;actualCoast:number|null;actualInclination:number|null;actualTilt:number|null}
  }
  prep?:Preparation
  field?:Survey
  access:{suited?:boolean;feet:V3;heading:number;direction:number;gate:number;zone:string
    door:number;sealed:boolean;inner:V3;outer:V3;travel:number;restraints:number;assist:number;manual:boolean}
  frame:'ECI-epoch';radius:number;rotation:number;site:Quat;railYaw:number;origin:V3
  sun:V3;sunAU:number;sunlit:boolean;moon:V3;moonLit:number
  storm:{onset:string;east:number;north:number;distance:number;overcast:number;extinction:number;lensExtinction:number}|null
  cloudDeck:V3;cirrusDeck:V3;padWind:V3;padSound:number;wind:V3;rho:number;pressure:number;temperature:number|null;sound:number|null
  windSetting:number;airSetting:number;soundCue:number;soundTime:number;soundPath:number[]
  attached:number;com:V3;inertia:V3;mass:number;relative:V3;thrust:number;firing:number
  altitude:number;speed:number;vertical:number;elevation:number;proper:number;dynamic:number
  mach:number|null;peakQ:number;peakG:number;peakTick:string|null;energy:number;eccentricity:number
  inBand:boolean;bound:boolean;intersects:boolean;perigee:number;apogee:number|null;period:number|null
  inclination:number|null;turns:number;quietTick:string|null;coastMin:number|null;coastMax:number|null
  yard?:Yard
  parts:FlightPart[]
}
export type FlightEvent={index:number;tick:string;kind:string;parts:number;before:string;after:string;value:number}
export type PlaneChange={coast:number;inclination:number;tilt:number} // radians at cutoff
export type OrbitPreview={
  plane?:PlaneChange
  tick:string;events:number;model:string;seconds:number;limit:number
  gate:'invalid'|'burning'|'return'|'power'|'envelope'|'reserve'|'point'|'settle'|'ready'
  mainKg:number;dv:number;returnKg:number;reserveKg:number;floor:number;ceiling:number
  r:V3;v:V3;perigee:number;apogee:number;coastPerigee:number;coastApogee:number
  path:number[]
}
export type ExpectedContact={
  latitude:number;longitude:number;surface:'land'|'ocean';nearShore:boolean;seconds:number;down:number;miss:number|null
}
export type LandingEstimate=Pick<Snapshot,'tick'|'run'|'branch'|'events'|'model'>&{
  goalDeg:number;bankDeg:number;hold:ExpectedContact|null;level:ExpectedContact|null
}
// The worker refreshes unchanged estimates once every two simulated seconds.
// Keep the sampled attitude while the capsule turns. An immediate new request
// or a different replay branch invalidates the old trajectory even at zero dt.
export function currentLanding(f:Snapshot,p?:LandingEstimate){
  if(!p||!f.entry.active||f.role!==1||!f.habitat.powered||f.rig.fault||
      f.steering.mode!=='shield'||f.entry.bankDeg===null||f.entry.bankDemandDeg!==p.goalDeg||
      f.branch!==p.branch||f.events!==p.events||f.run!==p.run||f.model!==p.model)return
  const age=Number(f.tick)-Number(p.tick)
  if(age>=0&&age<40&&(age>0||p.bankDeg===f.entry.bankDeg))return p
}
export type OrbitMark={kind:'north'|'low'|'south'|'high';offset:number;r:V3}
export type Forecast={
  marks?:OrbitMark[]
  tick:string;events:number;model:string;target:string;status:'surface'|'period'|'restrained'|'limit'|'landed'
  epoch:number;j2:number;rotation:number;speed:number;altitude:number
  period:number|null;inclination:number|null;perigee:number|null;apogee:number|null
  periDirection:V3|null;sites:{name:string;normal:V3;height:number;visible:boolean}[]
  windows:[number,number,number][];path:number[];history:number[];returnPath?:ReturnTrack
}
export type Survey={
  at:number;station:number;name:string;feet:V3;heading:number;target:V3;stand:V3
  gap:number;plan:number;recorded:number|null;logged:number;canLog:boolean;areas:[number,number,number,number][]
  stops:{name:string;stand:V3;target:V3}[]
}
export type PhaseCard={id:number;name:string;prior:string;condition:string;next:string;ticks:number;role:number;practice:boolean;ground:boolean}
export type Restart={run:number;branch:number;tick:string;phase:string;work?:string;before:string|null;record:string}
export type Assessment={course:number;done:number;total:number;at:string|null;holdTicks:number;
  status:'active'|'passed'|'failed';reason:string}
export type Reply={career?:Assessment;couches?:BodyPose[];checkpoints?:Restart[];starts?:PhaseCard[];preparation?:{source:number;tick:number;target:number;ready:boolean};result:number;message:string;state:Snapshot;events:FlightEvent[];save?:string;forecast?:Forecast;preview?:OrbitPreview;landing?:LandingEstimate;forecastError?:string;replayEnd?:string}
export const actions={
  board:1,ready:2,count:3,hold:4,release:5,scrub:6,pause:7,resume:8,rate:9,cutoff:10,role:11,authority:12,crew:13,walk:14,use:15,hatch:16,belt:17,poll:18,report:19,pitch:20,circuit:21,acknowledge:22,
  call:23,readback:24,cancelCall:25,pointing:26,trim:27,
  return:29,bank:31,backup:33,inflate:36,window:37,aids:38,recover:41,helm:43,speed:44,well:46,exit:47,escape:48,works:49,field:50,crewReport:51,checkCabin:52,weatherReport:53,squall:54,track:55,flagPath:56,prepare:57,suitFault:58,stick:59,stage:60,insertion:61,slew:62,manoeuvre:63,upper:64,planeBurn:65,coast:66,mobility:67
} as const
export type Command=keyof typeof actions

export class Pilot {
  readonly native=location.origin==='http://127.0.0.1:4174' && !location.search.includes('core=wasm')
  private worker=new Worker(new URL('./pilot.worker.ts',import.meta.url),{type:'module'})
  private waiting=new Map<number,{resolve:(v:Reply)=>void;reject:(v:Error)=>void}>()
  private next=0
  private chain:Promise<unknown>=Promise.resolve()
  state!:Snapshot
  couches:readonly BodyPose[]=[]
  events:FlightEvent[]=[]
  mapBody:number|null=null
  forecast?:Forecast
  landing?:LandingEstimate
  burnPlan:{seconds:number;normal:boolean}|null=null
  preview?:OrbitPreview
  onchange:(reply:Reply,seek:boolean,advance:boolean)=>void=()=>{}
  constructor() {
    this.worker.onmessage=({data:{id,result,error}})=>{
      const task=this.waiting.get(id)
      if(!task)return
      this.waiting.delete(id)
      if(error)task.reject(Error(error))
      else task.resolve(result)
    }
    this.worker.onerror=event=>{
      for(const task of this.waiting.values())task.reject(Error(event.message))
      this.waiting.clear()
    }
  }
  run(line:string|(()=>string),continuous=false):Promise<Reply> {
    const request=async()=>{
      const id=this.next++, text=typeof line==='string'?line:line()
      const reply=await new Promise<Reply>((resolve,reject)=>{
        this.waiting.set(id,{resolve,reject})
        const instruction=/^(cmd|advance) /.test(text)?'protect '+text:text
        this.worker.postMessage({id,line:instruction,native:this.native,mapBody:this.mapBody,burnPlan:this.burnPlan})
      })
      const seek=/^(reset|restore|adopt|branch|revisit|seek|live)\b/.test(text) && !reply.result
      if(seek)this.events=[]
      if(reply.state.phase==='ascent'&&reply.state.pilot?.staged){
        const b=reply.state.upper
        if(!b||typeof b.manual!=='boolean'||typeof b.canCut!=='boolean'||
          !Number.isFinite(b.deltaV)||!Number.isFinite(b.fuelIn)||b.fuelIn<0||
          b.cutIn!==null&&(!Number.isFinite(b.cutIn)||b.cutIn<0||b.cutIn>b.fuelIn))
          throw Error('Missing upper stage guidance. Rebuild the pilot and reload the flight.')
      }
      if(['transfer','circularizing'].includes(reply.state.phase)){
        const b=reply.state.insertion,p=reply.state.pilot
        if(!p?.staged||p.stick?.length!==3||!p.stick.every(n=>Number.isFinite(n)&&Math.abs(n)<=1)||
           ![p.pitch,p.yaw,p.actualPitch,p.actualYaw].every(Number.isFinite)||p.guide!==0||
           !b||typeof b.jetControl!=='boolean'||!Number.isFinite(b.along)||Math.abs(b.along)>1.0000001||
           typeof b.manual!=='boolean'||typeof b.ascending!=='boolean'||
           !Number.isFinite(b.deltaV)||!Number.isFinite(b.elapsed)||
           reply.state.phase==='transfer'&&(!Number.isFinite(b.igniteIn)||!Number.isFinite(b.apoIn)))
          throw Error('Missing service engine guidance. Rebuild the pilot and reload the flight.')
      }
      const d=reply.state.serviceDv
      if(reply.state.phase==='circularizing'&&!d||d&&(
        ![d.total,d.radial,d.transverse,d.normal].every(Number.isFinite)||
        d.total<0||Math.hypot(d.radial,d.transverse,d.normal)>d.total+1e-8))
        throw Error('Invalid service impulse. Rebuild the pilot and reload the flight.')
      if(reply.state.steering?.active&&(
          typeof reply.state.home?.armed!=='boolean'||reply.state.steering.stick?.length!==3||
          !reply.state.steering.stick.every(n=>Number.isFinite(n)&&Math.abs(n)<=1)))
        throw Error('Missing orbital control data. Rebuild the pilot and reload the flight.')
      if(reply.state.schema!==1 || reply.state.returnDesk===undefined || typeof reply.state.steering?.active!=='boolean' || !Array.isArray(reply.state.network?.stations) || !Number.isInteger(reply.state.habitat?.switches) || !Number.isFinite(reply.state.habitat.co2Pa) || !Array.isArray(reply.state.range?.tracking?.plot) || typeof reply.state.range?.weatherVeto!=='boolean' || typeof reply.state.range?.crewVeto!=='boolean' || !Array.isArray(reply.state.range?.plot) || !Array.isArray(reply.state.soundPath) || reply.state.padWind?.length!==3 || !Number.isFinite(reply.state.padSound) || !Number.isFinite(reply.state.umbilical) || !Number.isFinite(reply.state.plug) || reply.state.frame!=='ECI-epoch' ||
         this.events.length+reply.events.length!==reply.state.events) throw Error('Incompatible flight data or missing event')
      if(text==='read'&&!reply.result){
        const installed=reply.couches
        if(!installed||installed.length!==36||new Set(installed.map(a=>a.id)).size!==36||
          installed.some(a=>!a.id.startsWith('REC.')||a.r.length!==3||a.q.length!==4||
            !a.r.every(Number.isFinite)||Math.abs(Math.hypot(...a.q)-1)>1e-6||!a.q.every(Number.isFinite)))
          throw Error('Missing seated crew. Rebuild the pilot and reload the flight.')
        this.couches=installed
      }
      this.state=reply.state
      this.landing=currentLanding(this.state,reply.landing)
      const p=reply.forecast
      this.forecast=p&&p.tick===reply.state.tick&&p.events===reply.state.events&&p.model===reply.state.model?p:undefined
      const a=reply.preview
      this.preview=a&&a.seconds===this.burnPlan?.seconds&&!!a.plane===this.burnPlan.normal&&a.tick===this.state.tick&&
        a.events===this.state.events&&a.model===this.state.model?a:undefined
      this.events.push(...reply.events)
      this.onchange(reply,seek&&!continuous,text.startsWith('advance '))
      if(reply.result)throw Error(reply.message)
      return reply
    }
    const result=this.chain.then(request)
    this.chain=result.catch(()=>{})
    return result
  }
  act(key:Command,value=0,allowed?:(state:Snapshot)=>boolean) {
    return this.run(()=>{
      const f=this.state
      if(allowed&&!allowed(f))throw Error('Conditions changed. Check the current controls.')
      const actor=key==='cutoff'||key==='pitch'||key==='squall'||key==='suitFault'?5:f.role, target=key==='cutoff'||key==='upper'?2:key==='pitch'||key==='escape'&&actor===2?3:
        (['recover','helm','speed','well'].includes(key)||key==='exit'&&actor===7)?6:
        ['pause','resume','rate','coast'].includes(key)?4:key==='walk'||key==='use'||key==='field'||key==='prepare'||key==='suitFault'||key==='insertion'||key==='slew'||key==='manoeuvre'||key==='planeBurn'?5:
        ['role','poll','report','crewReport','weatherReport','squall','track','flagPath','count','release','hold','scrub','call','cancelCall','works'].includes(key)?3:1
      return ['cmd',f.tick,f.sequence+1,actor,target,actions[key],value].join(' ')
    })
  }
  advance(ticks:number,stop=3) {
    return this.run(()=> 'advance '+(BigInt(this.state.tick)+BigInt(ticks))+' '+stop)
  }
  close(){
    this.worker.postMessage({id:this.next++,line:'close',native:this.native})
  }
}
