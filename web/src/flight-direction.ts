import {Quaternion,Vector3} from 'three/webgpu'
import type {Snapshot,V3} from './pilot'

type Motion=Pick<Snapshot,'q'|'r'|'railYaw'|'v'|'relative'|'wind'>
const deg=180/Math.PI

// View down the simulated +Z thrust axis. The fixed instrument mount
// puts the launch plane vertical at liftoff. Neither a pitch singularity
// nor a change in camera can spin this reference around the rocket.
export function flightDirection(f:Motion,heading:number,inertial:boolean){
  const [w,x,y,z]=f.q
  const attitude=new Quaternion(x,y,z,w).normalize()
  const az=heading/deg+f.railYaw
  const right=new Vector3(Math.cos(az),-Math.sin(az),0).applyQuaternion(attitude)
  const top=new Vector3(-Math.sin(az),-Math.cos(az),0).applyQuaternion(attitude)
  const nose=new Vector3(0,0,1).applyQuaternion(attitude)
  const local=(axis:Vector3):V3=>[axis.dot(right),axis.dot(top),axis.dot(nose)]
  const radial=new Vector3(...f.r).normalize()
  const up=local(radial)
  const east=new Vector3(-radial.y,radial.x,0)
  const north=east.length()>1e-9?radial.clone().cross(east.normalize()):null
  const horizontal=Math.hypot(up[0],up[1])
  // Heading is undefined at vertical. Suppress unstable tenths of a
  // degree where the nose projection has almost vanished.
  const bearing=horizontal>Math.sin(.25/deg)&&north?
    (360+Math.atan2(nose.dot(east),nose.dot(north))*deg)%360:null
  const velocity=inertial?new Vector3(...f.v):
    new Vector3(...f.relative).add(new Vector3(...f.wind))
  const speed=velocity.length()
  const path=speed>=.5?local(velocity.normalize()):null
  return {
    up,north:north?local(north):null,bearing,
    elevation:Math.atan2(up[2],horizontal)*deg,
    speed,path,offset:path?Math.atan2(Math.hypot(path[0],path[1]),path[2])*deg:null
  }
}
