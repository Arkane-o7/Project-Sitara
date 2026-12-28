import type {PerspectiveCamera} from 'three/webgpu'
import type {Frame} from './coordinates'
import type {YardView} from './pilot'

export type WorkWindow={top:number;bottom:number}

// Fixed virtual mounts keep the observer clear of the folded platforms.
// Pan and pitch rotate the optical axis. Zoom changes the lens, never the eye.
export function placeWorkLens(camera:PerspectiveCamera,frame:Pick<Frame,'ship'|'shipPoint'>,
                              view:YardView,yaw:number,tilt:number,zoom:number,gap?:WorkWindow){
  const a=camera.aspect
  const portrait=a<.82
  const fit=portrait?Math.min(1.42,.82/a):1
  camera.fov=Math.max(12,Math.min(99,view.vertical*zoom*fit))
  camera.near=.065
  camera.position.copy(frame.shipPoint(view.eye))
  camera.up.set(0,1,0).applyQuaternion(frame.ship)
  camera.lookAt(frame.shipPoint(view.aim))
  camera.rotateY(yaw)
  camera.rotateX(tilt)
  // Leave space for task controls on the right or below in portrait.
  let shift=portrait?.087:0
  if(portrait&&view.label==='Bogie'&&gap&&gap.bottom>gap.top){
    // Both lenses point at the load beam. Centre the wheel below it
    // between the two panels, without moving the eye or cancelling pan.
    // These are the projected hub drops at the default portrait zoom.
    const drop=view.vertical===67?.132:.087
    shift=.5-(gap.top+gap.bottom)/2+drop
  }
  camera.setViewOffset(a,1,portrait?0:a*.062,shift,a,1)
}
