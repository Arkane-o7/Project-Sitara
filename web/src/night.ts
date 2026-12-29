// PackBits runs from tools/earth_data.py. Decode straight into the
// fixed-size R8 upload so a global raster needs no RGBA staging canvas.
export function unpack(data:Uint8Array,size:number){
  const pixels=new Uint8Array(size)
  let i=0,out=0
  const bad=()=>{throw Error('Invalid global night layer')}
  while(i<data.length){
    const n=data[i++]
    if(n<128){
      const count=n+1
      if(i+count>data.length||out+count>size)bad()
      pixels.set(data.subarray(i,i+count),out)
      i+=count
      out+=count
    }else if(n>128){
      const count=257-n
      if(i>=data.length||out+count>size)bad()
      const value=data[i++]
      if(value!==0)pixels.fill(value,out,out+count)
      out+=count
    }else bad()
  }
  if(out!==size)bad()
  return pixels
}
