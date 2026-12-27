// Focused geometry check for the brace that crossed the middle main.
// Render a recorded state through the same fabric API used in flight.
// This tests a specific contact, not clearance from the entire tower.
import {readFile} from 'node:fs/promises'
import {Quaternion,Ray,Vector3} from 'three'
import create from '../../build/wasm/effects.mjs'
import assert from 'node:assert/strict'

const file=process.argv[2]??'../artifacts/rail/escape/native/flight.json'
const f=JSON.parse(await readFile(file,'utf8')).inland
const lib=await create()
const scene=lib._si_fabric_new()
const [w,x,y,z]=f.site
const axes=new Quaternion(x,y,z,w).invert()
const centre=new Vector3(...f.r).sub(new Vector3(...f.origin)).applyQuaternion(axes)
// South face of the near right lattice in blender/lightning.py. Measure
// centreline crossings only. No allowance for member thickness.
const ends=height=>{
  const half=(17.3-.168*Math.min(height,41)-.105*Math.max(height-41,0))/2
  return [new Vector3(46-half,-49-half,height-8.6),new Vector3(46,-49-half,height-8.6)]
}
const yaw=process.argv.includes('--registered')?Math.PI/4:f.railYaw??0
const up=new Vector3(0,0,1)
const start=ends(31.7)[0].applyAxisAngle(up,yaw),end=ends(41.45)[1].applyAxisAngle(up,yaw)
const ray=new Ray(start,end.clone().sub(start).normalize())
const maximum=start.distanceTo(end)
const [a,b,c,point]=Array.from({length:4},()=>new Vector3())
try {
  const column=f.rig.canopies[8]
  const data=lib.HEAPF64.subarray(lib._si_fabric_input(scene)>>3)
  data.fill(0,0,197)
  data.set(f.r);data.set(f.site,3);data.set([0,-50,15,.001],7);data.set(f.q,121)
  data.set([1,1,column.fill,...column.r,...column.anchor],11+column.index*10)
  for(const low of [0,1]){
    assert.equal(lib._si_fabric_render(scene,low),1)
    const pos=lib._si_fabric_vertices(scene,0)>>>2,idx=lib._si_fabric_triangles(scene,0)>>>2
    const n=lib._si_fabric_indices(scene,0)
    assert.ok(n>3000)
    const at=(v,i)=>v.fromArray(lib.HEAPF32,pos+10*lib.HEAPU32[idx+i]).add(centre)
    const hits=[]
    for(let i=0;i<n;i+=3){
      if(ray.intersectTriangle(at(a,i),at(b,i+1),at(c,i+2),false,point)&&start.distanceTo(point)<=maximum)
        hits.push(point.toArray().map(x=>x.toFixed(3)))
    }
    console.log(low?'Low':'High',f.tick,n/3,'triangles',hits.length,'crossings',hits[0]??'clear')
    assert.equal(hits.length>0,process.argv.includes('--expect-intersection'))
  }
}finally{lib._si_fabric_free(scene)}
