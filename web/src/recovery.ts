import {boatLight} from './boat-light'
import {finishAssembly} from './finishes'
import * as T from 'three/webgpu'
import {animateSuit} from './crew-life'
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js'
import {visor} from './visor'
import {rotation,type Frame} from './coordinates'
import type {BodyPose} from './pilot'

const helmetView=['REC.Suit','REC.Head']
const upperBody=[...helmetView,'REC.ForeL','REC.ForeR','REC.UpperL','REC.UpperR']

// Start the transfer with the other site resources. Wait for the cabin
// reflection before binding crew materials to the downloaded model.
export function recoveryModel(low:boolean){
  return new GLTFLoader().loadAsync(low?'/recovery-low.glb':'/recovery.glb')
}

// The shared simulation exports live inertial poses. Never infer boat
// position from a sighting, a search target, or the capsule ground track.
export async function recoveryAssets(low:boolean,reflection:T.Texture,model=recoveryModel(low)) {
  const {scene}=await model
  finishAssembly(scene,low)
  const parts=new Map<string,T.Object3D>()
  const lenses=new Map<T.Object3D,ReturnType<typeof visor>>()
  const handover=new T.Group(),power=low?10:16
  let work:T.SpotLight
  let fill:T.PointLight|undefined
  for(const p of scene.children){
    const id=p.userData.part as string
    if(!id?.startsWith('REC.')||parts.has(id))throw Error('Invalid recovery model')
    parts.set(id,p)
    if(id==='REC.Ship'){
      // Positions correspond to the strips in well_deck.py. Group rows
      // to bound fragment-lighting cost, particularly on integrated GPUs.
      for(const row of low?[1,6]:[1,5,9])for(const side of [-1,1]){
        const light=new T.PointLight(0xfff3dc,low?56:41,low?18:14)
        light.position.set(side*6.192,4.19,-(row+.5)*51.2064/12)
        p.add(light)
      }
    }
    // One downward work light for the handover. The deck is outside the
    // sun's shadow under the ship roof. Keep the source in the bay.
    if(id==='REC.Landing'){
      const key=new T.SpotLight(0xfff7ec,0,5.5,1.05,.65)
      work=key
      key.position.set(-1.24,4.04,-2.86)
      key.target.position.set(0,1.86,-4.1)
      if(!low){
        // Cool spill from the far bank defines the chair and suit edges.
        fill=new T.PointLight(0xc2dfff,0,3.8,2)
        fill.position.set(1.33,3.55,-5.05)
        handover.add(fill)
        key.castShadow=true
        key.shadow.mapSize.set(1024,1024)
        key.shadow.camera.near=.15
        key.shadow.normalBias=.0035
        key.shadow.bias=-.00015
      }
      handover.add(key,key.target)
    }
    p.visible=false
    p.traverse(o=>{
      if(o instanceof T.Mesh) {
        if(o.userData.surface==='optics'){
          const lens=visor(reflection)
          o.material=lens.material
          lenses.set(p,lens)
          return
        }
        o.castShadow=!low||id==='REC.Ship'||id==='REC.Gate'
        o.receiveShadow=true
      }
    })
  }
  handover.visible=false
  scene.add(handover)
  const landing=parts.get('REC.Landing')!
  const search=boatLight(parts.get('REC.Boat')!,parts.get('REC.Swimmer')!,low)
  const update=(frame:Frame,seat:number,installed?:readonly BodyPose[])=>{
    const view=frame.s.recovery?.view
    for(const p of parts.values())p.visible=false
    handover.visible=false
    if(!view&&!installed){search.update(frame);return false}
    // At handover the core supplies every joint in ECI. The static crew
    // attachment must give up ownership together, including on reverse seek.
    const seated=installed&&!view?.poses.some(a=>a.id==='REC.Suit1')?installed:undefined
    const hiddenInSeat=frame.s.mobility?.seat===seat?helmetView:upperBody
    function place(actor:BodyPose,attached:boolean){
      const p=parts.get(actor.id)
      if(!p)throw Error('Missing recovery part '+actor.id)
      animateSuit(actor.id,p,frame.s)
      p.position.copy(attached?frame.shipPoint(actor.r):frame.point(actor.r))
      if(attached)p.quaternion.copy(frame.ship).multiply(rotation(actor.q))
      else p.quaternion.copy(frame.orientation(actor.q))
      // The selected cabin camera sits inside its own helmet.
      p.visible=!seat||!hiddenInSeat.some(prefix=>actor.id===prefix+seat)
      if(actor.id==='REC.Ship'){
        const close=p.position.lengthSq()<130*130
        for(const child of p.children)if(child instanceof T.PointLight)child.visible=close
      }
    }
    if(view)for(const actor of view.poses)place(actor,false)
    if(seated){
      const m=frame.s.mobility
      for(const actor of seated)if(!m||!actor.id.endsWith(String(m.seat)))place(actor,true)
      if(m)for(const actor of m.poses)place(actor,true)
    }
    search.update(frame)
    const ship=parts.get('REC.Ship')!
    // Once the boat beam is off, keep one lighting layout
    // through drainage, equalisation and extraction. Only the real
    // platform pose can turn on the fixtures or update their shadows.
    const placed=landing.visible
    handover.visible=placed||!!(ship.visible&&frame.s.recovery?.well.start&&search.beam.intensity===0)
    handover.position.copy(placed?landing.position:ship.position)
    handover.quaternion.copy(placed?landing.quaternion:ship.quaternion)
    work.intensity=placed?power:0
    work.shadow.autoUpdate=placed
    if(fill)fill.intensity=placed?5.6:0
    for(const [suit,lens] of lenses)if(suit.visible){
      if(seated)lens.cabin(suit,frame)
      else lens.update(suit,ship,work)
    }
    return handover.visible
  }
  const report=()=>[...parts].filter(([,part])=>part.visible).map(([id,part])=>({
    id,position:part.position.toArray(),rotation:part.quaternion.toArray()
  }))
  // Reduce the unoccluded sky contribution as the camera goes under
  // the well roof. Fade back out when the director pulls away.
  const shelter=(eye:T.Vector3)=>{
    const deck=parts.get('REC.Landing')
    if(!deck?.visible)return 0
    const centre=new T.Vector3(0,2,-4).applyQuaternion(deck.quaternion).add(deck.position)
    return 1-T.MathUtils.smoothstep(eye.distanceTo(centre),6,12)
  }
  return {scene,update,report,shelter,parts,search}
}
