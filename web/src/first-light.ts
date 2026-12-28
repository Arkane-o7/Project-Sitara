import * as T from 'three/webgpu'
import {local,type Part} from './assembly'

// Aggregate each bank at its surveyed socket. Lamp output is illustrative.
// Cutoff is relative to the local horizon at the site. The pilot may be
// in eclipse elsewhere. Do not drive this light from the vehicle sun flag.
export function workStandards(pad:T.Group,object:T.Object3D,part:Part,low:boolean){
  const lamps=[1,2,3].map(index=>{
    const eye=part.sockets['Bank'+index],aim=part.sockets.Aim
    if(!eye||!aim)throw Error('Rebuild the First Pad lighting sockets')
    const light=new T.SpotLight(0xffd292,0,180,T.MathUtils.degToRad(19),.41,2)
    light.position.copy(local(eye))
    light.target.position.copy(local(aim))
    light.visible=false
    // A single shadow map covers the most direct light on the table.
    if(!low&&index===3){
      light.castShadow=true
      light.shadow.mapSize.setScalar(768)
      light.shadow.camera.near=4
      light.shadow.normalBias=.06
      light.shadow.bias=-.00027
    }
    pad.add(light,light.target)
    return light
  })
  const glass=new Map<T.MeshStandardMaterial,number>()
  object.traverse(mesh=>{
    if(!(mesh instanceof T.Mesh)||mesh.userData.surface!=='arrays')return
    const own=(m:T.MeshStandardMaterial)=>{
      const copy=m.clone()
      glass.set(copy,m.emissiveIntensity)
      return copy
    }
    mesh.material=Array.isArray(mesh.material)?mesh.material.map(own):own(mesh.material)
  })
  if(!glass.size)throw Error('Missing First Pad work-light glass')
  const source=[11700,10400,26700]
  return (siteCosine:number,range:number)=>{
    const power=1-T.MathUtils.smoothstep(siteCosine,-.105,.035)
    const near=1-T.MathUtils.smoothstep(range,640,1050)
    for(let i=0;i<lamps.length;i++){
      lamps[i].intensity=source[i]*power*near
      lamps[i].visible=lamps[i].intensity>.001
    }
    for(const [material,emission] of glass)material.emissiveIntensity=power*emission
  }
}
