// Recover the actual packed cover from the in-game draw buffer. The GLB
// contains the part that stays with the crew after the cover separates.
import assert from 'node:assert/strict'
import {mkdir,readFile,writeFile} from 'node:fs/promises'
import {join} from 'node:path'
import {PerspectiveCamera,Quaternion,Vector3} from 'three/webgpu'
import create from '../../build/wasm/effects.mjs'
import {suspension} from '../src/fabric.ts'

const [input,out]=process.argv.slice(2)
if(!out)throw Error('Provide an entry-light interface snapshot and a fresh output folder')
const {state:s}=JSON.parse(await readFile(input,'utf8'))
assert.ok((s.attached&32)&&!(s.attached&64)&&!s.rig.cover)
assert.equal(s.rig.canopies.filter(x=>x.r).length,0)
const quat=([w,x,y,z])=>new Quaternion(x,y,z,w)
const inverse=quat(s.q).invert().multiply(quat(s.site))
const centre=new Vector3(...s.com)
const lib=await create()
await mkdir(out)
for(const low of [false,true]){
  const mounted=suspension(lib,low)
  const view=new PerspectiveCamera(32,16/9,.1,500)
  view.position.set(0,0,60)
  mounted.update({s},view,720)
  const {objects,bags,triangles}=mounted.report()
  assert.equal(objects,1)
  assert.equal(bags,0)
  assert.equal(triangles[1],0)
  const part=mounted.group.children[0]
  assert.ok(part.visible&&mounted.group.visible)
  const geometry=part.geometry
  assert.equal(geometry.drawRange.count,triangles[0]*3)
  assert.deepEqual(geometry.groups,[{start:0,count:triangles[0]*3,materialIndex:1}])
  assert.equal(part.material[1],mounted.skirt)
  assert.ok(mounted.skirt.metalness>.45&&mounted.skirt.roughness<.5)
  const vertex=(attribute,i)=>new Vector3().fromBufferAttribute(geometry.getAttribute(attribute),i)
  const read=(key,i)=>{
    const {x,y,z}=vertex(key,i)
    return new Vector3(x,-z,y).applyQuaternion(inverse)
  }
  const indices=Array.from(geometry.index.array.slice(0,geometry.drawRange.count))
  const points=[],normals=[],colours=[]
  let radius=0,top=-Infinity,bottom=Infinity
  const last=Math.max(...indices)
  for(let i=0;i<=last;i++){
    const point=read('position',i).add(centre)
    const normal=read('normal',i)
    assert.ok(Math.abs(normal.length()-1)<.0001)
    radius=Math.max(radius,Math.hypot(point.x,point.y))
    top=Math.max(top,point.z)
    bottom=Math.min(bottom,point.z)
    points.push(point.toArray())
    normals.push(normal.toArray())
    colours.push(vertex('color',i).toArray())
  }
  const tag=low?'vehicle-low':'vehicle'
  console.log(tag,s.tick,triangles[0],'faces, outer radius / z min / z max',...[radius,bottom,top].map(x=>x.toFixed(5)))
  assert.ok(Math.abs(radius-1.286)<.0001&&Math.abs(bottom-39.014)<.0001&&Math.abs(top-39.715)<.0001)
  await writeFile(join(out,tag+'.json'),JSON.stringify({tick:s.tick,points,normals,colours,indices}),{flag:'wx'})
}
