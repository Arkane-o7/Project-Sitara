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
