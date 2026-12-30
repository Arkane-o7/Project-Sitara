import * as T from 'three/webgpu'
import type {Frame} from './coordinates'
import type {discLight} from './earthshine'
import {local} from './assembly'
import type {V3} from './pilot'

type Reflection=ReturnType<typeof discLight>|null

// Evaluate the lateral viewing axis in the separated shroud's own frame.
// The escape shell in blender/cabin.py has a 2.16 m inner bore and starts
// at station 34.44. Do not switch to full light on the release event.
export function clearPorts(f:Frame,centre:number){
  const es=f.s.parts.find(a=>a.id==='ES')
  if(!es||es.attached||es.pending)return [0,0]
  const inverse=f.orientation(es.q).invert()
  const origin=f.shipPoint([0,0,centre]).sub(f.point(es.r)).applyQuaternion(inverse).add(local(es.station))
  const axis=new T.Vector3(1,0,0).applyQuaternion(f.ship).applyQuaternion(inverse)
  const a=axis.x**2+axis.z**2
  const radial=origin.x**2+origin.z**2
  if(radial>=2.16**2||a<1e-6)return [1,1]
  const b=origin.x*axis.x+origin.z*axis.z
  const sqrt=Math.sqrt(b*b+a*(2.16**2-radial))
  return [-1,1].map(sign=>{
    const z=origin.y+axis.y*(-b+sign*sqrt)/a
    return T.MathUtils.clamp(.5+(34.44-z)/.42,0,1)
  })
}

// Small-area fill from each port. The incident radiance uses the same solar
// vector, visible planetary disc and rotating cloud samples as the exterior.
// Port transmittance and scattering gains are estimates, never telemetry.
export function windowLight(cm:T.Object3D,pivot:T.Vector3,sockets:Record<string,V3>){
  const lamps=['portL','portR'].map((key,i)=>{
    const lamp=new T.PointLight(0xffffff,0,2.05,2)
    lamp.position.copy(local(sockets[key])).sub(pivot)
    lamp.position.x+=(i?1:-1)*.16
    lamp.visible=false
    cm.add(lamp)
    return lamp
  })
  let transmission=[0,0]
  const localSun=new T.Vector3()
  const normal=new T.Vector3()
  function update(frame:Frame,inside:boolean,disc:Reflection,daylight:number,air:number,cloud:number){
    const f=frame.s
    // Keep the port lamps registered throughout a cabin view. They only
    // represent transmitted light once the pressure hatch is sealed.
    transmission=inside&&f.access.sealed?clearPorts(frame,sockets.portR[2]):[0,0]
    localSun.copy(frame.light).applyQuaternion(frame.ship.clone().invert())
    normal.set(1,0,0).applyQuaternion(frame.ship)
    const nadir=-normal.dot(frame.up)
    const sky=daylight*air*(1-.53*cloud)
    for(const [i,lamp] of lamps.entries()){
      lamp.visible=inside
      lamp.intensity=transmission[i]
      lamp.color.setRGB(0,0,0)
      if(!transmission[i])continue
      const sign=i?1:-1
      // Project a 151 mm reveal across the .414 × .420 m opening.
      const incidence=sign*localSun.x
      const dx=.151/Math.max(.001,incidence)
      const beam=f.sunlit?Math.max(0,incidence)*Math.max(0,1-dx*Math.abs(localSun.z)/.414)*
        Math.max(0,1-dx*Math.abs(localSun.y)/.42)*Math.exp(-3.2*cloud):0
      const earth=disc?.power?T.MathUtils.smoothstep(nadir*sign,-.42,.82)*(1-air):0
      lamp.color.setRGB(
        .28*sky+1.48*beam+earth*(disc?.r??0),
        .38*sky+1.39*beam+earth*(disc?.g??0),
        .56*sky+1.23*beam+earth*(disc?.b??0))
    }
  }
  const report=()=>({transmission,light:lamps.map(lamp=>lamp.color.clone().multiplyScalar(lamp.intensity).toArray())})
  return {update,report}
}
