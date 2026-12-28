// Ray tests against the actual exported pad, machinery and stack. No renderer.
// Compare in the pad frame, where the assembly and launch axes differ.
import assert from 'node:assert/strict'
import {readFile} from 'node:fs/promises'
import {join} from 'node:path'
import {DoubleSide,Quaternion,Raycaster,Vector3} from 'three'
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js'
import {groundMotion} from '../src/ground.ts'

const [framesPath,assetPath,quality]=process.argv.slice(2)
const json=async file=>JSON.parse(await readFile(file,'utf8'))
const frames=Object.entries(await json(framesPath)).filter(([,s])=>s.yard.live)
const parts=new Map((await json(join(assetPath,'assembly.json'))).parts.map(p=>[p.id,p]))
const local=([x,y,z])=>new Vector3(x,z,-y)
const up=new Vector3(0,1,0)
const cast=new Raycaster()
async function load(file){
  const b=await readFile(join(assetPath,file+'.glb'))
  const scene=(await new GLTFLoader().parseAsync(b.buffer.slice(b.byteOffset,b.byteOffset+b.byteLength),'')).scene
  scene.traverse(o=>{if(o.isMesh)o.material.side=DoubleSide})
  return scene
}
for(const suffix of (quality?[quality==='low'?'-low':'']:['-low',''])){
  const pad=await load('pad'+suffix),ship=await load('vehicle'+suffix)
  const objects=new Map([...pad.children,...ship.children].map(o=>[o.userData.part,o]))
  const ids=new Map()
  for(const [name,o] of objects)o.traverse(p=>ids.set(p,name))
  const drive=groundMotion({parts,objects})
  const blocked=[],stats={}
  let count=0
  for(const [id,s] of frames){
    const y=s.yard
    assert.equal(y.views?.length,3,id+' needs three cameras')
    assert.equal(new Set(y.views.map(v=>v.label)).size,3)
    const shipQ=new Quaternion().setFromAxisAngle(up,y.yaw-s.railYaw)
    const stack=local(y.offset).applyAxisAngle(up,-s.railYaw)
    const inPad=p=>local(p).applyQuaternion(shipQ).add(stack)
    drive.pad(s)
    objects.get('ARM').rotation.y=s.arm*Math.PI/2
    objects.get('UMB').rotation.y=-s.umbilical*Math.PI/2
    for(const p of s.parts)drive.stack(s,p,shipQ)
    ship.position.copy(inPad(s.com))
    pad.updateMatrixWorld(true)
    ship.updateMatrixWorld(true)
    const visible=Array.from(objects.values()).filter(o=>o.visible)
    for(const [n,v] of y.views.entries()){
      const eye=inPad(v.eye),aim=inPad(v.aim)
      if(v.label==='High bay'){
        // A clear centre does not establish the seated stack is visible.
        // Sample its full height while the seven doors and jacks move.
        for(const z of [1,5,10,15,20,24,27,30,34,38,42,46,50]){
          const point=inPad([0,0,z])
          cast.far=point.distanceTo(eye)+2
          cast.set(eye,point.sub(eye).normalize())
          const hit=cast.intersectObjects(visible,true)[0]
          const key=hit?ids.get(hit.object):'sky'
          if(!s.parts.some(p=>p.attached&&p.id===key))
            blocked.push([id,n,v.label,'height',z,key])
        }
      }
      const depth=eye.distanceTo(aim)
      assert.ok(depth>2&&v.vertical>=12&&v.vertical<=96,id+' '+JSON.stringify(v))
      cast.set(eye,aim.sub(eye).normalize())
      cast.far=depth+4
      const hit=cast.intersectObjects(visible,true)[0]
      const first=hit?ids.get(hit.object):'sky'
      const left=hit?depth-hit.distance:0
      ;(stats[v.label]??=new Set()).add(first)
      if(process.env.SIGHT_TRACE)console.log(id,n,v.label,first,hit?.distance.toFixed(3),left.toFixed(3))
      const wall=first==='SVAB'||first==='VAB'||first.startsWith('HSD')
      const subject=y.segment===1?s.parts.some(p=>p.suspended&&p.id===first):
        v.label==='High bay'?s.parts.some(p=>p.attached&&p.id===first):
        v.label==='Bogie'?/^(TRUCK0|AXLE0.)$/.test(first):
        v.label==='Service arm'?first==='UMB':
        v.label==='Ground leads'?first==='T0':
        v.label==='Liquid core'?first==='LC':
        v.label==='Upper stage'?first==='CY':true
      const obstacle=!subject||hit?.distance<.55||wall&&left>1.2||first==='LPS'&&left>6
      if(obstacle)blocked.push([id,n,v.label,first,hit?.distance.toFixed(2),left.toFixed(2)])
      count++
    }
  }
  for(const [view,hits] of Object.entries(stats))console.log(view,Array.from(hits).join(' '))
  if(blocked.length)console.log(blocked.map(r=>r.join(' ')).join('\n'))
  assert.equal(blocked.length,0,'Occluded or unsafe sightlines')
  console.log('Sightlines',suffix||'high',count,'at',frames.length,'live snapshots.')
}
