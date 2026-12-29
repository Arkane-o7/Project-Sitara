import * as T from 'three/webgpu'
import {abs,exp,length,max,min,vec2} from 'three/tsl'

// Periodic material data in linear space. R is soil variation, G granular
// aggregate, B erosion lines. Frequencies and colours are illustrative.
export function groundDetail(low:boolean){
  const size=low?256:512
  let seed=61873
  const values=Float32Array.from({length:size*size},()=>{
    seed=(Math.imul(seed,1664525)+1013904223)>>>0
    return seed/4294967296-.5
  })
  function field(x:number,y:number,f:number){
    x*=f;y*=f
    const col=Math.floor(x),row=Math.floor(y)
    let u=x-col,v=y-row
    u*=u*(3-2*u);v*=v*(3-2*v)
    const a=(row&(f-1))*size,b=((row+1)&(f-1))*size,l=col&(f-1),r=(col+1)&(f-1)
    return (values[a+l]*(1-u)+values[a+r]*u)*(1-v)+(values[b+l]*(1-u)+values[b+r]*u)*v
  }
  const data=new Uint8Array(size*size*4)
  const byte=(n:number)=>Math.round(Math.max(0,Math.min(n,1))*255)
  for(let i=0;i<size*size;i++){
    const x=i%size/size,y=Math.floor(i/size)/size
    const m=field(x,y,8),s=field(x,y,32),q=field(x,y,128),grain=values[i]
    const a=x+s*.012+q*.003,b=y+m*.019+q*.005
    const vein=field(a,b,16)+s*.35+q*.1+grain*.06
    data[4*i]=byte(.5+field(a,b,4)*.58+m*.4+vein*.31+s*.27+q*.19+grain*.09)
    data[4*i+1]=byte(.5+grain*.58+q*.45+field(x,y,64)*.38+s*.22)
    data[4*i+2]=byte(Math.exp(-Math.abs(vein)*15))
    data[4*i+3]=255
  }
  const map=new T.DataTexture(data,size,size)
  map.wrapS=map.wrapT=T.RepeatWrapping
  map.magFilter=T.LinearFilter
  map.minFilter=T.LinearMipmapLinearFilter
  map.generateMipmaps=true
  map.anisotropy=low?1:4
  map.needsUpdate=true
  return map
}

// Soft ground contact in installed metres. Only fixed structures from
// blender/pad.py, apron.py and lightning.py may occlude the apron here.
// Do not leave an imprint under the moving carrier during rollout.
export function apronLight(p:T.Node<'vec2'>){
  const mirrored=vec2(abs(p.x),p.y)
  function footprint(x:number,z:number,w:number,d:number){
    const outside=abs(mirrored.sub(vec2(x,z))).sub(vec2(w,d))
    return length(max(outside,vec2(0)))
  }
  const main=min(footprint(0,13.08,6.85,3.32),footprint(0,-15.45,5,5.1))
  const small=min(footprint(20.3,25.1,1.74,1.74),
    min(footprint(46,52.43,2.26,1.72),footprint(46,-65.57,2.26,1.72)))
  const pipe=length(max(abs(p.sub(vec2(33,16.1))).sub(vec2(1.52,7.4)),vec2(0)))
  const corner=abs(vec2(mirrored.x.sub(46),abs(p.y.add(10)).sub(59))).sub(8.4)
  const leg=length(max(abs(corner).sub(1.17),vec2(0)))
  const near=min(min(small,main),leg)
  return exp(near.mul(-3.1)).mul(.52).add(exp(main.mul(-.28)).mul(.36))
    .add(exp(min(leg,small).mul(-.91)).mul(.33)).add(exp(pipe.mul(-1.7)).mul(.48)).clamp(0,.91).oneMinus()
}
