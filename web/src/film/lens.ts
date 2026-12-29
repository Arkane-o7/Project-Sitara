import * as T from 'three/webgpu'
import {local} from '../assembly'
import type {Frame} from '../coordinates'
import type {World} from '../world'
import type {CameraName} from '../cameras'
import type {Snapshot,V3} from '../pilot'
import {clamp,defaultLens,type Lens,type Mount} from './project'

const rad=Math.PI/180
export const wrap=(degrees:number)=>((degrees+180)%360+360)%360-180
export const mode=(mount:Mount):CameraName=>mount==='free'||mount==='range'?'remote':mount
export function preset(mount:Mount,s:Snapshot){
  return defaultLens(mount,Math.hypot(...s.range.optical.pier))
}
export function compose(frame:Frame,c:T.PerspectiveCamera,lens:Lens,sensor:number){
  if(c.view?.enabled)c.clearViewOffset()
  if(lens.mount==='free'){
    c.position.copy(frame.padPoint(local(lens.pos)))
    c.near=.12
    c.far=Math.max(45000,c.position.length()*1.6)
  }
  let plane=frame.shipPoint([0,0,26.5])
  if(lens.target!=='native'){
    const up=new T.Vector3(0,1,0)
    const ground=['free','tower','range'].includes(lens.mount)
    c.up.copy(ground?up:frame.up)
    const target=lens.target==='pad'?frame.ground:
      lens.target==='fixed'?frame.padPoint(local([0,1,0])).sub(frame.ground).add(c.position):
      frame.shipPoint([0,0,lens.target==='crew'?36.85:lens.target==='base'?1.5:26.5])
    if(lens.target!=='fixed')plane=target
    c.lookAt(target)
    c.far=Math.max(c.far,c.position.distanceTo(target)*1.25)
  }
  c.rotateY(lens.pan*rad)
  c.rotateX(lens.tilt*rad)
  c.rotateZ(lens.roll*rad)
  c.fov=2*Math.atan(sensor/(2*lens.focal*c.aspect))/rad
  const axial=plane.clone().sub(c.position).dot(new T.Vector3(0,0,-1).applyQuaternion(c.quaternion))
  const distance=lens.focus||(lens.mount==='seat'?.8:['left','right'].includes(lens.mount)?1000000:
    lens.mount==='onboard'?18:axial>0?axial:1000000)
  return Math.max(lens.focal/1000+.01,distance)
}
// Store pad positions in the same rail-local ENU metres as the optical pier.
// Camera-relative moves must undo the pad rotation before updating the key.
const walk:Record<string,V3>={w:[0,0,-1],s:[0,0,1],a:[-1,0,0],d:[1,0,0],r:[0,1,0],f:[0,-1,0]}
export function fly(lens:Lens,key:string,world:World,s:Snapshot,amount:number){
  if(lens.mount!=='free'||!Object.hasOwn(walk,key))return false
  const delta=new T.Vector3(...walk[key])
  if(!delta.y)delta.applyQuaternion(world.cameras.camera.quaternion)
  delta.applyAxisAngle(new T.Vector3(0,1,0),-s.railYaw)
  const p=local(lens.pos).addScaledVector(delta,amount)
  lens.pos=[clamp(p.x,-1000000,1000000),clamp(-p.z,-1000000,1000000),clamp(p.y,.2,1000000)]
  return true
}
