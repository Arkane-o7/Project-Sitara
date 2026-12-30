import * as T from 'three/webgpu'
import type {Frame} from './coordinates'

// Insets in CSS pixels for the fully open service burn controls. Reserve
// the stick even under automatic control so switching authority never
// moves the ship. No layout read or animation history on the flight path.
export function transferInsets(w:number,h:number){
  const portrait=h>w
  // Navigation has a larger rose than the Flight and Fuel readouts.
  // Account for it on every page, including when Radio wraps to row two.
  const instruments=(w<=430?116:69)+T.MathUtils.clamp(.18*w,64,106)+24
  if(portrait&&w<=600)return {left:12,right:12,top:instruments,bottom:h<=650?296:366}
  if(portrait&&w<=800)return {left:16,right:16,top:instruments,bottom:452}
  if(h<=510||w<=800)return {left:224,right:h<=415?263:284,top:68,bottom:99}
  const edge=Math.min(86,Math.max(24,w*.04))
  return {left:edge+(w<=1180?229:270),right:edge+Math.max(271,Math.min(325,.20*w+14)),
    top:84,bottom:Math.max(128,.04*h+93)}
}

// Fit a real camera to the current deployed or moving wings. For each of
// the four film edges, find the furthest point along its plane normal.
// Use the local bounds of each imported leaf and the matching rigid pose
// at this tick. Looking down a wing must account for the nearer tip.
export function transferRange(frame:Frame,c:T.PerspectiveCamera,boxes:readonly T.Box3[],
                              aimZ:number,pivotZ:number,pad:ReturnType<typeof transferInsets>){
  const slope=Math.tan(c.fov*Math.PI/360)
  const x=slope*Math.max(56,innerWidth-pad.left-pad.right)/innerHeight
  const y=slope*Math.max(40,innerHeight-pad.top-pad.bottom)/innerHeight
  const intoBody=frame.ship.clone().invert().multiply(c.quaternion)
  const planes=[new T.Vector3(1/x,0,1),new T.Vector3(-1/x,0,1),
    new T.Vector3(0,1/y,1),new T.Vector3(0,-1/y,1)]
  let distance=0
  for(const n of planes){
    n.applyQuaternion(intoBody)
    // 3.50 m crew envelope and service drum including the nozzle lips.
    const radial=Math.hypot(n.x,n.z)
    distance=Math.max(distance,radial*1.86+n.y*((n.y>0?39.715:33.6)-aimZ))
  }
  const rot=new T.Quaternion(),axis=new T.Vector3(),corner=new T.Vector3()
  const poses=frame.s.habitat.wings
  for(let i=0;i<poses.length;i++){
    const {min,max}=boxes[i],pose=poses[i]
    const [w,a,b,d]=pose.rotation,[u,v,z]=pose.offset
    rot.set(a,d,-b,w).invert()
    for(const n of planes){
      axis.copy(n).applyQuaternion(rot)
      corner.set(axis.x>0?max.x:min.x,axis.y>0?max.y:min.y,axis.z>0?max.z:min.z)
      distance=Math.max(distance,n.x*u+n.y*(z+pivotZ-aimZ)-n.z*v+axis.dot(corner))
    }
  }
  return distance
}
