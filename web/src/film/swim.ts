import * as T from 'three/webgpu'
import type {Frame} from '../coordinates'
import type {Snapshot} from '../pilot'
import type {Lens} from './project'

function pair(s:Snapshot){
  const poses=s.recovery?.view?.poses
  const boat=poses?.find(a=>a.id==='REC.Boat')
  const swimmer=poses?.find(a=>a.id==='REC.Swimmer')
  return boat&&swimmer?{boat,swimmer}:null
}
export const inWater=(s:Snapshot)=>!!s.sea.water&&!!pair(s)

// Stabilize against the radial horizon. Use the boat-to-capsule baseline
// for camera travel, not the swimmer's roll or the bow's fast yaw changes.
export function swimShot(f:Frame,c:T.PerspectiveCamera,lens:Lens){
  const actors=pair(f.s)
  if(!actors)throw Error('The swimmer is out of the water.')
  const inward=f.point(actors.boat.r).negate().projectOnPlane(f.up).normalize()
  const side=inward.clone().cross(f.up).normalize()
  const origin=f.point(actors.swimmer.r)
  const mask=new T.Vector3(0,.208,-.197).applyQuaternion(f.orientation(actors.swimmer.q)).add(origin)
  const [across,ahead,rise]=lens.pos
  c.position.copy(origin).addScaledVector(side,across).addScaledVector(inward,ahead).addScaledVector(f.up,rise)
  c.near=.055
  c.up.copy(f.up)
  c.lookAt(mask)
  c.far=Math.max(c.far,c.position.distanceTo(mask)*1.25)
  return mask
}
