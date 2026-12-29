import type {FlightEvent} from '../../pilot'
import {onAir,type CameraTrack} from '../project'
import type {cadence,Job} from './cadence'

export type Exposure={seconds:number;ticks:number[];holdAt?:number}
export const strata=(angle=0)=>4*angle/90

function next(edges:number[],tick:number){
  let low=0,high=edges.length
  while(low<high){
    const mid=(low+high)>>>1
    if(edges[mid]<=tick)low=mid+1
    else high=mid
  }
  return edges[low]??Infinity
}
function steps({keys}:CameraTrack){
  return keys.filter((b,i)=>{
    const a=keys[i-1]
    return a&&(a.curve==='hold'||a.mount!==b.mount||a.target!==b.target||
      !!a.iris!==!!b.iris||!!a.focus!==!!b.focus)
  }).map(k=>k.tick)
}

// A frame's PTS marks shutter opening. Integrate in presentation seconds,
// shortening the window at hard boundaries. Average, don't dim, a short
// exposure. Keys on cameras off air cannot change this frame.
export function shutterPlan(job:Job,clock:ReturnType<typeof cadence>,events:FlightEvent[]){
  const {project,end}=job,angle=project.frame.shutter
  if(!angle)return ()=>undefined
  const global=[end,...events.map(e=>+e.tick),...project.speeds.map(k=>k.tick)].sort((a,b)=>a-b)
  const cuts=project.cuts.map(k=>k.tick)
  const optical=new Map(project.cameras.map(c=>[c.id,steps(c)]))
  const period=clock.d/clock.n*angle/360,count=strata(angle)
  return (index:number,holdAt?:number):Exposure=>{
    const opening=index*clock.d/clock.n,tick=clock.tick(opening)
    const clip=clock.span(opening)
    const track=onAir(project,tick,clip.camera)
    const cut=clip.camera===undefined?next(cuts,tick):Infinity
    const stop=Math.min(clip.end,cut,next(global,tick),next(optical.get(track.id)!,tick),holdAt??Infinity)
    const seconds=Math.min(period,clock.time(stop,clip)-opening)
    if(!(seconds>0))throw Error('No exposure remains inside this shot.')
    const ticks=Array.from({length:count},(_,i)=>clock.tick(opening+(i+.5)*seconds/count))
    return {seconds,ticks,holdAt}
  }
}
