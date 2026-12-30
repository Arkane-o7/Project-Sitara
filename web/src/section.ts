import {surfaceCoordinates} from './surface-uv.ts'
import * as T from 'three/webgpu'

type Library={
  HEAPF32:Float32Array
  HEAPU32:Uint32Array
  _si_slice_new:(vertices:number,count:number)=>number
  _si_slice_free:(h:number)=>void
  _si_slice_input:(h:number)=>number
  _si_slice_indices:(h:number)=>number
  _si_slice_prepare:(h:number)=>number
  _si_slice_sheet:(h:number,sheet:number)=>void
  _si_slice_apply:(h:number,x:number,y:number,z:number,d:number)=>number
  _si_slice_body:(h:number)=>number
  _si_slice_count:(h:number)=>number
  _si_slice_output:(h:number)=>number
  _si_slice_area:(h:number)=>number
}
export async function loadSections():Promise<Library>{
  const path=new URL('/section.mjs',location.origin).href
  const {default:make}=await import(/* @vite-ignore */ path)
  return make()
}

export function primitive(lib:Library,geo:T.BufferGeometry,sheet:boolean){
  const p=geo.getAttribute('position'),n=geo.getAttribute('normal'),ix=geo.index
  if(!p||!n||!ix||p.count!==n.count)throw Error('Missing indexed section geometry')
  const h=lib._si_slice_new(p.count,ix.count)
  if(!h)throw Error('Unsupported section geometry')
  const start=lib._si_slice_input(h)>>2
  const buf=lib.HEAPF32
  for(let i=0;i<p.count;++i){
    const j=start+i*6
    buf[j]=p.getX(i);buf[j+1]=p.getY(i);buf[j+2]=p.getZ(i)
    buf[j+3]=n.getX(i);buf[j+4]=n.getY(i);buf[j+5]=n.getZ(i)
  }
  lib.HEAPU32.set(ix.array,lib._si_slice_indices(h)>>2)
  lib._si_slice_sheet(h,Number(sheet))
  if(!lib._si_slice_prepare(h)){
    lib._si_slice_free(h)
    throw Error('Invalid section input')
  }
  return h
}

type Batch={
  mesh:T.Mesh,original:T.BufferGeometry,handle:number,
  sliced?:T.BufferGeometry,removed:boolean
}
export type SectionStats={partial:number,caps:number,hidden:number,areas:Record<string,number>}

// Geometry is evaluated in the selected display assembly's frame. Never edit
// shared attributes or material instances on the original vehicle.
export class Sections {
  private lib:Library
  private root:T.Object3D
  private batches:Batch[]=[]
  stats:SectionStats={partial:0,caps:0,hidden:0,areas:{}}
  constructor(lib:Library,root:T.Object3D) {
    this.lib=lib
    this.root=root
    root.traverse(mesh=>{
      if(!(mesh instanceof T.Mesh))return
      this.batches.push({mesh,original:mesh.geometry,handle:0,removed:false})
    })
  }
  private restore(b:Batch) {
    if(b.removed){b.mesh.visible=true;b.mesh.userData.removed=false}
    b.removed=false
    if(b.sliced){
      b.mesh.geometry=b.original
      b.sliced.dispose()
      b.sliced=undefined
    }
  }
  clear(){
    this.stats={partial:0,caps:0,hidden:0,areas:{}}
    for(const b of this.batches)this.restore(b)
  }
  dispose(){
    this.clear()
    for(const b of this.batches)if(b.handle)this.lib._si_slice_free(b.handle)
    this.batches=[]
  }
  cut(normal:T.Vector3,offset:number,include?:(m:T.Mesh)=>boolean){
    const lib=this.lib
    this.clear()
    this.root.updateWorldMatrix(true,true)
    const frame=this.root.matrixWorld
    const local=new T.Matrix4(),plane=new T.Plane()
    for(const b of this.batches){
      const {mesh}=b
      if(include && !include(mesh))continue
      const {surface,part}=mesh.userData
      if(!b.handle)b.handle=primitive(lib,b.original,surface==='paint')
      const h=b.handle
      local.copy(mesh.matrixWorld).invert().multiply(frame)
      plane.set(normal,-offset).applyMatrix4(local)
      const {x,y,z}=plane.normal
      const r=lib._si_slice_apply(h,x,y,z,-plane.constant)
      if(r<0)throw Error('Invalid section of '+part+' / '+surface+' ('+r+')')
      if(r===1)continue
      if(r===0){
        this.stats.hidden++
        b.removed=true
        mesh.userData.removed=true
        mesh.visible=false
        continue
      }
      const body=lib._si_slice_body(h),count=lib._si_slice_count(h)
      const start=lib._si_slice_output(h)>>2
      // Copy out before another batch can grow the shared heap.
      const data=new T.InterleavedBuffer(lib.HEAPF32.slice(start,start+count*6),6)
      const g=new T.BufferGeometry()
      g.setAttribute('position',new T.InterleavedBufferAttribute(data,3,0))
      g.setAttribute('normal',new T.InterleavedBufferAttribute(data,3,3))
      const period=b.original.userData.tilePeriod
      if(period)surfaceCoordinates(g,period,b.original.hasAttribute('tangent'))
      g.boundingSphere=b.original.boundingSphere
      b.sliced=g
      mesh.geometry=g
      this.stats.partial++
      this.stats.caps+=(count-body)/3
      const key=part+'/'+surface
      this.stats.areas[key]=(this.stats.areas[key]||0)+lib._si_slice_area(h)
    }
  }
}

// A hidden parent, a removed mesh or a masked layer cannot intercept a ray.
export function visiblePick(root:T.Object3D,ray:T.Raycaster){
  const meshes:T.Mesh[]=[]
  root.traverseVisible(o=>{if(o instanceof T.Mesh && !o.userData.ghost) meshes.push(o)})
  return ray.intersectObjects(meshes,false)[0]
}
