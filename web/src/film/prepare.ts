import {keyed,onAir,type Project} from './project'
import type {FlightEvent} from '../pilot'
import type {Program} from './reel'

// Compiling a different set of lamps or replaying an early orbit from the
// beginning can be much slower than a frame. Visit the actual cut points
// before a clean screening. Ordinary editor preview stays immediate.
export function screeningPlan(project:Project,reel:Program,events:FlightEvent[]){
  const list:{tick:number;camera?:number}[]=[]
  const add=(tick:number,camera?:number)=>{
    if(list.length>=12||list.some(x=>x.tick===tick&&x.camera===camera))return
    list.push({tick,camera})
  }
  const {spans}=reel
  for(const span of spans)add(span.start,span.camera)
  for(const {start,end,camera} of spans){
    if(camera===undefined)for(const cut of project.cuts)
      if(cut.tick>start&&cut.tick<end)add(cut.tick)
  }
  // The following tick sees moving plume and separated part shaders.
  for(const {start,end,camera} of spans)for(const event of events){
    if(!['ignition','booster-release','escape-release','core-release','module-release','escape-ignition','splashdown'].includes(event.kind))continue
    const t=Number(event.tick)
    if(t>=start&&t+1<end)add(t+1,camera)
  }
  for(const {end,camera} of spans)add(end-1,camera)
  return list.map(({tick,camera})=>{
    const track=onAir(project,tick,camera)
    return {tick,lens:keyed(track,tick)}
  })
}
