import {cutCoordinates} from './surface-uv.ts'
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
  _si_slice_indexed:(h:number,x:number,y:number,z:number,d:number)=>number
  _si_slice_elements:(h:number)=>number
  _si_slice_element_count:(h:number)=>number
  _si_slice_body:(h:number)=>number
  _si_slice_count:(h:number)=>number
  _si_slice_output:(h:number)=>number
  _si_slice_area:(h:number)=>number
}
export async function loadSections():Promise<Library>{
  const path=new URL('/section.mjs',location.origin).href
  const {default:make}=await import(/* @vite-ignore */ path)
  const lib=await make()
  if(typeof lib._si_slice_indexed!=='function')throw Error('Rebuild the section module and refresh the web data.')
  return lib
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
  sliced?:ReturnType<typeof cutBuffer>,removed:boolean
}
export type SectionStats={partial:number,caps:number,hidden:number,areas:Record<string,number>}

// Store the fixed portion once per sliced mesh. A changing cut rewrites
// the triangle order and the generated suffix, leaving intact faces and
// their UV seams on the GPU. Never keep a view into growable Wasm memory.
function cutBuffer(lib:Library,b:Batch,added:number){
  const {original,handle}=b
  const base=original.getAttribute('position').count
  const extra=Math.max(48,T.MathUtils.ceilPowerOfTwo(added))
  const data=new T.InterleavedBuffer(new Float32Array((base+extra)*6),6)
  const p=lib._si_slice_input(handle)>>2
  data.array.set(lib.HEAPF32.subarray(p,p+base*6))
  const mesh=new T.BufferGeometry()
  mesh.setAttribute('position',new T.InterleavedBufferAttribute(data,3,0))
  mesh.setAttribute('normal',new T.InterleavedBufferAttribute(data,3,3))
  // At most the complete input plus the newly generated triangles.
  const order=new T.BufferAttribute(new Uint32Array(original.index!.count+extra),1)
  mesh.setIndex(order)
  const period=original.userData.tilePeriod
  const uv=period?new T.BufferAttribute(new Float32Array((base+extra)*2),2):undefined
  if(uv){
    uv.array.set(original.getAttribute('uv').array)
    mesh.setAttribute('uv',uv)
  }
  const tangent=uv&&original.hasAttribute('tangent')?
    new T.BufferAttribute(new Int16Array((base+extra)*4),4,true):undefined
  if(tangent){
    tangent.array.set(original.getAttribute('tangent').array)
    mesh.setAttribute('tangent',tangent)
  }
  if(!original.boundingSphere)original.computeBoundingSphere()
  mesh.boundingSphere=original.boundingSphere
  return {base,extra,mesh,data,order,period,uv,tangent}
}

function update(a:T.BufferAttribute|T.InterleavedBuffer,start:number,count:number){
  a.clearUpdateRanges()
  a.addUpdateRange(start,count)
  a.needsUpdate=true
}

function writeCut(lib:Library,b:Batch,count:number){
  if(!b.sliced||b.sliced.extra<count){
    b.sliced?.mesh.dispose()
    b.sliced=cutBuffer(lib,b,count)
  }
  const {mesh,order,base,data,period,uv,tangent}=b.sliced
  const src=lib._si_slice_output(b.handle)>>2
  const elements=lib._si_slice_elements(b.handle)>>2
  const size=lib._si_slice_element_count(b.handle)
  order.array.set(lib.HEAPU32.subarray(elements,elements+size))
  mesh.setDrawRange(0,size)
  if(size)update(order,0,size)
  if(count){
    data.array.set(lib.HEAPF32.subarray(src,src+count*6),base*6)
    update(data,base*6,count*6)
    if(uv){
      cutCoordinates(data.array as Float32Array,base,count,period,
        uv.array as Float32Array,tangent?.array as Int16Array|undefined)
      update(uv,base*2,count*2)
      if(tangent)update(tangent,base*4,count*4)
    }
  }
  b.mesh.geometry=mesh
}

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
  private release(b:Batch){
    b.sliced?.mesh.dispose()
    b.sliced=undefined
  }
  private restore(b:Batch,release:boolean) {
    if(b.removed){b.mesh.visible=true;b.mesh.userData.removed=false}
    b.removed=false
    if(b.sliced){
      b.mesh.geometry=b.original
      if(release)this.release(b)
    }
  }
  private reset(release:boolean){
    this.stats={partial:0,caps:0,hidden:0,areas:{}}
    for(const b of this.batches)this.restore(b,release)
  }
  clear(){this.reset(true)}
  dispose(){
    this.clear()
    for(const b of this.batches)if(b.handle)this.lib._si_slice_free(b.handle)
    this.batches=[]
  }
  cut(normal:T.Vector3,offset:number,include?:(m:T.Mesh)=>boolean){
    const lib=this.lib
    this.reset(false)
    this.root.updateWorldMatrix(true,true)
    const frame=this.root.matrixWorld
    const local=new T.Matrix4(),plane=new T.Plane()
    for(const b of this.batches){
      const {mesh}=b
      if(include && !include(mesh)){this.release(b);continue}
      const {surface,part}=mesh.userData
      if(!b.handle)b.handle=primitive(lib,b.original,surface==='paint')
      const h=b.handle
      local.copy(mesh.matrixWorld).invert().multiply(frame)
      plane.set(normal,-offset).applyMatrix4(local)
      const {x,y,z}=plane.normal
      const r=lib._si_slice_indexed(h,x,y,z,-plane.constant)
      if(r<0)throw Error('Invalid section of '+part+' / '+surface+' ('+r+')')
      // Retain capacity while the plane moves through a mesh. A full
      // sweep must not leave every part of the rocket duplicated.
      if(r!==2)this.release(b)
      if(r===1)continue
      if(r===0){
        this.stats.hidden++
        b.removed=true
        mesh.userData.removed=true
        mesh.visible=false
        continue
      }
      const body=lib._si_slice_body(h),count=lib._si_slice_count(h)
      writeCut(lib,b,count)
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
