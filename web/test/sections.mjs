// Run from web/. Exercise the installed section module on the actual
// production exports. This also checks that the WebAssembly heap can grow.
import { strict as check } from 'node:assert'
import { readFile } from 'node:fs/promises'
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js'
import { Vector3 } from 'three'
import instantiate from '../../build/wasm/section.mjs'
import { primitive } from '../src/section.ts'

const wasm=await instantiate()
const loader=new GLTFLoader()
const planes=[[0,0,1,0],[0,0,-1,0],[1,0,0,0],[1,0,0,-3.92],[1,0,0,3.92],
  ...[.025,2.55,8,13,16.6,22.55,27,33.3,36.9,38.095,39.51,39.88,41.51,44,46.54,48.55,50].map(z=>[0,1,0,z])]
for (let i=0;i<28;i++) planes.push([Math.sin(i*.21),.33*Math.cos(i*.61),Math.cos(i*.21),0])
for (const [file,segments] of [['vehicle',72],['vehicle-low',32]]){
  const data=await readFile('../build/assets/'+file+'.glb')
  const {scene}=await loader.parseAsync(data.buffer.slice(data.byteOffset,data.byteOffset+data.length),'')
  const parts=[]
  for(const root of scene.children) root.traverse(m=>{
    if (!m.isMesh) return
    const id=root.userData.part
    const surface=m.userData.surface||m.parent.userData.surface
    check.ok(surface)
    parts.push({id,surface,label:m.material.name,pivot:root.position,handle:primitive(wasm,m.geometry,surface==='paint')})
  })
  let hits=0,maxCaps=0,probes=0,peak=0
  const times=[],errors=[]
  for(const [x,y,z,d] of planes){
    const n=new Vector3(x,y,z).normalize()
    const bias=d+(x&&y&&z ? 24*n.y:0)
    let caps=0,ms=0
    for(const {id,surface,label,pivot,handle:h} of parts){
      const offset=bias-n.dot(pivot)
      const t=performance.now()
      const result=wasm._si_slice_apply(h,n.x,n.y,n.z,offset)
      ms+=performance.now()-t
      if (result<0) errors.push([id,surface,label,x,y,z,d,result])
      if (result!==2) continue
      hits++
      const body=wasm._si_slice_body(h),count=wasm._si_slice_count(h)
      const area=wasm._si_slice_area(h)
      const buf=wasm.HEAPF32,base=wasm._si_slice_output(h)>>2
      check.ok(count>=body && count%3===0 && body%3===0 && Number.isFinite(area))
      caps+=(count-body)/3
      if (surface==='paint') check.equal(count,body)
      for(let i=0;i<count;i++){
        const j=base+6*i
        const gap=buf[j]*n.x+buf[j+1]*n.y+buf[j+2]*n.z-offset
        if (!(gap<4e-6 && (i<body || Math.abs(gap)<4e-6))) throw Error('Plane error '+gap)
        if(i>=body) check.ok(buf[j+3]*n.x+buf[j+4]*n.y+buf[j+5]*n.z>.99999)
      }
      if (id.startsWith('HS.') && surface==='shell' && y===1 && d===13){
        const expected=.5*segments*Math.sin(Math.PI*2/segments)*(1.6**2-1.545**2)
        check.ok(Math.abs(area-expected)<.00001,area+' vs '+expected)
        probes++
      }
    }
    times.push(ms)
    peak=Math.max(peak,ms)
    maxCaps=Math.max(caps,maxCaps)
  }
  times.sort((a,b)=>a-b)
  for(const p of parts)wasm._si_slice_free(p.handle)
  console.log({file,primitives:parts.length,planes:planes.length,hits,maxCaps,probes,
    median_ms:times[Math.floor(times.length/2)],peak_ms:peak,errors:errors.length})
  if(errors.length)console.log(errors.slice(0,15))
  check.equal(probes,2)
  check.equal(errors.length,0)
}
