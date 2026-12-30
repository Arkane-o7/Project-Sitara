import * as T from 'three/webgpu'
import {bayShadows} from './bay-shadows'
import {abs,dot,exp,materialColor,normalLocal,positionLocal,smoothstep,texture,texture3D,
  uniform,vec2,vec3} from 'three/tsl'

// Metres in works.py's fixed 70 x 52 x 96 m envelope. The y offset
// is the transverse centre of the hall in the rail frame.
const turn=1.2019933333333332,c=Math.cos(turn),s=Math.sin(turn)
const axis=new T.Vector3(c,0,-s),cross=new T.Vector3(-s,0,-c)
const extent=[35,26,48]
type Patch={p:T.Vector3,n:T.Vector3,area:number,albedo:T.Vector3,source:T.Vector3,energy:T.Vector3}

// Use the exported emitting triangles, including those in the gallery
// behind the vehicle. Merge faces in a cell to bound the solver cost.
function emitters(building:T.Object3D){
  const lights=new Map<string,{p:T.Vector3,power:number}>()
  const a=new T.Vector3(),b=new T.Vector3(),d=new T.Vector3()
  building.traverse(o=>{
    if(!(o instanceof T.Mesh)||o.material.name!=='finish.flood')return
    const pos=o.geometry.getAttribute('position'),index=o.geometry.index
    const at=(i:number)=>index?index.getX(i):i
    for(let i=0;i<(index?.count??pos.count);i+=3){
      a.fromBufferAttribute(pos,at(i));b.fromBufferAttribute(pos,at(i+1));d.fromBufferAttribute(pos,at(i+2))
      const q=a.clone().add(b).add(d).multiplyScalar(1/3)
      const area=b.sub(a).cross(d.sub(a)).length()*.5
      if(area<1e-6)continue
      const p=new T.Vector3(q.dot(axis),q.dot(cross)-5.75,q.y-48)
      const key=p.toArray().map(v=>Math.floor(v/2)).join(',')
      const cell=lights.get(key)??{p:new T.Vector3(),power:0}
      cell.p.addScaledVector(p,area)
      cell.power+=area
      lights.set(key,cell)
    }
  })
  return [...lights.values()].map(l=>({p:l.p.divideScalar(l.power),power:l.power*3.2}))
}

function bake(building:T.Object3D,low:boolean){
  const lamps=emitters(building)
  if(!lamps.length)throw Error('SVAB light geometry is missing')
  const patches:Patch[]=[],delta=new T.Vector3()
  // A closed diffuse enclosure is only used for fixed fixture spill.
  // Leave the portal out of the return path even with the doors closed.
  const count=low?[5,4,7]:[7,5,10]
  for(let k=0;k<3;k++)for(const sign of [-1,1]){
    const u=(k+1)%3,v=(k+2)%3
    const area=4*extent[u]*extent[v]/(count[u]*count[v])
    for(let i=0;i<count[u];i++)for(let j=0;j<count[v];j++){
      const p=new T.Vector3().setComponent(k,sign*extent[k])
        .setComponent(u,extent[u]*(2*(i+.5)/count[u]-1))
        .setComponent(v,extent[v]*(2*(j+.5)/count[v]-1))
      if(k===0&&sign<0&&Math.abs(p.y)<12&&p.z<34)continue
      const n=new T.Vector3().setComponent(k,-sign)
      const albedo=k===2?new T.Vector3(.26,.26,.235):new T.Vector3(.57,.503,.415)
      let direct=0
      for(const l of lamps){
        delta.subVectors(l.p,p)
        const r2=delta.lengthSq()+3
        direct+=l.power*Math.max(0,n.dot(delta))/(r2*Math.sqrt(r2))
      }
      const source=new T.Vector3(.89,.96,1).multiplyScalar(direct).multiply(albedo)
      patches.push({p,n,area,albedo,source,energy:source.clone()})
    }
  }
  // Diffuse patch exchange. The projected area term bounds near pairs.
  const n=patches.length,form=new Float32Array(n*n)
  for(const [i,a] of patches.entries())for(const [j,b] of patches.entries()){
    delta.subVectors(b.p,a.p)
    const r2=delta.lengthSq()
    if(!r2)continue
    const cos=Math.max(0,a.n.dot(delta))*Math.max(0,-b.n.dot(delta))/r2
    form[i*n+j]=cos*b.area/(Math.PI*r2+b.area)
  }
  for(let bounce=0;bounce<2;bounce++){
    const next=patches.map((a,i)=>{
      const e=new T.Vector3()
      for(let j=0;j<n;j++)e.addScaledVector(patches[j].energy,form[i*n+j])
      return e.multiply(a.albedo).add(a.source)
    })
    patches.forEach((a,i)=>a.energy.copy(next[i]))
  }
  const [w,h,d]=low?[12,10,18]:[22,16,32]
  const data=new Uint8Array(w*h*d*4)
  const p=new T.Vector3(),sum=new T.Vector3()
  let slot=0
  const byte=(x:number)=>Math.round(255*T.MathUtils.clamp(x,0,1))
  for(let z=0;z<d;z++)for(let y=0;y<h;y++)for(let x=0;x<w;x++){
    p.set(70*((x+.5)/w-.5),52*((y+.5)/h-.5),96*((z+.5)/d-.5))
    sum.set(0,0,0)
    for(const wall of patches){
      delta.subVectors(p,wall.p)
      const r2=delta.lengthSq()
      const area=wall.area/(Math.PI*r2+wall.area)
      sum.addScaledVector(wall.energy,area*Math.max(0,delta.dot(wall.n))/Math.sqrt(r2))
    }
    let pool=0
    for(const l of lamps)pool+=l.power/(4+p.distanceToSquared(l.p))
    data[slot++]=byte(sum.x)
    data[slot++]=byte(sum.y)
    data[slot++]=byte(sum.z)
    data[slot++]=byte(1-Math.exp(-pool*.46))
  }
  const tex=new T.Data3DTexture(data,w,h,d)
  tex.format=T.RGBAFormat
  tex.minFilter=tex.magFilter=T.LinearFilter
  tex.needsUpdate=true
  return {tex,cells:lamps.length,patches:n,bytes:data.length}
}

export function bayRadiosity(building:T.Object3D,grain:T.Texture,low:boolean){
  const start=performance.now()
  const {tex,cells,patches,bytes}=bake(building,low)
  const shadows=bayShadows(building,axis,cross,low)
  const gain=uniform(0)
  const local=vec3(dot(positionLocal,vec3(axis)),dot(positionLocal,vec3(cross)).sub(5.75),positionLocal.y.sub(48))
  const volume=texture3D(tex,local.div(vec3(70,52,96)).add(.5))
  // Sample a voxel into the hemisphere on the visible side. Otherwise a
  // thin rail would shadow itself and darken the whole face of the wall.
  const direction=vec3(dot(normalLocal,vec3(axis)),dot(normalLocal,vec3(cross)),normalLocal.y)
  const sight=local.add(direction.mul(shadows.offset)).div(vec3(70,52,96)).add(.5)
  const hidden=texture3D(shadows.texture,sight).r
  const edge=vec3(35,26,48).sub(abs(local))
  const side=dot(normalLocal,vec3(cross)).abs()
  const field=vec2(local.x.mul(side).add(local.y.mul(side.oneMinus())),positionLocal.y)
  const stains=texture(grain,field.mul(vec2(.13,.025)))
  const wash=volume.rgb.mul(.92).add(vec3(.79,.9,1).mul(volume.a.mul(.59)))
  const occlusion=exp(edge.x.min(edge.y).min(edge.z).max(0).mul(-.37))
  const cache=new Map<T.Material,T.MeshStandardNodeMaterial>()
  building.traverse(o=>{
    if(!(o instanceof T.Mesh))return
    const m=o.material
    if(m.transparent||m.emissive?.getHex()||!(m.isMeshStandardMaterial||m.isMeshStandardNodeMaterial))return
    let n=cache.get(m)
    if(!n){
      n=m.isNodeMaterial?m.clone():new T.MeshStandardNodeMaterial()
      if(!n)return
      if(!m.isNodeMaterial)T.MeshStandardMaterial.prototype.copy.call(n,m)
      n.name=m.name
      const paint=n.colorNode as T.Node<'vec3'>|null
      const trim=stains.r.sub(.5).mul(.17).sub(stains.b.mul(.053))
      const shade=occlusion.mul(.32).add(.16).sub(trim)
      n.colorNode=(paint??materialColor.rgb).mul(gain.mul(shade).oneMinus())
      const sheltered=hidden.mul(1.64).clamp(0,.72)
      n.aoNode=gain.mul(sheltered).oneMinus()
      n.lightMapNode=wash.mul(gain).mul(sheltered.mul(.56).oneMinus())
        .mul(smoothstep(-.5,1.8,edge.z).mul(.24).add(.76))
      cache.set(m,n)
    }
    o.material=n
  })
  const ms=performance.now()-start
  return {apply:(power:number)=>{gain.value=power},report:()=>({cells,patches,bytes:bytes+shadows.bytes,occupied:shadows.occupied,ms,power:gain.value})}
}
