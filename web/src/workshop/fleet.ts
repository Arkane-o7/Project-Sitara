import type {Mission,Programme} from './programme'
import type {State,Simulator,Design,Pair,Journey,PlanetFlight,Spacewalk,Landing,Capsule} from './vehicle'
import {assemble} from './vehicle.ts'
import type {V3} from '../pilot'

export type Track=Pick<State,'phase'|'tick'|'r'|'v'|'period'|'mass'|'active'|'solids'|'maxHeight'|
  'meeting'|'busLink'|'height'|'reserve'|'apoapsis'|'periapsis'|'inclination'>&{id:number,departure:number,lab?:Spacewalk,twins?:Pair,journey?:Journey,landing?:Landing,capsule?:Capsule}
export type Fleet={active:number,clock:number,ships:Track[]}
export type Operations={enabled:boolean,history:string[],last?:Fleet}
export const empty=():Operations=>({enabled:false,history:[]})
export const accepts=(line:string)=>typeof line==='string'&&line.length<=512&&
  /^(go|ignite|alignpair|unpack|nextpair|nextmeet|meet \d+ \d+ -?\d+ \d+|nextcue|separate|nextentry|home \d+ \d+ -?\d+|steerbank -?\d+|chutes [01]|drogues|mains|descend \d+|nextland|autoland|(divert|landing) -?\d+ -?\d+ -?\d+|redirect -?\d+ -?\d+ -?\d+|outbound \d+ \d+ -?\d+ -?\d+|cruise \d+|capture \d+|walk|guide|repair|haul|grip|board|push -?[01] -?[01] -?[01] \d+|stage|inject \d+ \d+ -?\d+|brake \d+|sail \d+|deploy|dock|undock|hold|jet -?[01] -?[01] -?[01] \d+|link -?[01]|plan \d+ -?\d+ -?\d+ -?\d+|burn|cancel|helm -?\d+ \d+ \d+ [01] [01]|roll -?[01]|stick -?\d{1,3} -?\d{1,3} -?\d{1,3} \d \d{1,3} [01] -?[01] [01]|step \d+)$/.test(line)

export function validFleet(p:Programme){
  const f=p.fleet
  if(!f||typeof f.enabled!=='boolean'||!Array.isArray(f.history)||!f.history.every(s=>
    accepts(s)||typeof s==='string'&&s.length<=512&&/^(build parts( -?\d+)+|build( \d+)+( light (-1|\d+))?|(clock|depart|select) \d+)$/.test(s)))return false
  const slots=p.runs.filter(r=>r.slot!==undefined)
  if(!f.last)return !f.history.length&&!slots.length
  const ids=new Set(slots.map(r=>r.slot))
  return ids.size===slots.length&&f.last.ships.length===slots.length&&
    f.last.ships.every(t=>ids.has(t.id)&&Number.isSafeInteger(t.id)&&t.id>0)
}

export async function recover(sim:Simulator,f:Operations,progress?:(n:number)=>void){
  if(!f.history.length)return
  const actual=(await sim.replay(f.history,progress)).fleet
  if(JSON.stringify(actual)!==JSON.stringify(f.last))
    throw Error('Programme inputs changed. Fleet flight is unavailable. Its local records are safe.')
}

export function mission(p:Programme,id:number){
  const r=p.runs.find(r=>r.slot===id)
  if(!r)throw Error('Missing flight '+id)
  return r
}

export function record(lines:string[],line:string){
  const last=lines.at(-1)
  if(line.startsWith('step ')&&last?.startsWith('step ')){
    const total=Number(last.slice(5))+Number(line.slice(5))
    if(total<=24000){lines[lines.length-1]='step '+total;return}
  }
  lines.push(line)
}
export function launchLog(p:Programme,ship:Design,id:number){
  p.fleet.history.push(assemble(ship),'clock '+ship.start,'depart '+id)
}

export function updateFlight(r:Mission,s:Track|State){
  r.phase=s.phase
  r.maxHeight=s.maxHeight
  const planet='planet' in s?s.planet:undefined
  r.periapsis=planet?.periapsis??s.periapsis
  r.apoapsis=planet?.apoapsis??s.apoapsis
  r.tick=s.tick
  r.met=s.tick*.05
  r.winner ||= objective(s,r.ship,r.goal)===1
}
export function sync(p:Programme,f:Fleet,line?:string){
  if(line)record(p.fleet.history,line)
  p.fleet.last=f
  for(const s of f.ships){
    updateFlight(mission(p,s.id),s)
    if(s.meeting?.mode==='complete'&&s.meeting.matched){
      const host=mission(p,s.meeting.target)
      if(host.goal===11||host.goal===12&&s.twins?.twoLaunch&&s.twins.docks&&s.twins.mode!=='latched')
        host.winner=true
    }
  }
}
const difference=(a:V3,b:V3):V3=>[a[0]-b[0],a[1]-b[1],a[2]-b[2]]
export function relative(active:Track,target:Track){
  const d=difference(target.r,active.r),v=difference(target.v,active.v)
  const range=Math.hypot(...d)
  const closing=range>0?-d.reduce((sum,x,i)=>sum+x*v[i],0)/range:0
  return {range,closing,speed:Math.hypot(...v)}
}

export function objective(s:Pick<State,'period'|'maxHeight'|'periapsis'|'meeting'>&{lab?:Spacewalk|null,twins?:Pair|null,journey?:Journey|null,planet?:PlanetFlight,landing?:Landing,capsule?:Capsule},d:Design,goal:number):number{
  const orbit=s.period>0
  if(goal===12){
    if(d.payload!==6)return 0
    const t=s.twins
    if(t?.twoLaunch){
      if(t.docks&&t.mode!=='latched')return 1
      if(t.mode==='latched')return .98
      return .65+.30*Math.max(0,1-Math.max(t.gap,t.cross)/225)
    }
    return objective(s,d,11)*.6
  }
  if(goal===11){
    const m=s.meeting
    if(m?.mode==='complete'&&m.matched)return 1
    if(m)return {depart:.38,drift:.55,brake:.74,settle:.92,complete:.55,cancelled:.25,failed:.25}[m.mode]
    return orbit?Math.max(0,Math.min(.25,s.periapsis/150000*.25)):0
  }
  if(goal===10){
    if(d.payload!==1)return 0
    if(s.capsule)return ({coast:.56,entry:.63,hot:.7,braking:.75,drogues:.82,mains:.9,final:.96,water:.99,splash:1,landfall:0,lost:0})[s.capsule.mode]
    return orbit&&s.periapsis>100000?.5:Math.max(0,Math.min(.4,.4*s.maxHeight/150000))
  }
  if(goal===9){
    if(d.payload!==5)return 0
    if(s.landing)return ({lowering:.72,coasting:.76,braking:.8,approach:.88,survey:.94,landed:1,crashed:0})[s.landing.mode]
    if(s.journey)return s.journey.captured?.64:s.journey.moonHeight<=8e6?.52:.4
    return orbit?Math.max(0,Math.min(.25,s.periapsis/150000*.25)):0
  }
  if(goal===8){
    if(d.payload!==0)return 0
    if(s.planet?.captured)return 1
    if(s.planet)return s.planet.height<=7e6?.8:.55
    return orbit?Math.max(0,Math.min(.3,s.periapsis/150000*.3)):0
  }
  if(goal===7){
    if(d.payload!==3)return 0
    const t=s.lab
    if(!t)return orbit?Math.max(0,Math.min(.25,s.periapsis/150000*.25)):0
    if(t.mode==='inside')return t.fixed?1:.25
    if(t.fixed)return .74+.21*Math.max(0,1-t.access/4.31)
    if(t.mode==='opening')return .25+.1*t.egress
    return .35+.27*Math.max(0,1-t.gap/4.31)+.12*t.work
  }
  if(goal===6){
    if(s.journey?.captured)return 1
    if(s.journey)return s.journey.moonHeight<=8e6?.8:.55
    return orbit?Math.max(0,Math.min(.3,s.periapsis/150000*.3)):0
  }
  if(goal===5){
    if(d.payload!==4)return 0
    if(!s.twins)return orbit?Math.max(0,Math.min(.45,s.periapsis/150000*.45)):0
    const t=s.twins
    if(t.mode==='docked'||t.docks&&t.mode!=='latched')return 1
    if(t.mode==='latched')return .95
    if(t.mode==='departing')return .5
    return .6+.3*Math.max(0,1-Math.max(t.gap,t.cross)/15)
  }
  const achieved=goal===4?(orbit?s.periapsis/400000:0):goal===0?s.maxHeight/100000:goal===3?0:
    goal===2&&d.payload!==3?0:orbit?s.periapsis/150000:0
  return Math.min(1,Math.max(0,achieved))
}
