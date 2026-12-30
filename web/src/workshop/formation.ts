import * as T from 'three/webgpu'
import type {Assembly} from '../assembly'
import type {Quat,V3} from '../pilot'
import type {Contact,Design} from './vehicle'
import {vehicleModel,type VehicleModel} from './vehicle-model'

// Both rocket datums are relative to the piloted centre of mass. Keep
// subtraction in double precision until the transforms reach the renderer.
export function formation(near:T.Scene,assets:Pick<Assembly,'objects'>,low:boolean){
  let craft:VehicleModel|undefined
  let other:Contact|undefined
  const centre=new T.Vector3(),aim=new T.Vector3()
  let farSide:boolean|undefined
  function reset(){farSide=undefined}
  function set(next?:Contact,design?:Design){
    if(next?.id!==other?.id&&craft){
      craft.collection.removeFromParent()
      craft.dispose()
      craft=undefined
    }
    if(next&&!craft&&design){
      craft=vehicleModel(assets,design,next.state,low)
      near.add(craft.collection)
    }
    other=next
  }
  function place(project:(v:V3)=>T.Vector3,attitude:(q:Quat)=>T.Quaternion){
    if(!other||!craft)return
    const s=other.state
    const turn=attitude(s.q)
    centre.copy(project(s.r))
    const root=craft.collection
    root.quaternion.copy(turn)
    root.position.set(0,-s.centre,0).applyQuaternion(turn).add(centre)
    for(const [key,unit] of craft.units){
      unit.visible=key===s.active||key===(s.busLink?102:99)
      if(!s.busLink||key<100||key>101)continue
      const panel=s.debris.find(e=>e.part===key)
      if(!panel)continue
      const point=project(panel.r)
      if(point.length()>32000)continue
      const rotation=attitude(panel.q)
      const inverse=turn.clone().invert()
      unit.visible=true
      unit.position.set(0,-panel.centre,0).applyQuaternion(rotation).add(point)
        .sub(root.position).applyQuaternion(inverse)
      unit.quaternion.copy(inverse).multiply(rotation)
    }
    aim.set(0,(s.base+s.length)*.5,0).applyQuaternion(turn).add(root.position)
  }

  function frame(camera:T.PerspectiveCamera,pilot:T.Vector3,up:T.Vector3,sun:T.Vector3,
                 reverse:boolean,zoom:number,az:number,el:number){
    // Begin on the sunward side. Latch the choice until the player
    // changes camera, so an orbital sunrise cannot cut a running take.
    farSide??=centre.dot(sun)>0
    const swap=reverse!==farSide
    const own=swap?aim:pilot,otherAim=swap?pilot:aim
    const axis=otherAim.clone().sub(own)
    const gap=axis.length()
    if(gap<.01)axis.set(1,0,0)
    axis.normalize()
    const normal=up.clone().projectOnPlane(axis)
    if(normal.lengthSq()<.001)normal.set(Math.abs(axis.x)>.8?0:1,0,Math.abs(axis.x)>.8?1:0).projectOnPlane(axis)
    normal.normalize()
    const side=new T.Vector3().crossVectors(axis,normal)
    const eye=axis.clone().multiplyScalar(-Math.cos(az)*Math.cos(el))
      .addScaledVector(side,Math.sin(az)*Math.cos(el)).addScaledVector(normal,Math.sin(el))
    // Aim between the two lines of sight, so a distant contact doesn't
    // push the near vehicle off screen. Dragging away follows the pilot.
    const portrait=camera.aspect<1
    const distance=Math.max(16,zoom*(portrait?95:60))
    camera.position.copy(own).addScaledVector(eye,distance)
    const towards=otherAim.clone().sub(camera.position).normalize()
    const weight=.38*(1-T.MathUtils.smoothstep(eye.dot(axis),-.88,-.53))
    const axisOfLens=eye.negate().lerp(towards,weight).normalize()
    camera.up.copy(normal)
    camera.near=Math.min(40,Math.max(.08,Math.min(distance,otherAim.distanceTo(camera.position))*.12))
    camera.far=46000
    camera.lookAt(axisOfLens.add(camera.position))
  }
  function stats(camera:T.PerspectiveCamera){
    if(!other||!craft)return
    return {id:other.id,centreDistance:centre.length(),
      units:[...craft.units].filter(([,u])=>u.visible).map(([index])=>index),
      screen:[new T.Vector3(),centre.clone()].map(p=>p.project(camera).toArray())}
  }
  return {set,place,reset,frame,stats,visible:()=>!!craft}
}
