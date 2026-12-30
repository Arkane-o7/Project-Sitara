import type {V3} from '../pilot'
import type {State} from './vehicle'

const cross=(a:V3,b:V3):V3=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]]
const dot=(a:V3,b:V3)=>a[0]*b[0]+a[1]*b[1]+a[2]*b[2]
const mag=(a:V3)=>Math.hypot(...a)
const scale=(a:V3,f:number):V3=>[a[0]*f,a[1]*f,a[2]*f]
const add=(a:V3,b:V3):V3=>[a[0]+b[0],a[1]+b[1],a[2]+b[2]]
const unit=(a:V3)=>scale(a,1/mag(a))

// Osculating conic about Earth's centre at this instant. The trace ends at
// the first intersection with the surface or the far clip on escape.
export function conic({r,v,mu,radius}:Pick<State,'r'|'v'|'mu'|'radius'>,steps=360){
  const h=cross(r,v),axis=unit(r),p=dot(h,h)/mu
  if(p<1)return {points:[r],normal:unit(r),peri:null,apo:null}
  const normal=unit(h)
  const transverse=cross(normal,axis)
  const eccentric=add(scale(cross(v,h),1/mu),scale(axis,-1))
  const e=mag(eccentric)
  const peri=e>1e-7?scale(eccentric,p/(1+e)/e):null
  const apo=peri&&e<1?scale(eccentric,-p/(1-e)/e):null
  const points:V3[]=[r]
  for(let i=1;i<=steps;i++){
    const angle=i*2*Math.PI/steps
    const direction=add(scale(axis,Math.cos(angle)),scale(transverse,Math.sin(angle)))
    const distance=p/(1+dot(eccentric,direction))
    if(distance<radius||distance>radius*300)break
    points.push(scale(direction,distance))
  }
  return {points,normal,apo,peri}
}
