import {Quaternion} from 'three/webgpu'
import type {Snapshot,V3,Quat,FlightPart} from '../../pilot'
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

// Only the visual state is interpolated. Keep the snapshots used for
// telemetry and the event log intact, including at release and impact.
export function visual(a:Snapshot,b:Snapshot,u:number){
  if(!u||+b.tick!==+a.tick+1||a.phase!==b.phase||a.events!==b.events||
    a.attached!==b.attached||a.firing!==b.firing||a.releaseTick!==b.releaseTick||
    a.parts.length!==b.parts.length||a.parts.some((part,i)=>{
      const next=b.parts[i]
      return part.id!==next.id||part.released!==next.released||part.landed!==next.landed||part.pending!==next.pending
    }))return a
  const p={...a,...rigid(a,b,u),site:rotation(a.site,b.site,u),
    parts:a.parts.map((part,i)=>piece(part,b.parts[i],u))}
  for(const k of ['origin','sun','relative','com','wind','padWind','cloudDeck'] as const)p[k]=vector(a[k],b[k],u)
  for(const k of ['world','met','arm','umbilical','plug','altitude','speed','vertical','rho','pressure','thrust','proper','dynamic'] as const)
    p[k]=blend(a[k],b[k],u)
  p.rotation=a.rotation+Math.atan2(Math.sin(b.rotation-a.rotation),Math.cos(b.rotation-a.rotation))*u
  return p
}

export function sampler(seek:(tick:number)=>Promise<{state:Snapshot}>){
  const cache=new Map<number,Snapshot>()
  async function state(t:number){
    const hit=cache.get(t)
    if(hit)return hit
    const {state}=await seek(t)
    if(+state.tick!==t)throw Error('Recording returned a stale frame at tick '+t+'.')
    if(cache.size>=3)cache.delete(cache.keys().next().value!)
    cache.set(t,state)
    return state
  }
  return async(tick:number)=>{
    const lo=Math.floor(tick),hi=Math.ceil(tick),u=tick-lo
    const a=await state(lo),shown=u?visual(a,await state(hi),u):a
    const source:[number,number]=[lo,shown===a?lo:hi]
    return {shown,source,blend:shown===a?0:u}
  }
}
