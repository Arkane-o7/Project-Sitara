import type {Snapshot,V3} from './pilot'

export interface EarLibrary {
  HEAPF64: Float64Array
  _si_ear_buffer:()=>number
  _si_ear_pose:()=>number
  _si_ear_vent:()=>number
  _si_listen_history:(p:number,n:number,q:number,ventAge:number,words:number)=>number
}

// One bit per solved tick. Clear the full window on every seek or frame.
export const ventWords=32
export function ventHistory(buf:Float64Array,i:number,y:Snapshot['yard']){
  const words=y?.ventTrail
  if((words?.length??0)>ventWords)throw Error('Vent history exceeds effects window')
  buf.fill(0,i,i+ventWords)
  if(words)buf.set(words,i)
  return y?.ventAge??0
}

// SI_MIX_SIZE and SI_LEVELS in sitara/audio.h. The worklet and offline
// render share a single parameter packet, independent of the browser clock.
export const fields=28, buses=10
export const defaults=[.74,1,1,.84,1,.82,.88,0,0,0]

// Feed the existing stereo ambience generator (SI_S_BREEZE) at an
// exterior return microphone. The envelopes are illustrative. Every
// parameter is evaluated at the requested tick, including after a seek.
export const breeze=9
export function seaAmbience(f:Pick<Snapshot,'sea'|'terrain'|'wind'|'recovery'|'sound'>,
    height:number,distance:number){
  const {water,strike,swell}=f.sea
  if(!water||f.terrain?.surface!=='ocean'||height>=300||!f.sound||f.sound<=0)return 0
  const z=Math.max(0,(height-50)/250)
  const near=1-z*z*(3-2*z)
  const wind=.8*Math.min(1.35,Math.hypot(...f.wind)/5)
  const waves=.5*swell*(1+.2*Math.max(-1,Math.min(1,water.level)))
  const well=f.recovery?.well
  const shelter=well?.start ? .22+.4*Math.min(1,well.depth/1.65) : 1
  const wash=(wind+waves)*shelter
  const t=water.elapsed-distance/f.sound
  if(!strike||!Number.isFinite(t)||t<=0||t>=12)return near*wash
  const speed=Math.min(1.45,Math.max(0,strike.normal)/8.5)
  const spray=11*Math.exp(-5*t)+4*Math.exp(-1.12*t)
  return near*(wash+Math.min(1,t/.04)*speed*spray/(1+distance/50))
}
export function listener(lib:EarLibrary){
  const p=lib._si_ear_buffer(),i=p>>3
  const q=lib._si_ear_pose(),j=q>>3
  const trail=lib._si_ear_vent()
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
    const age=ventHistory(buffer,trail>>3,f.yard)
    if(!lib._si_listen_history(p,path.length/6,q,age,trail))throw Error('No acoustic solution at tick '+f.tick)
    for(let k=0;k<fields;k++)params[k]=buffer[j+k]
    return params
  }
}
