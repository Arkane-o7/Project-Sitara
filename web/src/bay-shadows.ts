import * as T from 'three/webgpu'

// In the fixed assembly-hall frame. Rasterise the stationary triangles
// only, so moving doors, the hoist and the live stack never cast a ghost.
export function bayShadows(building:T.Object3D,axis:T.Vector3,cross:T.Vector3,low:boolean){
  const [w,h,d]=low?[56,42,76]:[98,74,136]
  const scale=new T.Vector3(w/70,h/52,d/96)
  const length=w*h*d
  const solid=new Uint8Array(length)
  let occupied=0
  const a=new T.Vector3(),b=new T.Vector3(),c=new T.Vector3(),v=new T.Vector3()
  building.traverse(o=>{
    if(!(o instanceof T.Mesh)||o.material.transparent||o.material.emissive?.getHex())return
    const pos=o.geometry.getAttribute('position'),index=o.geometry.index
    const vertex=(out:T.Vector3,i:number)=>{
      v.fromBufferAttribute(pos,index?index.getX(i):i)
      return out.set(v.dot(axis)+35,v.dot(cross)+20.25,v.y).multiply(scale)
    }
    for(let i=0;i<(index?.count??pos.count);i+=3){
      vertex(a,i);vertex(b,i+1);vertex(c,i+2)
      // Span the longest edge with scan lines parallel to the shortest.
      // Thin rails still register without oversampling long, narrow faces.
      const ab=a.distanceToSquared(b),ac=a.distanceToSquared(c),bc=b.distanceToSquared(c)
      const root=bc<=ab&&bc<=ac?a:ac<ab?b:c
      const left=root===a?b:a,right=root===c?b:c
      const n=Math.max(1,Math.ceil(Math.sqrt(Math.max(ab,ac,bc))*1.36))
      const span=Math.sqrt(Math.min(ab,ac,bc))*1.36
      for(let j=0;j<=n;j++){
        const f=j/n,m=Math.max(1,Math.ceil(span*f))
        const x=root.x*(1-f)+left.x*f,y=root.y*(1-f)+left.y*f,z=root.z*(1-f)+left.z*f
        const dx=(right.x-left.x)*f/m,dy=(right.y-left.y)*f/m,dz=(right.z-left.z)*f/m
        for(let k=0;k<=m;k++){
          const u=Math.floor(x+k*dx),r=Math.floor(y+k*dy),s=Math.floor(z+k*dz)
          if(u<0||u>=w||r<0||r>=h||s<0||s>=d)continue
          const p=u+w*(r+h*s)
          if(!solid[p]){solid[p]=1;occupied++}
        }
      }
    }
  })
  // Sweep six directions with an exponential distance falloff. Each of
  // the six rays contributes at most 42/255, independent of grid pitch.
  const shade=new Uint8Array(length)
  function sweep(rows:number,planes:number,count:number,step:number,row:number,plane:number,pitch:number){
    const decay=Math.exp(-pitch/4.6)
    for(let z=0;z<planes;z++)for(let y=0;y<rows;y++){
      const start=z*plane+y*row
      let u=start,t=start+(count-1)*step
      let f=0,r=0
      for(let i=0;i<count;i++,u+=step,t-=step){
        shade[u]+=Math.round(f)
        shade[t]+=Math.round(r)
        f=(solid[u]?42:f)*decay
        r=(solid[t]?42:r)*decay
      }
    }
  }
  sweep(h,d,w,1,w,w*h,70/w)
  sweep(w,d,h,w,1,w*h,52/h)
  sweep(w,h,d,w*h,1,w,96/d)
  // Smooth the six axial projections before trilinear interpolation.
  // The outermost ring is never used as a neighbour across a row.
  const temp=new Uint8Array(length)
  for(const step of [1,w,w*h]){
    temp.set(shade)
    for(let z=1;z<d-1;z++)for(let y=1;y<h-1;y++){
      const end=(z*h+y+1)*w-1
      for(let p=end-w+2;p<end;p++)shade[p]=(temp[p-step]+2*temp[p]+temp[p+step]+2)>>2
    }
  }
  const texture=new T.Data3DTexture(shade,w,h,d)
  texture.format=T.RedFormat
  texture.minFilter=texture.magFilter=T.LinearFilter
  texture.needsUpdate=true
  return {texture,occupied,bytes:length,offset:1.3/scale.x}
}
