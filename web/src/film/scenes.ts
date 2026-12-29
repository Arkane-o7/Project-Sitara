import {indiaViews} from './overflight'
import {groundEdit,groundScenes} from './ground'
import type {FlightEvent,Snapshot} from '../pilot'
import {departureEdit,departureScenes} from './departure'
import {createProject,defaultLens,onAir,upsert,type Flight,type Mount} from './project'

// Scene names resolve against actual pilot events. No scheduled tick stands
// in for a missing phase on a shorter mission, a branch or an aborted flight.
export const scenes=[
  ...groundScenes,
  ...departureScenes,
  ['launch','Ignition','ignition'],
  ['stage','Booster release','booster-release'],
  ['separation','Module release','module-release'],
  ['orbit','Orbit confirmed','orbit-certified'],
  ['india','India · first pass','sriharikota-pass'],
  ['window','Earth observation','earth-observed'],
  ['longpass','India · long pass','sriharikota-longpass'],
  ['deorbit','Service release','service-release'],
  ['entry','Entry interface','entry-interface'],
  ['plasma','Radio blackout','plasma-loss'],
  ['chutes','Main canopies','main-descent'],
  ['splash','Splashdown','splashdown'],
  ['boat','Boat alongside','boat-alongside'],
  ['swim','Alongside the swimmer','recovery-buoy'],
  ['stern','Stern handoff','stern-handoff'],
  ['recovery','Crew recovered','crew-recovered']
] as const
export type Scene=typeof scenes[number]
export const fromGround=(scene:Scene)=>groundScenes.some(s=>s[0]===scene[0])
export const fromDeparture=(scene:Scene)=>departureScenes.some(s=>s[0]===scene[0])
export function eventTick(events:FlightEvent[],kind:string){
  const match=events.find(e=>e.kind===kind)
  return match?Number(match.tick):undefined
}

export function sceneTick(events:FlightEvent[],scene:Scene){
  if(scene[0]==='india'||scene[0]==='longpass')
    return indiaViews(events)[scene[0]==='india'?0:1]?.tick
  return eventTick(events,scene[2])
}

export function missionProject(source:Flight,events:FlightEvent[],scene?:Scene,survey:Snapshot[]=[]){
  const ignition=eventTick(events,'ignition')
  const tick=scene?sceneTick(events,scene):ignition??0
  if(tick===undefined)throw Error('The pilot did not reach this scene.')
  const p=createProject(source,tick)
  p.name=scene?(fromGround(scene)?'Ground to flight · Exercise':fromDeparture(scene)?'Crew departure · Exercise':'Gaganyaan · Full rehearsal'):'Imported flight · Take 1'
  p.cameras=[]
  p.cuts=[]
  const add=(name:string,mount:Mount,focal:number,exposure=0)=>{
    const id=p.cameras.length+1
    p.cameras.push({id,name,pose:{...defaultLens(mount),focal,exposure},keys:[]})
    return id
  }
  const cut=(at:number,camera:number)=>upsert(p.cuts,{tick:at,camera})
  // These offsets are editorial preroll and hold times. Positions and
  // orientation always come from the recorded flight and the selected mount.
  if(ignition!==undefined)cut(0,add('Pad wide','free',21))
  const chase=add('Tracking','chase',22)
  if(ignition===undefined)cut(0,chase)
  else if(ignition+120<=source.end)cut(ignition+120,chase)
  const ramp=(id:number,tick:number,end:number,focal:number,exposure:number)=>{
    if(tick<0||end<=tick||end>source.end)return
    const track=p.cameras[id-1]
    track.keys.push({...track.pose,tick,curve:'ease'},{...track.pose,tick:end,focal,exposure,curve:'ease'})
  }
  // Keep a clean view of release itself. The two brief inserts are
  // derived only when the pilot actually emits the corresponding event.
  if(ignition!==undefined&&ignition+120<=source.end){
    const tower=add('Tower clearance','range',418,-.22)
    cut(ignition+42,tower)
    ramp(tower,ignition+42,ignition+119,335,-.09)
  }
  const boosters=eventTick(events,'booster-release')
  if(boosters!==undefined&&boosters+90<=source.end){
    const aft=add('Separation aft','onboard',15,.25)
    cut(boosters+6,aft)
    cut(boosters+90,chase)
  }
  const release=eventTick(events,'module-release')
  if(release!==undefined){
    const orbit=add('Orbital module','chase',37)
    cut(Math.max(0,release-100),orbit)
    ramp(orbit,release+220,release+420,72,.45)
  }
  const sight=eventTick(events,'earth-observed')
  if(sight!==undefined){
    const hold=onAir(p,sight).id
    // Establish the observer before cutting to the exact recorded axis.
    // Leave the event and a short preroll on the unmodified +X sightline.
    if(sight>=120)cut(sight-120,add('Watching Earth','starboardProfile',19))
    cut(Math.max(0,sight-12),add('At the window','right',19))
    if(sight+120<=source.end)cut(sight+120,hold)
  }
  const entry=eventTick(events,'service-release')
  if(entry!==undefined)cut(Math.max(0,entry-80),add('Return','chase',38,1.25))
  const deployment=eventTick(events,'cover-mortars')
  if(deployment!==undefined)cut(Math.max(0,deployment-120),add('Descent','chase',40,2.4))
  const wet=eventTick(events,'splashdown')
  if(wet!==undefined&&wet+100<=source.end){
    const sea=add('Recovery','chase',36,2.2)
    cut(wet+100,sea)
    const inside=eventTick(events,'stern-crossing')
    if(inside!==undefined)ramp(sea,inside-150,inside+90,35,0)
  }
  for(const {start,end,a,b,name} of indiaViews(events)){
    if(end>source.end||p.cuts.some(c=>c.tick>=start&&c.tick<=end))continue
    const hold=onAir(p,end).id
    const id=add(name,'earth',a.focal,a.exposure)
    const track=p.cameras[id-1]
    Object.assign(track.pose,a)
    track.keys=[{...track.pose,...a,tick:start,curve:'ease'},{...track.pose,...b,tick:end-1,curve:'ease'}]
    cut(start,id)
    cut(end,hold)
  }
  // Work around the actual first contact, and never keep the close-up
  // active across the transition back to the boat.
  const away=eventTick(events,'swimmer-away'),reach=eventTick(events,'recovery-buoy')
  if(away!==undefined&&reach!==undefined){
    const start=Math.max(away+1,reach-61)
    const end=Math.min(reach+72,eventTick(events,'buoy-secured')??source.end,
      eventTick(events,'swimmer-aboard')??source.end,source.end)
    if(start<reach&&reach<end&&!p.cuts.some(c=>c.tick>=start&&c.tick<end)){
      const hold=onAir(p,end).id
      const swim=add('Swimmer at work','swimmer',43,1.9)
      const track=p.cameras[swim-1]
      track.pose.pos=[4.8,1.68,.91]
      track.keys=[
        {...track.pose,tick:start,curve:'ease'},
        {...track.pose,pos:[3.2,.65,.59],focal:55,exposure:1.65,tick:end-1,curve:'ease'}
      ]
      cut(start,swim)
      cut(end,hold)
    }
  }
  departureEdit(p,events)
  groundEdit(p,events,survey)
  // Imported recordings can begin with an idle interval on the pad.
  if(p.cuts[0].tick!==0)cut(0,chase)
  return p
}
