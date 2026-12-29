// The pilot's SIcoast1 polyline pack. See tools/shore.py. Bands contain
// the full crossing edges, so draw an edge from only one meridian strip.
export function coastLines(bytes:Uint8Array){
  const data=new DataView(bytes.buffer,bytes.byteOffset,bytes.byteLength)
  const offset=(i:number)=>data.getUint32(8+i*4,true)
  const invalid=()=>new Error('Incomplete shoreline layer')
  if(bytes.length<1452||new TextDecoder().decode(bytes.subarray(0,8))!=='SIcoast1'||
    offset(0)!==1452||offset(360)!==bytes.length)throw invalid()
  for(let i=1;i<=360;i++)if(offset(i)<offset(i-1))throw invalid()
  const scale=10000
  return (lat:number,lon:number,angle:number)=>{
    const rad=Math.PI/180
    const width=Math.abs(lat)+angle>=90?180:
      Math.asin(Math.sin(angle*rad)/Math.cos(lat*rad))/rad
    const left=Math.floor(lon-width),right=Math.min(left+359,Math.floor(lon+width))
    const bottom=(lat-angle)*scale,top=(lat+angle)*scale
    const lines:number[][]=[]
    let pos=0
    const read=()=>{
      let value=0
      for(let k=0;k<35;k+=7){
        const b=bytes[pos++]
        if(b===undefined)throw invalid()
        value|=(b&127)<<k
        if(b<128)return (value>>>1)^-(value&1)
      }
      throw invalid()
    }
    for(let i=left;i<=right;i++){
      const band=(i+540)%360
      pos=offset(band)
      const end=offset(band+1)
      while(pos<end){
        const size=read(),stop=pos+size
        if(size<4||stop>end)throw invalid()
        let x=read(),y=read(),line:number[]|undefined
        while(pos<stop){
          const a=x+read(),b=y+read()
          const seam=x===a&&Math.abs(x)===180*scale||y===b&&y===-90*scale
          if(!seam&&(i===left||Math.min(x,a)>=(band-180)*scale)&&
             Math.max(y,b)>=bottom&&Math.min(y,b)<=top){
            if(!line){
              line=[x/scale,y/scale]
              lines.push(line)
            }
            line.push(a/scale,b/scale)
          }else line=undefined
          x=a;y=b
        }
        if(pos!==stop)throw invalid()
      }
    }
    return lines
  }
}
