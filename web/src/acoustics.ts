import type {Snapshot,V3} from './pilot'

export interface EarLibrary {
  HEAPF64: Float64Array
  _si_ear_buffer:()=>number
  _si_ear_pose:()=>number
  _si_ear_vent:()=>number
  _si_listen_motion:(p:number,q:number,speed:number,distance:number)=>number
  _si_listen_room:(input:number,output:number)=>number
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
export const fields=44, buses=10
export const stationBase=29,stationStride=5
export const link=stationBase,arrival=stationBase+1,lead=stationBase+2
export const stations=[stationBase,stationBase+stationStride,stationBase+stationStride*2]
export const defaults=[.74,1,1,.84,1,.82,.88,0,0,0]

// Feed the existing stereo ambience generator (SI_S_BREEZE) at an
// exterior return microphone. The envelopes are illustrative. Every
// parameter is evaluated at the requested tick, including after a seek.
export const breeze=9,flow=stationBase+3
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
  const copy=()=>{
    for(let k=0;k<fields;k++)params[k]=buffer[j+k]
    return params
  }
  return (f:Snapshot,eye:V3,right:V3,cabin:number,rate=f.rate,room=false,chaseDistance?:number)=>{
    if(room){
      const prep=f.prep
      if(!prep||prep.trip)throw Error('Suit rig missing at tick '+f.tick+'.')
      buffer[i]=f.world
      buffer[i+1]=rate
      buffer[i+2]=f.seed
      buffer.set(eye,i+3)
      buffer.set(right,i+6)
      for(let seat=0;seat<3;seat++){
        const head=prep.rig.find(r=>r.id==='REC.Head'+(seat+1))
        const suit=prep.crew[seat]
        if(!head||!suit)throw Error('Missing suit source at seat '+(seat+1)+'.')
        const offset=i+9+8*seat
        buffer.set(head.r,offset)
        buffer[offset+3]=suit.pressurePa
        buffer[offset+4]=suit.step==='charging'?1:suit.step==='relief'?2:0
        buffer[offset+5]=suit.step==='portable'?1:suit.step==='starting'?suit.fraction:0
        buffer[offset+6]=+suit.ringFault
        // Estimated acoustic attenuation as the visor swings down.
        buffer[offset+7]=.32+.55*Math.min(1,Math.abs(suit.visor)/(Math.PI*.4))
      }
      if(!lib._si_listen_room(p,q))throw Error('No suit receiver at tick '+f.tick+'.')
      return copy()
    }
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
    if(chaseDistance!==undefined&&!cabin&&(f.entry.active||f.rig.active)&&
       !lib._si_listen_motion(p,q,Math.hypot(...f.relative),chaseDistance))
      throw Error('Invalid chase microphone at tick '+f.tick)
    const packet=copy()
    const n=f.network
    if(cabin&&n.active&&n.station&&n.acquired!==null&&f.habitat.radio&&!f.entry.blackout){
      // Automatic readback can be sent on the delivery tick. Its stage
      // has already changed when the camera samples the recording.
      const readback=n.asked!==null&&Number(n.asked)>=Number(n.acquired)
      const start=readback?n.asked:n.acquired
      const age=(Number(f.tick)-Number(start))*.05
      if(start!==null&&age>=0&&age<.7){
        packet[link]=readback?2:1
        packet[arrival]=f.world-age
        packet[lead]=readback?(Number(start)-Number(n.acquired))*.05:0
      }
    }
    return packet
  }
}
