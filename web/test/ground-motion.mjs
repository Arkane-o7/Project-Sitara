// No browser or GPU. Import the actual pad and vehicle and exercise the runtime
// motion code across saves, reversed progress and the ordinary pad shortcut.
import assert from 'node:assert/strict'
import {readFile} from 'node:fs/promises'
import {join} from 'node:path'
import {Quaternion,Vector3} from 'three'
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js'
import {groundMotion} from '../src/ground.ts'

const [framesPath,assetPath]=process.argv.slice(2)
const json=async file=>JSON.parse(await readFile(file,'utf8'))
const frames=Object.values(await json(framesPath))
const parts=new Map((await json(join(assetPath,'assembly.json'))).parts.map(p=>[p.id,p]))
async function load(file){
  const b=await readFile(join(assetPath,file+'.glb'))
  const scene=await new GLTFLoader().parseAsync(b.buffer.slice(b.byteOffset,b.byteOffset+b.byteLength),'')
  return scene.scene
}
function close(a,b,label){
  const dist=a.distanceTo(b)
  assert.ok(dist<1e-6,label+' off by '+dist+' m')
}
const local=([x,y,z])=>new Vector3(x,z,-y)
const orient=([w,x,y,z])=>new Quaternion(x,z,-y,w)
const up=new Vector3(0,1,0)
const witness=new Vector3(.68,.29,-.55)
for(const suffix of ['-low','']){
  const pad=await load('pad'+suffix)
  const ship=await load('vehicle'+suffix)
  const objects=new Map([...pad.children,...ship.children].map(o=>[o.userData.part,o]))
  const rest=new Map([...objects].map(([id,o])=>[id,o.position.clone()]))
  const drive=groundMotion({parts,objects})
  let count=0
  for(const s of [...frames,...frames.toReversed()]){
    const y=s.yard
    const shipQ=new Quaternion().setFromAxisAngle(up,y.yaw)
    drive.pad(s)
    pad.quaternion.setFromAxisAngle(up,s.railYaw)
    pad.updateMatrixWorld(true)
    for(const pose of y.poses){
      const o=objects.get(pose.id)
      assert.ok(o.visible,pose.id)
      const q=orient(pose.rotation)
      const pivot=local(parts.get(pose.id).pivot_enu).applyQuaternion(q).add(local(pose.offset))
      close(o.position,pivot,pose.id)
      if(pose.id==='T0')q.multiply(new Quaternion().setFromAxisAngle(new Vector3(1,0,0),-118*Math.PI/180*s.plug))
      const target=pivot.add(witness.clone().applyQuaternion(q)).applyQuaternion(pad.quaternion)
      close(o.localToWorld(witness.clone()),target,pose.id+' witness')
      count++
    }
    for(const id of ['SLP','SVAB','RAIL','SERVICE'])close(objects.get(id).position,rest.get(id),id)
    for(const p of s.parts){
      const o=objects.get(p.id)
      assert.equal(drive.stack(s,p,shipQ),true)
      assert.equal(o.visible,!!(p.attached||p.suspended),p.id)
      if(o.visible){
        const aim=local(parts.get(p.id).pivot_enu).sub(local(s.com))
        if(p.suspended)aim.add(local(y.delta))
        close(o.position,aim.applyQuaternion(shipQ),p.id)
      }
    }
  }
  drive.pad({plug:0})
  for(const {id} of frames[0].yard.poses){
    const o=objects.get(id)
    assert.equal(o.visible,!/^(CARRIER|AXLE|JACK|TRUCK)/.test(id),id)
    close(o.position,rest.get(id),id+' reset')
    assert.equal(o.quaternion.angleTo(new Quaternion()),0,id)
  }
  console.log(suffix||'high',count,'pad poses. Suspended loads, visibility, reverse seeks and reset passed.')
}
