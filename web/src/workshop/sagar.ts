import * as T from 'three/webgpu'
import type {Assembly} from '../assembly'
import {suspension,type FabricLibrary} from '../fabric'
import {entryLight,type EntryLibrary} from '../entry-light'
import {ocean,type OceanLibrary} from '../ocean'
import {recovery} from '../history/canopies'
import type {V3} from '../pilot'
import type {State} from './vehicle'

type Transform=(v:V3)=>T.Vector3

export function relative(s:State):V3{
  const omega=s.world>0?s.rotation/s.world:0
  return [s.v[0]+omega*s.r[1]-s.wind[0],s.v[1]-omega*s.r[0]-s.wind[1],s.v[2]-s.wind[2]]
}

export function sagar(assets:Assembly,lib:OceanLibrary&EntryLibrary&FabricLibrary,ripple:T.Texture,weather:T.Texture,low:boolean){
  const root=new T.Group()
  const cm=assets.objects.get('CM')!.clone()
  cm.visible=true
  const rig=recovery(low,false,true)
  const sea=ocean(lib,ripple,low,weather)
  const plasma=entryLight(lib,cm,low,ripple)
  const cloth=suspension(lib,low)
  root.add(cm,rig.root,sea.mesh,sea.impact,cloth.group)
  function place(s:State,ship:T.Quaternion,vector:Transform){
    const c=s.capsule!
    cm.quaternion.copy(ship)
    cm.position.set(0,-s.centre,0).applyQuaternion(ship)
    rig.place({...s,...c,dragTick:c.drogues,mainTick:c.mains},cm,vector,s.world)
  }
  function focus(s:State,camera:T.PerspectiveCamera,mode:string,vector:Transform,zoom:number,az:number,el:number){
    const c=s.capsule!
    const up=vector(s.r).normalize()
    const forward=vector(s.v).projectOnPlane(up).normalize()
    const right=forward.clone().cross(up)
    const sun=vector(s.sun)
    // Ease from the whole rig to the approaching shield before cutaway.
    // The camera keeps moving continuously as the rig departs.
    const track=mode==='track'
    const reveal=track?1:T.MathUtils.smoothstep(s.height-c.level,10,86)
    const full=rig.scale.height*reveal
    const span=4.4+full
    const mounted=mode==='mounted'
    const low=s.height-c.level<2000
    camera.near=mounted?.025:.09
    camera.far=62000
    if(mounted){
      const corner=new T.Vector3(1.45,1.67,.24).applyQuaternion(cm.quaternion).add(cm.position)
      const look=full>0?new T.Vector3(.065,1,0):new T.Vector3(.12,-1,-.37)
      look.applyQuaternion(cm.quaternion)
      camera.up.set(1,0,0).applyQuaternion(cm.quaternion)
      camera.position.copy(corner)
      camera.lookAt(corner.clone().add(look))
      return
    }
    const phase=track?az+Math.PI:az-.42
    const cross=right.clone().multiplyScalar(sun.dot(right)<0?-1:1)
    const ray=cross.multiplyScalar(Math.cos(phase)).addScaledVector(forward,Math.sin(phase))
    const tilt=T.MathUtils.clamp(el+(track?.22:low?.19-.165*reveal:.06),-1.45,1.45)
    const fovFactor=2*Math.tan(camera.fov*Math.PI/360)
    const room=innerHeight<460?.52:camera.aspect<.9?.43:.63
    const range=Math.max(full*.57+2.35,zoom*(track?1.65:1)*span/(fovFactor*room*Math.min(1,camera.aspect*1.46)))
    const target=up.clone().multiplyScalar(full*.48)
    camera.position.copy(target).addScaledVector(ray,range*Math.cos(tilt)).addScaledVector(up,range*Math.sin(tilt))
    const floor=Math.max(0,c.level+1.48-s.height-camera.position.dot(up))
    camera.position.addScaledVector(up,floor)
    camera.up.copy(up)
    camera.lookAt(target)
  }
  function update(s:State,camera:T.PerspectiveCamera,vector:Transform,point:Transform){
    const c=s.capsule!
    plasma.update({s:{tick:String(s.tick),world:s.world,relative:relative(s),entry:{heatWm2:c.heat,skinK:c.skin}},
      ship:cm.quaternion,vector},camera)
    const atSea=c.ocean&&s.height<=3900
    // Choose the local patch about the actual footprint. The crewed
    // recovery model alone continues into post-contact flotation.
    const touch=c.touch>=0?String(c.touch):null
    const strike=c.touch>=0?{world:c.touch,normal:c.normal,level:c.level,
      latitude:c.latitude,longitude:c.longitude,surface:'ocean' as const,nearShore:c.nearShore,miss:null}:null
    const floats=c.floats.map(v=>({...v,stuck:false}))
    cloth.update({s:{...s,tick:String(s.tick),attached:0,recovery:null,
      sunlit:c.sunElevation>0,com:[0,0,s.centre],rig:{canopies:[],cover:null},sea:{water:{floats}}}},camera,innerHeight)
    sea.update({s:{...s,terrain:atSea?{surface:'ocean'}:null,recovery:null,
      sea:{water:{origin:c.origin,phase:c.wavePhase,floats,elapsed:s.world-c.touch},touch,
        strike,swell:c.swell,solved:c.touch>=0}},ship:cm.quaternion,point,vector,light:vector(s.sun)},camera)
  }
  return {root,place,focus,update,stats:()=>({sails:rig.root.visible?rig.root.children.filter(k=>k instanceof T.Mesh&&k.visible).length:0,
    water:sea.mesh.visible,bags:cloth.report().bags,spray:sea.report().spray,glow:plasma.report().gas>0,plasma:plasma.report(),height:rig.scale.height})}
}
