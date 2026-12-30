import * as T from 'three/webgpu'
import type {Frame} from './coordinates'
import {cameraPosition,dot,float,max,normalWorld,normalize,positionWorld,pow,reflect,
  smoothstep,texture,uniform,vec2,vec3} from 'three/tsl'

// A single thin shell per suit. Intersect the reflected ray with the lamp
// plane in well_deck.py. This costs no scene copies or per-seat cube maps.
export function visor(display:T.Texture) {
  const right=uniform(new T.Vector3()),forward=uniform(new T.Vector3()),up=uniform(new T.Vector3())
  const centre=uniform(new T.Vector3()),key=uniform(new T.Vector3()),deck=uniform(0)
  const interior=uniform(0),powered=uniform(0)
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
  // Cabin rays use local metres above station 38. The two .067 × .691 m
  // ceiling strips sit behind the tilted bank of three displays. Intersect
  // both, so a projected screen can occult a lamp on the curved shield.
  const ceiling=centre.add(r.mul(float(1.2055).sub(centre.z).div(max(.02,r.z))))
  const edge=ceiling.x.abs().sub(.316).abs()
  const bank=vec3(0,-Math.sin(.775),Math.cos(.775))
  const inFront=dot(r,bank)
  const dt=dot(vec3(0,.072,.536).sub(centre),bank).sub(.0258).div(max(.02,inFront))
  const onPanel=centre.add(r.mul(dt)).sub(vec3(0,.072,.536))
  const vertical=dot(onPanel,vec3(0,Math.cos(.775),Math.sin(.775))).sub(.014)
  const height=vertical.abs()
  const u=onPanel.x.abs().sub(.68).abs().min(onPanel.x.abs())
  const front=smoothstep(.03,.12,inFront).mul(smoothstep(.01,.06,dt))
  const blocked=smoothstep(.28,.34,u).oneMinus().mul(smoothstep(.21,.25,height).oneMinus()).mul(front)
  const panels=smoothstep(.17,.21,u).oneMinus().mul(smoothstep(.095,.13,height).oneMinus()).mul(front)
  // Invert the three monitor transforms in cabin.ts at the ray hit.
  // Local screen right is -X. Keep the lookup inside the chosen panel.
  const seat=onPanel.x.div(.68).add(.5).floor().clamp(-1,1)
  const screenX=seat.mul(.68).sub(onPanel.x).div(.3925).add(.5).clamp(.016,.984)
  const screenY=vertical.div(.2323).add(.5).clamp(.027,.973)
  const pixels=texture(display,vec2(seat.add(1).add(screenX).div(3),screenY)).rgb
  const reflected=vec3(.022,.046,.069).add(pixels.mul(.52)).mul(panels)
  const ceilingRay=smoothstep(.1,.25,r.z).mul(smoothstep(.29,.38,ceiling.y.abs()).oneMinus())
    .mul(blocked.oneMinus())
  const tubes=smoothstep(.009,.069,edge).oneMinus().mul(ceilingRay)
  const haze=smoothstep(.018,.16,edge).oneMinus().mul(ceilingRay)
  // The ceiling strips reflect almost head-on around the eyes. Use a
  // weak return at normal incidence and allow it to rise near the rim.
  const coating=rim.mul(2.3).add(.32).min(1)
  const cabinLight=vec3(.8,.93,1).mul(tubes.mul(.68).mul(coating).add(haze.mul(.041)))
    .add(reflected).add(vec3(.055,.075,.082).mul(ceilingRay).mul(rim)).mul(powered)
  const material=new T.MeshBasicNodeMaterial({transparent:true,depthWrite:false})
  material.colorNode=sheen.add(light.mul(deck)).add(cabinLight)
  // A clear pressure shield, with denser reflection towards the rim.
  // Retain the strip highlights while admitting light from the face.
  const radiance=strips.mul(.46).add(halo.mul(.16)).mul(interior.oneMinus())
    .add(tubes.mul(.3).mul(coating).add(haze.mul(.06)).add(panels.mul(.065)).mul(powered))
  material.opacityNode=rim.mul(.6).add(.305).sub(interior.mul(.098)).add(radiance).clamp(0,.98)
  const cabin=(suit:T.Object3D,frame:Frame)=>{
    interior.value=1
    powered.value=Number(frame.s.habitat.powered)
    deck.value=0
    right.value.set(1,0,0).applyQuaternion(frame.ship)
    forward.value.set(0,0,-1).applyQuaternion(frame.ship)
    up.value.set(0,1,0).applyQuaternion(frame.ship)
    const at=new T.Vector3(0,.017,-.64).applyQuaternion(suit.quaternion).add(suit.position)
      .sub(frame.shipPoint([0,0,38]))
    centre.value.set(at.dot(right.value),at.dot(forward.value),at.dot(up.value))
  }
  const update=(suit:T.Object3D,ship:T.Object3D,work:T.SpotLight)=>{
    interior.value=powered.value=0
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
  return {material,update,cabin}
}
