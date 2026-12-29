import {defaults,fields,stations} from '../../acoustics'
import {speaker} from '../../speaker.mjs'
import {tickHz} from '../project'
import {sampleRate,stemNames} from './cadence'
import {crc32,entry,write,type Archive,type Entry} from './zip'

export const stems=stemNames
type Stem=typeof stems[number]
const bus={engines:1,vent:1,structure:2,breathing:3,radio:4,ambience:6}
const sourceSamples=sampleRate/tickHz
export type Packet={params:Float64Array;reset:boolean;fade:boolean;fadeIn?:boolean;start:number;end:number}
export const waveBytes=(n:number)=>44+4*n

export function wave(n:number){
  const header=new Uint8Array(44),v=new DataView(header.buffer)
  const label=(k:number,s:string)=>header.set(new TextEncoder().encode(s),k)
  label(0,'RIFF');v.setUint32(4,36+n*4,true);label(8,'WAVEfmt ')
  v.setUint32(16,16,true);v.setUint16(20,1,true);v.setUint16(22,2,true)
  v.setUint32(24,sampleRate,true);v.setUint32(28,sampleRate*4,true)
  v.setUint16(32,4,true);v.setUint16(34,16,true)
  label(36,'data');v.setUint32(40,4*n,true)
  return header
}

// These are independent passes through the same mixer as live flight.
// The master includes its own output limiter. It is not a sum of clipped
// or quantized stems. Receiver bursts are a separate cabin bus.
function controls(name:Stem,gains:number[],packet:Float64Array){
  const p=packet.slice()
  p[1]=1
  for(let i=0;i<defaults.length;i++){
    const pass=i===0||name==='mix'||bus[name]===i
    p[fields+i]=pass?Math.min(1,defaults[i]*(gains[i]??1)):0
  }
  if(name==='engines'){
    p[10]=0
    for(const i of stations)p[i]=0
  }
  if(name==='vent')p[13]=p[17]=p[22]=0
  return p
}

// Affine varispeed per recorded tick. Use absolute output sample positions
// so NTSC fractions and speed changes cannot accumulate rounding errors.
// Interpolate on expansion and integrate the sample footprint on reduction.
export function retime(source:Float32Array,pcm:Int16Array,count:number,fade:boolean,fadeIn=false){
  const step=sourceSamples/count
  let peak=0
  for(let i=0;i<count;i++){
    const at=i*step,j=Math.floor(at)
    const ramp=Math.min(1,fade?(count-1-i)/128:1,fadeIn?i/128:1)
    for(let channel=0;channel<2;channel++){
      let x=0
      if(step===1)x=source[2*i+channel]
      else if(step<1){
        const a=source[2*j+channel],b=source[2*Math.min(j+1,sourceSamples-1)+channel]
        x=a+(b-a)*(at-j)
      }else{
        const end=Math.min(sourceSamples,(i+1)*step)
        for(let k=j;k<end;k++)x+=source[2*k+channel]*(Math.min(k+1,end)-Math.max(at,k))
        x/=step
      }
      const sample=Math.min(32767,Math.max(-32768,Math.round(x*ramp*32768)))
      peak=Math.max(peak,Math.abs(sample))
      pcm[i*2+channel]=sample
    }
  }
  return peak
}

export function streamStem(archive:Archive,name:Stem,n:number,module:WebAssembly.Module,gains:number[]){
  const voice=speaker(module)
  const item:Entry={offset:archive.offset,name:name+'.wav',bytes:waveBytes(n),crc:0}
  const header=wave(n)
  const start=item.offset+entry(item).length
  let offset=write(archive.file,header,start)
  archive.offset=start+item.bytes
  archive.entries.push(item)
  item.crc=crc32(header)
  const signal=new Float32Array(2*sourceSamples)
  let pcm=new Int16Array(2*sourceSamples),peak=0,written=0
  const little=new Uint8Array(new Uint16Array([1]).buffer)[0]===1
  function push(count:number){
    const chunk=new Uint8Array(pcm.buffer,0,4*count)
    if(!little){
      const data=new DataView(pcm.buffer)
      for(let i=0;i<2*count;i++)data.setInt16(i*2,pcm[i],true)
    }
    item.crc=crc32(chunk,item.crc)
    offset=write(archive.file,chunk,offset)
    written+=count
  }
  return {
    render(packet:Packet){
      const {start,end,params,reset,fade}=packet
      if(!voice.set(controls(name,gains,params),reset))throw Error('Invalid sound controls.')
      for(let i=0;i<sourceSamples;){
        const len=Math.min(1024,sourceSamples-i)
        signal.set(voice.read(len,sampleRate).subarray(0,2*len),2*i)
        i+=len
      }
      if(start<0)return // pre-roll
      const count=end-start
      if(start!==written||count<1||end>n)throw Error('Audio sample clock lost sync.')
      if(pcm.length<2*count)pcm=new Int16Array(2*count)
      peak=Math.max(peak,retime(signal,pcm,count,fade,packet.fadeIn))
      push(count)
    },
    finish(){
      const padding=n-written
      pcm.fill(0)
      while(written<n)push(Math.min(n-written,pcm.length/2))
      if(offset!==start+item.bytes)throw Error('Incomplete audio track.')
      write(archive.file,entry(item),item.offset)
      return {name,peak:peak/32768,samples:n,padding,crc:item.crc,dataOffset:start+44}
    },
    close:()=>voice.close()
  }
}
