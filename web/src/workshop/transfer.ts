import type {State} from './vehicle'

export type Change=[number,number,number,number]
export type Preset='Raise'|'Round'|'Lower'

// Seed the controls with a two-body estimate. Only the worker's actual
// integration may populate the "after" orbit or command the spacecraft.
export function suggestion(s:State,key:Preset):Change{
  const lo=s.radius+s.periapsis,hi=s.radius+s.apoapsis
  const a=(lo+hi)*.5
  const radius=Math.hypot(...s.r)
  const rv=s.r.reduce((sum,x,i)=>sum+x*s.v[i],0)
  const anomaly=Math.atan2(rv/Math.sqrt(s.mu*a),1-radius/a)
  const mean=anomaly-(hi-lo)/(hi+lo)*Math.sin(anomaly)
  const target=key==='Raise'?0:Math.PI
  const turn=Math.PI*2
  const seconds=((turn+target-mean)%turn)/turn*s.period
  const at=key==='Raise'?lo:hi
  const speed=(major:number)=>Math.sqrt(s.mu*(2/at-1/major))
  const change=key==='Raise'?85:key==='Lower'?-85:Math.max(1,Math.round(speed(hi)-speed(a)))
  const part=s.stages[s.active]
  const width=s.mass*(1-Math.exp(-Math.abs(change)*part.flow/part.vacuum))/part.flow
  const delay=seconds<=7200?Math.round(Math.max(0,seconds-.5*width)):0
  return [delay,change,0,0]
}
