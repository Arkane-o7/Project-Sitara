import * as T from 'three/webgpu'
import type {Draft} from './airframe'
import type {VehicleModel} from './vehicle-model'

export type Preview={
  layout:Draft,source?:string,sourceStage?:number,key?:string,stage?:number,x:number,y:number
}
function matches(node:T.Object3D,key?:string,stage?:number){
  for(let p:T.Object3D|null=node;p;p=p.parent){
    if(stage!==undefined&&p.userData.unit===stage)return true
    if(key&&p.userData.slot===key)return true
  }
  return false
}

// A temporary assembly shares the true part fixtures. Never change the
// live materials, worker state or saved design while the mouse is down.
export function inHand(scene:T.Scene,canvas:HTMLCanvasElement){
  let held:Preview|undefined,ghost:VehicleModel|undefined,meshes=0
  const shared=new Map<T.Material,T.Material>()
  const hidden:T.Object3D[]=[]
  const bounds=new T.Box3(),centre=new T.Vector3(),size=new T.Vector3()
  const plane=new T.Plane(),ray=new T.Raycaster()
  const pointer=new T.Vector2(),axis=new T.Vector3(),where=new T.Vector3()
  function tint(mat:T.Material,snap:boolean){
    const copy=shared.get(mat)
    if(copy)return copy
    const m=mat.clone() as T.MeshStandardMaterial
    if(m.color)m.color.lerp(new T.Color(snap?0x6bfaca:0x8fd2ff),.35)
    if(m.emissive)m.emissive.set(snap?0x14795c:0x163b5a)
    m.transparent=true
    m.opacity=snap?.86:.78
    m.depthWrite=true
    shared.set(mat,m)
    return m
  }
  function reveal(){while(hidden.length)hidden.pop()!.visible=true}
  function end(){
    reveal()
    if(ghost){
      scene.remove(ghost.collection)
      for(const m of shared.values())m.dispose()
      shared.clear()
      ghost.dispose()
    }
    held=ghost=undefined
    meshes=0
  }
  function show(next:Preview,make:(draft:Draft)=>VehicleModel){
    if(held?.layout!==next.layout||held.key!==next.key){
      end()
      ghost=make(next.layout)
      // Separation shells and the deployed bus carrier are alternative
      // configurations of the same cargo. Only show the assembled shell.
      for(const [unit,group] of ghost.units)if(unit>=100)group.visible=false
      const snap=!!next.key
      ghost.collection.traverseVisible(o=>{
        if(!(o instanceof T.Mesh)||snap&&!matches(o,next.key,next.stage))return
        o.material=Array.isArray(o.material)?o.material.map(m=>tint(m,snap)):tint(o.material,snap)
        o.castShadow=false
        o.renderOrder=3
        meshes++
      })
      bounds.makeEmpty()
      ghost.collection.updateMatrixWorld(true)
      ghost.collection.traverseVisible(o=>{
        if(o instanceof T.Mesh){
          if(!o.geometry.boundingBox)o.geometry.computeBoundingBox()
          if(o.geometry.boundingBox)bounds.union(o.geometry.boundingBox.clone().applyMatrix4(o.matrixWorld))
        }
      })
      bounds.getCenter(centre)
      bounds.getSize(size)
      scene.add(ghost.collection)
    }
    held=next
  }
  function draw(camera:T.PerspectiveCamera,model:VehicleModel){
    reveal()
    if(!held||!ghost)return
    const base=model.collection
    const hide=(obj:T.Object3D)=>{
      if(!obj.visible)return
      hidden.push(obj)
      obj.visible=false
    }
    const overlay=ghost.collection
    if(held.key){
      hide(base)
      overlay.position.copy(base.position)
      return
    }
    if(held.sourceStage!==undefined){
      const unit=model.units.get(held.sourceStage)
      if(unit)hide(unit)
    }else if(held.source)base.traverse(o=>{if(o.userData.slot===held!.source)hide(o)})
    const w=canvas.clientWidth,h=canvas.clientHeight
    camera.updateMatrixWorld()
    camera.getWorldDirection(axis)
    const pivot=base.position.clone()
    pivot.y+=model.top*.5
    plane.setFromNormalAndCoplanarPoint(axis,pivot)
    pointer.set(held.x*2/w-1,1-held.y*2/h)
    ray.setFromCamera(pointer,camera)
    if(!ray.ray.intersectPlane(plane,where))return
    // Float nearer the eye so a loose part does not pass behind the
    // rocket. Clamp its projected size for very long motors and closeups.
    const distance=Math.abs(plane.distanceToPoint(camera.position))
    const metresPerPixel=2*distance*Math.tan(camera.fov*Math.PI/360)/h
    const display=document.getElementById('bayViewport')!.getBoundingClientRect()
    const footprint=Math.max(1,size.x,size.y,size.z)
    const scale=T.MathUtils.clamp(footprint/metresPerPixel,Math.min(68,display.height*.4),
      Math.min(display.height*.51,display.width*.58))*metresPerPixel/footprint*.74
    overlay.scale.setScalar(scale)
    overlay.position.copy(camera.position).lerp(where,.74).addScaledVector(centre,-scale)
  }
  return {show,end,draw,fit:()=>held?.key&&ghost?{draft:held.layout,model:ghost}:undefined,
    inspect:()=>held?{meshes,exposedShells:[100,101,102].filter(id=>ghost?.units.get(id)?.visible).length,snapped:!!held.key,part:held.key,stage:held.stage,x:held.x,y:held.y}:undefined}
}
