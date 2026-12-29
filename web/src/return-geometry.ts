import type {Forecast,Snapshot,V3} from './pilot'

const angle=Math.PI/180
type Zone=NonNullable<Snapshot['home']['window']>

// Keep return operations with the pilot. A cancelled window remains in
// the log but does not assign a recovery zone to a later manual burn.
export function returnPlan(f:Snapshot){
  if(f.role!==1||!f.returnDesk)return
  const {start,armed,window:w,plan}=f.home
  const source=start!==null?'burn':armed?'aim':w?.pending?'window':undefined
  const selected=source==='window'?w?.plan:plan
  const hit=selected?.nominalLanding
  if(!source||!selected||!hit)return
  const zone=w&&w.radius>0&&(w.pending||w.fired===start&&start!==null)?w:null
  return {source,plan:selected,hit,zone}
}

export const fixedPoint=(lat:number,lon:number,r:number):V3=>[
  r*Math.cos(lat*angle)*Math.cos(lon*angle),
  r*Math.cos(lat*angle)*Math.sin(lon*angle),r*Math.sin(lat*angle)]
export const groundAt=(path:number[],i:number):V3=>[path[7*i+4],path[7*i+5],path[7*i+6]]

// A small circle on the flight model's sphere. Drawing a circle in screen
// pixels instead would lose both scale and foreshortening near the limb.
export function zoneRing(w:Zone,r:number){
  const {targetLat:lat,targetLon:lon}=w
  const arc=w.radius/r
  const centre=fixedPoint(lat,lon,r*Math.cos(arc))
  const east=fixedPoint(0,lon+90,r*Math.sin(arc))
  const north=fixedPoint(lat+90,lon,r*Math.sin(arc))
  return Array.from({length:97},(_,i)=>{
    const a=2*Math.PI*i/96
    return centre.map((c,j)=>c+Math.cos(a)*east[j]+Math.sin(a)*north[j]) as V3
  })
}

export function returnGeometry(f:Snapshot,forecast?:Forecast){
  const selected=returnPlan(f),trace=forecast?.returnPath
  if(!selected||!trace||forecast?.target!=='stack'||forecast.tick!==f.tick||
    forecast.events!==f.events||forecast.model!==f.model||trace.at!==selected.plan.at||
    trace.source!==selected.source)return
  const {plan,hit,zone}=selected
  const {path}=trace
  const count=path.length/7
  const edges=[0,plan.burn,trace.split,plan.flight,hit.afterBurn]
  const indices=edges.map(t=>path.findIndex((v,i)=>i%7===0&&v===t)/7)
  if(!Number.isInteger(count)||indices[0]!==0||indices[4]!==count-1||
    indices.some((v,i)=>i>0&&v<=indices[i-1]))return
  const start=groundAt(path,0),end=groundAt(path,count-1)
  const midpoint=start.map((n,i)=>n+end[i]) as V3
  const target=zone?fixedPoint(zone.targetLat,zone.targetLon,f.radius):null
  const miss=target?2*f.radius*Math.asin(Math.min(1,
    Math.hypot(...end.map((n,i)=>n-target[i]))/(2*f.radius))):null
  const actual=f.sea.strike
  const contact=actual?fixedPoint(actual.latitude,actual.longitude,f.radius):null
  return {...selected,trace,path,count,indices,midpoint,end,target,miss,actual,contact}
}
export type ReturnGeometry=NonNullable<ReturnType<typeof returnGeometry>>
