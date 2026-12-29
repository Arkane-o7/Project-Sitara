import type {FlightEvent,Pilot,Snapshot,YardView} from '../pilot'
import type {Progress} from '../load-flight'
import {clamp,defaultLens,upsert,type Mount,type Project} from './project'
import {departure} from './departure'

// Each marker is the event which opens the next operation. No scheduled
// timestamp is an acceptable substitute for a pilot reaching the event.
export const groundScenes=[
  ['assembly','Second booster','yard-open'],
  ['core','Liquid core','second-booster-seated'],
  ['upper','Upper stage','liquid-core-seated'],
  ['module','Orbital module','upper-stage-seated'],
  ['escapeTower','Escape tower','orbital-module-seated'],
  ['doors','Bay doors','escape-tower-seated'],
  ['carrier','Lifting the deck','bay-open'],
  ['rollout','Backing out','carrier-loaded'],
  ['junction','At the junction','turnback-stop'],
  ['approach','Approach to the pad','turnout-locked'],
  ['anchor','Setting down','carrier-arrived'],
  ['withdraw','Carrier withdrawal','pedestal-anchored'],
  ['connect','Ground services','carrier-parked'],
  ['fill','Core loading','services-connected'],
  ['chill','Line conditioning','core-supplied'],
  ['cryo','Upper stage loading','lines-conditioned'],
  ['releaseCheck','Final ground checks','upper-supplied']
] as const

export async function campaign(pilot:Pilot,progress:Progress){
  // The elapsed time depends on the model. Keep the meter indeterminate
  // and yield between actual pilot replies, even on a long carrier run.
  const update=()=>progress({source:0,tick:+pilot.state.tick,target:0,ready:false})
  await pilot.run('read')
  await pilot.act('works')
  for(const stop of ['escape-tower-seated','carrier-parked','yard-release']){
    if(!update())return false
    await pilot.act('works',4)
    const start=pilot.events.length
    while(pilot.state.yard?.automatic){
      const t=+pilot.state.tick
      await pilot.advance(20000,3)
      if(!update())return false
      if(+pilot.state.tick<=t||+pilot.state.tick>1000000)
        throw Error('The delegated ground operation did not finish.')
    }
    if(!pilot.events.slice(start).some(e=>e.kind===stop))
      throw Error('Ground exercise stopped before '+stop+'.')
  }
  await departure(pilot)
  return update()
}

export const workMounts=['yardWide','yardDetail','yardAlternate'] as const
export function workSlot(mount:Mount){return workMounts.findIndex(m=>m===mount)}
export function workView(mount:Mount,state:Snapshot){
  return state.yard?.live?state.yard.views?.[workSlot(mount)]:undefined
}
// Match the pilot's unobstructed vertical angle at the default 36 mm
// horizontal gate and 16:9 frame. A later sensor change affects the angle.
export const workFocal=(view:YardView)=>clamp(36*9/32/Math.tan(view.vertical*Math.PI/360),8,5000)

// Compose the full 19.5 m square pedestal, including the nearest
// corner. See research/pad.md for the 7 m seated datum and the limits
// of those estimates. Keep the calibrated raw lens available on reset.
function framing(view:YardView,jack:number){
  const {eye,aim,label}=view
  const focal=workFocal(view)
  if(!['Junction','Approach','Trackside'].includes(label))return {tilt:0,focal}
  const [x,y,z]=eye,dx=aim[0]-x,dy=aim[1]-y,range=Math.hypot(dx,dy)
  const depth=-(x*dx+y*dy)/range
  const near=depth-9.75*(Math.abs(dx)+Math.abs(dy))/range
  const top=Math.atan2(53-z,depth)
  const bottom=Math.atan2(-7-jack-z,near)
  const tilt=((top+bottom)/2-Math.atan2(aim[2]-z,range))*180/Math.PI
  // Leave five percent of frame height at each end of the load.
  const fit=36*9/32*.90/Math.tan((top-bottom)/2)
  return {tilt,focal:Math.min(focal,fit)}
}

export async function survey(pilot:Pilot,events:FlightEvent[],progress:Progress){
  const ticks=new Set<number>()
  for(const [, ,kind] of groundScenes){
    const e=events.find(e=>e.kind===kind)
    if(e)ticks.add(+e.tick)
  }
  const result:Snapshot[]=[]
  for(const tick of [...ticks].sort((a,b)=>a-b)){
    if(!progress({source:0,tick,target:0,ready:false}))return
    const {state}=await pilot.run('seek '+tick)
    if(+state.tick!==tick)throw Error('Missing ground frame at '+tick+'.')
    if(state.yard?.live)result.push(state)
  }
  return result
}

export function groundEdit(p:Project,events:FlightEvent[],survey:Snapshot[]){
  if(!survey.length)return
  const end=events.find(e=>e.kind==='yard-release')
  // A ground-only recording can have no crew departure or ignition.
  // Restore the original first mount on handoff when there is no crew cut.
  if(end&&!events.some(e=>e.kind==='crew-preparation')&&p.cuts[0].tick===0)
    p.cuts[0].tick=+end.tick
  const tracks=workMounts.map((mount,i)=>{
    const id=p.cameras.length+1
    const name=['Ground · Wide','Ground · Detail','Ground · Reverse'][i]
    const keys=survey.map(state=>{
      const view=workView(mount,state)
      if(!view)throw Error('Missing ground lens at '+state.tick+'.')
      return {...defaultLens(mount),tick:+state.tick,curve:'hold' as const,...framing(view,state.yard!.jack)}
    })
    const pose={...defaultLens(mount),focal:keys[0].focal}
    const track={id,name,pose,keys}
    p.cameras.push(track)
    return track
  })
  for(const [i,state] of survey.entries()){
    const tick=+state.tick
    const cut=(at:number,slot:number)=>upsert(p.cuts,{tick:at,camera:tracks[slot].id})
    cut(tick,0)
    // Hold on each lift's seam as it seats, then briefly inspect the
    // bogie and its surroundings while the carrier is actually on the move.
    const next=survey[i+1]
    if(!next)continue
    const duration=+next.tick-tick
    if(state.yard?.segment===1&&duration>320){
      cut(tick+Math.floor(duration*.37),2)
      cut(tick+Math.floor(duration*.57),0)
      cut(+next.tick-140,1)
    }
    if(['Backing out','Trackside','Withdrawal'].includes(state.yard?.views?.[0].label??'')&&duration>720){
      cut(tick+120,1)
      cut(tick+240,2)
      cut(tick+400,0)
    }
  }
}
