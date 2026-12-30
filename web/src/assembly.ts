import {cover} from './cover'
import {finishAssembly} from './finishes'
import * as T from 'three/webgpu'
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js'
import { file } from './platform'
import {atRest} from './ground'
import type {Habitat,Snapshot} from './pilot'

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

const pack=(name:'vehicle'|'pad',low:boolean)=>new GLTFLoader()
  .loadAsync('/'+name+(low?'-low':'')+'.glb').then(g=>g.scene)

function prepare(root:T.Group,parts:Map<string,Part>,objects:Map<string,T.Object3D>,low:boolean){
  for(const item of root.children){
    const p=parts.get(item.userData.part)
    if(!p||objects.has(p.id))throw Error('Unexpected part '+item.userData.part)
    objects.set(p.id,item)
    if(item.position.distanceTo(local(p.pivot_enu))>1e-5)throw Error('Invalid pivot '+p.id)
    // Entry from a flight start leaves the crane parked inside the hall.
    if(!atRest(p.id))item.visible=false
    item.traverse(child=>{
      if(child instanceof T.Mesh) {
        child.userData.part=p.id
        child.userData.surface=partOf(child,'surface')
        const pane=p.id==='LIFT'&&child.userData.surface==='glazing'
        child.castShadow=child.receiveShadow=!pane
        if(pane){
          if(!child.material.transparent)throw Error('Missing lift glazing')
          child.material.depthWrite=false
          child.material.side=T.FrontSide
        }
      }
    })
  }
  finishAssembly(root,low)
}

// The builder can fit the complete vehicle while the launch site is in transit.
export async function loadVehicle(low:boolean){
  const [ship,manifest]=await Promise.all([
    pack('vehicle',low),file('/assembly.json').then(r=>r.json() as Promise<{parts:Part[]}>)
  ])
  const parts=new Map(manifest.parts.map(p=>[p.id,p]))
  const objects=new Map<string,T.Object3D>()
  prepare(ship,parts,objects,low)
  for(const id of ['HS.1','HS.2','LC','CY','ES','CM','SM']){
    if(!objects.has(id))throw Error('Missing vehicle part '+id)
  }
  for(const id of ['ES','CM']){
    const outer=id==='ES'
    objects.get(id)!.traverse(o=>{
      if(o instanceof T.Mesh&&o.userData.surface==='hatch'&&
         o.material.name===(outer?'finish.ceramic':'finish.chalk')){
        o.material=cover(o.material,o.geometry,outer,low)
      }
    })
  }
  return {ship,parts,objects}
}

export async function loadAssembly(low:boolean,vehicle=loadVehicle(low)){
  const [{ship,parts,objects:body},pad]=await Promise.all([vehicle,pack('pad',low)])
  const objects=new Map(body)
  prepare(pad,parts,objects,low)
  for(const id of parts.keys()){
    if(id!=='CAL'&&!objects.has(id))throw Error('Missing part '+id)
  }
  return {ship,pad,parts,objects}
}
export type Assembly = Awaited<ReturnType<typeof loadAssembly>>

// Each moving GLB node may have multiple material children. The pilot
// supplies rigid poses relative to the fixed parent datum in metres.
export function wingRig(service:T.Object3D){
  const rig=surfaces(service,'wing',i=>'wing'+'LR'[Math.floor(i/6)]+i%6)
  return {...rig,apply:(h:Habitat)=>rig.apply(h.wings,h.deployed,h.hinge)}
}
export function gridRig(tower:T.Object3D){
  const rig=surfaces(tower,'grid',i=>'grid'+Math.floor(i/3)+'abc'[i%3])
  return {...rig,apply:(e:Snapshot['escape'])=>rig.apply(e?.panels??[],e?.grids??0,0)}
}
function surfaces(parent:T.Object3D,prefix:string,id:(i:number)=>string){
  parent.updateWorldMatrix(true,true)
  const nodes=parent.children.filter(c=>c.userData.surface?.startsWith(prefix))
    .sort((a,b)=>a.userData.surface<b.userData.surface?-1:1)
  if(nodes.length!==12||nodes.some((c,i)=>c.userData.surface!==id(i)))
    throw Error('Incomplete moving layers on '+parent.userData.part)
  const boxes=nodes.map(c=>new T.Box3().setFromObject(c,true).applyMatrix4(c.matrixWorld.clone().invert()))
  let lastTravel=-1,lastAngle=0
  const envelope=new T.Box3(),scratch=new T.Box3()
  function apply(poses:Habitat['wings'],travel:number,angle:number){
    if(travel===lastTravel&&angle===lastAngle)return false
    if(poses.length!==((travel||angle)?nodes.length:0))throw Error('Incomplete poses on '+parent.userData.part)
    lastTravel=travel
    lastAngle=angle
    envelope.makeEmpty()
    nodes.forEach((c,i)=>{
      const pose=poses[i]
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
        min:bounds.min.toArray(),max:bounds.max.toArray(),visible:c.visible&&parent.visible}
    })
  }
  return {apply,envelope,boxes,report}
}

// Traverse the actual imported buffers, including glTF node transforms.
// Used in the engineering lab before any exploded displacement.
export function measure(model:Assembly) {
  const bounds=new T.Box3()
  let capsuleRadius=0,capsuleBase=Infinity,capsuleTop=-Infinity
  const upperEngine={exit:Infinity,throat:Infinity,lip:0,bore:Infinity,sideExit:Infinity}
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
        if(id==='CY'&&obj.userData.surface==='bell'){
          const radius=Math.hypot(v.x,v.z)
          upperEngine.throat=Math.min(radius,upperEngine.throat)
          if(v.y<upperEngine.exit-1e-5){
            upperEngine.exit=v.y
            upperEngine.bore=upperEngine.lip=radius
          }else if(Math.abs(v.y-upperEngine.exit)<1e-5){
            upperEngine.bore=Math.min(upperEngine.bore,radius)
            upperEngine.lip=Math.max(upperEngine.lip,radius)
          }
        }
        if(id==='CY'&&obj.userData.surface==='turbine')upperEngine.sideExit=Math.min(v.y,upperEngine.sideExit)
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
      if (!['LPS.masts','LPS.leads','LPS.foundations','YARD.lawn','RAIL.head',
        'SVAB.cladding','SVAB.column','SVAB.runway','VAB.cladding'].includes(key))return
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
  return {ground,height:bounds.getSize(v).y,motors,upperEngine,capsule:{diameter:2*capsuleRadius,base:capsuleBase,top:capsuleTop}}
}
