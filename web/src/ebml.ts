// EBML primitives shared by live captures and the offline WebM writer.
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
const segmentID=integer(0x18538067)
const seek=(id:number,offset:number)=>group(0x4dbb,uint(0x53ab,id),uint(0x53ac,offset,8))
const index=(info:number,tracks:number,cues:number)=>
  group(0x114d9b74,seek(0x1549a966,info),seek(0x1654ae6b,tracks),seek(0x1c53bb6b,cues))

export {join,integer,length,element,group,text,uint,real,segmentID,index}
