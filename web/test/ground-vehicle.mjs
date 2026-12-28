// Check the first piece of actual flight hardware through each assembly
// lens. Ground occluders are checked separately in ground-sight.mjs.
import {readFile} from 'node:fs/promises'
import {join} from 'node:path'
import assert from 'node:assert/strict'
import {DoubleSide,Quaternion,Raycaster,Vector3} from 'three'
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js'
import {groundMotion} from '../src/ground.ts'

const [file,folder,tier]=process.argv.slice(2)
const json=async path=>JSON.parse(await readFile(path,'utf8'))
const frames=Object.entries(await json(file)).filter(([,s])=>s.yard.segment===1)
assert.equal(new Set(frames.map(([,s])=>s.yard.step)).size,5)
const parts=new Map((await json(join(folder,'assembly.json'))).parts.map(p=>[p.id,p]))
const local=([x,y,z])=>new Vector3(x,z,-y)
const ray=new Raycaster()
for(const suffix of (tier?[tier==='low'?'-low':'']:['-low',''])){
  const b=await readFile(join(folder,'vehicle'+suffix+'.glb'))
  const vehicle=(await new GLTFLoader().parseAsync(b.buffer.slice(b.byteOffset,b.byteOffset+b.byteLength),'')).scene
  const objects=new Map(vehicle.children.map(o=>[o.userData.part,o]))
  const ids=new Map()
  for(const [id,o] of objects)o.traverse(c=>{
    if(c.isMesh)c.material.side=DoubleSide
    ids.set(c,id)
  })
  const drive=groundMotion({objects,parts})
  const faults=[]
  let closest=Infinity,count=0
  for(const [name,f] of frames){
    const components=[]
    vehicle.position.copy(local(f.com))
    for(const p of f.parts){
      drive.stack(f,p,new Quaternion())
      const o=objects.get(p.id)
      if(o.visible)components.push(o)
    }
    vehicle.updateMatrixWorld(true)
    const incoming=f.parts.filter(p=>p.suspended).map(p=>p.id)
    for(const lens of f.yard.views){
      const eye=local(lens.eye)
      const towards=local(lens.aim).sub(eye)
      ray.far=towards.length()+4
      ray.set(eye,towards.normalize())
      const hit=ray.intersectObjects(components,true)[0]
      const first=hit?ids.get(hit.object):null
      if(!incoming.includes(first)||hit.distance<.55)faults.push([name,lens.label,first,hit?.distance])
      if(hit)closest=Math.min(closest,hit.distance)
      count++
    }
  }
  console.log(suffix||'high',count,'vehicle rays. Nearest centre hit',closest.toFixed(3),'m.',faults.length,'failures')
  assert.deepEqual(faults,[])
}
