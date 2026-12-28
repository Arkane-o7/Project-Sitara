import type {OrbitControls} from 'three/addons/controls/OrbitControls.js'

// Input is in flight-camera pixels. A smaller distance means a closer view.
export function studyLook(controls:OrbitControls,dx:number,dy:number,zoom:number){
  if(dx)controls.rotateLeft(dx*.005)
  if(dy)controls.rotateUp(dy*.005)
  if(zoom>1)controls.dollyOut(1/zoom)
  else if(zoom<1)controls.dollyIn(zoom)
}
