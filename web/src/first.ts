// The three registered pinholes are stored on the stationary transfer track.
// This virtual camera moves independently of the crew and mission recorder.
import * as T from 'three/webgpu'
import {local,type Part} from './assembly'
import type {Frame} from './coordinates'

export const firstNames=['P9','P10','C60'] as const
export function firstLens(frame:Frame,camera:T.PerspectiveCamera,part:Part,index:number){
  const pose=firstNames[index]
  if(!pose)throw Error('Unknown First Pad viewpoint')
  const point=(id:string)=>{
    const at=part.sockets[pose+id]
    if(!at)throw Error('Missing First Pad camera. Refresh the exported pad.')
    return frame.padPoint(local(at))
  }
  const eye=point('Eye'),look=point('Look')
  camera.position.copy(eye)
  camera.up.subVectors(point('Up'),eye).normalize()
  camera.fov=T.MathUtils.radToDeg(2*Math.atan(point('Edge').distanceTo(look)/
                                              (camera.aspect*look.distanceTo(eye))))
  camera.near=2
  camera.lookAt(look)
}
