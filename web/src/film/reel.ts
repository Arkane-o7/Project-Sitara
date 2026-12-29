import type {FlightEvent} from '../pilot'
import {reelLimit,type Clip,type Project} from './project'
import {timeMap} from './time-map'

// The program clock can visit a mission tick more than once. A source to
// program conversion therefore always needs its occurrence in the edit.
export function program(p:Project,clips:Clip[]){
  if(!clips.length||clips.length>reelLimit)throw Error('Choose between one and '+reelLimit+' clips.')
  const clock=timeMap(p)
  let duration=0,ticks=0
  const spans=clips.map(({name,start,end},index)=>{
    if(!Number.isInteger(start)||!Number.isInteger(end)||start<0||end>p.source.end||end<=start)
      throw Error('Check the in and out points of clip '+(index+1)+'.')
    const offset=duration,origin=clock.seconds(start)
    duration+=clock.seconds(end)-origin
    ticks+=end-start
    return {name,start,end,index,offset,origin,stop:duration}
  })
  const span=(seconds:number)=>{
    let a=0,b=spans.length
    while(a+1<b){
      const mid=(a+b)>>>1
      if(spans[mid].offset<=seconds+1e-9)a=mid
      else b=mid
    }
    return spans[a]
  }
  function tick(seconds:number){
    const s=span(seconds)
    return Math.min(s.end,clock.source(s.origin+Math.max(0,seconds-s.offset)))
  }
  const time=(t:number,s=spans[0])=>s.offset+(clock.seconds(t)-s.origin)
  return {duration,spans,span,tick,time,ticks}
}
export type Program=ReturnType<typeof program>

// Editorial handles around pilot events. A flight with no matching
// marker contributes no clip. Each interval remains editable afterward.
const moments:[string,string,number,number][]=[
  ['second-booster-seated','Set the booster',30,8],
  ['turnback-stop','At the junction',48,22],
  ['suit-test','Pressure check',10,34],
  ['crew-van','Departure',16,20],
  ['crew-seated','Strapped in',15,30],
  ['ignition','Lift off',20,157],
  ['booster-release','Booster release',14,42],
  ['module-release','Free flight',15,34],
  ['earth-observed','At the window',25,48],
  ['service-release','Coming home',14,32],
  ['plasma-loss','Blackout',12,29],
  ['main-descent','Under canopy',12,32],
  ['splashdown','Splashdown',23,52],
  ['crew-recovered','Recovery',38,8]
]
export function highlights(events:FlightEvent[],end:number){
  const out:Clip[]=[]
  for(const [kind,name,before,after] of moments){
    const event=events.find(e=>e.kind===kind)
    if(!event)continue
    const t=Number(event.tick)
    const start=Math.max(0,t-before),stop=Math.min(end,t+after)
    if(t>=0&&t<end&&start<stop)out.push({name,start,end:stop})
  }
  return out.sort((a,b)=>a.start-b.start)
}
