import {flyable,modular,partsLine,type Mount,type Catalogue} from './airframe.ts'
import type {Fleet} from './fleet'
import type {Quat,V3} from '../pilot'

export type Stage={kit?:Mount,tank:number,engines:number,fill:number}
export type Design={strap?:number,name:string,payload:number,boosters:number,coreDelay?:number,stages:Stage[],start:number}
export type Part={motor?:number,joint?:number,fins?:number,centre?:number,diameter?:number,above?:number,adapterLength?:number,adapterMass?:number,jointLength?:number,jointMass?:number,tanks?:{id:number,base:number,fuel:number,loaded:number}[],base:number,length:number,capacity:number,flow:number,dry:number,vacuum:number}
export type Debris={part:number,mass:number,released:number,centre:number,r:V3,v:V3,q:Quat}
export type Burn={status:'idle'|'turning'|'firing'|'complete'|'cancelled'|'stopped',
  target:number,ignition:number,finish:number,delivered:number,request:V3}
export type Satellite={r:V3,v:V3,q:Quat,mass:number,fuel:number,energy:number,watts:number}
export type Pair={
  twoLaunch?:boolean,cue?:''|'clear'|'fifty'|'station'|'three'|'one'|'final'|'contact'|'lock'
  mode:'departing'|'holding'|'manual'|'approach'|'latched'|'docked'|'backing'|'damaged'
  age:number,link:-1|0|1,received:number,wing:number,range:number,gap:number,closing:number,tilt:number,
  cross:number,port:number,cleared:boolean,stopAt:number,stroke:number,docks:number,contactSpeed:number,
  offset:V3,drift:V3,force:V3,a:Satellite,b:Satellite
}
export type Spacewalk={
  mode:'opening'|'rail'|'manual'|'holding'|'guiding'|'panel'|'servicing'|'hauling'|'boarding'|'inside',
  age:number,timer:number,egress:number,work:number,fixed:boolean,struck:boolean,strike:number,
  speed:number,gap:number,access:number,gas:number,mass:number,span:number,limit:number,
  tension:number,peakTension:number,watts:number,energy:number,wing:number,
  home:V3,panel:V3,anchor:V3,p:V3,v:V3,force:V3
}
export type Journey={
  moon:V3,velocity:V3,attitude:Quat,radius:number,mu:number,moonHeight:number,moonDistance:number,
  speed:number,outward:number,minimum:number,nearest:number,impact:boolean,
  period:number,periapsis:number,apoapsis:number,captured:boolean
}
export type Route={
  command:string,delay:number,forward:number,up:number,ticks:number,seconds:number,
  height:number,speed:number,moon:V3,position:V3,points:V3[],arrival:number
}
export type PlanetFlight={
  release:number,stageFuel:number,correcting:boolean,dry:number,propellant:number,capacity:number,mu:number,radius:number,
  distance:number,earthRange:number,lightTime:number,height:number,speed:number,outward:number,solarRange:number,
  solarSpeed:number,minimum:number,nearest:number,entry:boolean,captured:boolean,period:number,periapsis:number,
  apoapsis:number,latitude:number,longitude:number,attitude:Quat,earth:V3,mars:V3,velocity:V3,
  solarPosition:V3,solarVelocity:V3
}
export type PlanetRoute={
  command:string,delay:number,forward:number,up:number,normal:number,ticks:number,seconds:number,brakeAt:number,
  height:number,speed:number,infinity:number,brake:number,earth:V3,mars:V3,position:V3,points:V3[],
  earthTrack:V3[],marsTrack:V3[],arrival:number,gate:number,corrected:boolean,intercept:number,clockAngle:number
}
export type Landing={
  mode:'lowering'|'coasting'|'braking'|'approach'|'survey'|'landed'|'crashed',
  control:'guided'|'velocity'|'direct',release:number,turnEnd:number,
  fuel:number,capacity:number,dry:number,maximum:number,spent:number,target:number,gravity:number,foot:number,
  ignition:number,latitude:number,longitude:number,sunElevation:number,ground:number,clearance:number,
  vertical:number,speed:number,along:number,cross:number,slope:number,tilt:number,
  forward:V3,right:V3,up:V3,command:V3
}
export type Capsule={
  mode:'coast'|'entry'|'hot'|'braking'|'drogues'|'mains'|'final'|'water'|'splash'|'landfall'|'lost',
  release:number,drogues:number,mains:number,automatic:boolean,failure:boolean,
  steady:number,primary:number,secondary:number,floats:{index:number,centre:V3,radius:number,fill:number}[],
  spread:number,hang:number,touch:number,contactVertical:number,contactGap:number,normal:number,
  swell:number,wavePhase:number,origin:V3,impactLoad:number,volume:number,heel:number,
  area:number,sails:number,diameter:number,shield:number,heat:number,peakHeat:number,skin:number,
  maxLoad:number,bank:number,target:number,latitude:number,longitude:number,level:number,
  nearShore:boolean,ocean:boolean,sunElevation:number
}
export type Approach={
  target:number,gap:number,departure:number,coast:number,brake:number,match:number,arrival:number,
  first:V3,second:V3,cost:number
}
export type Meeting=Approach&({mode:'depart'|'drift'|'brake'|'settle'|'cancelled'|'failed'}|
  {mode:'complete',miss:number,mismatch:number,matched:boolean})
export type MeetingPath=Approach&{
  reserve:number,miss:number,mismatch:number,minHeight:number,closest:number,arc:V3[],reference:V3[]
}
export type Stick={
  pitch:number,yaw:number,roll:number,mode:number,slew:number,jets:boolean,
  flow:number,deflection:number,error:number,target:V3,torque:V3
}
export type State={
  stick?:Stick,rates?:V3
  parts?:boolean,strap?:number,solidDuration?:number,diameter?:number,boosterOffset?:number,inertia?:V3
  ignition?:{delay:number,trigger:number,first:number,prompt?:number}
  meeting?:Meeting
  capsule?:Capsule
  landing?:Landing
  planet?:PlanetFlight
  lab:Spacewalk|null
  journey:Journey|null
  twins:Pair|null,busLink?:number,pairReady?:boolean
  burn:Burn,reserve:number
  phase:'ready'|'flying'|'impact'|'breakup'|'landed'|'recovered'
  tick:number,time:number,mass:number,centre:number,length:number,base:number,startMass:number,payloadMass:number,
  twr:number,deltaV:number,active:number,solids:number,solidFuel:number,solidCapacity:number,fuel:number[],stages:Part[],
  thrust:number,boosterThrust:number,throttle:number,lever:number,load:number,pressure:number,maxQ:number,maxLoad:number,
  cue:number,surface:V3,height:number,maxHeight:number,speed:number,vertical:number,inertial:number,pitch:number,target:number,heading:number,
  yaw:number,assisted:boolean,automatic:boolean,inserted:boolean,apoapsis:number,periapsis:number,period:number,inclination:number,
  radius:number,mu:number,deck:number,r:V3,v:V3,q:Quat,roll:number,bank:number,start:number,world:number,rotation:number,
  railYaw:number,site:Quat,sun:V3,origin:V3,cloudDeck:V3,cirrusDeck:V3,padWind:V3,debris:Debris[],
  wind:V3,windSetting:number,seed:number,soundPath:number[]
}
// Wall-clock independent core observations. Values stay in SI until display.
export type Reading=[tick:number,x:number,y:number,z:number,speed:number,pitch:number,
  target:number,load:number,pressure:number,mass:number,active:number,solids:number]
export type Contact={id:number,state:State}
export type Replay={end:number,anchor:number,before:boolean,log?:string[],
  events:[number,'launch'|'ignition'|'boosters'|'stage'][]}
export type Reply={catalogue?:Catalogue,replay?:Replay,launcher?:Contact,contact?:Contact,trace?:Reading[],trialSteps?:number,meeting?:MeetingPath,result:number,message:string,state:State,preview?:State,groundTrack?:V3[],course?:Omit<Route,'arrival'>,
  planetRoute?:Omit<PlanetRoute,'arrival'|'gate'>,fleet?:Fleet}
export const waitingForCore=(s:State)=>s.phase==='flying'&&s.active===0&&s.ignition!==undefined&&
  (s.ignition.trigger<0||s.tick<s.ignition.trigger)
export const isBurning=(s:State)=>s.burn.status==='turning'||s.burn.status==='firing'
export const approaching=(s:{meeting?:Meeting})=>!!s.meeting&&['depart','drift','brake','settle'].includes(s.meeting.mode)
export const canDeploy=(s:State,d:Design)=>!approaching(s)&&!s.twins&&!s.journey&&d.payload===4&&s.phase==='flying'&&
  s.period>0&&s.periapsis>=150000&&!s.solids&&(s.inserted||!s.lever)&&!isBurning(s)
export const onWalk=(s:State)=>!!s.lab&&s.lab.mode!=='inside'
export const canWalk=(s:State,d:Design)=>!approaching(s)&&d.payload===3&&!onWalk(s)&&!s.journey&&s.phase==='flying'&&
  !s.lab?.fixed&&(s.lab?.gas??1)>=.26&&s.period>0&&s.periapsis>=150000&&!s.solids&&(s.inserted||!s.lever)&&!isBurning(s)
export const canPlan=(s:State)=>!approaching(s)&&!s.capsule&&!onWalk(s)&&!s.twins&&!s.journey&&!s.planet&&s.phase==='flying'&&!s.solids&&s.periapsis>=100000&&s.period>0&&
  s.reserve>=1&&(s.inserted||!s.lever)&&!isBurning(s)
export const canDepart=(s:State)=>canPlan(s)&&s.periapsis>=150000&&s.apoapsis<=1200000
export const canTransfer=(s:State,d:Design)=>d.payload===0&&canDepart(s)&&s.apoapsis<=950000&&
  s.active+1===s.fuel.length&&s.world<=172800&&s.reserve>=4750
export const canRetarget=(s:State,c?:PlanetRoute)=>!!s.planet&&!!c&&!isBurning(s)&&s.phase==='flying'&&
  s.tick-s.planet.release>=1728000&&s.planet.outward<0&&!s.planet.captured&&s.planet.distance>=5e8&&
  c.intercept-s.tick>=3456000&&s.reserve>=.001
export const canCapture=(s:State)=>!!s.planet&&s.phase==='flying'&&s.planet.height<=7000000&&s.reserve>=.05&&
  !isBurning(s)&&s.world<=419*86400
export const payloads=['Survey probe','Return capsule','Orbital vehicle','Science lab','Twin satellites','Moon lander','Docking satellite','Sounding nose','Micro probe','Relay satellite','Cargo fairing']
export const tanks=['','L110 liquid','C32 cryogenic']
export const stage=(tank:number,engines=tank===1?2:1,fill=100)=>({tank,engines,fill})
export const starter=():Design=>({name:'Aaroh 01',payload:0,boosters:2,stages:[stage(1),stage(2)],start:7200})
export const designs:Design[]=[
  starter(),
  {name:'Udaan 01',payload:1,boosters:0,stages:[stage(1,2,72)],start:10800},
  {name:'Pragati 01',payload:2,boosters:2,stages:[stage(1),stage(2,2)],start:0},
  {name:'Anvesh 01',payload:3,boosters:4,stages:[stage(1,3),stage(2,3)],start:18000},
  {...starter(),name:'Saathi 01',payload:4},
  {...starter(),name:'Chandra 01',start:40800},
  {name:'Vihari 01',payload:3,boosters:4,stages:[stage(1,3),stage(2,3)],start:18000},
  {name:'Lohit 01',payload:0,boosters:4,stages:[stage(1),stage(2,3),stage(2)],start:66000},
  {...starter(),name:'Indu 01',payload:5,start:40800},
  {...starter(),name:'Sagar 01',payload:1},
  {...starter(),name:'Sangam 01',payload:6},
  {...starter(),name:'Aarambh 01',coreDelay:111}
]
const int=(v:number,lo:number,hi:number)=>Number.isInteger(v)&&v>=lo&&v<=hi
export function valid(d:Design):boolean{
  return !!d&&typeof d.name==='string'&&d.name.length<=32&&int(d.payload,0,modular(d)?10:6)&&[0,2,4].includes(d.boosters)&&
    (d.coreDelay===undefined||d.coreDelay===0||d.boosters>0&&int(d.coreDelay,-1,135))&&
    int(d.start,0,86399)&&Array.isArray(d.stages)&&int(d.stages.length,1,6)&&
    (modular(d)?flyable(d):d.stages.every(s=>s&&s.kit===undefined&&int(s.tank,1,2)&&int(s.engines,1,4)&&int(s.fill,5,100)))
}
export function assemble(d:Design) {
  if(!valid(d))throw Error('This blueprint needs a payload and one to six complete stages.')
  if(modular(d))return partsLine(d)
  return ['build',d.payload,d.boosters,d.stages.length,...d.stages.flatMap(s=>[s.tank,s.engines,s.fill]),
    ...d.coreDelay?['light',d.coreDelay]:[]].join(' ')
}

export class Simulator {
  private worker=new Worker(new URL('./workshop.worker.ts',import.meta.url),{type:'module'})
  private serial=0
  private pending=new Map<number,{resolve:(r:Reply)=>void,reject:(e:Error)=>void,progress?:(n:number)=>void}>()
  constructor(){
    this.worker.onmessage=({data:{id,response,error,completed}})=>{
      const entry=this.pending.get(id)
      if(!entry)return
      if(completed!==undefined){entry.progress?.(completed);return}
      this.pending.delete(id)
      if(error)entry.reject(Error(error))
      else entry.resolve(response)
    }
    this.worker.onerror=e=>{
      this.pending.forEach(p=>p.reject(Error(e.message)))
      this.pending.clear()
    }
  }
  close(){
    this.worker.terminate()
    for(const request of this.pending.values())request.reject(Error('Simulation closed'))
    this.pending.clear()
  }
  replay(history:string[],progress?:(n:number)=>void){
    return this.request('fleet',history,progress)
  }
  request(line:string,history?:string[],progress?:(n:number)=>void):Promise<Reply>{
    const id=this.serial++
    return new Promise((resolve,reject)=>{
      this.pending.set(id,{resolve,reject,progress})
      this.worker.postMessage({id,line,history})
    })
  }
  async build(d:Design){
    const result=await this.request(assemble(d))
    if(result.result)throw Error(result.message)
    if(result.state.start===d.start)return result.state
    const clock=await this.request('clock '+d.start)
    if(clock.result)throw Error(clock.message)
    return clock.state
  }
}
