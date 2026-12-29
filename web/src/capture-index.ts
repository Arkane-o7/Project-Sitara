// Chromium MediaRecorder ends a live WebM with no duration or seek table.
// Index its native VP8/Opus packets in place. Never decode or re-time them.
// Accept only the stream layout we can check. Keep any other output intact.
import {group,index,join,length,real,segmentID,uint} from './ebml'
import {ClipTiming} from './clip-timing'

const cluster=0x1f43b675
type Element={id:number;start:number;body:number;end:number}
function check(ok:unknown):asserts ok{
  if(!ok)throw Error('Unrecognized live WebM layout.')
}
function opusDuration(toc:number,second:number){
  // RFC 6716 §3.1 and §3.2. Milliseconds in this Opus packet.
  const config=toc>>3,code=toc&3
  const frame=config<12?[10,20,40,60][config&3]:config<16?[10,20][config&1]:[2.5,5,10,20][config&3]
  const count=code===0?1:code===3?second&63:2
  check(count>0&&frame*count<=120)
  return frame*count
}

export async function indexCapture(file:Blob,report?:(timing:ClipTiming)=>void):Promise<Blob>{
  if(!file.type.startsWith('video/webm'))return file
  // Keep one small window, including for the longest permitted clip.
  let start=0,view=new Uint8Array(0)
  async function load(at:number,n=32){
    if(start<=at&&start+view.length>=Math.min(file.size,at+n))return
    check(at>=0&&at<file.size&&n<=131072)
    view=new Uint8Array(await file.slice(at,at+131072).arrayBuffer())
    start=at
  }
  function byte(at:number){
    const b=view[at-start]
    check(b!==undefined)
    return b
  }
  function number(at:number,n:number){
    check(n>=1&&n<=6)
    let result=0
    for(let i=0;i<n;i++)result=256*result+byte(at+i)
    return result
  }
  function header(at:number):Element{
    const width=1+Math.clz32(byte(at))-24
    check(width<=4)
    const id=number(at,width)
    const pos=at+width,lead=byte(pos)
    const size=1+Math.clz32(lead)-24
    check(size<=8)
    let n=lead&((1<<(8-size))-1),unknown=n===(1<<(8-size))-1
    for(let k=1;k<size;k++){
      const b=byte(pos+k)
      unknown=unknown&&b===255
      n=256*n+b
    }
    check(unknown?id===cluster||id===0x18538067:pos+size+n<=file.size)
    return {id,start:at,body:pos+size,end:unknown?Infinity:pos+size+n}
  }
  function* children(root:Element){
    for(let i=root.body;i<root.end;){
      const child=header(i)
      check(child.end<=root.end)
      yield child
      i=child.end
    }
  }
  await load(0)
  const intro=header(0)
  check(intro.id===0x1a45dfa3)
  const segment=header(intro.end)
  if(segment.id!==0x18538067||Number.isFinite(segment.end))return file
  const info=header(segment.body)
  check(info.id===0x1549a966&&info.end<view.length)
  for(const x of children(info)){
    if(x.id===0x4489)return file
    if(x.id===0x2ad7b1)check(number(x.body,x.end-x.body)===1000000)
    check(x.id!==0xbf)
  }
  const original=view.slice(info.body,info.end)
  const tracks=header(info.end)
  check(tracks.id===0x1654ae6b&&tracks.end<view.length)
  let picture=0,sound=0
  for(const entry of children(tracks)){
    check(entry.id===0xae)
    let track=0,codec=''
    for(const x of children(entry)){
      if(x.id===0xd7)track=number(x.body,x.end-x.body)
      if(x.id===0x86)codec=new TextDecoder().decode(view.subarray(x.body,x.end))
    }
    check(track>0&&track<127)
    if(codec==='V_VP8'&&!picture)picture=track
    else if(codec==='A_OPUS'&&!sound)sound=track
    else check(false)
  }
  check(picture)
  const timing=new ClipTiming()
  const chunks:Element[]=[]
  const cues:{time:number;offset:number;relative:number}[]=[]
  let base=-1,origin=-1,body=-1,end=0
  for(let at=tracks.end;at<file.size;){
    await load(at)
    const x=header(at)
    if(x.id===cluster){
      chunks.push(x)
      base=-1
      origin=at
      body=at=x.body
      continue
    }
    if(x.id===0xe7){
      check(origin>=0)
      base=number(x.body,x.end-x.body)
    }else{
      check(base>=0&&(x.id===0xa0||x.id===0xa3))
      // Chrome writes SimpleBlock, or BlockGroup containing a Block
      // followed by optional additions and ReferenceBlock elements.
      const block=x.id===0xa0?header(x.body):x
      check((block.id===0xa3||block.id===0xa1)&&block.end<=x.end&&block.body+5<=block.end)
      const track=byte(block.body)-128
      const time=base+(number(block.body+1,2)<<16>>16)
      const flags=byte(block.body+3)
      check(time>=0&&!(flags&6))
      if(track===picture){
        let key=x.id===0xa0||!!(flags&128)
        for(let i=block.end;i<x.end;){
          await load(i)
          const part=header(i)
          check(part.end<=x.end)
          if(part.id===0xfb)key=false
          i=part.end
        }
        if(key)cues.push({time,offset:origin-tracks.end,relative:at-body})
        timing.note(true,time,1000/30)
        end=Math.max(end,time+1000/30)
      }else{
        check(sound&&track===sound&&block.body+6<=block.end)
        const duration=opusDuration(byte(block.body+4),byte(block.body+5))
        timing.note(false,time,duration)
        end=Math.max(end,time+duration)
      }
    }
    at=x.end
  }
  report?.(timing)
  check(cues.length&&end>0)
  const updated=group(0x1549a966,original,real(0x4489,end))
  const head=index(0,0,0).length
  const first=head+updated.length+tracks.end-tracks.start
  const offset=first+file.size-tracks.end
  const points=group(0x1c53bb6b,...cues.map(c=>group(0xbb,uint(0xb3,c.time),
    group(0xb7,uint(0xf7,picture),uint(0xf1,first+c.offset),uint(0xf0,c.relative)))))
  const prefix=join(segmentID,length(offset+points.length,8),index(head,head+updated.length,offset),updated)
  const pieces:BlobPart[]=[file.slice(0,intro.end),new Uint8Array(prefix),file.slice(tracks.start,tracks.end)]
  // Once the segment has a finite size, close every cluster as well.
  // Keep the original size field widths so cue offsets remain exact.
  chunks.forEach((x,i)=>{
    const limit=chunks[i+1]?.start??file.size
    check(!Number.isFinite(x.end)||x.end===limit)
    const size=length(limit-x.body,x.body-x.start-4)
    check(size.length===x.body-x.start-4)
    pieces.push(file.slice(x.start,x.start+4),size,file.slice(x.body,limit))
  })
  return new Blob([...pieces,new Uint8Array(points)],{type:file.type})
}
