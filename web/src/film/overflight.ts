import type {FlightEvent} from '../pilot'

// Station indices in network.cpp are one-based. A contact is a time
// window for a shot, not evidence that the spacecraft passed overhead.
export function homePasses(events:FlightEvent[]){
  const passes:{start:number;tick:number;end:number}[]=[]
  let inRange:number|undefined
  for(const e of events){
    if(e.kind==='signal-acquired')inRange=e.value===1?Number(e.tick):undefined
    if(e.kind==='signal-lost'){
      const end=Number(e.tick)
      if(e.value===1&&inRange!==undefined&&end>inRange)
        passes.push({start:inRange,tick:Math.floor((inRange+end)/2),end})
      inRange=undefined
    }
  }
  return passes
}

// Editorial targets in geographic degrees, separate from the crew sightline.
export const peninsula={latitude:10,longitude:78.5}
const inland={latitude:13.2,longitude:79.45}

export function indiaViews(events:FlightEvent[]){
  const stamp=(kind:string)=>Number(events.find(e=>e.kind===kind)?.tick)
  const observed=stamp('earth-observed'),release=stamp('module-release')
  const passes=homePasses(events).filter(p=>p.end-p.start>=200&&p.start>release)
  const first=passes.find(p=>p.end<observed-120)
  const later=passes.filter(p=>p.start>observed+120)
    .sort((a,b)=>(b.end-b.start)-(a.end-a.start))[0]
  if(!first||!later)return []
  // Duration is a proxy for a close approach. Daylight is never forced.
  const hold=(tick:number)=>({tick,start:tick-70,end:tick+70})
  return [
    {...hold(first.tick),name:'India · first pass',
      a:{...peninsula,level:true,focal:30,exposure:-.12},
      b:{...peninsula,level:true,focal:19,exposure:-.27}},
    {...hold(later.tick),name:'India · long pass',
      a:{...inland,level:false,focal:25,exposure:1.2},
      b:{latitude:13.15,longitude:79.25,level:false,focal:17,exposure:1.35}}
  ]
}
