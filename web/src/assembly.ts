import * as T from 'three/webgpu'
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js'
import { file } from './platform'
import type {Habitat} from './pilot'

type Triple = [number,number,number]
export type Part = {
  id:string, label:string, pivot_enu:Triple, bounds_enu:[Triple,Triple],
  provenance:string[], sockets:Record<string,Triple>, layers:string[]
}
export const local = ([e,n,u]:Triple) => new T.Vector3(e,u,-n)
export const vector = (v:T.Vector3) => v.toArray().map(x=>+x.toFixed(6))
export const partOf = (obj:T.Object3D|null, name='part'):string => {
  while(obj && !obj.userData[name]) obj=obj.parent
  return obj?.userData[name] ?? ''
}

export async function loadAssembly(low:boolean) {
  const loader = new GLTFLoader()
  const pack = (name:string) => loader.loadAsync('/'+name+(low ? '-low' : '')+'.glb').then(g=>g.scene)
  const [ship, pad, manifest] = await Promise.all([
    pack('vehicle'),pack('pad'),file('/assembly.json').then(r=>r.json() as Promise<{parts:Part[]}>)
  ])
  const objects = new Map<string,T.Object3D>()
  for(const p of [...ship.children,...pad.children]) objects.set(p.userData.part,p)
  const parts = new Map(manifest.parts.map(p=>[p.id,p]))
  for(const p of manifest.parts) {
    if(p.id==='CAL') continue
    const item=objects.get(p.id)
    if(!item || item.position.distanceTo(local(p.pivot_enu))>1e-5) throw Error('Invalid pivot '+p.id)
    item.traverse(child=>{
      if(child instanceof T.Mesh) {
        child.castShadow=child.receiveShadow=true
        child.userData.part=p.id
        child.userData.surface=partOf(child,'surface')
      }
    })
  }
  return {ship,pad,parts,objects}
}
export type Assembly = Awaited<ReturnType<typeof loadAssembly>>

// A layer can contain several material primitives. Apply the rigid pose
// to their common GLB node once, relative to the service module datum.
export function wingRig(service:T.Object3D) {
  service.updateWorldMatrix(true,true)
  const nodes=service.children.filter(c=>/^wing[LR][0-5]$/.test(c.userData.surface))
    .sort((a,b)=>a.userData.surface<b.userData.surface?-1:1)
  if(nodes.length!==12||nodes.some((c,i)=>c.userData.surface!=='wing'+'LR'[Math.floor(i/6)]+i%6))
    throw Error('Missing array hinge or leaf in the service module')
  const boxes=nodes.map(c=>new T.Box3().setFromObject(c,true).applyMatrix4(c.matrixWorld.clone().invert()))
  let lastTravel=-1,lastAngle=0
  const envelope=new T.Box3(),scratch=new T.Box3()
  function apply(h:Habitat){
    if(h.deployed===lastTravel&&h.hinge===lastAngle)return false
    if(h.wings.length&&h.wings.length!==nodes.length)throw Error('Incomplete solar array poses')
    lastTravel=h.deployed
    lastAngle=h.hinge
    envelope.makeEmpty()
    nodes.forEach((c,i)=>{
      const pose=h.wings[i]
      if(pose){
        const [x,y,z]=pose.offset,[w,a,b,d]=pose.rotation
        c.position.set(x,z,-y)
        c.quaternion.set(a,d,-b,w)
      }else{
        c.position.set(0,0,0)
        c.quaternion.identity()
      }
      c.updateMatrix()
      envelope.union(scratch.copy(boxes[i]).applyMatrix4(c.matrix))
    })
    return true
  }
  function report(camera:T.Camera){
    const clip=new T.Matrix4().multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse)
    return nodes.map((c,i)=>{
      const {x,y,z}=c.position,q=c.quaternion
      const bounds=boxes[i].clone().applyMatrix4(clip.clone().multiply(c.matrixWorld))
      return {id:c.userData.surface,pose:[x,-z,y,q.w,q.x,-q.z,q.y],
        min:bounds.min.toArray(),max:bounds.max.toArray(),visible:c.visible&&service.visible}
    })
  }
  return {apply,envelope,report}
}

// Traverse the actual imported buffers, including glTF node transforms.
// Used in the engineering lab before any exploded displacement.
export function measure(model:Assembly) {
  const bounds=new T.Box3()
  let capsuleRadius=0,capsuleBase=Infinity,capsuleTop=-Infinity
  const motors:Record<string,{center:number,size:number[],tip:number}>={}
  const v=new T.Vector3()
  model.ship.updateMatrixWorld(true)
  for(const root of model.ship.children){
    const id=partOf(root)
    const shell=new T.Box3(), crown=new T.Box3()
    root.traverse(obj=>{
      if(!(obj instanceof T.Mesh))return
      const pos=obj.geometry.getAttribute('position')
      for(let i=0;i<pos.count;i++){
        v.fromBufferAttribute(pos,i).applyMatrix4(obj.matrixWorld)
        bounds.expandByPoint(v)
        if(id==='CM'){
          capsuleRadius=Math.max(capsuleRadius,Math.hypot(v.x,v.z))
          capsuleBase=Math.min(capsuleBase,v.y)
          capsuleTop=Math.max(capsuleTop,v.y)
        }
        if(obj.userData.surface==='shell')shell.expandByPoint(v)
        if(obj.userData.surface==='crown'&&v.y>25.7499)crown.expandByPoint(v)
      }
    })
    if(id.startsWith('HS.'))motors[id]={
      center:shell.getCenter(v).x,size:vector(shell.getSize(v)),tip:crown.getCenter(v).x
    }
  }
  const ground:Record<string,number[]>={}
  model.pad.updateMatrixWorld(true)
  for (const root of model.pad.children) {
    const id=partOf(root)
    root.traverse(obj=>{
      if(!(obj instanceof T.Mesh))return
      const key=id+'.'+partOf(obj,'surface')
      if (!['LPS.masts','LPS.leads','LPS.foundations','YARD.lawn'].includes(key))return
      const range=ground[key]??=[Infinity,Infinity,Infinity,-Infinity,-Infinity,-Infinity]
      const pos=obj.geometry.getAttribute('position')
      for (let i=0;i<pos.count;i++) {
        v.fromBufferAttribute(pos,i).applyMatrix4(obj.matrixWorld)
        for(let a=0;a<3;a++) {
          range[a]=Math.min(range[a],v.getComponent(a))
          range[a+3]=Math.max(range[a+3],v.getComponent(a))
        }
      }
    })
  }
  return {ground,height:bounds.getSize(v).y,motors,capsule:{diameter:2*capsuleRadius,base:capsuleBase,top:capsuleTop}}
}
