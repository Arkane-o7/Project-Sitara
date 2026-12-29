import {Vector3} from 'three/webgpu'
import type {Frame} from '../coordinates'
import type {Lens} from './project'
import {peninsula} from './overflight'

const rad=Math.PI/180

// Geocentric coordinates on the pilot sphere. Rotate at the actual
// mission time, then subtract the ECI centre before projecting locally.
export function surface(frame:Frame,lens:Lens,eye:Vector3){
  const lat=(lens.latitude??peninsula.latitude)*rad
  const lon=(lens.longitude??peninsula.longitude)*rad+frame.s.rotation
  const x=Math.cos(lon),y=Math.sin(lon),a=Math.cos(lat),b=Math.sin(lat)
  const r=frame.s.radius
  const point=frame.point([x*a*r,y*a*r,b*r])
  const normal=frame.vector([x*a,y*a,b])
  const north=frame.vector([-x*b,-y*b,a])
  const ray=point.clone().sub(eye)
  const range=ray.length()
  const hidden=ray.dot(normal)>0
  const day=Math.asin(Math.max(-1,Math.min(1,normal.dot(frame.light))))/rad
  return {point,north,range,hidden,day}
}

// Off the vehicle, 75 metres below the simulated centre. The crew
// window, pilot attitude, track and instruments are unchanged.
export function orbitalEye(frame:Frame){
  return frame.up.clone().multiplyScalar(-75)
}
