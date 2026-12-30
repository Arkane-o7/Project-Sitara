import * as T from 'three/webgpu'

// Geometry is in metres, local to each moving part. Use one chart per
// dominant face direction. A shared index on a chart boundary must split,
// otherwise interpolation stretches grain across the whole face.
export function surfaceCoordinates(g:T.BufferGeometry,period:number,high:boolean){
  if(g.hasAttribute('uv'))return
  const {position:p,normal:n}=g.attributes
  const count=p.count, index=g.index?.array
  const corners=index?.length??count
  const chart=new Uint8Array(count)
  const source:number[]=[],extra:number[]=[]
  let remap:Uint32Array|undefined,ids:Uint32Array|undefined
  const a=new T.Vector3(),b=new T.Vector3(),c=new T.Vector3()
  for(let i=0;i<corners;i+=3){
    a.fromBufferAttribute(p,index?.[i]??i)
    b.fromBufferAttribute(p,index?.[i+1]??i+1).sub(a)
    c.fromBufferAttribute(p,index?.[i+2]??i+2).sub(a)
    b.cross(c)
    const x=Math.abs(b.x),y=Math.abs(b.y),z=Math.abs(b.z)
    const face=x>y&&x>z?1:y>z?2:3
    for(let j=i;j<i+3;j++){
      const k=index?.[j]??j
      if(!chart[k]||chart[k]===face){chart[k]=face;continue}
      if(!remap)remap=new Uint32Array(count*3)
      if(!ids)ids=new Uint32Array(index!)
      const slot=3*k+face-1
      if(!remap[slot]){
        remap[slot]=count+extra.length
        source.push(k)
        extra.push(face)
      }
      ids[j]=remap[slot]
    }
  }
  if(ids){
    g.setIndex(new T.BufferAttribute(count+extra.length>65534?ids:new Uint16Array(ids),1))
    for(const [name,attr] of Object.entries(g.attributes)){
      const stride=attr.itemSize
      const data=new Float32Array((count+extra.length)*stride)
      for(let i=0;i<count+extra.length;i++){
        const k=i<count?i:source[i-count]
        for(let j=0;j<stride;j++)data[i*stride+j]=attr.getComponent(k,j)
      }
      g.setAttribute(name,new T.BufferAttribute(data,stride))
    }
  }
  const uv=new Float32Array((count+extra.length)*2)
  const tangent=high?new Int16Array((count+extra.length)*4):null
  for(let i=0;i<count+extra.length;i++){
    const face=i<count?chart[i]:extra[i-count]
    const k=i<count?i:source[i-count]
    uv[2*i]=(face===1?-p.getZ(k):p.getX(k))/period
    uv[2*i+1]=(face===2?-p.getZ(k):p.getY(k))/period
    if(tangent){
      a.fromBufferAttribute(n,k)
      // Tangent follows increasing U and lies in the authored normal plane.
      const sign=(face===1?a.x:face===2?a.y:a.z)<0?-1:1
      if(face===2)b.set(0,0,-1)
      else b.set(0,1,0)
      b.cross(a).multiplyScalar(sign)
      if(b.lengthSq()<1e-8)b.set(1,0,0)
      b.normalize()
      tangent[4*i]=Math.round(b.x*32767)
      tangent[4*i+1]=Math.round(b.y*32767)
      tangent[4*i+2]=Math.round(b.z*32767)
      tangent[4*i+3]=sign*32767
    }
  }
  g.setAttribute('uv',new T.BufferAttribute(uv,2))
  if(tangent)g.setAttribute('tangent',new T.BufferAttribute(tangent,4,true))
}

// A section appends *unindexed* triangles to an already unwrapped mesh.
// Write only this suffix of the reusable buffers. Use the same dominant
// face, chart handedness and tangent convention as surfaceCoordinates.
// Each generated corner is unique, so a chart seam needs no index split.
export function cutCoordinates(data:Float32Array,start:number,count:number,period:number,
                               uv:Float32Array,tangent?:Int16Array){
  for(let i=start;i<start+count;i+=3){
    const j=i*6
    const ax=data[j+6]-data[j],ay=data[j+7]-data[j+1],az=data[j+8]-data[j+2]
    const bx=data[j+12]-data[j],by=data[j+13]-data[j+1],bz=data[j+14]-data[j+2]
    const x=Math.abs(ay*bz-az*by),y=Math.abs(az*bx-ax*bz),z=Math.abs(ax*by-ay*bx)
    const face=x>y&&x>z?1:y>z?2:3
    for(let k=i;k<i+3;k++){
      const l=k*6
      uv[2*k]=(face===1?-data[l+2]:data[l])/period
      uv[2*k+1]=(face===2?-data[l+2]:data[l+1])/period
      if(!tangent)continue
      const sign=data[l+2+face]<0?-1:1
      // Cross the increasing-V basis with the exact interpolated normal.
      const tx=(face===2?data[l+4]:data[l+5])*sign
      const ty=face===2?-data[l+3]*sign:0
      const tz=face===2?0:-data[l+3]*sign
      const length2=tx*tx+ty*ty+tz*tz
      const scale=length2<1e-8?0:1/Math.sqrt(length2)
      tangent[4*k]=scale?Math.round(tx*scale*32767):32767
      tangent[4*k+1]=Math.round(ty*scale*32767)
      tangent[4*k+2]=Math.round(tz*scale*32767)
      tangent[4*k+3]=sign*32767
    }
  }
}
