import * as T from 'three/webgpu'
import {inWater,swimShot} from './swim'
import {surface,orbitalEye} from './surface'
import {local} from '../assembly'
import {workFocal,workSlot,workView} from './ground'
import {isCabin,portrait,portraits} from '../cabin-lens'
import {Frame} from '../coordinates'
import type {World} from '../world'
import type {CameraName} from '../cameras'
import type {Snapshot,V3} from '../pilot'
import {clamp,defaultLens,type Lens,type Mount} from './project'

const rad=Math.PI/180
export const wrap=(degrees:number)=>((degrees+180)%360+360)%360-180
const fitViews={chair:0,dial:1,side:2,fitting:3}
const rideViews={road:0,passenger:1,riders:2,van:3}
const views:Partial<Record<Mount,number>>={...fitViews,...rideViews}
export const room=(s:Snapshot)=>s.role===1&&!!s.prep&&!s.prep.trip
export function crewShot(s:Snapshot):Mount|undefined{
  if(room(s))return 'fitting'
  const trip=s.role===1?s.prep?.trip:undefined
  if(trip)return trip.stage==='walk'||trip.stage==='deck'?'walk':'van'
}
export function contextMount(s:Snapshot):Mount|undefined{
  return s.yard?.live?'yardWide':crewShot(s)
}
export function available(mount:Mount,s:Snapshot){
  if(s.yard?.live)return mount==='free'||!!workView(mount,s)
  if(workSlot(mount)>=0)return false
  const crew=crewShot(s)
  if(crew==='fitting')return Object.hasOwn(fitViews,mount)
  if(crew==='van')return Object.hasOwn(rideViews,mount)
  if(crew==='walk')return mount==='walk'
  if(Object.hasOwn(fitViews,mount)||Object.hasOwn(rideViews,mount))return false
  if(mount==='swimmer')return inWater(s)
  if(mount==='earth')return s.altitude>=50000
  if(mount==='walk')return !s.boarded
  return !isCabin(mount)||s.boarded
}
export function mode(mount:Mount):CameraName{
  switch(mount){
    case 'swimmer':case 'earth':return 'chase'
    case 'free':case 'range':return 'remote'
    case 'yardWide':case 'yardDetail':case 'yardAlternate':
    case 'chair':case 'dial':case 'side':case 'fitting':
    case 'road':case 'van':case 'riders':case 'passenger':return 'chase'
    default:return mount
  }
}
export function selectCamera(world:World,mount:Mount){
  const camera=mode(mount)
  if(camera!==world.cameras.mode)world.set(camera)
  world.cameras.crewView=views[mount]??0
  world.cameras.workView=Math.max(0,workSlot(mount))
  return camera
}
export function preset(mount:Mount,s:Snapshot){
  const lens=defaultLens(mount,Math.hypot(...s.range.optical.pier))
  const v=workView(mount==='free'?'yardWide':mount,s)
  if(!v)return lens
  lens.focal=workFocal(v)
  if(mount==='free'){
    // Detach at the current survey eye in the fixed pad frame. The ENU
    // position must stay behind when the train carries the stack away.
    const f=new Frame(s),inv=f.rail.clone().invert()
    const eye=f.shipPoint(v.eye),axis=f.shipPoint(v.aim).sub(eye).applyQuaternion(inv)
    const p=eye.sub(f.ground).applyQuaternion(inv)
    lens.pos=[p.x,-p.z,p.y]
    lens.target='fixed'
    lens.pan=Math.atan2(-axis.x,-axis.z)/rad
    lens.tilt=Math.atan2(axis.y,Math.hypot(axis.x,axis.z))/rad
  }
  return lens
}
export function compose(frame:Frame,c:T.PerspectiveCamera,lens:Lens,sensor:number,subject?:number){
  if(c.view?.enabled)c.clearViewOffset()
  if(lens.mount==='free'){
    c.position.copy(frame.padPoint(local(lens.pos)))
    c.near=.12
    c.far=Math.max(45000,c.position.length()*1.6)
  }
  const survey=workView(lens.mount,frame.s)
  let plane=frame.shipPoint(portrait(lens.mount)?portraits[lens.mount].aim:survey?.aim??[0,0,26.5])
  if(lens.mount==='portProfile'||lens.mount==='starboardProfile')
    plane=frame.shipPoint(portraits[lens.mount==='portProfile'?'portCrew':'starboardCrew'].aim)
  if(lens.mount==='swimmer'){
    plane=swimShot(frame,c,lens)
    subject=undefined
  }
  if(lens.mount==='earth'){
    c.position.copy(orbitalEye(frame))
    c.up.copy(frame.vector([0,0,1]))
    c.near=.5
    c.far=2e7
    plane=c.position.clone().addScaledVector(frame.up,75-frame.s.altitude)
    c.lookAt(plane)
  }
  if(lens.target==='surface'&&!crewShot(frame.s)){
    const target=surface(frame,lens,c.position)
    plane=target.point
    // At nadir the limb gives no unique roll. Fall back to grid north.
    const radial=frame.up.clone().cross(plane.clone().sub(c.position))
    c.up.copy(lens.level&&radial.length()>target.range*1e-6?frame.up:target.north)
    c.lookAt(plane)
    c.far=Math.max(c.far,target.range*1.25)
    subject=undefined
  }else if(lens.target!=='native'&&!crewShot(frame.s)){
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
  const distance=lens.focus||subject||(lens.mount==='seat'?.8:['left','right'].includes(lens.mount)?1000000:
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
