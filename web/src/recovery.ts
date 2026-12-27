import * as T from 'three/webgpu'
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js'
import type {Frame} from './coordinates'

// The shared simulation exports live inertial poses. Never infer boat
// position from a sighting, a search target, or the capsule ground track.
export async function recoveryAssets(low:boolean) {
  const {scene}=await new GLTFLoader().loadAsync(low?'/recovery-low.glb':'/recovery.glb')
  const parts=new Map<string,T.Object3D>()
  for(const p of scene.children){
    const id=p.userData.part as string
    if(!id?.startsWith('REC.')||parts.has(id))throw Error('Invalid recovery model')
    parts.set(id,p)
    p.visible=false
    p.traverse(o=>{
      if(o instanceof T.Mesh) {
        o.castShadow=!low
        o.receiveShadow=true
      }
    })
  }
  const update=(frame:Frame)=>{
    const view=frame.s.recovery?.view
    for(const p of parts.values())p.visible=false
    if(!view)return
    for(const actor of view.poses){
      const p=parts.get(actor.id)
      if(!p)throw Error('Missing recovery part '+actor.id)
      p.position.copy(frame.point(actor.r))
      p.quaternion.copy(frame.orientation(actor.q))
      p.visible=true
    }
  }
  const report=()=>[...parts].filter(([,part])=>part.visible).map(([id,part])=>({
    id,position:part.position.toArray(),rotation:part.quaternion.toArray()
  }))
  return {scene,update,report}
}
