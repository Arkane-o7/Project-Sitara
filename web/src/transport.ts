import * as T from 'three/webgpu'
import {animateSuit} from './crew-life'
import {local} from './assembly'
import {rotation,type Frame} from './coordinates'
import type {Cameras} from './cameras'
import type {Snapshot,V3} from './pilot'

export const travelViews=['Approach','Front seat','Crew','Follow','Port','Starboard']

// Inferred from the two independent conversions G134 and G133. The
// scale is set by wheelbase. Focal length and range remain degenerate.
const reference=[
  {yaw:-.4928,tilt:.2729,roll:.0646,d:37.8829,cx:373.20,cy:233.34,h:497},
  {yaw:.5446,tilt:.1400,roll:-.0567,d:36.3893,cx:337.01,cy:220.15,h:469}
]

export function approachLens(frame:Frame,cameras:Cameras){
  const t=frame.s.prep!.trip!
  const c=cameras.camera,view=cameras.crewView
  const gap=cameras.crewWindow
  const w=innerWidth,h=innerHeight
  const shiftX=gap?(.5-(gap.left+gap.right)/2):0
  const shiftY=gap?(.5-(gap.top+gap.bottom)/2):0
  const areaH=gap?Math.max(.17,gap.bottom-gap.top):1
  const areaW=gap?Math.max(.21,gap.right-gap.left):1
  const aspect=w/h
  const origin=local(t.rear)
  const yaw=new T.Quaternion().setFromAxisAngle(new T.Vector3(0,1,0),-t.heading)
  const at=(p:V3)=>frame.padPoint(local(p).applyQuaternion(yaw).add(origin))
  const walking=t.stage==='walk'||t.stage==='deck'
  const fixed=walking||view===1||view===2
  c.up.set(0,1,0)
  c.near=fixed?.018:.071
  let aim:T.Vector3,span:number,roll=0,dx=shiftX,dy=shiftY
  if(walking){
    c.position.copy(frame.padPoint(local(t.feet))).y+=1.56
    aim=c.position.clone().add(local(t.look).applyQuaternion(frame.rail))
    span=Math.max(1.19/Math.max(.5,areaH),1.44/(aspect*Math.max(.62,areaW)))
  }else if(fixed){
    c.position.copy(view===1?at([-.434,2.658,1.616]):at([-.165,2.479,1.813]))
    aim=view===1?at([-.434,13.,1.78]):at([.07,.83,1.348])
    span=Math.max(1.36/Math.max(.48,areaH),1.95/(aspect*Math.max(.58,areaW)))
  }else{
    const ref=reference[view-4]
    const parked=t.stage==='parked'
    const follow=view===3
    const target:V3=[0.,1.7,1.30]
    aim=at(target)
    let offset:T.Vector3
    if(ref){
      const a=ref.yaw-cameras.yaw,b=T.MathUtils.clamp(ref.tilt-cameras.tilt,.025,1.37)
      // G133 and G134 comparison ranges fit over the open end of the loop.
      // Approach the body before the first tree line. Preserve the central
      // projected scale, then retain the short lens beside the stair block.
      const u=T.MathUtils.smoothstep(t.distance,3.,15.)
      const d=T.MathUtils.lerp(ref.d,8.21,u)
      offset=local([Math.sin(a)*Math.cos(b),Math.cos(a)*Math.cos(b),Math.sin(b)])
        .multiplyScalar(d)
      const scale=Math.min(areaH*h/ref.h,areaW*w/704)
      span=ref.d*h/(4600*scale)*(1+.29*u)
      roll=ref.roll
      dx+=(352-ref.cx)*scale/w
      dy+=(ref.h/2-ref.cy)*scale/h
    }else{
      // Keep the port door and the pad in view as the vehicle draws up.
      // Ease into a broadside over the final braking distance.
      const stop=parked?1:1-T.MathUtils.smoothstep(t.length-t.distance,0,13)
      const angle=(follow?-2.64:-.92-stop*.629)-cameras.yaw
      const elev=T.MathUtils.clamp((follow?.292:.184)-cameras.tilt,-.083,1.37)
      const range=follow?10.4:8.38
      offset=local([Math.sin(angle)*Math.cos(elev),Math.cos(angle)*Math.cos(elev),Math.sin(elev)])
        .multiplyScalar(range)
      span=Math.max((follow?6.5:4.69)/areaH,(follow?8.1:7.06)/(aspect*areaW))
    }
    c.position.copy(aim).add(offset.applyQuaternion(yaw).applyQuaternion(frame.rail))
  }
  c.lookAt(aim)
  if(fixed){
    c.rotateY(cameras.yaw)
    c.rotateX(cameras.tilt)
  }else if(roll)c.rotateZ(roll)
  const distance=fixed?1:c.position.distanceTo(aim)
  c.fov=T.MathUtils.clamp(T.MathUtils.radToDeg(2*Math.atan(span*cameras.zoom/(2*distance))),2,152)
  c.setViewOffset(w,h,dx*w,dy*h,w,h)
  return c.position.distanceTo(aim)
}

function underbody(){
  const canvas=document.createElement('canvas')
  canvas.width=canvas.height=128
  const ctx=canvas.getContext('2d')!
  const radial=ctx.createRadialGradient(64,64,0,64,64,64)
  radial.addColorStop(0,'#151829bf')
  radial.addColorStop(.54,'#11162391')
  radial.addColorStop(1,'#11162400')
  ctx.fillStyle=radial
  ctx.fillRect(0,0,128,128)
  const map=new T.CanvasTexture(canvas)
  map.colorSpace=T.SRGBColorSpace
  const mat=new T.MeshBasicMaterial({map,transparent:true,depthWrite:false})
  const group=new T.Group(),patch=new T.PlaneGeometry()
  function add(x:number,y:number,w:number,l:number){
    const plane=new T.Mesh(patch,mat)
    plane.rotation.x=-Math.PI/2
    plane.position.set(x,.009,-y)
    plane.scale.set(w,l,1)
    group.add(plane)
  }
  add(0,1.675,3.45,7.34)
  for(const x of [-.797,.797])for(const y of [0.,3.488])add(x,y,.592,.861)
  return group
}

export function transferRig(pad:T.Object3D,objects:Map<string,T.Object3D>,low:boolean){
  const group=new T.Group()
  group.visible=false
  pad.add(group)
  const parts=new Map<string,T.Object3D>()
  const glass=new T.MeshStandardMaterial({color:0x73899a,roughness:.17,metalness:.08,
    side:T.DoubleSide,transparent:true,opacity:.263,depthWrite:false})
  glass.forceSinglePass=true
  const visor=new T.MeshStandardMaterial({color:0x9dbdc6,metalness:.12,roughness:.11,
    transparent:true,depthWrite:false,opacity:.244})
  const hinge=local([0,.615,.025])
  // G140 colours. Lamp strength, beam spread and automatic switching
  // are visual estimates. The service brake comes from the integrator.
  const lamp=(color:number)=>new T.MeshStandardMaterial({color,emissive:color,
    emissiveIntensity:0,roughness:.244,metalness:.23})
  const beam=lamp(0xffedcb),tail=lamp(0xda1407),stop=lamp(0xf61806)
  const beams:T.SpotLight[]=[]
  let night=false
  function acquire(id:string){
    const source=objects.get(id)
    if(!source)throw Error('Shuttle asset missing. Rebuild the recovery pack. '+id)
    const part=source.clone(true)
    part.traverse(o=>{
      if(!(o instanceof T.Mesh))return
      const kind=o.userData.surface
      if(id==='REC.Van'&&(kind==='beam'||kind==='tail'||kind==='stop')){
        o.material=kind==='beam'?beam:kind==='tail'?tail:stop
        o.castShadow=false
      }else if(kind==='glazing'||kind==='optics'){
        o.material=kind==='glazing'?glass:visor
        o.castShadow=false
        o.receiveShadow=false
        if(kind==='optics'){
          o.rotation.set(-72*Math.PI/180,0,0)
          o.position.copy(hinge).sub(hinge.clone().applyQuaternion(o.quaternion))
        }
      }else{
        o.castShadow=!low
        o.receiveShadow=!low
      }
    })
    if(id==='REC.Van'){
      part.add(underbody())
      for(const x of low?[0]:[-.713,.713]){
        const light=new T.SpotLight(0xffedd2,0,23,low?.232:.202,.45,2)
        light.position.copy(local([x,4.461,.684]))
        light.target.position.copy(local([x*1.36,10.54,-.713]))
        beams.push(light)
        part.add(light,light.target)
      }
      if(!low){
        const lit=new T.PointLight(0xffedd1,1.56,2.45,2)
        lit.position.copy(local([-.046,1.439,2.248]))
        part.add(lit)
      }
    }
    parts.set(id,part)
    group.add(part)
    return part
  }
  function update(f:Snapshot){
    group.visible=!!f.prep?.trip
    if(!group.visible)return
    for(const p of parts.values())p.visible=false
    for(const {id,r,q} of f.prep!.rig){
      const p=parts.get(id)??acquire(id)
      animateSuit(id,p,f)
      p.visible=true
      p.position.copy(local(r))
      p.quaternion.copy(rotation(q))
    }
    const trip=f.prep!.trip!
    night=!f.sunlit
    stop.emissiveIntensity=trip.brake?5.2:0
    tail.emissiveIntensity=night?1.2:0
    beam.emissiveIntensity=night?3.8:0
    for(const light of beams)light.intensity=night?(low?680:439):0
  }
  function lamps(){
    return {night,braking:stop.emissiveIntensity>0,beams:beams.filter(b=>b.intensity>0).length}
  }
  function report(){
    if(!group.visible)return []
    return [...parts].filter(([,p])=>p.visible).map(([id,p])=>({
      id,r:p.position.toArray(),q:p.quaternion.toArray()
    }))
  }
  return {update,report,lamps}
}
