// The three registered pinholes are stored on the stationary transfer track.
// This virtual camera moves independently of the crew and mission recorder.
import * as T from 'three/webgpu'
import {local,type Part} from './assembly'
import type {Frame} from './coordinates'

const firstNames=['P9','P10','C60'] as const
export const visits=[
  {id:'siteHall',title:'Integration hall',hint:'The high doors open in pairs to let PSLV pass.'},
  {id:'siteCurve',title:'Transfer curve',hint:'The estimated route runs from the hall on the left.'},
  {id:'siteApproach',title:'Pad approach',hint:'Our crew and HLVM3 remain on Second Pad.'}
] as const
export type FirstView=(typeof visits)[number]['id']
export const firstIndex=(key:string)=>visits.findIndex(v=>v.id===key)
export function firstCard(i:number):[string,string,string,undefined]{
  const v=visits[i]
  return ['First Pad '+(i+1)+'/3 · '+v.title,v.hint,'Next view · F',undefined]
}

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

// The survey retains its full pinhole. The player fits it between the actual
// reading and task panels. Shift both scene passes without moving the eye.
export function visitLens(frame:Frame,c:T.PerspectiveCamera,part:Part,station:number,
                           zoom:number,gap?:{top:number,bottom:number}){
  firstLens(frame,c,part,station)
  const a=c.aspect
  const halfWidth=Math.tan(T.MathUtils.degToRad(c.fov*.5))*a
  let fit=T.MathUtils.clamp(a,station===0?1.06:.58,16/9)
  if(gap&&gap.bottom>gap.top){
    // Fraction of the width-normalised sensor occupied by the landmark.
    // P9 rows 225–916 of the 2400 × 1350 frame span roof to apron.
    const span=station===0?691/2400:.202
    const mid=station===0?-104.5/2400:.034
    fit=Math.min(fit,Math.max(.35,gap.bottom-gap.top-.05)/span)
    const offset=.5-(gap.top+gap.bottom)/2+mid*fit
    c.setViewOffset(a,1,0,offset,a,1)
  }
  c.fov=T.MathUtils.clamp(T.MathUtils.radToDeg(2*Math.atan(halfWidth*zoom/fit)),10,112)
}
