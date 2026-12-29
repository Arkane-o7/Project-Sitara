import * as T from 'three/webgpu'
import {type CameraName,signal,coastalRay,filmAim,filmOrigin} from './cameras'
import type {Frame} from './coordinates'

// Camera cuts are a function of the latest observed mechanism states and
// releases. A seek, a held count and a long render frame use the same rule.
export function shot(frame:Frame,clear:()=>boolean):CameraName {
  const f=frame.s
  if(f.phase==='failed'||f.phase==='scrub')return 'chase'
  if(f.releaseTick===null){
    if(f.arm>0&&f.arm<1)return 'bridge'
    if(f.umbilical>0&&f.umbilical<1)return 'cryo'
    if(f.umbilical>=1&&clear())return 'remote'
    return 'director'
  }
  if(f.met<8&&f.altitude<500&&clear())return 'remote'
  if(coastalRay(frame))return 'right'
  const west=f.parts.find(p=>p.id==='HS.1')!
  if((f.attached&8)&&signal('west',f)&&west.landed===null){
    if(west.attached&&(f.firing&4))return 'west'
    if(west.released!==null&&Number(f.tick)-Number(west.released)<120)return 'west'
  }
  return 'chase'
}

// The long lens tracks the centre line before the first release of hardware.
// Test Earth and pad structure in the live local frame, before each cut.
export function remoteTest(objects:Map<string,T.Object3D>){
  const steel=['SLP','LPS','ARM','UMB'].map(id=>objects.get(id)!)
  const ray=new T.Raycaster()
  const line=new T.Line3(),point=new T.Vector3()
  const previous=new T.Vector3(Infinity,0,0)
  const end=new T.Vector3()
  let visible=false
  return (frame:Frame,portrait=false)=>{
    const eye=line.start.copy(frame.padPoint(filmOrigin(frame,portrait)))
    const aim=line.end.copy(filmAim(frame,portrait))
    const earth=frame.vector(frame.s.r).negate()
    if(line.closestPointToPoint(earth,true,point).distanceToSquared(earth)<frame.s.radius**2)return false
    // The arms are stowed and the camera is fixed. Reuse an identical ray
    // during countdown and paused frames.
    end.copy(aim).sub(eye)
    if(previous.distanceToSquared(end)<1e-12)return visible
    previous.copy(end)
    ray.far=end.length()
    ray.set(eye,end.normalize())
    for(const object of steel)object.updateWorldMatrix(true,true)
    visible=!ray.intersectObjects(steel,true).length
    return visible
  }
}
