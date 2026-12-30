import type {V3} from '../pilot'
import type {State} from './vehicle'

const cross=(a:V3,b:V3):V3=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]]
const dot=(a:V3,b:V3)=>a[0]*b[0]+a[1]*b[1]+a[2]*b[2]
const mag=(a:V3)=>Math.hypot(...a)
const scale=(a:V3,f:number):V3=>[a[0]*f,a[1]*f,a[2]*f]
const add=(a:V3,b:V3):V3=>[a[0]+b[0],a[1]+b[1],a[2]+b[2]]
const unit=(a:V3)=>scale(a,1/mag(a))

const tau=2*Math.PI
const forward=(v:number)=>(v%tau+tau)%tau

// Instantaneous two-body coast. The simulation still integrates drag, thrust,
// steering and staging. No point here enters the observed track or the core.
export function conic({r,v,mu,radius}:Pick<State,'r'|'v'|'mu'|'radius'>,steps=360){
  const h=cross(r,v),axis=unit(r),p=dot(h,h)/mu,limit=300*radius
  if(p<1e-6){
    // Degenerate radial motion has no orbital plane. Keep a perpendicular
    // view, and split the two segments only for a bound ascending body.
    const normal=unit(cross(axis,Math.abs(axis[2])<.85?[0,0,1]:[0,1,0]))
    const inverse=1/mag(r)-dot(v,v)/(2*mu)
    const upward=dot(v,r)>0
    const highAhead=upward&&inverse>1/limit
    const apo=inverse>0?scale(axis,1/inverse):null
    const surface=!upward||highAhead?scale(axis,radius):null
    const points=[r]
    if(highAhead&&apo)points.push(apo)
    points.push(surface??scale(axis,limit))
    return {points,normal,peri:null,apo,surface,highAhead}
  }
  const normal=unit(h)
  const transverse=cross(normal,axis)
  const eccentric=add(scale(cross(v,h),1/mu),scale(axis,-1))
  const e=mag(eccentric)
  const peri=e>1e-7?scale(eccentric,p/(1+e)/e):null
  const apo=peri&&e<1?scale(eccentric,-p/(1-e)/e):null
  const omega=Math.atan2(dot(eccentric,transverse),dot(eccentric,axis))
  // Solve r=p/(1+e cos ν) on the descending branch at the surface
  // and on the ascending branch at the far clip. Keep the first event.
  const crossAt=(distance:number,sign:number)=>{
    if(!e)return Infinity
    const cos=(p/distance-1)/e
    if(cos>1||cos< -1)return Infinity
    return forward(omega+sign*Math.acos(cos))
  }
  const landing=crossAt(radius,-1),far=crossAt(limit,1)
  const end=Math.min(tau,landing,far)
  const highAhead=!!apo&&forward(omega+Math.PI)<end
  const count=Math.min(steps,Math.max(64,Math.ceil(end*steps/tau)))
  const points:V3[]=[r]
  for(let i=1;i<=count;i++){
    const angle=i*end/count
    const direction=add(scale(axis,Math.cos(angle)),scale(transverse,Math.sin(angle)))
    const distance=i===count&&end===landing?radius:i===count&&end===far?limit:
      p/(1+dot(eccentric,direction))
    points.push(scale(direction,distance))
  }
  return {points,normal,apo,peri,highAhead,surface:end===landing?points[count]:null}
}
