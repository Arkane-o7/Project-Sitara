import * as T from 'three/webgpu'
import type {Frame} from './coordinates'
import {aperture,candela,field,output,rim} from './boat-beam'

const {clamp,degToRad,smoothstep}=T.MathUtils
// Three scene values are relative to the near-field key. This art-directed
// transfer includes night adaptation. It is not a physical light reading.
const adaptation=.016
const tint=0xffedda

// Profile on the same perspective plane used for spotlight shadows. The
// tail at the rim is removed by Three's ordinary smooth penumbra falloff.
function distribution(){
  const n=128,texels=new Uint8Array(n*n*4)
  const offset=(k:number)=>(2*(k+.5)/n-1)*Math.tan(aperture)
  for(let j=0;j<n;j++)for(let i=0;i<n;i++){
    const at=(j*n+i)*4
    texels.fill(Math.round(255*field(offset(i),offset(j))),at,at+3)
    texels[at+3]=255
  }
  const map=new T.DataTexture(texels,n,n)
  map.minFilter=map.magFilter=T.LinearFilter
  map.needsUpdate=true
  return map
}

export type WorkBeam={
  source:T.Vector3; forward:T.Vector3; up:T.Vector3; intensity:number; colour:T.Color
}
export function boatLight(boat:T.Object3D,swimmer:T.Object3D,low:boolean){
  function socket(name:string){
    const node=boat.children.find(c=>c.name.endsWith(name)&&!c.userData.surface)
    if(!node)throw Error('Missing REC.Boat.'+name)
    return node.position.clone()
  }
  const pivot=socket('lampPivot'),apertureAt=socket('beamOrigin')
  const swivel=new T.Group(),barrel=new T.Group()
  swivel.position.copy(pivot)
  swivel.add(barrel)
  boat.add(swivel)
  const emitter=new T.MeshStandardMaterial({
    color:0xd8d5bd,roughness:.23,emissive:tint,emissiveIntensity:0
  })
  let found=0
  for(const child of [...boat.children]){
    const layer=child.userData.surface
    if(!['floodBracket','floodHead','floodOptics'].includes(layer))continue
    child.position.sub(pivot)
    const joint=layer==='floodBracket'?swivel:barrel
    joint.add(child)
    if(layer==='floodOptics')child.traverse(m=>{
      if(m instanceof T.Mesh){m.material=emitter;m.castShadow=false;found++}
    })
  }
  if(!found||barrel.children.length<2||swivel.children.length<2)
    throw Error('Missing recovery work light layers')
  const light=new T.SpotLight(tint,0,0,aperture,1-rim/aperture,2)
  light.position.subVectors(apertureAt,pivot)
  light.target.position.copy(light.position).z-=1
  light.map=distribution()
  light.visible=false
  light.castShadow=!low
  light.shadow.camera.near=.08
  light.shadow.camera.far=75
  light.shadow.mapSize.set(768,768)
  light.shadow.normalBias=.009
  light.shadow.bias=-.000025
  barrel.add(light,light.target)
  const beam:WorkBeam={source:new T.Vector3(),forward:new T.Vector3(),up:new T.Vector3(),
    intensity:0,colour:light.color}
  const aim=new T.Vector3(),worldPivot=new T.Vector3(),inverse=new T.Quaternion()
  const attitude=new T.Quaternion(),mask=new T.Vector3()
  let power=0
  const update=(frame:Frame)=>{
    const state=frame.s,craft=state.recovery?.boat
    power=0
    if(boat.visible&&craft?.visible&&craft.seen!==null){
      power=output(true,Number(craft.seen),Number(state.tick),boat.position.length(),frame.up.dot(frame.light))
    }
    light.visible=power>0
    emitter.emissiveIntensity=power*9
    light.intensity=beam.intensity=candela*adaptation*power
    swivel.rotation.y=barrel.rotation.x=0
    if(!light.visible)return
    worldPivot.copy(pivot).applyQuaternion(boat.quaternion).add(boat.position)
    // Light the contact side of the capsule and the actual approach lane.
    // At the instant the swimmer leaves or returns to the tube, keep the
    // aim on the hull. There is no filter history to leak over a seek.
    aim.copy(frame.up).multiplyScalar(.33-(state.sea.water?.clearance??0))
    if(swimmer.visible){
      mask.set(0,.208,-.197).applyQuaternion(swimmer.quaternion).add(swimmer.position)
      aim.lerp(mask,.63*smoothstep(swimmer.position.distanceTo(boat.position),1.9,4.2))
    }
    inverse.copy(boat.quaternion).invert()
    aim.sub(worldPivot).applyQuaternion(inverse).normalize()
    const yaw=Math.atan2(-aim.x,-aim.z)
    const pitch=clamp(Math.asin(clamp(aim.y,-1,1)),degToRad(-28),degToRad(8))
    swivel.rotation.y=yaw
    barrel.rotation.x=pitch
    attitude.copy(boat.quaternion).multiply(swivel.quaternion).multiply(barrel.quaternion)
    beam.forward.set(0,0,-1).applyQuaternion(attitude)
    beam.up.set(0,1,0).applyQuaternion(attitude)
    beam.source.copy(light.position).applyQuaternion(attitude).add(worldPivot)
    light.shadow.camera.up.copy(beam.up)
  }
  const report=()=>light.visible?{
    power,peakCd:candela*power,position:beam.source.toArray(),direction:beam.forward.toArray(),
    up:beam.up.toArray(),pitch:barrel.rotation.x,yaw:swivel.rotation.y,shadows:light.castShadow
  }:{power:0}
  return {beam,update,report}
}
