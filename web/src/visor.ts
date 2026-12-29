import * as T from 'three/webgpu'
import {cameraPosition,dot,float,max,normalWorld,normalize,positionWorld,pow,reflect,
  smoothstep,uniform,vec3} from 'three/tsl'

// A single thin shell per suit. Intersect the reflected ray with the lamp
// plane in well_deck.py. This costs no scene copies or per-seat cube maps.
export function visor() {
  const right=uniform(new T.Vector3()),forward=uniform(new T.Vector3()),up=uniform(new T.Vector3())
  const centre=uniform(new T.Vector3()),key=uniform(new T.Vector3()),deck=uniform(0)
  const eye=normalize(cameraPosition.sub(positionWorld)),n=normalize(normalWorld)
  const ray=reflect(eye.negate(),n)
  const r=vec3(dot(ray,right),dot(ray,forward),dot(ray,up))
  const rim=pow(dot(n,eye).clamp(0,1).oneMinus(),2.6)
  const hit=centre.add(r.mul(float(4.49).sub(centre.z).div(max(.04,r.z))))
  const dx=hit.x.abs().sub(6.192).abs()
  const dy=hit.y.div(51.2064/12).fract().sub(.5).abs()
  const inBay=smoothstep(.27,.46,r.z).mul(smoothstep(23,25.6,hit.y.sub(25.6).abs()).oneMinus())
  // Broaden the nominal 238 mm strips for subpixel highlights on distant helmets.
  const strips=smoothstep(.085,.43,dx).oneMinus().mul(smoothstep(.16,.26,dy).oneMinus()).mul(inBay)
  const halo=smoothstep(.1,1.32,dx).oneMinus().mul(smoothstep(.15,.48,dy).oneMinus()).mul(inBay)
  const gallery=smoothstep(.28,.84,r.x.abs()).mul(smoothstep(.065,.15,r.z))
    .mul(smoothstep(.2,.46,r.z).oneMinus())
  const lamp=max(dot(ray,key),0)
  // Break the ceiling reflection at the cross beams and longitudinal
  // channels of well_deck.py. Soften thin structure on a curved lens.
  const rib=hit.y.sub(.22).div((51.2064-.44)/18).add(.5).fract().sub(.5).abs()
  const channel=hit.x.abs().sub(2.45).abs().min(hit.x.abs()).min(hit.x.abs().sub(5.5).abs())
  const roof=smoothstep(.018,.085,rib).mul(smoothstep(.03,.22,channel)).mul(inBay)
  const sheen=vec3(.002,.004,.008).add(vec3(.009,.022,.049).mul(smoothstep(-.16,.83,r.z)))
    .add(vec3(.085,.157,.24).mul(rim))
  const light=vec3(.79,.91,1).mul(strips.mul(3.4).add(halo.mul(.32)))
    .add(vec3(.035,.052,.074).mul(gallery))
    .add(vec3(.038,.052,.069).mul(roof))
    .add(vec3(1,.91,.77).mul(pow(lamp,610).mul(4.7).add(pow(lamp,26).mul(.078))))
  const material=new T.MeshBasicNodeMaterial({transparent:true,depthWrite:false})
  material.colorNode=sheen.add(light.mul(deck))
  // A clear pressure shield, with denser reflection towards the rim.
  // Retain the strip highlights while admitting light from the face.
  material.opacityNode=rim.mul(.6).add(.305).add(strips.mul(.46)).add(halo.mul(.16)).clamp(0,.98)
  const update=(suit:T.Object3D,ship:T.Object3D,work:T.SpotLight)=>{
    const q=ship.quaternion
    right.value.set(1,0,0).applyQuaternion(q)
    forward.value.set(0,0,-1).applyQuaternion(q)
    up.value.set(0,1,0).applyQuaternion(q)
    const at=new T.Vector3(0,.017,-.64).applyQuaternion(suit.quaternion).add(suit.position)
    key.value.copy(work.position).applyQuaternion(work.parent!.quaternion).add(work.parent!.position).sub(at).normalize()
    const delta=at.sub(ship.position)
    centre.value.set(delta.dot(right.value),delta.dot(forward.value),delta.dot(up.value))
    // Attenuate the well lights before the helmet clears the capsule.
    deck.value=T.MathUtils.smoothstep(centre.value.distanceTo(new T.Vector3(0,26,.3)),1.64,2.28)
  }
  return {material,update}
}
