// Compare each drawn triangle with the independent expanded section
// and material charts, including a later change of cut direction.
import {strict as check} from 'node:assert'
import {readFile} from 'node:fs/promises'
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js'
import * as T from 'three/webgpu'
import instantiate from '../../build/wasm/section.mjs'
import {Sections,primitive} from '../src/section.ts'
import {finishAssembly} from '../src/finishes.ts'
import {surfaceCoordinates} from '../src/surface-uv.ts'

const loader=new GLTFLoader()
for(const low of [false,true]){
  const lib=await instantiate()
  const bytes=await readFile('../build/assets/vehicle'+(low?'-low':'')+'.glb')
  const {scene}=await loader.parseAsync(bytes.buffer.slice(bytes.byteOffset,bytes.byteOffset+bytes.length),'')
  finishAssembly(scene,low)
  const parts=[]
  for(const part of scene.children)part.traverse(m=>{
    if(!m.isMesh)return
    const {geometry:g}=m
    m.userData.part=part.userData.part
    m.userData.surface=m.userData.surface||m.parent.userData.surface
    parts.push({m,g,h:primitive(lib,g,m.userData.surface==='paint')})
  })
  const tool=new Sections(lib,scene)
  const live=new Set()
  const mat=new T.Matrix4(),plane=new T.Plane()
  let total=0,uvs=0,tangents=0,reused=0
  const planes=[[0,0,1,-1],[0,0,1,0],[0,0,1,1],[1,0,0,-3.92],[.3,.8,-1,16],[0,1,0,21.48],[0,1,0,23.31],
    [1,0,0,3.92],[0,0,1,0],[0,0,-1,0],[0,0,1,0]]
  for(const [x,y,z,d] of planes){
    const normal=new T.Vector3(x,y,z).normalize()
    const prior=parts.map(({m})=>m.geometry)
    tool.cut(normal,d)
    let caps=0,partial=0,removed=0
    for(const [j,{m,g,h}] of parts.entries()){
      mat.copy(m.matrixWorld).invert().multiply(scene.matrixWorld)
      plane.set(normal,-d).applyMatrix4(mat)
      const n=plane.normal
      const result=lib._si_slice_apply(h,n.x,n.y,n.z,-plane.constant)
      const draw=m.geometry
      if(result===0)removed++
      check.equal(m.visible,result!==0)
      if(result!==2){
        check.equal(draw,g)
        continue
      }
      check.notEqual(g,draw)
      if(!live.has(draw)){
        live.add(draw)
        draw.addEventListener('dispose',()=>live.delete(draw))
      }
      if(draw===prior[j])reused++
      partial++
      const count=lib._si_slice_count(h),base=lib._si_slice_output(h)>>2
      const interleaved=new T.InterleavedBuffer(lib.HEAPF32.subarray(base,base+6*count),6)
      const ref=new T.BufferGeometry()
      ref.setAttribute('position',new T.InterleavedBufferAttribute(interleaved,3,0))
      ref.setAttribute('normal',new T.InterleavedBufferAttribute(interleaved,3,3))
      if(g.userData.tilePeriod)surfaceCoordinates(ref,g.userData.tilePeriod,g.hasAttribute('tangent'))
      if(ref.attributes.uv)uvs+=count
      if(ref.attributes.tangent)tangents+=count
      total+=count
      caps+=(count-lib._si_slice_body(h))/3
      check.equal(draw.drawRange.count,count)
      const ids=draw.index.array
      const note=m.userData.part+' '+m.userData.surface+' '+m.material.name+' ['+[x,y,z,d]+']'
      for(const key of Object.keys(ref.attributes)){
        const a=ref.getAttribute(key),b=draw.getAttribute(key)
        check.equal(a.itemSize,b.itemSize)
        for(let i=0;i<count;i++){
          const v=ids[i]
          for(let c=0;c<a.itemSize;c++){
            const before=a.getComponent(i,c),after=b.getComponent(v,c)
            if(before!==after)throw Error(note+' '+key+' corner '+i+' -> '+v+' component '+c+' expected '+before+' received '+after)
          }
        }
      }
      ref.dispose()
    }
    check.equal(tool.stats.caps,caps)
    check.equal(tool.stats.partial,partial)
    check.equal(live.size,partial,'hold buffers only for meshes intersecting the plane')
    check.equal(tool.stats.hidden,removed)
  }
  check.ok(reused>0&&uvs>0&&(low?tangents===0:tangents>0))
  // Isolating a layer during a cut must also release all excluded buffers.
  tool.cut(new T.Vector3(0,0,1),0,m=>m.userData.part==='CY')
  check.ok(tool.stats.partial>0&&tool.stats.partial<parts.length)
  check.equal(live.size,tool.stats.partial)
  for(const {m,g} of parts)if(m.userData.part!=='CY')check.ok(m.geometry===g)
  tool.clear()
  check.equal(live.size,0)
  for(const {m,g,h} of parts){
    check.ok(m.visible&&!m.userData.removed&&m.geometry===g)
    lib._si_slice_free(h)
  }
  tool.dispose()
  console.log(low?'Low':'High',{total,uvs,tangents,reused})
}
