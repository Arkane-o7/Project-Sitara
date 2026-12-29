import type {Pilot,FlightEvent} from '../pilot'
import {defaultLens,upsert,type Project,type Mount,type Lens} from './project'

// Editorial dwell times on a separate exercise. The real pressure test,
// drive, boarding and countdown must all succeed. Never inject a pose.
export async function departure(pilot:Pilot){
  await pilot.run('read')
  await pilot.act('prepare')
  await pilot.act('prepare',6)
  await pilot.advance(2200,0)
  if(!pilot.state.prep?.ready)throw Error('The crew did not pass all three pressure checks.')
  await pilot.act('prepare',5)
  await pilot.advance(620,0)
  await pilot.act('prepare',5)
  await pilot.advance(1600,0)
  await pilot.act('prepare',5)
  const walk=async(heading:number,ticks:number)=>{
    await pilot.act('walk',heading)
    await pilot.advance(ticks,0)
    await pilot.act('walk',-1)
  }
  await walk(0,125)
  await pilot.act('use')
  await pilot.advance(480,0)
  await walk(180,156)
  await pilot.act('hatch')
  await pilot.advance(80,0)
  await pilot.act('use')
  await pilot.act('belt')
  await pilot.act('hatch')
  await pilot.advance(89,0)
  await pilot.act('ready')
  await pilot.act('count')
  await pilot.advance(9150,0)
  if(!pilot.events.some(e=>e.kind==='ignition'))throw Error('The boarding exercise did not reach launch.')
}

export const departureScenes=[
  ['suits','Suit room','suit-don'],
  ['gloves','Fitting gloves','suit-rings'],
  ['pressure','Pressure check','suit-test'],
  ['ready','Ready to leave','crew-transfer-ready'],
  ['van','Van departure','crew-van'],
  ['park','Pad approach','crew-parked'],
  ['steps','On foot','crew-approach'],
  ['deck','Launch deck','crew-on-deck'],
  ['lift','Lift','lift-start'],
  ['arm','Access arm','lift-arrived'],
  ['covers','Opening covers','hatch-opening'],
  ['seat','Crew seated','crew-seated'],
  ['count','Countdown','count-start']
] as const

export function departureEdit(p:Project,events:FlightEvent[]){
  const at=(name:string)=>events.find(e=>e.kind===name)
  if(!at('crew-preparation'))return
  const ignition=at('ignition')
  // Move the pad establishing shot into the last seconds of the count.
  if(ignition)p.cuts[0].tick=Math.max(0,+ignition.tick-240)
  const camera=(mount:Mount,name:string,initial:Partial<Lens>={})=>{
    const id=p.cameras.length+1,pose={...defaultLens(mount),...initial}
    p.cameras.push({id,name,pose,keys:[]})
    return id
  }
  const cut=(tick:number,camera:number)=>upsert(p.cuts,{tick,camera})
  const room=camera('fitting','Suit room')
  cut(+at('crew-preparation')!.tick,room)
  const next=(kind:string,add:()=>number)=>{
    const event=at(kind)
    if(event)cut(+event.tick,add())
  }
  next('suit-rings',()=>camera('chair','Glove rings'))
  next('suit-test',()=>camera('dial','Pressure gauge'))
  next('suit-pass',()=>camera('side','Pressure relief'))
  next('crew-transfer-ready',()=>room)
  const van=at('crew-van'),park=at('crew-parked')
  if(van){
    const transfer=camera('van','Transfer',{exposure:1.15})
    cut(+van.tick,transfer)
    if(park&&+park.tick-+van.tick>=250){
      cut(+van.tick+100,camera('riders','Passengers',{exposure:2.15}))
      cut(+park.tick-130,transfer)
    }
  }
  next('crew-approach',()=>camera('walk','Approach on foot'))
  next('suits-complete',()=>camera('walk','Deck and lift'))
  next('preparation-skipped',()=>camera('walk','Launch deck'))
  next('lift-start',()=>camera('walk','Rising',{pan:180}))
  const arm=at('lift-arrived'),covers=at('hatch-opening'),seat=at('crew-seated')
  if(arm){
    const id=camera('walk','Access arm',{pan:180})
    cut(+arm.tick,id)
    const track=p.cameras[id-1]
    if(covers&&seat&&+arm.tick<+covers.tick&&+covers.tick+1<+seat.tick){
      // Follow the lower panel as the crew approaches the sill. Ease back
      // toward level as the solved eye drops into the open passage.
      track.keys.push(
        {...track.pose,tick:+arm.tick,curve:'ease'},
        {...track.pose,tick:+covers.tick,tilt:-44,curve:'ease'},
        {...track.pose,tick:+seat.tick-1,tilt:-15,curve:'ease'})
    }
  }
  next('crew-seated',()=>camera('seat','Strapped in'))
}
