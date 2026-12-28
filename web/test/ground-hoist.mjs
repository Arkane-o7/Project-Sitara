// Verify the runtime crane in both directions. With --pivots the source
// recipe supplies only roots. Pass the pad asset folder to check the GLBs.
import {readFile} from 'node:fs/promises'
import {join} from 'node:path'
import assert from 'node:assert/strict'
import {Group,Quaternion,Vector3} from 'three'
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js'
import {groundMotion} from '../src/ground.ts'

const [frameFile,fixture,source]=process.argv.slice(2)
const json=async path=>JSON.parse(await readFile(path,'utf8'))
const frames=Object.values(await json(frameFile))
const {pivots,level}=await json(fixture)
assert.equal(Object.keys(level).length,3)
assert.equal(Object.keys(pivots).length,10)
const local=([x,y,z])=>new Vector3(x,z,-y)
const up=new Vector3(0,1,0)
const origin=new Quaternion()
function near(a,b,label,tol=.00008){
  const d=a.distanceTo(b)
  assert.ok(d<tol,label+' off by '+d+' m')
}
async function load(suffix){
  if(source==='--pivots'){
    const pad=new Group()
    function add(id,point){
      const o=new Group()
      o.userData.part=id
      o.position.copy(local(point))
      pad.add(o)
    }
    for(const [id,point] of Object.entries({...pivots,...level}))add(id,point)
    for(const {id} of frames[0].yard.poses)add(id,[0,0,0])
    return pad
  }
  const bytes=await readFile(join(source,'pad'+suffix+'.glb'))
  return (await new GLTFLoader().parseAsync(bytes.buffer.slice(
    bytes.byteOffset,bytes.byteOffset+bytes.byteLength),'')).scene
}
function section(o){
  const endpoints=[]
  o.traverse(child=>{
    if(!child.isMesh||child.userData.surface!=='wire')return
    const p=child.geometry.getAttribute('position')
    for(let i=0;i<p.count;i++){
      const v=new Vector3().fromBufferAttribute(p,i)
      assert.ok(Math.min(Math.abs(v.y),Math.abs(v.y-8.26))<.00002)
      endpoints.push(v)
    }
  })
  assert.ok(endpoints.length>=16*2*6)
  return endpoints
}
for(const suffix of (source==='--pivots'?['recipe']:['-low',''])){
  const pad=await load(suffix)
  const objects=new Map(pad.children.map(o=>[o.userData.part,o]))
  const drive=groundMotion({objects,parts:new Map()})
  const wires=objects.get('HOIST.FALL')
  if(!wires)throw Error('Pad needs HOIST.FALL '+suffix)
  const points=suffix==='recipe'?[new Vector3(),new Vector3(0,8.26,0)]:section(wires)
  const bridge=objects.get('HOIST.BRIDGE')
  const hook=objects.get('HOIST.HOOK')
  const witness=new Vector3(.43,-.19,.57)
  let lifted=0,parked=0
  function verify(s){
    drive.pad(s)
    pad.rotation.y=s.railYaw??0
    pad.updateMatrixWorld(true)
    const running=s.yard?.hoist
    const poses=new Map(running?.map(p=>[p.id,p]))
    for(const [id,pivot] of Object.entries(pivots)){
      const o=objects.get(id)
      const pose=poses.get(id)
      assert.equal(o.visible,!!pose||!id.startsWith('HOIST.SLING.'),id)
      if(!o.visible)continue
      const at=local(pivot)
      const q=origin.clone()
      const point=witness.clone()
      if(pose){
        at.add(local(pose.offset))
        point.y*=pose.stretch
        const [w,x,y,z]=pose.rotation
        q.set(x,z,-y,w)
      }
      near(o.position,at,id)
      const target=point.applyQuaternion(q).add(at).applyQuaternion(pad.quaternion)
      near(o.localToWorld(witness.clone()),target,id+' turned')
    }
    for(const [id,pivot] of Object.entries(level)){
      const deck=objects.get(id)
      near(deck.position,local(pivot),id)
      const joint=s.yard?.platforms?.find(p=>p.id===id)
      const [w,x,y,z]=joint?.rotation??[1,0,0,0]
      const q=new Quaternion(x,z,-y,w)
      const target=witness.clone().applyQuaternion(q).add(local(pivot)).applyQuaternion(pad.quaternion)
      near(deck.localToWorld(witness.clone()),target,id+' at hinge')
    }
    // Every actual wire vertex must remain in its sheave plane. The lower
    // set moves with the block. The upper set remains fixed to the trolley.
    for(const p of points){
      const v=p.clone()
      const device=p.y>1?bridge:hook
      v.y=p.y>1?88.26:0
      near(wires.localToWorld(p.clone()),device.localToWorld(v),'endpoint',.00016)
    }
    if(running){
      const goal=local(s.yard.offset)
      if(s.yard.step===1)goal.add(new Vector3(3.92,0,0).applyAxisAngle(up,s.yard.yaw))
      near(bridge.localToWorld(new Vector3(0,7,0)),goal,'carriage')
      lifted++
    }else{
      assert.equal(wires.scale.y,1)
      parked++
    }
  }
  for(const s of [...frames,...frames.toReversed()])verify(s)
  verify({plug:0})
  verify(frames[0])
  verify({plug:0})
  console.log(suffix||'high',lifted,'active,',parked,'stowed,',points.length,'wire points per state')
}
