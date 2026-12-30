import * as T from 'three/webgpu'
import {buses,defaults,fields,ventHistory,type EarLibrary} from '../acoustics'
import type {State} from './vehicle'

// Reuse the same finite-speed acoustic solver and stereo worklet. The
// workshop has no suit, crew, countdown vents or radio on this channel.
export async function microphone(shared?:EarLibrary){
  const path=new URL('/effects.mjs',location.origin).href
  const lib:EarLibrary=shared??await (await import(/* @vite-ignore */ path)).default()
  const p=lib._si_ear_buffer(),q=lib._si_ear_pose(),trail=lib._si_ear_vent()
  const params=new Float64Array(fields+buses)
  params.set(defaults,fields)
  const ear=new T.Vector3(),right=new T.Vector3()
  return (s:Pick<State,'world'|'time'|'windSetting'|'seed'|'thrust'|'pressure'|'soundPath'>&{boosterThrust?:number},
    camera:T.Camera,pad:T.Vector3,rate:number,airspeed?:number)=>{
    ear.copy(camera.position).sub(pad)
    right.set(1,0,0).applyQuaternion(camera.quaternion)
    const buffer=lib.HEAPF64
    buffer.set([s.world,rate,s.time,s.seed,1,s.windSetting,ear.x,-ear.z,ear.y,
      right.x,-right.z,right.y,0,s.thrust+(s.boosterThrust??0),s.pressure,0,0,0],p>>3)
    const path=s.soundPath
    if(path.length>83*6||path.length%6)throw Error('Invalid engine history')
    buffer.set(path,(p>>3)+18)
    ventHistory(buffer,trail>>3,undefined)
    if(!lib._si_listen_history(p,path.length/6,q,0,trail))throw Error('Unable to resolve the moving microphone')
    if(airspeed!==undefined&&!lib._si_listen_motion(p,q,airspeed,camera.position.length()))
      throw Error('Unable to resolve airflow at the capsule camera')
    params.set(buffer.subarray(q>>3,(q>>3)+fields))
    return params
  }
}
