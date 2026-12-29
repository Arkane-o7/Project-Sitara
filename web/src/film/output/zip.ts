// Stored ZIP entries. The PNGs are already compressed. All offsets use
// exact byte counts. Large directories and offsets get ZIP64 records.
const utf8=new TextEncoder()
const table=Uint32Array.from({length:256},(_,i)=>{
  for(let k=0;k<8;k++)i=(i>>>1)^((i&1)?0xedb88320:0)
  return i
})
export function crc32(data:Uint8Array,previous=0){
  let c=previous^0xffffffff
  for(let j=0;j<data.length;j++)c=(c>>>8)^table[(c^data[j])&255]
  return (c^0xffffffff)>>>0
}
const max=0xffffffff
function header(size:number){
  const raw=new Uint8Array(size),v=new DataView(raw.buffer)
  let i=0
  const u16=(x:number)=>{v.setUint16(i,x,true);i+=2}
  const u32=(x:number)=>{v.setUint32(i,x,true);i+=4}
  const u64=(x:number)=>{v.setBigUint64(i,BigInt(x),true);i+=8}
  const add=(data:Uint8Array)=>{raw.set(data,i);i+=data.length}
  return {raw,u16,u32,u64,add}
}
export type Entry={name:string;offset:number;bytes:number;crc:number}
export function entry({name,offset,bytes,crc}:Entry,central=false){
  const text=utf8.encode(name),big=offset>=max
  if(bytes>=max||text.length>=65535)throw Error('Split the range into shorter clips.')
  const extra=central&&big?12:0
  const {raw,u16,u32,u64,add}=header((central?46:30)+text.length+extra)
  u32(central?0x02014b50:0x04034b50)
  if(central)u16(45)
  u16(big?45:20)
  u16(0x800);u16(0);u16(0);u16(33) // UTF-8, store, fixed 1980-01-01
  u32(crc);u32(bytes);u32(bytes);u16(text.length);u16(extra)
  if(central){u16(0);u16(0);u16(0);u32(0);u32(Math.min(offset,max))}
  add(text)
  if(extra){u16(1);u16(8);u64(offset)}
  return raw
}
export function footer(count:number,start:number,length:number){
  const large=count>=65535||start>=max||length>=max
  const {raw,u16,u32,u64}=header(22+(large?76:0))
  if(large){
    u32(0x06064b50);u64(44);u16(45);u16(45);u32(0);u32(0)
    u64(count);u64(count);u64(length);u64(start)
    u32(0x07064b50);u32(0);u64(start+length);u32(1)
  }
  u32(0x06054b50);u16(0);u16(0)
  u16(Math.min(count,65535));u16(Math.min(count,65535))
  u32(Math.min(length,max));u32(Math.min(start,max));u16(0)
  return raw
}

export type Sink={
  getSize():number
  read(bytes:Uint8Array,options:{at:number}):number
  write(bytes:Uint8Array,options:{at:number}):number
  truncate(size:number):void
  flush():void
  close():void
}
export function write(sink:Sink,bytes:Uint8Array,offset:number){
  if(sink.write(bytes,{at:offset})!==bytes.length)throw Error('Render storage is full. Free space and resume.')
  return offset+bytes.length
}
export class Archive{
  readonly entries:Entry[]=[]
  readonly file:Sink
  offset=0
  constructor(file:Sink){this.file=file}
  resume(name:string,bytes:number,crc:number){
    const item={name,offset:this.offset,bytes,crc}
    const expected=entry(item)
    const head=new Uint8Array(expected.length)
    if(this.offset+head.length+bytes>this.file.getSize()||
        this.file.read(head,{at:this.offset})!==head.length||!head.every((b,i)=>b===expected[i]))return false
    let at=this.offset+head.length,remaining=bytes,actual=0
    const chunk=new Uint8Array(Math.min(bytes,1024*1024))
    while(remaining){
      const view=chunk.subarray(0,Math.min(remaining,chunk.length))
      if(this.file.read(view,{at})!==view.length)return false
      actual=crc32(view,actual)
      remaining-=view.length
      at+=view.length
    }
    if(actual!==crc)return false
    this.entries.push(item)
    this.offset=at
    return true
  }
  put(name:string,contents:Uint8Array|object){
    const bytes=contents instanceof Uint8Array?contents:utf8.encode(JSON.stringify(contents))
    const item={name,offset:this.offset,bytes:bytes.length,crc:crc32(bytes)}
    const at=write(this.file,entry(item),this.offset)
    this.offset=write(this.file,bytes,at)
    this.entries.push(item)
    return item
  }
  finish(){
    const start=this.offset
    for(const item of this.entries)this.offset=write(this.file,entry(item,true),this.offset)
    this.offset=write(this.file,footer(this.entries.length,start,this.offset-start),this.offset)
    this.file.truncate(this.offset)
    this.file.flush()
    return this.offset
  }
}
