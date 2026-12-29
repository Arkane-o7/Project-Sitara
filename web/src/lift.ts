import * as T from 'three/webgpu'
import {cameraPosition,float,modelWorldMatrixInverse,normalize,positionLocal,smoothstep,uniform,vec3,vec4} from 'three/tsl'

// All coordinates are metres in the moving LIFT frame. Mirroring the eye
// in a flat wall puts the reflected ray through the actual sash. Broaden
// edges for brushed metal. No secondary scene render on either tier.
export function liftLighting(car:T.Object3D){
  const landing=uniform(1)
  const e=modelWorldMatrixInverse.mul(vec4(cameraPosition,1)).xyz
  const eye=vec3(e.x,e.z.negate(),e.y)
  const p=vec3(positionLocal.x,positionLocal.z.negate(),positionLocal.y)
  const view=normalize(p.sub(eye))
  const wall=vec3(view.x.negate(),view.y,view.z)
  const hit=p.add(wall.mul(float(.99).sub(p.y).div(wall.y.max(.04))))
  const x=hit.x.abs(),z=hit.z
  const opening=smoothstep(.04,.16,wall.y).mul(smoothstep(.90,1.13,x).oneMinus())
    .mul(smoothstep(.02,.20,z)).mul(smoothstep(1.61,1.84,z).oneMinus())
  const sash=smoothstep(.025,.16,z.sub(.88).abs())
  const pillar=smoothstep(.026,.165,x.sub(.61).abs())
  const brightness=smoothstep(.68,1.35,z).mul(.42).add(.40)
  const reflected=opening.mul(sash).mul(pillar).mul(brightness).mul(landing.mul(.66).add(.34))
  const end=float(.85).sub(p.y).min(p.y.add(.986))
  const vertical=p.z.min(float(2.28).sub(p.z))
  const blocked=smoothstep(-.02,.48,end).mul(.72).add(.28)
    .mul(smoothstep(.025,.50,vertical).mul(.66).add(.34))
  const grain=p.z.mul(426).add(p.y.mul(3.5)).sin().mul(.016).add(1.)
  const light=vec3(.102,.132,.149).mul(blocked).mul(grain)
    .add(vec3(.38,.44,.46).mul(reflected))
  const panel=new T.MeshBasicNodeMaterial({side:T.FrontSide})
  panel.colorNode=light
  const floor=new T.MeshBasicNodeMaterial({side:T.FrontSide})
  const gap=float(1.03).sub(p.x.abs()).min(float(.94).sub(p.y)).min(p.y.add(1))
  const contact=smoothstep(-.06,.17,gap).mul(.49).add(.51)
  const cone=p.x.mul(.67).pow2().add(p.y.mul(.69).pow2()).add(1).reciprocal()
  const apron=smoothstep(-1,.91,p.y).mul(landing).mul(smoothstep(.34,1.04,p.x.abs()).oneMinus())
  floor.colorNode=vec3(.344,.333,.29).mul(cone).add(vec3(.12,.16,.18).mul(apron)).mul(contact)
  car.traverse(child=>{
    if(!(child instanceof T.Mesh))return
    if(child.userData.surface==='panels')child.material=panel
    else if(child.material.name==='finish.lift_floor')child.material=floor
  })
  return (height:number)=>{
    landing.value=1-T.MathUtils.smoothstep(Math.min(height,37.53-height),.42,2.68)
  }
}
