import type {Snapshot,V3} from './pilot'

export interface EarLibrary {
  HEAPF64: Float64Array
  _si_ear_buffer:()=>number
  _si_ear_pose:()=>number
  _si_listen_from:(p:number,n:number,q:number,ventAge:number)=>number
}

// SI_MIX_SIZE and SI_LEVELS in sitara/audio.h. The worklet and offline
// render share a single parameter packet, independent of the browser clock.
export const fields=28, buses=10
export const defaults=[.74,1,1,.84,1,.82,.88,0,0,0]
export function listener(lib:EarLibrary){
  const p=lib._si_ear_buffer(),i=p>>3
  const q=lib._si_ear_pose(),j=q>>3
  const buffer=lib.HEAPF64
  const params=new Float64Array(fields+buses)
  params.set(defaults,fields)
  return (f:Snapshot,eye:V3,right:V3,cabin:number,rate=f.rate)=>{
    const path=f.soundPath
    if(!path || path.length>83*6 || path.length%6)throw Error('Incompatible acoustic history')
    buffer[i]=f.world
    buffer[i+1]=rate
    buffer[i+2]=f.releaseTick===null?-1:f.met
    buffer[i+3]=f.seed
    buffer[i+4]=f.airSetting
    buffer[i+5]=f.windSetting
    buffer.set(eye,i+6)
    buffer.set(right,i+9)
    buffer[i+12]=cabin
    buffer[i+13]=f.thrust
    buffer[i+14]=f.dynamic
    buffer[i+15]=f.soundTime
    buffer[i+16]=f.soundCue
    buffer[i+17]=f.parts[0].restrained?1:0
    buffer.set(path,i+18)
    if(!lib._si_listen_from(p,path.length/6,q,f.yard?.ventAge??0))throw Error('No acoustic solution at tick '+f.tick)
    for(let k=0;k<fields;k++)params[k]=buffer[j+k]
    return params
  }
}
