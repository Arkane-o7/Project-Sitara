import * as T from 'three/webgpu'
import type {Frame} from './coordinates'

const smooth=T.MathUtils.smoothstep
export const moonRadius=1737400

// Lighting for the current camera. Use the Moon's actual finite distance,
// the observer's altitude and the same local frame as the Sun and Earth.
export function moonLight(){
  const direction=new T.Vector3()
  let fraction=0,key=0,apparent=0,relative=0,above=0
  function update(frame:Frame,observer:T.Vector3,solar:number,height:number,cloud:number){
    const s=frame.s
    direction.copy(frame.vector(s.moon)).addScaledVector(observer,-s.radius)
    const distance=direction.length()
    direction.normalize()
    apparent=moonRadius/distance
    const elevation=direction.dot(observer)/observer.length()
    const dip=Math.sqrt(Math.max(0,1-1/observer.lengthSq()))
    above=elevation+dip
    // Relative visual brightness (P62). The brightness of a half-lit
    // disc is much lower than half a full Moon. Phase angle in degrees.
    fraction=s.moonLit
    const a=Math.acos(Math.max(-1,Math.min(1,2*fraction-1)))*180/Math.PI
    // Taper the extrapolated crescent so a dark disc cannot cast a shadow.
    relative=10**(-.4*(.026*a+4e-9*a**4))*(384400000/distance)**2*smooth(fraction,0,.02)
    const night=smooth(-solar-dip,.17,.31)
    const air=Math.exp(-Math.max(0,height)/8000)
    const transmission=Math.exp(-air*(.17/Math.max(.04,elevation)+3.2*cloud))
    // Photographic response for dark-adapted play. These renderer units
    // do not measure illuminance. Keep Earth occultation and cloud loss.
    key=1.6*Math.sqrt(relative)*night*transmission*smooth(above,-apparent,apparent)
    if(key<.0001)key=0
  }
  const report=()=>({fraction,relative,key,apparent,above,direction:direction.toArray()})
  return {direction,update,report,get key(){return key}}
}
export type MoonLight=ReturnType<typeof moonLight>
