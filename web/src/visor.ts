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
  const sheen=vec3(.003,.007,.014).add(vec3(.018,.042,.085).mul(smoothstep(-.05,.94,r.z)))
    .add(vec3(.11,.18,.26).mul(rim))
  const light=vec3(.79,.91,1).mul(strips.mul(3.4).add(halo.mul(.32)))
    .add(vec3(.022,.039,.056).mul(gallery))
    .add(vec3(1,.91,.77).mul(pow(lamp,420).mul(6).add(pow(lamp,19).mul(.13))))
  const material=new T.MeshBasicNodeMaterial({transparent:true,depthWrite:false})
  material.colorNode=sheen.add(light.mul(deck))
  material.opacityNode=rim.mul(.23).add(.77)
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
