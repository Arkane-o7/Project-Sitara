// Minimal, seekable, single-segment WebM for a constant-cadence edit.
// Time values inside blocks use 100 microseconds. Opus delay and discard
// padding, and the track's default picture duration, are nanoseconds.
import {write,type Sink} from './zip'

type Bytes=Uint8Array
const join=(...parts:Bytes[])=>{
  const output=new Uint8Array(parts.reduce((n,part)=>n+part.length,0))
  let i=0
  for(const bytes of parts){output.set(bytes,i);i+=bytes.length}
  return output
}
function integer(value:number,width=1){
  if(!Number.isSafeInteger(value)||value<0)throw Error('Invalid container offset.')
  while(value>=256**width)width++
  const bytes=new Uint8Array(width)
  for(let i=width-1;i>=0;i--){bytes[i]=value%256;value=Math.floor(value/256)}
  return bytes
}
function length(n:number,width=1){
  while(n>=2**(7*width)-1)width++
  if(width>8)throw Error('Film exceeds container length.')
  const x=integer(n,width)
  x[0]|=1<<(8-width)
  return x
}
const element=(id:number,body:Bytes)=>join(integer(id),length(body.length),body)
const group=(id:number,...parts:Bytes[])=>element(id,join(...parts))
const text=(id:number,value:string)=>element(id,new TextEncoder().encode(value))
const uint=(id:number,n:number,width?:number)=>element(id,integer(n,width))
function real(id:number,n:number){
  const b=new Uint8Array(8)
  new DataView(b.buffer).setFloat64(0,n)
  return element(id,b)
}
const intro=group(0x1a45dfa3,uint(0x4286,1),uint(0x42f7,1),uint(0x42f2,4),uint(0x42f3,8),
  text(0x4282,'webm'),uint(0x4287,4),uint(0x4285,2))
const segmentID=integer(0x18538067)
const seek=(id:number,offset:number)=>group(0x4dbb,uint(0x53ab,id),uint(0x53ac,offset,8))
const index=(info:number,tracks:number,cues:number)=>
  group(0x114d9b74,seek(0x1549a966,info),seek(0x1654ae6b,tracks),seek(0x1c53bb6b,cues))
export const units=10000
export type Block={time:number;data:Bytes;audio:boolean;key:boolean;discard?:number}

function block(b:Block,base:number){
  const rel=b.time-base
  if(rel<0||rel>32767)throw Error('Cluster duration out of range.')
  const prefix=Uint8Array.of(b.audio?0x82:0x81,rel>>>8,rel&255,b.key&&!b.discard?0x80:0)
  if(b.discard)return group(0xa0,group(0xa1,prefix,b.data),uint(0x75a2,b.discard,8))
  return group(0xa3,prefix,b.data)
}

function colour(c?:VideoColorSpaceInit){
  if(!c)return new Uint8Array()
  const matrix=c.matrix==='bt709'?1:c.matrix==='bt470bg'?5:c.matrix==='smpte170m'?6:2
  const transfer=c.transfer==='iec61966-2-1'?13:c.transfer==='bt709'?1:c.transfer==='smpte170m'?6:2
  const primaries=c.primaries==='bt709'?1:c.primaries==='bt470bg'?5:c.primaries==='smpte170m'?6:2
  return group(0x55b0,uint(0x55b1,matrix),uint(0x55b9,c.fullRange==null?0:c.fullRange?2:1),
    uint(0x55ba,transfer),uint(0x55bb,primaries))
}

export function webm(file:Sink,codec:string,width:number,height:number,fps:number,
                     seconds:number,opus:Bytes,delay:number,colors?:VideoColorSpaceInit){
  const info=group(0x1549a966,uint(0x2ad7b1,1e9/units),real(0x4489,seconds*units),
    text(0x4d80,'Sitara'),text(0x5741,'Sitara Director'))
  const tracks=group(0x1654ae6b,
    group(0xae,uint(0xd7,1),uint(0x73c5,1),uint(0x83,1),uint(0x9c,0),
      text(0x86,codec==='vp8'?'V_VP8':'V_VP9'),uint(0x23e383,Math.round(1e9/fps)),
      group(0xe0,uint(0xb0,width),uint(0xba,height),colour(colors))),
    group(0xae,uint(0xd7,2),uint(0x73c5,2),uint(0x83,2),uint(0x9c,0),
      text(0x86,'A_OPUS'),element(0x63a2,opus),uint(0x56aa,delay),uint(0x56bb,80000000),
      group(0xe1,real(0xb5,48000),uint(0x9f,2))))
  const placeholder=index(0,0,0)
  const segment=write(file,join(intro,segmentID,length(0,8)),0)
  let offset=write(file,join(placeholder,info,tracks),segment)
  const cues:Bytes[]=[]
  function cluster(packets:Block[]){
    packets.sort((a,b)=>a.time-b.time||Number(a.audio)-Number(b.audio))
    if(!packets.length||packets[0].audio||!packets[0].key)throw Error('Missing video keyframe.')
    const t=packets[0].time
    cues.push(group(0xbb,uint(0xb3,t),group(0xb7,uint(0xf7,1),uint(0xf1,offset-segment))))
    const parts=packets.map(p=>block(p,t))
    const head=uint(0xe7,t)
    const n=parts.reduce((total,part)=>total+part.length,head.length)
    offset=write(file,join(integer(0x1f43b675),length(n),head),offset)
    for(const part of parts)offset=write(file,part,offset)
  }
  function finish(){
    const position=offset-segment
    const total=cues.reduce((n,c)=>n+c.length,0)
    offset=write(file,join(integer(0x1c53bb6b),length(total)),offset)
    for(const c of cues)offset=write(file,c,offset)
    write(file,index(placeholder.length,placeholder.length+info.length,position),segment)
    write(file,length(offset-segment,8),segment-8)
    file.truncate(offset)
    file.flush()
    return offset
  }
  return {cluster,finish}
}
