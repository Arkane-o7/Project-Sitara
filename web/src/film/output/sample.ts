import {Quaternion} from 'three/webgpu'
import type {Snapshot,V3,Quat,FlightPart,Yard,YardPose} from '../../pilot'
import {tickHz} from '../project'

const attitude=([w,x,y,z]:Quat)=>new Quaternion(x,y,z,w)
const blend=(a:number,b:number,u:number)=>a+(b-a)*u
function vector(a:V3,b:V3,u:number):V3{
  return a.map((x,i)=>blend(x,b[i],u)) as V3
}
function rotation(a:Quat,b:Quat,u:number):Quat{
  const q=attitude(a).slerp(attitude(b),u)
  return [q.w,q.x,q.y,q.z]
}
function rigid(a:Pick<Snapshot,'r'|'v'|'q'|'omega'>,b:typeof a,u:number){
  // ECI cubic, with the actual endpoint velocities in metres per second.
  const v=vector(a.v,b.v,u),omega=vector(a.omega,b.omega,u)
  const r=a.r.map((x,i)=>blend(x,b.r[i],u*u*(3-2*u))+
    u*(1-u)*((1-u)*a.v[i]-u*b.v[i])/tickHz) as V3
  return {r,v,omega,q:rotation(a.q,b.q,u)}
}
function piece(a:FlightPart,b:FlightPart,u:number):FlightPart{
  if(a.attached||a.pending||b.attached||b.pending)return a
  return {...a,...rigid(a,b,u)}
}

type Pose={id:string;r:V3;q:Quat}
const angle=(a:number,b:number,u:number)=>a+Math.atan2(Math.sin(b-a),Math.cos(b-a))*u
function poses(a:Pose[],b:Pose[],u:number){
  return a.map((p,i)=>{
    const q=b[i]
    return q?.id===p.id?{...p,r:vector(p.r,q.r,u),q:rotation(p.q,q.q,u)}:p
  })
}
function unit(a:V3,b:V3,u:number):V3{
  const v=vector(a,b,u),n=Math.hypot(...v)
  return n<1e-8?a:v.map(k=>k/n) as V3
}
// The carrier, hoist, opening and camera must all move on the same
// fractional frame. Preserve the original sample's job and other flags.
function yardMotion(a:Yard,b:Yard,u:number):Yard{
  const p={...a,delta:vector(a.delta,b.delta,u),offset:vector(a.offset,b.offset,u),yaw:angle(a.yaw,b.yaw,u)}
  for(const k of ['gate','jack','ram','retreat','distance','lowering','speed','ventAge'] as const)
    p[k]=blend(a[k],b[k],u)
  const pose=(x:YardPose,y:YardPose)=>({
    id:x.id,offset:vector(x.offset,y.offset,u),rotation:rotation(x.rotation,y.rotation,u)
  })
  p.poses=a.poses?.map((v,i)=>pose(v,b.poses![i]))
  p.hoist=a.hoist?.map((v,i)=>{
    const w=b.hoist![i]
    return {...pose(v,w),stretch:blend(v.stretch,w.stretch,u)}
  })
  p.platforms=a.platforms?.map((v,i)=>({id:v.id,rotation:rotation(v.rotation,b.platforms![i].rotation,u)}))
  p.trucks=a.trucks.map((v,i)=>{
    const w=b.trucks[i]
    return {pivot:vector(v.pivot,w.pivot,u),swivel:angle(v.swivel,w.swivel,u),
      roll:angle(v.roll,w.roll,u),grade:angle(v.grade,w.grade,u)}
  })
  p.views=a.views?.map((v,i)=>{
    const w=b.views![i]
    return {...v,eye:vector(v.eye,w.eye,u),aim:vector(v.aim,w.aim,u)}
  })
  return p
}
function yardBoundary(a?:Yard,b?:Yard){
  if(!a?.live||!b?.live)return !!a?.live!==!!b?.live
  if(a.step!==b.step||a.payload!==b.payload||a.trucks.length!==b.trucks.length||
    a.views?.length!==b.views?.length||a.views?.some((v,i)=>v.label!==b.views![i].label))return true
  for(const k of ['poses','hoist','platforms'] as const){
    const x=a[k],y=b[k]
    if(x?.length!==y?.length||x?.some((v,i)=>v.id!==y![i].id))return true
  }
  return false
}
function groundMotion(p:Snapshot,a:Snapshot,b:Snapshot,u:number){
  if(a.yard?.live&&b.yard?.live)p.yard=yardMotion(a.yard,b.yard,u)
  const x=a.access,y=b.access
  p.access={...x,feet:vector(x.feet,y.feet,u),travel:blend(x.travel,y.travel,u),gate:blend(x.gate,y.gate,u),
    inner:vector(x.inner,y.inner,u),outer:vector(x.outer,y.outer,u)}
  if(!a.prep||!b.prep)return
  const start=a.prep,end=b.prep
  const room=p.prep={...start,rig:poses(start.rig,end.rig,u),crew:[...start.crew] as typeof start.crew}
  for(let i=0;i<3;i++){
    const v=start.crew[i],w=end.crew[i]
    if(v.step===w.step)room.crew[i]={...v,visor:blend(v.visor,w.visor,u)}
  }
  const c=start.trip,d=end.trip
  if(c&&d&&c.stage===d.stage)room.trip={...c,feet:vector(c.feet,d.feet,u),look:unit(c.look,d.look,u),
    rear:vector(c.rear,d.rear,u),heading:angle(c.heading,d.heading,u),distance:blend(c.distance,d.distance,u)}
}
function returnMotion(p:Snapshot,a:Snapshot,b:Snapshot,u:number){
  const x=a.rig,y=b.rig
  p.rig={...x,canopies:x.canopies.map((c,i)=>{
    const d=y.canopies[i]
    if(c.index!==d?.index||!c.r||!d.r||c.stage!==d.stage||c.landed!==d.landed||c.released!==d.released)return c
    return {...c,r:vector(c.r,d.r,u),fill:blend(c.fill,d.fill,u),
      anchor:c.anchor&&d.anchor?vector(c.anchor,d.anchor,u):c.anchor}
  })}
  if(x.cover&&y.cover&&x.cover.landed===y.cover.landed)
    p.rig.cover={...x.cover,r:vector(x.cover.r,y.cover.r,u)}
  const h=a.sea.water,j=b.sea.water
  if(h&&j)p.sea={...a.sea,water:{...h,origin:vector(h.origin,j.origin,u),phase:blend(h.phase,j.phase,u),
    clearance:blend(h.clearance,j.clearance,u),level:blend(h.level,j.level,u),
    gradient:vector(h.gradient,j.gradient,u),elapsed:blend(h.elapsed,j.elapsed,u),
    floats:h.floats?.map((v,i)=>{
      const w=j.floats?.[i]
      return w&&v.index===w.index?{...v,centre:vector(v.centre,w.centre,u),radius:blend(v.radius,w.radius,u),
        fill:blend(v.fill,w.fill,u)}:v
    })}}
  const c=a.recovery?.view,d=b.recovery?.view
  if(!a.recovery||!b.recovery||!c||!d)return
  const shot=c.shot&&d.shot&&c.shot.subject===d.shot.subject?
    {...c.shot,centre:vector(c.shot.centre,d.shot.centre,u),direction:unit(c.shot.direction,d.shot.direction,u),
      width:blend(c.shot.width,d.shot.width,u)}:c.shot
  const lines=c.lines.map((v,i)=>{
    const w=d.lines[i]
    return w?{eye:vector(v.eye,w.eye,u),bridle:vector(v.bridle,w.bridle,u),rest:blend(v.rest,w.rest,u)}:v
  })
  p.recovery={...a.recovery,view:{...c,poses:poses(c.poses,d.poses,u),collarZ:blend(c.collarZ,d.collarZ,u),lines,shot},
    tow:{...a.recovery.tow,fill:blend(a.recovery.tow.fill,b.recovery.tow.fill,u)}}
}

// Only the visual state is interpolated. Keep the snapshots used for
// telemetry and the event log intact, including at release and impact.
function discontinuity(a:Snapshot,b:Snapshot){
  return +b.tick!==+a.tick+1||a.phase!==b.phase||a.events!==b.events||yardBoundary(a.yard,b.yard)||
    a.prep?.trip?.stage!==b.prep?.trip?.stage||a.rig.cover?.landed!==b.rig.cover?.landed||
    a.rig.canopies.length!==b.rig.canopies.length||a.rig.canopies.some((c,i)=>{
      const d=b.rig.canopies[i]
      return c.index!==d.index||c.stage!==d.stage||c.landed!==d.landed||c.released!==d.released
    })||
    a.attached!==b.attached||a.firing!==b.firing||a.releaseTick!==b.releaseTick||
    a.parts.length!==b.parts.length||a.parts.some((part,i)=>{
      const next=b.parts[i]
      return part.id!==next.id||part.released!==next.released||part.landed!==next.landed||part.pending!==next.pending
    })
}
export function visual(a:Snapshot,b:Snapshot,u:number){
  if(!u||discontinuity(a,b))return a
  const p={...a,...rigid(a,b,u),site:rotation(a.site,b.site,u),
    parts:a.parts.map((part,i)=>piece(part,b.parts[i],u))}
  for(const k of ['origin','sun','relative','com','wind','padWind','cloudDeck','cirrusDeck'] as const)p[k]=vector(a[k],b[k],u)
  for(const k of ['world','met','arm','umbilical','plug','altitude','speed','vertical','rho','pressure','thrust','proper','dynamic'] as const)
    p[k]=blend(a[k],b[k],u)
  p.rotation=angle(a.rotation,b.rotation,u)
  if(a.phase==='pad'||a.prep)groundMotion(p,a,b,u)
  if(a.rig.start!==null||a.sea.water||a.recovery?.view)returnMotion(p,a,b,u)
  const h=a.habitat,k=b.habitat
  if(h.deployed!==k.deployed)p.habitat={...h,deployed:blend(h.deployed,k.deployed,u),
    hinge:blend(h.hinge,k.hinge,u),wings:h.wings.map((v,i)=>({
      offset:vector(v.offset,k.wings[i].offset,u),rotation:rotation(v.rotation,k.wings[i].rotation,u)
    }))}
  return p
}

export function sampler(seek:(tick:number)=>Promise<{state:Snapshot}>,capacity=3){
  const cache=new Map<number,Snapshot>()
  async function state(t:number){
    const hit=cache.get(t)
    if(hit)return hit
    const {state}=await seek(t)
    if(+state.tick!==t)throw Error('Recording returned a stale frame at tick '+t+'.')
    if(cache.size>=capacity)cache.delete(cache.keys().next().value!)
    cache.set(t,state)
    return state
  }
  // A fast shutter may traverse several source ticks. Check intermediate
  // states too. A detached part touching down can change without a cut.
  async function holdAt(open:number,last:number){
    let t=Math.floor(open),a=await state(t)
    while(t<last){
      const b=await state(++t)
      if(discontinuity(a,b))return t
      a=b
    }
  }
  async function sample(tick:number){
    const lo=Math.floor(tick),hi=Math.ceil(tick),u=tick-lo
    const a=await state(lo),shown=u?visual(a,await state(hi),u):a
    const source:[number,number]=[lo,shown===a?lo:hi]
    return {shown,source,blend:shown===a?0:u}
  }
  return Object.assign(sample,{holdAt})
}
